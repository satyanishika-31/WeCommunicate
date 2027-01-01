const mongoose = require("mongoose");
const HallBooking = require("../models/HallBooking");
const { hasBookingConflict } = require("./hallBookingValidation");

const conflictError = () => Object.assign(
  new Error("That time is no longer available. Please choose another slot."),
  { statusCode: 409 }
);

const reserveHallSlots = async ({
  hallId,
  community,
  bookingDate,
  slots,
  residentId,
  eventId,
  bookingType = "RESIDENT"
}) => {
  const bookedAt = new Date();
  const entries = slots.map((slot) => ({
    _id: new mongoose.Types.ObjectId(),
    resident: residentId,
    eventId,
    bookingType,
    inTime: slot.inTime,
    outTime: slot.outTime,
    startMinute: slot.startMinute,
    endMinute: slot.endMinute,
    bookedAt,
    status: "CONFIRMED"
  }));
  const overlaps = {
    status: "CONFIRMED",
    $or: slots.map((slot) => ({
      startMinute: { $lt: slot.endMinute },
      endMinute: { $gt: slot.startMinute }
    }))
  };
  let ledger;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      ledger = await HallBooking.findOneAndUpdate(
        {
          hallId,
          bookingDate,
          bookings: { $not: { $elemMatch: overlaps } }
        },
        {
          $setOnInsert: { hallId, community, bookingDate },
          $push: { bookings: { $each: entries } }
        },
        { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
      );
      break;
    } catch (error) {
      if (error.code !== 11000) throw error;
      const existingDay = await HallBooking.findOne({ hallId, bookingDate })
        .select("bookings.startMinute bookings.endMinute bookings.status");
      if (!existingDay) throw error;
      if (hasBookingConflict(existingDay.bookings, slots)) throw conflictError();
      if (attempt === 9) throw error;
    }
  }

  if (!ledger) throw conflictError();
  return entries.map((entry) => ledger.bookings.id(entry._id)).filter(Boolean);
};

module.exports = reserveHallSlots;
