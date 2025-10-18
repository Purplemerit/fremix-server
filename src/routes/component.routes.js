// RESTful CRUD routes for Component model

const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const Component = require('../models/Component.model');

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
    res.json(components);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get component by ID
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
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');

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