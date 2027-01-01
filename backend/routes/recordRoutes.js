const express = require("express");
const router = express.Router();
const {
  getRecords,
  createRecord,
  deleteRecord
} = require("../controllers/recordController");

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");
const upload = require("../middleware/uploadMiddleware");
const recordsUpload = upload.records;
const validate = require("../middleware/validationMiddleware");
const { body } = require("express-validator");

// Get records (all authenticated residents can read)
router.get("/", protect, getRecords);

// Create record (Community Heads and Block Managers)
router.post(
  "/",
  protect,
  authorize("COMMUNITY_HEAD", "BLOCK_MANAGER"),
  restrictAdminActions,
  recordsUpload.single("document"),
  body("title").trim().notEmpty().withMessage("Record title is required"),
  validate,
  createRecord
);

// Delete record (unavailable to the restricted Admin role)
router.delete("/:id", protect, authorize("ADMIN"), restrictAdminActions, deleteRecord);

module.exports = router;
