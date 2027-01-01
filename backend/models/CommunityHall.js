const mongoose = require("mongoose");

const communityHallSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    location: {
      type: String,
      required: true,
      trim: true
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator(value) {
          return this.hallType !== "SMALL" || value === 500;
        },
        message: "Small community halls must have a capacity of 500."
      }
    },
    images: {
      type: [String],
      default: []
    },
    block: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Block"
    },
    hallType: {
      type: String,
      enum: ["SMALL", "BIG"],
      default: "BIG"
    },
    community: {
      type: String,
      required: true,
      trim: true
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

communityHallSchema.index({ community: 1, isActive: 1 });
communityHallSchema.index(
  { community: 1, block: 1, hallType: 1 },
  { unique: true, partialFilterExpression: { block: { $exists: true }, hallType: { $exists: true } } }
);

module.exports = mongoose.model("CommunityHall", communityHallSchema);
