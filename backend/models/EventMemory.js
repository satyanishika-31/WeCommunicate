const mongoose = require("mongoose");

const eventMemorySchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    imageUrl: {
      type: String,
      required: true
    },
    publicId: {
      type: String,
      required: true
    },
    checksum: {
      type: String
    }
  },
  { timestamps: true }
);

eventMemorySchema.index(
  { event: 1, uploadedBy: 1, checksum: 1 },
  {
    unique: true,
    partialFilterExpression: {
      uploadedBy: { $type: "objectId" },
      checksum: { $type: "string" }
    }
  }
);

module.exports = mongoose.model("EventMemory", eventMemorySchema);
