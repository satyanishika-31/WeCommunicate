const crypto = require("crypto");
const mongoose = require("mongoose");
const Event = require("../models/Event");
const EventRegistration = require("../models/EventRegistration");
const EventMemory = require("../models/EventMemory");
const EventAttendance = require("../models/EventAttendance");
const CommunityHall = require("../models/CommunityHall");
const HallBooking = require("../models/HallBooking");
const User = require("../models/User");
const createNotifications = require("../utils/createNotification");
const { cloudinary, isCloudinaryConfigured } = require("../config/cloudinary");
const { getEventSchedule, getEventStatus } = require("../utils/eventLifecycle");
const { isRegisteredForEvent, canUploadEventMemory } = require("../utils/eventRegistration");
const { normalizeBookingSlots } = require("../utils/hallBookingValidation");
const reserveHallSlots = require("../utils/reserveHallSlots");


const getFileUrl = (req) => {
  const file = req.file || (req.files?.poster?.[0]) || (req.files?.image?.[0]);
  if (!file) return null;
  return file.secure_url || file.url || file.path || (file.filename ? `/uploads/${file.filename}` : null);
};

const getIdString = (value) => (value?._id || value || "").toString();
const eventRequestError = (statusCode, message) => Object.assign(
  new Error(message),
  { statusCode }
);
const localEventTimeToUtc = (date, time, offset) => {
  if (typeof date !== "string" || typeof time !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return null;
  }
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return Date.UTC(year, month - 1, day, hour, minute) + offset * 60_000;
};
const cleanupFailedEventUpload = async (req) => {
  if (!isCloudinaryConfigured()) return;
  const uploadedFiles = Object.values(req.files || {}).flat();
  await Promise.all(uploadedFiles.filter((file) => file.filename).map(async (file) => {
    try {
      await cloudinary.uploader.destroy(file.filename, { resource_type: "image" });
    } catch (cleanupError) {
      console.error("Could not clean up event artwork after event creation failed:", cleanupError.message);
    }
  }));
};

const canManageMemories = (event, user) =>
  user.role !== "ADMIN" &&
  (getIdString(event.createdBy) === getIdString(user._id) ||
    (user.role === "COMMUNITY_HEAD" &&
      event.community?.trim().toLocaleLowerCase() === user.community?.trim().toLocaleLowerCase()));

const hasEventRegistration = async (event, residentId) => {
  const registration = await EventRegistration.exists({ event: event._id, resident: residentId });
  return isRegisteredForEvent(event, residentId, Boolean(registration));
};

const isCommunityHeadForEvent = (event, user) =>
  user.role === "COMMUNITY_HEAD" &&
  event.community?.trim().toLocaleLowerCase() === user.community?.trim().toLocaleLowerCase();

const decorateEventsForUser = async (events, user) => {
  const eventPayloads = await attachLifecycle(events);
  if (!eventPayloads.length) return eventPayloads;

  const registrations = await EventRegistration.find({
    event: { $in: events.map((event) => event._id) }
  }).select("event resident").lean();
  const registeredByEvent = new Map();
  registrations.forEach((registration) => {
    const eventId = registration.event.toString();
    if (!registeredByEvent.has(eventId)) registeredByEvent.set(eventId, new Set());
    registeredByEvent.get(eventId).add(registration.resident.toString());
  });
  const userId = user._id.toString();

  return eventPayloads.map((payload, index) => {
    const event = events[index];
    const eventId = event._id.toString();
    const registeredIds = registeredByEvent.get(eventId) || new Set();
    (event.attendees || []).forEach((attendee) => registeredIds.add(attendee.toString()));
    payload.attendeeCount = registeredIds.size;
    payload.isRegistered = registeredIds.has(userId) || isRegisteredForEvent(event, userId);
    payload.isHost = getIdString(event.createdBy) === userId;
    payload.canViewAttendance = payload.isHost || isCommunityHeadForEvent(event, user);
    delete payload.attendees;
    return payload;
  });
};

const getCommunityEventFilter = (community) => {
  const normalized = (community || "").trim();
  if (!normalized) return {};
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    $or: [
      { community: { $regex: new RegExp(`^${escaped}$`, "i") } },
      { community: "All Communities" },
      { community: null },
      { community: { $exists: false } }
    ]
  };
};

const attachLifecycle = async (events) => {
  if (!events.length) return events;
  const counts = await EventMemory.aggregate([
    { $match: { event: { $in: events.map((event) => event._id) } } },
    { $group: { _id: "$event", count: { $sum: 1 } } }
  ]);
  const countByEvent = new Map(counts.map((item) => [item._id.toString(), item.count]));
  const now = new Date();
  return events.map((event) => {
    const item = event.toObject();
    item.status = getEventStatus(item, now);
    item.memoryCount = countByEvent.get(item._id.toString()) || 0;
    const schedule = getEventSchedule(item);
    item.startAt = item.startAt || schedule.startAt;
    item.endAt = item.endAt || schedule.endAt;
    return item;
  });
};

// CREATE EVENT
const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      date,
      time,
      startAt,
      endAt,
      startTime,
      endTime,
      timeZoneOffsetMinutes,
      venue,
      block,
      hallId,
      community: targetCommunity
    } = req.body;

    const poster = getFileUrl(req) || req.body.poster || req.body.image || null;
    const parsedStart = startAt ? new Date(startAt) : null;
    const parsedEnd = endAt ? new Date(endAt) : null;
    if (
      (startAt || endAt) &&
      (!parsedStart || Number.isNaN(parsedStart.getTime()) ||
        !parsedEnd || Number.isNaN(parsedEnd.getTime()) ||
        parsedEnd <= parsedStart)
    ) {
      throw eventRequestError(400, "Event end time must be later than its start time.");
    }

    const community = (req.user.community || "").trim();
    if (targetCommunity !== undefined && (
      typeof targetCommunity !== "string" ||
      targetCommunity.trim().toLocaleLowerCase() !== community.toLocaleLowerCase()
    )) {
      throw eventRequestError(403, "You can only create events for your own community.");
    }
    let hall = null;
    let hallSlots = null;
    if (hallId) {
      if (!mongoose.isValidObjectId(hallId) || !startTime || !endTime || !parsedStart || !parsedEnd) {
        throw eventRequestError(400, "Choose a valid hall and event start/end times to reserve it.");
      }
      const offset = Number(timeZoneOffsetMinutes);
      if (!Number.isInteger(offset) || Math.abs(offset) > 840 ||
        localEventTimeToUtc(date, startTime, offset) !== parsedStart.getTime() ||
        localEventTimeToUtc(date, endTime, offset) !== parsedEnd.getTime()) {
        throw eventRequestError(400, "The hall reservation times must match the event date and time.");
      }
      const normalized = normalizeBookingSlots({
        bookingDate: date,
        timeZoneOffsetMinutes: offset,
        slots: [{ inTime: startTime, outTime: endTime }]
      });
      if (normalized.error) {
        throw eventRequestError(400, normalized.error);
      }
      hallSlots = normalized.slots;
      hall = await CommunityHall.findOne({ _id: hallId, isActive: true });
      if (!hall || hall.community.trim().toLocaleLowerCase() !== community.toLocaleLowerCase()) {
        throw eventRequestError(404, "That hall is not active in your community.");
      }
    }

    const eventId = new mongoose.Types.ObjectId();
    if (hall) {
      await reserveHallSlots({
        hallId: hall._id,
        community: hall.community,
        bookingDate: date,
        slots: hallSlots,
        residentId: req.user._id,
        eventId,
        bookingType: "EVENT"
      });
    }

    let event;
    try {
      event = await Event.create({
        _id: eventId,
        createdBy: req.user._id,
        title,
        description,
        poster,
        date,
        time,
        startAt: parsedStart || undefined,
        endAt: parsedEnd || undefined,
        venue: hall ? `${hall.name} · ${hall.location}` : venue,
        hallId: hall?._id || null,
        community: community || null,
        block: block || req.user.block || null
      });
    } catch (error) {
      if (hall) {
        try {
          await HallBooking.updateOne(
            { hallId: hall._id, bookingDate: date },
            { $pull: { bookings: { eventId } } }
          );
        } catch (rollbackError) {
          console.error("Could not release hall reservation after event creation failed:", rollbackError.message);
        }
      }
      throw error;
    }

    try {
      const recipients = await User.find({ community: event.community }, "_id");
      await createNotifications({
        recipients: recipients.map((user) => user._id),
        type: "EVENT",
        title: "New community event",
        message: event.title,
        relatedId: event._id
      });
    } catch (notificationError) {
      console.warn("Could not notify residents about the new event:", notificationError.message);
    }

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      event
    });

  } catch (error) {
    await cleanupFailedEventUpload(req);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message
    });
  }
};


// GET EVENTS
const getEvents = async (req, res) => {
  try {
    const userCommunity = (req.user?.community || "").trim();
    const community = userCommunity || (req.user.role === "ADMIN" ? req.query.community : "");
    const communityFilter = getCommunityEventFilter(community);

    const events = await Event.find(communityFilter)
      .populate("createdBy", "name")
      .populate("block", "name blockNumber")
      .sort({ date: 1 });

    const eventsWithLifecycle = await decorateEventsForUser(events, req.user);
    res.status(200).json({
      success: true,
      count: eventsWithLifecycle.length,
      events: eventsWithLifecycle
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


// GET EVENT
const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("createdBy", "name")
      .populate("block", "name blockNumber");

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    const [eventWithLifecycle] = await decorateEventsForUser([event], req.user);
    res.status(200).json({
      success: true,
      event: eventWithLifecycle
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


// UPDATE EVENT
const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }
    if (getEventStatus(event) === "COMPLETED") {
      return res.status(409).json({
        success: false,
        message: "Completed events and their registrations cannot be deleted."
      });
    }
    if (req.user.role === "ADMIN" ||
      (getIdString(event.createdBy) !== getIdString(req.user._id) &&
      (req.user.role !== "COMMUNITY_HEAD" || event.community !== req.user.community))) {
      return res.status(403).json({ success: false, message: "You are not authorized to update this event" });
    }
    if (event.hallId && ["date", "time", "venue"].some(
      (field) => req.body[field] !== undefined && String(req.body[field]) !== String(event[field])
    )) {
      return res.status(409).json({
        success: false,
        message: "An event with a reserved hall cannot change its date, time, or venue. Delete and recreate the event to choose another slot."
      });
    }
    ["title", "description", "date", "time", "venue", "block"].forEach((field) => {
      if (req.body[field] !== undefined) event[field] = req.body[field];
    });
    const uploadedPoster = getFileUrl(req);
    if (uploadedPoster) {
      event.poster = uploadedPoster;
    } else if (req.body.poster !== undefined) {
      event.poster = req.body.poster;
    } else if (req.body.image !== undefined) {
      event.poster = req.body.image;
    }
    await event.save();

    res.status(200).json({
      success: true,
      message: "Event updated successfully",
      event
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


// DELETE EVENT
const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }
    if (getEventStatus(event) === "COMPLETED") {
      return res.status(409).json({
        success: false,
        message: "Completed events and their registrations cannot be deleted."
      });
    }
    if (req.user.role === "ADMIN" ||
      (getIdString(event.createdBy) !== getIdString(req.user._id) &&
      (req.user.role !== "COMMUNITY_HEAD" || event.community !== req.user.community))) {
      return res.status(403).json({ success: false, message: "You are not authorized to delete this event" });
    }

    await Promise.all([
      event.deleteOne(),
      EventRegistration.deleteMany({ event: event._id }),
      EventAttendance.deleteMany({ event: event._id }),
      HallBooking.updateMany(
        { "bookings.eventId": event._id },
        { $pull: { bookings: { eventId: event._id } } }
      )
    ]);

    res.status(200).json({
      success: true,
      message: "Event deleted successfully"
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};


// RSVP
const rsvpEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    const alreadyJoined = await hasEventRegistration(event, req.user._id);
    if (getEventStatus(event) === "COMPLETED") {
      return res.status(409).json({
        success: false,
        message: "Completed event registrations are locked."
      });
    }
    if (!alreadyJoined && getEventStatus(event) !== "UPCOMING") {
      return res.status(409).json({
        success: false,
        message: "Joining is closed because this event has already started."
      });
    }

    if (alreadyJoined) {
      await Promise.all([
        EventRegistration.deleteOne({ event: event._id, resident: req.user._id }),
        Event.updateOne({ _id: event._id }, { $pull: { attendees: req.user._id } })
      ]);
      return res.status(200).json({
        success: true,
        message: "RSVP cancelled",
        isRegistered: false
      });
    }

    try {
      await EventRegistration.create({ event: event._id, resident: req.user._id });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    await Event.updateOne(
      { _id: event._id },
      { $addToSet: { attendees: req.user._id } }
    );

    res.status(200).json({
      success: true,
      message: "RSVP successful",
      isRegistered: true
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const getEventMemories = async (req, res) => {
  try {
    const eventFilter = getCommunityEventFilter(req.user.community);
    const events = await Event.find(eventFilter).sort({ date: -1 });
    const completedEvents = events.filter((event) => getEventStatus(event) === "COMPLETED");
    const completedIds = completedEvents.map((event) => event._id);
    const registrations = await EventRegistration.find({
      event: { $in: completedIds },
      resident: req.user._id
    }).select("event").lean();
    const registeredEventIds = new Set(registrations.map((registration) => registration.event.toString()));
    const memories = await EventMemory.find({ event: { $in: completedEvents.map((event) => event._id) } })
      .populate("uploadedBy", "name")
      .sort({ createdAt: 1 })
      .lean();
    const memoriesByEvent = new Map();
    for (const memory of memories) {
      const eventId = memory.event.toString();
      if (!memoriesByEvent.has(eventId)) memoriesByEvent.set(eventId, []);
      memoriesByEvent.get(eventId).push(memory);
    }

    res.status(200).json({
      success: true,
      events: completedEvents.map((event) => ({
        _id: event._id,
        title: event.title,
        date: event.date,
        canUpload: registeredEventIds.has(event._id.toString()) ||
          isRegisteredForEvent(event, req.user._id),
        canManage: canManageMemories(event, req.user),
        photos: (memoriesByEvent.get(event._id.toString()) || []).map((memory) => ({
          _id: memory._id,
          imageUrl: memory.imageUrl,
          createdAt: memory.createdAt,
          uploadedBy: memory.uploadedBy
            ? {
                _id: memory.uploadedBy._id,
                name: memory.uploadedBy.name
              }
            : null
        }))
      }))
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const validateMemoryUpload = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found." });
    const registered = await hasEventRegistration(event, req.user._id);
    if (getEventStatus(event) !== "COMPLETED") {
      return res.status(409).json({ success: false, message: "Photos can be added after the event is completed." });
    }
    if (!canUploadEventMemory(event, req.user, registered)) {
      return res.status(403).json({ success: false, message: "Only residents registered for this event can upload memories." });
    }
    req.event = event;
    next();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const validateMemoryDelete = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.memoryId)) {
      return res.status(400).json({ success: false, message: "Invalid event photo ID." });
    }
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found." });
    if (!canManageMemories(event, req.user)) {
      return res.status(403).json({ success: false, message: "Only the event host or its Community Head can delete event photos." });
    }
    req.event = event;
    next();
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const addEventMemories = async (req, res) => {
  const uploadedFiles = req.files || [];
  const createdMemoryIds = [];
  try {
    const event = req.event;
    if (!req.files?.length) {
      return res.status(400).json({ success: false, message: "Select at least one photo to upload." });
    }
    const memories = [];
    let duplicateCount = 0;
    for (const file of uploadedFiles) {
      const checksum = crypto.createHash("sha256").update(file.buffer).digest("hex");
      try {
        const memory = await EventMemory.create({
          event: event._id,
          uploadedBy: req.user._id,
          imageUrl: file.secure_url,
          publicId: file.filename,
          checksum
        });
        memories.push(memory);
        createdMemoryIds.push(memory._id);
      } catch (error) {
        if (error.code !== 11000) throw error;
        duplicateCount += 1;
        if (file.filename) {
          await cloudinary.uploader.destroy(file.filename, { resource_type: "image" });
        }
      }
    }

    if (memories.length === 0) {
      return res.status(409).json({
        success: false,
        message: "These photos have already been uploaded for this event."
      });
    }

    res.status(201).json({ success: true, memories, duplicateCount });
  } catch (error) {
    await EventMemory.deleteMany({ _id: { $in: createdMemoryIds } });
    await Promise.all(uploadedFiles.map((file) =>
      file.filename ? cloudinary.uploader.destroy(file.filename, { resource_type: "image" }) : Promise.resolve()
    ));
    res.status(500).json({ success: false, message: error.message });
  }
};

const deleteEventMemory = async (req, res) => {
  try {
    const [event, memory] = await Promise.all([
      Promise.resolve(req.event || Event.findById(req.params.id)),
      EventMemory.findOne({ _id: req.params.memoryId, event: req.params.id })
    ]);
    if (!event || !memory) return res.status(404).json({ success: false, message: "Event photo not found." });
    if (!canManageMemories(event, req.user)) {
      return res.status(403).json({ success: false, message: "You are not authorized to delete this photo." });
    }
    const result = await cloudinary.uploader.destroy(memory.publicId, { resource_type: "image" });
    if (result.result !== "ok" && result.result !== "not found") {
      return res.status(502).json({ success: false, message: "The photo could not be removed from Cloudinary." });
    }
    await memory.deleteOne();
    res.status(200).json({ success: true, message: "Event photo deleted." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getEventAttendance = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found." });
    if (!canManageMemories(event, req.user)) {
      return res.status(403).json({ success: false, message: "You are not authorized to view attendance for this event." });
    }

    const registrations = await EventRegistration.find({ event: event._id })
      .select("resident registeredAt createdAt")
      .lean();
    const registeredById = new Map(
      registrations.map((registration) => [registration.resident.toString(), registration])
    );
    (event.attendees || []).forEach((residentId) => {
      if (!registeredById.has(residentId.toString())) {
        registeredById.set(residentId.toString(), { resident: residentId });
      }
    });
    const residentIds = Array.from(registeredById.keys());
    const [residents, attendanceRecords] = await Promise.all([
      User.find({ _id: { $in: residentIds } })
        .select("name houseNumber flatNumber block")
        .populate("block", "name blockNumber")
        .lean(),
      EventAttendance.find({ event: event._id }).lean()
    ]);
    const attendanceByResident = new Map(
      attendanceRecords.map((record) => [record.resident.toString(), record])
    );
    const residentById = new Map(residents.map((resident) => [resident._id.toString(), resident]));
    const records = residentIds
      .map((residentId) => {
        const resident = residentById.get(residentId);
        if (!resident) return null;
        const registration = registeredById.get(residentId);
        const attendance = attendanceByResident.get(residentId);
        return {
          resident,
          registeredAt: registration.registeredAt || registration.createdAt || null,
          status: attendance?.status || "ABSENT",
          checkedInAt: attendance?.checkedInAt || null
        };
      })
      .filter(Boolean)
      .sort((left, right) => (
        (left.resident.houseNumber || left.resident.flatNumber || "")
          .localeCompare(right.resident.houseNumber || right.resident.flatNumber || "")
      ));
    const presentCount = records.filter((record) => record.status === "PRESENT").length;

    res.status(200).json({
      success: true,
      event: {
        _id: event._id,
        title: event.title,
        date: event.date,
        startAt: event.startAt || getEventSchedule(event).startAt,
        endAt: event.endAt || getEventSchedule(event).endAt
      },
      canManage: getIdString(event.createdBy) === getIdString(req.user._id),
      totals: {
        registered: records.length,
        present: presentCount,
        absent: records.length - presentCount
      },
      records
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateEventAttendance = async (req, res) => {
  try {
    const { status } = req.body;
    if (!["PRESENT", "ABSENT"].includes(status)) {
      return res.status(400).json({ success: false, message: "Attendance status must be PRESENT or ABSENT." });
    }
    if (!mongoose.isValidObjectId(req.params.residentId)) {
      return res.status(400).json({ success: false, message: "Invalid resident ID." });
    }
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found." });
    if (getIdString(event.createdBy) !== getIdString(req.user._id)) {
      return res.status(403).json({ success: false, message: "Only the event host can update attendance." });
    }
    if (!await hasEventRegistration(event, req.params.residentId)) {
      return res.status(403).json({ success: false, message: "Attendance can only be recorded for a registered resident." });
    }

    const existingAttendance = await EventAttendance.findOne({
      event: event._id,
      resident: req.params.residentId
    });
    const attendance = await EventAttendance.findOneAndUpdate(
      { event: event._id, resident: req.params.residentId },
      {
        $set: {
          status,
          checkedInAt: status === "PRESENT"
            ? existingAttendance?.checkedInAt || new Date()
            : null,
          markedBy: req.user._id
        }
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.status(200).json({ success: true, attendance });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


module.exports = {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  rsvpEvent,
  getEventMemories,
  validateMemoryUpload,
  validateMemoryDelete,
  addEventMemories,
  deleteEventMemory,
  getEventAttendance,
  updateEventAttendance
};