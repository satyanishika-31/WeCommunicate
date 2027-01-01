const mongoose = require("mongoose");

const eventAttendanceSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },
    resident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    status: {
      type: String,
      enum: ["PRESENT", "ABSENT"],
      default: "ABSENT",
      required: true
    },
    checkedInAt: {
      type: Date,
      default: null
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

eventAttendanceSchema.index({ event: 1, resident: 1 }, { unique: true });

module.exports = mongoose.model("EventAttendance", eventAttendanceSchema);
