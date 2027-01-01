const express = require("express");
const router = express.Router();

const {
  createBlock,
  getBlocks,
  getBlockById,
  updateBlock,
  deleteBlock,
  assignManager
} = require("../controllers/blockController");

const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");


// Get all blocks
router.get(
  "/",
  protect,
  authorize("ADMIN", "COMMUNITY_HEAD", "BLOCK_MANAGER", "USER"),
  getBlocks
);

// Get single block
router.get(
  "/:id",
  protect,
  authorize("ADMIN", "COMMUNITY_HEAD", "BLOCK_MANAGER", "USER"),
  getBlockById
);

// Create block
router.post(
  "/",
  protect,
  authorize("ADMIN"),
  restrictAdminActions,
  createBlock
);

// Update block
router.put(
  "/:id",
  protect,
  authorize("ADMIN"),
  restrictAdminActions,
  updateBlock
);

// Delete block
router.delete(
  "/:id",
  protect,
  authorize("ADMIN"),
  restrictAdminActions,
  deleteBlock
);

// Assign block manager
router.put(
  "/:id/manager",
  protect,
  authorize("COMMUNITY_HEAD"),
  assignManager
);

// Remove block manager
router.delete(
  "/:id/manager",
  protect,
  authorize("COMMUNITY_HEAD"),
  assignManager
);


module.exports = router;