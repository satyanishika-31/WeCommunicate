const express = require("express");
const router = express.Router();

const {
  createPost,
  getPosts,
  getPostById,
  updatePost,
  deletePost,
  deleteMyPosts,
  togglePinPost,
  acknowledgePost,
  getAcknowledgements,
  remindNonAcknowledgers,
  likePost,
  commentPost,
  deleteComment
} = require("../controllers/postController");

const protect = require("../middleware/authMiddleware");
const restrictAdminActions = require("../middleware/restrictAdminActions");
const upload = require("../middleware/uploadMiddleware");
const validate = require("../middleware/validationMiddleware");
const { body } = require("express-validator");


// Get feed
router.get(
  "/",
  protect,
  getPosts
);

// Get single post
router.get(
  "/:id",
  protect,
  getPostById
);

router.get("/:id/acknowledgements", protect, getAcknowledgements);
router.post("/:id/remind-non-acknowledgers", protect, restrictAdminActions, remindNonAcknowledgers);

// Create post with image
router.post(
  "/",
  protect,
  restrictAdminActions,
  upload.single("image"),
  body("title").trim().notEmpty().withMessage("Title is required"),
  body("description").trim().notEmpty().withMessage("Description is required"),
  validate,
  createPost
);

// Delete all posts created by the current user
router.delete(
  "/mine",
  protect,
  restrictAdminActions,
  deleteMyPosts
);

// Update post
router.put(
  "/:id",
  protect,
  restrictAdminActions,
  upload.single("image"),
  updatePost
);

// Delete post
router.delete(
  "/:id",
  protect,
  restrictAdminActions,
  deletePost
);

// Toggle Pin / Unpin
router.patch(
  "/:id/pin",
  protect,
  restrictAdminActions,
  togglePinPost
);

// Acknowledge Notice Receipt
router.post(
  "/:id/acknowledge",
  protect,
  restrictAdminActions,
  acknowledgePost
);

// Like / Unlike
router.post(
  "/:id/like",
  protect,
  restrictAdminActions,
  likePost
);

// Comment
router.post(
  "/:id/comment",
  protect,
  restrictAdminActions,
  commentPost
);


// Delete comment
router.delete("/:id/comment/:commentId", protect, restrictAdminActions, deleteComment);

module.exports = router;