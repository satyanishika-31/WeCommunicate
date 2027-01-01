const express = require("express");
const router = express.Router();

const {
  createBusiness,
  getBusinesses,
  getBusinessById,
  updateBusiness,
  approveBusiness,
  pauseBusiness,
  resumeBusiness,
  closeBusiness,
  deleteBusiness,
  addReview
} = require("../controllers/businessController");

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");


// Get all businesses
router.get(
  "/",
  protect,
  getBusinesses
);

// Get business
router.get(
  "/:id",
  protect,
  getBusinessById
);

// Create business
router.post(
  "/",
  protect,
  restrictAdminActions,
  upload.array("images", 5),
  createBusiness
);

// Update business
router.put(
  "/:id",
  protect,
  restrictAdminActions,
  upload.array("images", 5),
  updateBusiness
);

// Approve business
router.put(
  "/:id/approve",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  approveBusiness
);

// Pause business
router.put(
  "/:id/pause",
  protect,
  restrictAdminActions,
  pauseBusiness
);

// Resume business
router.put(
  "/:id/resume",
  protect,
  restrictAdminActions,
  resumeBusiness
);

// Close business
router.put(
  "/:id/close",
  protect,
  restrictAdminActions,
  closeBusiness
);

router.post(
  "/:id/reviews",
  protect,
  restrictAdminActions,
  addReview
);

// Delete business
router.delete(
  "/:id",
  protect,
  restrictAdminActions,
  deleteBusiness
);


module.exports = router;