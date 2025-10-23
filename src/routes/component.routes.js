// RESTful CRUD routes for Component model

const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const Component = require('../models/Component.model');
const componentController = require('../controllers/component.controller');
const { requireAuth, optionalAuth } = require('../middleware/auth.middleware');

// Create new component
router.post('/', upload.single('preview'), async (req, res) => {
  try {
    const { title, type, language, code } = req.body;
    if (!title || !type || !language || !code) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    // If preview file is uploaded, you can handle it here (e.g., save to disk/cloud)
    // For now, just store the buffer or originalname if present
    let preview = req.body.previewUrl || "";
    if (req.file) {
      preview = req.file.originalname; // Or save the file and store the path/URL
    }
    const mongoose = require('mongoose');
    const component = await Component.create({
      title,
      type,
      language,
      code,
      preview,
      createdBy: req.user?._id || new mongoose.Types.ObjectId("000000000000000000000000"),
      comments: [],
      likedBy: []
    });
    res.status(201).json(component);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// List all components
router.get('/', async (req, res) => {
  try {
    const components = await Component.find()
      .populate('createdBy', 'name email avatar')
      .sort({ createdAt: -1 });

    // Add like/comment counts for each component
    const result = components.map(c => ({
      ...c.toObject(),
      likeCount: c.likedBy ? c.likedBy.length : 0,
      commentCount: c.comments ? c.comments.length : 0
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Like a component
router.post('/:id/like', requireAuth, componentController.likeComponent);

// Unlike a component
router.delete('/:id/like', requireAuth, componentController.unlikeComponent);

// Get likes for a component (supports both /like and /likes for compatibility)
// Uses optionalAuth to provide likedByMe status when user is authenticated
router.get('/:id/like', optionalAuth, componentController.getComponentLikes);
router.get('/:id/likes', optionalAuth, componentController.getComponentLikes);

// Add a comment
router.post('/:id/comments', requireAuth, componentController.addComment);

// Get comments for a component
router.get('/:id/comments', componentController.getComments);

// Add a reply to a comment
router.post('/:id/comments/:commentId/reply', requireAuth, componentController.addReply);

// Delete a comment (and its replies)
router.delete('/:id/comments/:commentId', requireAuth, componentController.deleteComment);

// Get component by ID (must be after specific routes to avoid catching them)
router.get('/:id', async (req, res) => {
  try {
    const component = await Component.findById(req.params.id)
      .populate('createdBy', 'name email avatar');
    if (!component) return res.status(404).json({ error: 'Component not found' });
    res.json(component);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update component
router.put('/:id', async (req, res) => {
  try {
    // Prevent comments from being set to a non-array value
    if ('comments' in req.body && !Array.isArray(req.body.comments)) {
      delete req.body.comments;
    }
    const component = await Component.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!component) return res.status(404).json({ error: 'Component not found' });
    res.json(component);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete component
const { requireAdmin } = require('../middleware/auth.middleware');

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const component = await Component.findByIdAndDelete(req.params.id);
      if (!component) return res.status(404).json({ error: 'Component not found' });
      res.json({ message: 'Component deleted' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

module.exports = router;