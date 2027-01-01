const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");
const {
  getCommunities,
  updateMyCommunity,
  createCommunity,
  deleteCommunity,
  setCommunityHead,
  getCommunityDetails,
  createBlockManager,
  assignBlockManager
} = require("../controllers/communityController");

// Public so new residents can choose their community during registration.
router.get("/", getCommunities);
router.put("/me", protect, authorize("COMMUNITY_HEAD"), updateMyCommunity);
router.post("/", protect, authorize("ADMIN"), createCommunity);
router.delete("/:id", protect, authorize("ADMIN"), restrictAdminActions, deleteCommunity);

// Community Details (Accessible to ADMIN and COMMUNITY_HEAD)
router.get("/:id/details", protect, authorize("ADMIN", "COMMUNITY_HEAD"), getCommunityDetails);

// Assign or create Community Head credentials (ADMIN only)
router.post("/:id/assign-head", protect, authorize("ADMIN"), setCommunityHead);

// Assign existing resident as Block Manager (COMMUNITY_HEAD only)
router.post("/:id/assign-block-manager", protect, authorize("COMMUNITY_HEAD"), assignBlockManager);

// Legacy create credentials for Block Manager
router.post("/:id/create-block-manager", protect, authorize("COMMUNITY_HEAD"), createBlockManager);

module.exports = router;
