const express = require("express");
const router = express.Router();

const {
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
} = require("../controllers/eventController");

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");
const { isCloudinaryConfigured } = require("../config/cloudinary");

const requireCloudinary = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Cloudinary is not configured. Event memory uploads are unavailable."
    });
  }
  next();
};

// Residents can read completed-event memories; mutations are restricted below.
router.get("/memories", protect, getEventMemories);

router.post(
  "/:id/memories",
  protect,
  authorize("USER", "COMMUNITY_HEAD", "BLOCK_MANAGER"),
  validateMemoryUpload,
  requireCloudinary,
  upload.eventMemories("images", 10),
  addEventMemories
);

router.delete(
  "/:id/memories/:memoryId",
  protect,
  restrictAdminActions,
  validateMemoryDelete,
  requireCloudinary,
  deleteEventMemory
);

router.get("/:id/attendance", protect, restrictAdminActions, getEventAttendance);
router.put("/:id/attendance/:residentId", protect, restrictAdminActions, updateEventAttendance);

// Get events
router.get(
  "/",
  protect,
  getEvents
);

// Get event
router.get(
  "/:id",
  protect,
  getEventById
);

// Create event
router.post(
  "/",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  upload.fields([{ name: "poster", maxCount: 1 }, { name: "image", maxCount: 1 }]),
  createEvent
);

// Update event
router.put(
  "/:id",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  upload.fields([{ name: "poster", maxCount: 1 }, { name: "image", maxCount: 1 }]),
  updateEvent
);

// Delete event
router.delete(
  "/:id",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  deleteEvent
);

// RSVP
router.post(
  "/:id/rsvp",
  protect,
  restrictAdminActions,
  rsvpEvent
);


module.exports = router;