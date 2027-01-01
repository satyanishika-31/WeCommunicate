const express = require("express");
const router = express.Router();

const {
  createComplaint,
  getComplaints,
  getComplaintById,
  updateComplaint,
  updateComplaintStatus,
  assignComplaint,
  deleteComplaint
} = require("../controllers/complaintController");

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");
const upload = require("../middleware/uploadMiddleware");
const validate = require("../middleware/validationMiddleware");
const { body } = require("express-validator");


// Create complaint
router.post(
  "/",
  protect,
  restrictAdminActions,
  upload.single("image"),
  body("title").trim().notEmpty().withMessage("Title is required"),
  body("description").trim().notEmpty().withMessage("Description is required"),
  validate,
  createComplaint
);

// Get complaints
router.get(
  "/",
  protect,
  authorize("ADMIN", "COMMUNITY_HEAD", "BLOCK_MANAGER", "USER"),
  getComplaints
);

// Get single complaint
router.get(
  "/:id",
  protect,
  getComplaintById
);

// Update complaint
router.put(
  "/:id",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  restrictAdminActions,
  updateComplaint
);

// Update status
router.put(
  "/:id/status",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  restrictAdminActions,
  updateComplaintStatus
);

// Assign complaint
router.put(
  "/:id/assign",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  restrictAdminActions,
  assignComplaint
);

// Delete complaint
router.delete(
  "/:id",
  protect,
  authorize("ADMIN"),
  restrictAdminActions,
  deleteComplaint
);


module.exports = router;