// [`server/src/routes/favourite.routes.js`](server/src/routes/favourite.routes.js:1)
const express = require('express');
const router = express.Router();
const Favourite = require('../models/Favourite.model');
const { requireAuth } = require('../middleware/auth.middleware');

// POST /api/favourites - Add favourite
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { component } = req.body;
    if (!component) {
      return res.status(400).json({ error: 'Component ID required' });
    }
    const favourite = await Favourite.create({
      user: req.user.id, // use id field from auth middleware
      component,
    });
    res.status(201).json(favourite);
  } catch (err) {
    // Duplicate error
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Already favourited' });
    }
    next(err);
  }
});

// GET /api/favourites - List user's favourites
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const favourites = await Favourite.find({ user: req.user.id })
      .populate({
        path: 'component',
        populate: {
          path: 'createdBy',
          select: 'name username profilePicture avatar'
        }
      })
      .sort({ createdAt: -1 });
    res.json(favourites);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/favourites/:componentId - Remove favourite
router.delete('/:componentId', requireAuth, async (req, res, next) => {
  try {
    const { componentId } = req.params;
    const result = await Favourite.findOneAndDelete({
      user: req.user.id,
      component: componentId,
    });
    if (!result) {
      return res.status(404).json({ error: 'Favourite not found' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;