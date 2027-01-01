const mongoose = require("mongoose");
const Community = require("../models/Community");
const CommunityHall = require("../models/CommunityHall");
const HallBooking = require("../models/HallBooking");
const Block = require("../models/Block");
const User = require("../models/User");
const createNotifications = require("../utils/createNotification");
const { normalizeBookingSlots } = require("../utils/hallBookingValidation");
const reserveHallSlots = require("../utils/reserveHallSlots");

const sameCommunity = (first, second) =>
  typeof first === "string" &&
  typeof second === "string" &&
  first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase();

const getHeadCommunity = (user) => {
  if (typeof user.community !== "string" || !user.community.trim()) return null;
  return Community.findOne({
    name: user.community.trim(),
    communityHead: user._id
  });
};

const isValidDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const getCommunitiesWithHalls = async (req, res) => {
  try {
    const communities = await CommunityHall.distinct("community", { isActive: true });
    res.status(200).json({ success: true, communities });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getHalls = async (req, res) => {
  try {
    const community = req.user?.role === "USER"
      ? req.user.community
      : req.query.community;
    if (!community || typeof community !== "string") {
      return res.status(400).json({ success: false, message: "Select a community to view its halls." });
    }

    const halls = await CommunityHall.find({
      community: { $regex: new RegExp(`^${community.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
      isActive: true
    })
      .select("name location capacity images block hallType")
      .populate("block", "name blockNumber")
      .sort({ name: 1 });
    res.status(200).json({ success: true, halls });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getHall = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid hall ID." });
    }
    const hall = await CommunityHall.findOne({ _id: req.params.id, isActive: true })
      .select("name location capacity images community block hallType")
      .populate("block", "name blockNumber");
    if (!hall) {
      return res.status(404).json({ success: false, message: "Hall not found." });
    }
    if (req.user?.role === "USER" && !sameCommunity(hall.community, req.user.community)) {
      return res.status(404).json({ success: false, message: "Hall not found." });
    }
    res.status(200).json({ success: true, hall });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getAvailability = async (req, res) => {
  try {
    const { date, month } = req.query;
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid hall ID." });
    }
    let dateFilter;
    if (date) {
      if (!isValidDate(date)) {
        return res.status(400).json({ success: false, message: "Date must be a valid YYYY-MM-DD value." });
      }
      dateFilter = { bookingDate: date };
    } else if (typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      dateFilter = { bookingDate: new RegExp(`^${month}-`) };
    } else {
      return res.status(400).json({ success: false, message: "Provide a valid date or month." });
    }

    const hall = await CommunityHall.findOne({ _id: req.params.id, isActive: true })
      .select("_id community");
    if (!hall || (req.user?.role === "USER" && !sameCommunity(hall.community, req.user.community))) {
      return res.status(404).json({ success: false, message: "Hall not found." });
    }

    const days = await HallBooking.find({ hallId: hall._id, ...dateFilter })
      .select("bookingDate bookings.inTime bookings.outTime bookings.status");
    const availability = days.map((day) => ({
      bookingDate: day.bookingDate,
      slots: day.bookings
        .filter((booking) => booking.status === "CONFIRMED")
        .map((booking) => ({
          inTime: booking.inTime,
          outTime: booking.outTime,
          status: "UNAVAILABLE"
        }))
    }));
    res.status(200).json({ success: true, availability });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const createHall = async (req, res) => {
  try {
    const { name, location, capacity, images, blockId, hallType } =
      req.body && typeof req.body === "object" ? req.body : {};
    const community = await getHeadCommunity(req.user);
    if (!community) {
      return res.status(403).json({ success: false, message: "Your account is not assigned to a community." });
    }
    if (typeof name !== "string" || !name.trim() ||
      typeof location !== "string" || !location.trim() ||
      !mongoose.isValidObjectId(blockId) ||
      !["SMALL", "BIG"].includes(hallType) ||
      !Number.isInteger(Number(capacity)) ||
      Number(capacity) < 1) {
      return res.status(400).json({
        success: false,
        message: "Hall name, location, block, hall type, and a positive whole-number capacity are required."
      });
    }
    if (hallType === "SMALL" && Number(capacity) !== 500) {
      return res.status(400).json({ success: false, message: "Small community halls must have a capacity of 500." });
    }
    if (images !== undefined && (!Array.isArray(images) || images.some((image) => typeof image !== "string"))) {
      return res.status(400).json({ success: false, message: "Images must be an array of URLs." });
    }
    const block = await Block.findOne({ _id: blockId, community: community.name }).select("_id");
    if (!block) {
      return res.status(400).json({ success: false, message: "Select a block in your community." });
    }

    const hall = await CommunityHall.create({
      name: name.trim(),
      location: location.trim(),
      capacity: Number(capacity),
      images: images || [],
      block: block._id,
      hallType,
      community: community.name
    });
    res.status(201).json({ success: true, hall });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "That block already has a hall of this type." });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateHall = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid hall ID." });
    }
    const hall = await CommunityHall.findById(req.params.id);
    if (!hall) return res.status(404).json({ success: false, message: "Hall not found." });
    const community = await getHeadCommunity(req.user);
    if (!community || !sameCommunity(hall.community, community.name)) {
      return res.status(404).json({ success: false, message: "Hall not found." });
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim()) {
        return res.status(400).json({ success: false, message: "Hall name cannot be empty." });
      }
      hall.name = body.name.trim();
    }
    if (body.location !== undefined) {
      if (typeof body.location !== "string" || !body.location.trim()) {
        return res.status(400).json({ success: false, message: "Hall location cannot be empty." });
      }
      hall.location = body.location.trim();
    }
    if (body.capacity !== undefined) {
      if (!Number.isInteger(Number(body.capacity)) || Number(body.capacity) < 1) {
        return res.status(400).json({ success: false, message: "Capacity must be a positive whole number." });
      }
      if (hall.hallType === "SMALL" && Number(body.capacity) !== 500) {
        return res.status(400).json({ success: false, message: "Small community halls must have a capacity of 500." });
      }
      hall.capacity = Number(body.capacity);
    }
    if (body.images !== undefined) {
      if (!Array.isArray(body.images) || body.images.some((image) => typeof image !== "string")) {
        return res.status(400).json({ success: false, message: "Images must be an array of URLs." });
      }
      hall.images = body.images;
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return res.status(400).json({ success: false, message: "Active status must be a boolean." });
      }
      hall.isActive = body.isActive;
    }
    await hall.save();
    res.status(200).json({ success: true, hall });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getHallManagement = async (req, res) => {
  try {
    const community = await getHeadCommunity(req.user);
    if (!community) {
      return res.status(403).json({ success: false, message: "Your account is not assigned as the head of a community." });
    }
    const [blocks, halls] = await Promise.all([
      Block.find({ community: community.name }).select("name blockNumber").sort({ name: 1 }),
      CommunityHall.find({ community: community.name })
        .populate("block", "name blockNumber")
        .sort({ name: 1 })
    ]);
    res.status(200).json({
      success: true,
      community: {
        id: community._id,
        name: community.name,
        location: community.location || "",
        code: community.code,
        managerName: community.managerName || "",
        totalBlocks: blocks.length,
        totalFlats: community.totalFlats || 0
      },
      blocks,
      halls
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const createBooking = async (req, res) => {
  try {
    const validation = normalizeBookingSlots(req.body);
    if (validation.error) {
      return res.status(400).json({ success: false, message: validation.error });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid hall ID." });
    }
    const hall = await CommunityHall.findOne({ _id: req.params.id, isActive: true });
    if (!hall || !sameCommunity(hall.community, req.user.community)) {
      return res.status(404).json({ success: false, message: "Hall not found." });
    }

    const bookings = await reserveHallSlots({
      hallId: hall._id,
      community: hall.community,
      bookingDate: req.body.bookingDate,
      slots: validation.slots,
      residentId: req.user._id
    });
    try {
      const community = await Community.findOne({ name: hall.community }).select("communityHead");
      let headId = community?.communityHead;
      if (!headId) {
        const head = await User.findOne({ role: "COMMUNITY_HEAD", community: hall.community }).select("_id");
        headId = head?._id;
      }
      if (headId) {
        await createNotifications({
          recipients: [headId],
          type: "HALL_BOOKING_CONFIRMED",
          title: "Community hall booking confirmed",
          message: `${req.user.name} (Flat ${req.user.flatNumber || req.user.houseNumber || "N/A"}) booked ${hall.name} on ${req.body.bookingDate}: ${validation.slots.map((slot) => `${slot.inTime}-${slot.outTime}`).join(", ")}.`,
          relatedId: bookings[0]._id
        });
      }
    } catch (notificationError) {
      console.warn("Could not notify Community Head about hall booking:", notificationError.message);
    }

    const responseBookings = bookings.map((booking) => ({
      id: booking._id,
      hall: { id: hall._id, name: hall.name },
      bookingDate: req.body.bookingDate,
      inTime: booking.inTime,
      outTime: booking.outTime,
      bookedAt: booking.bookedAt,
      status: booking.status
    }));
    res.status(201).json({
      success: true,
      message: "Booking confirmed.",
      bookings: responseBookings,
      ...(responseBookings.length === 1 ? { booking: responseBookings[0] } : {})
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

const getMyBookings = async (req, res) => {
  try {
    const ledgers = await HallBooking.find({
      community: req.user.community,
      "bookings.resident": req.user._id
    })
      .populate("hallId", "name location images")
      .sort({ bookingDate: -1 });
    const bookings = ledgers.flatMap((ledger) =>
      ledger.bookings
        .filter((booking) => booking.resident.toString() === req.user._id.toString())
        .map((booking) => ({
          id: booking._id,
          hall: ledger.hallId,
          bookingDate: ledger.bookingDate,
          inTime: booking.inTime,
          outTime: booking.outTime,
          bookedAt: booking.bookedAt,
          status: booking.status
        }))
    );
    bookings.sort((first, second) =>
      `${second.bookingDate}T${second.inTime}`.localeCompare(`${first.bookingDate}T${first.inTime}`)
    );
    res.status(200).json({ success: true, bookings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const cancelBooking = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID." });
    }
    const result = await HallBooking.updateOne(
      {
        community: req.user.community,
        bookings: {
          $elemMatch: {
            _id: req.params.bookingId,
            resident: req.user._id,
            status: "CONFIRMED"
          }
        }
      },
      { $set: { "bookings.$.status": "CANCELLED" } }
    );
    if (result.modifiedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Confirmed booking not found."
      });
    }
    res.status(200).json({ success: true, message: "Booking cancelled." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getBookingRecords = async (req, res) => {
  try {
    if (typeof req.user.community !== "string" || !req.user.community.trim()) {
      return res.status(403).json({
        success: false,
        message: "Your account is not assigned to a community."
      });
    }
    const community = req.user.community.trim();
    const filter = { community };
    if (req.query.date) {
      if (!isValidDate(req.query.date)) {
        return res.status(400).json({ success: false, message: "Date must be a valid YYYY-MM-DD value." });
      }
      filter.bookingDate = req.query.date;
    }
    if (req.query.hallId) {
      if (!mongoose.isValidObjectId(req.query.hallId)) {
        return res.status(400).json({ success: false, message: "Invalid hall ID." });
      }
      filter.hallId = req.query.hallId;
    }

    const ledgers = await HallBooking.find(filter)
      .populate("hallId", "name")
      .populate("bookings.resident", "name flatNumber houseNumber")
      .populate("bookings.eventId", "title")
      .sort({ bookingDate: -1 });
    const halls = await CommunityHall.find({ community })
      .select("name isActive")
      .sort({ name: 1 });
    const bookings = ledgers.flatMap((ledger) =>
      ledger.bookings.map((booking) => ({
        id: booking._id,
        residentName: booking.resident?.name || "Unknown resident",
        flatNumber: booking.resident?.flatNumber || booking.resident?.houseNumber || "N/A",
        hallName: ledger.hallId?.name || "Unknown hall",
        hallId: ledger.hallId?._id,
        bookingType: booking.bookingType || "RESIDENT",
        eventTitle: booking.eventId?.title || null,
        bookingDate: ledger.bookingDate,
        inTime: booking.inTime,
        outTime: booking.outTime,
        status: booking.status,
        bookedAt: booking.bookedAt
      }))
    );
    bookings.sort((first, second) =>
      `${second.bookingDate}T${second.inTime}`.localeCompare(`${first.bookingDate}T${first.inTime}`)
    );
    res.status(200).json({ success: true, bookings, halls });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getCommunitiesWithHalls,
  getHalls,
  getHall,
  getAvailability,
  getHallManagement,
  createHall,
  updateHall,
  createBooking,
  getMyBookings,
  cancelBooking,
  getBookingRecords
};
