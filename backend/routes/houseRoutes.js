const express = require("express");
const router = express.Router();

const {
  createHouse,
  getHouses,
  getHouseById,
  updateHouse,
  deleteHouse,
  addResident
} = require("../controllers/houseController");

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");


// Get all houses
router.get(
  "/",
  protect,
  authorize("ADMIN", "COMMUNITY_HEAD", "BLOCK_MANAGER", "USER"),
  getHouses
);

// Get house
router.get(
  "/:id",
  protect,
  getHouseById
);

// Create house
router.post(
  "/",
  protect,
  authorize("ADMIN"),
  restrictAdminActions,
  createHouse
);

// Update house
router.put(
  "/:id",
  protect,
  authorize("BLOCK_MANAGER"),
  updateHouse
);

// Delete house
router.delete(
  "/:id",
  protect,
  authorize("ADMIN"),
  restrictAdminActions,
  deleteHouse
);

// Add resident
router.put(
  "/:id/resident",
  protect,
  authorize("BLOCK_MANAGER"),
  addResident
);


module.exports = router;