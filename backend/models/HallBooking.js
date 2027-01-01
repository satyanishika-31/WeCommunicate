const mongoose = require("mongoose");

const hallBookingEntrySchema = new mongoose.Schema(
  {
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event"
    },
    bookingType: {
      type: String,
      enum: ["RESIDENT", "EVENT"],
      default: "RESIDENT",
      required: true
    },
    inTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },
    outTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },
    startMinute: {
      type: Number,
      required: true,
      min: 0,
      max: 1439
    },
    endMinute: {
      type: Number,
      required: true,
      min: 1,
      max: 1440
    },
    bookedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ["CONFIRMED", "CANCELLED"],
      default: "CONFIRMED"
    }
  },
  { timestamps: false }
);

const hallBookingSchema = new mongoose.Schema(
  {
    hallId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CommunityHall",
      required: true
    },
    community: {
      type: String,
      required: true,
      trim: true
    },
    bookingDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    bookings: {
      type: [hallBookingEntrySchema],
      default: []
    }
  },
  { timestamps: true }
);

hallBookingSchema.index({ hallId: 1, bookingDate: 1 }, { unique: true });
hallBookingSchema.index({ community: 1, bookingDate: -1 });

module.exports = mongoose.model("HallBooking", hallBookingSchema);
