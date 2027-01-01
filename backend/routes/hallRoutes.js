const express = require("express");
const router = express.Router();
const {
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
} = require("../controllers/hallController");
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");

router.get("/communities", getCommunitiesWithHalls);
router.get("/my-bookings", protect, authorize("USER"), getMyBookings);
router.get("/booking-records", protect, authorize("COMMUNITY_HEAD"), getBookingRecords);
router.get("/management", protect, authorize("COMMUNITY_HEAD"), getHallManagement);
router.post("/bookings/:bookingId/cancel", protect, authorize("USER"), cancelBooking);

router.get("/", getHalls);
router.post("/", protect, authorize("COMMUNITY_HEAD"), createHall);
router.get("/:id/availability", getAvailability);
router.get("/:id", getHall);
router.put("/:id", protect, authorize("COMMUNITY_HEAD"), updateHall);
router.post("/:id/bookings", protect, authorize("USER"), createBooking);

module.exports = router;
