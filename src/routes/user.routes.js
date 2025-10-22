const express = require('express');
const router = express.Router();
const { updateUsername, updatePassword, updateProfileFields } = require('../controllers/user.controller');
const { requireAuth } = require('../middleware/auth.middleware');

// Apply authentication middleware to all routes
router.use(requireAuth);

// PATCH /api/user/username - Update username
router.patch('/username', updateUsername);

// PATCH /api/user/password - Update password
router.patch('/password', updatePassword);

/**
 * PATCH /api/user/profile - Update profile fields (location, socialMedia, website, bio)
 * Requires authentication
 */
router.patch('/profile', updateProfileFields);

// GET /api/user/profile - Get current authenticated user's profile
const { getCurrentUserProfile } = require('../controllers/user.controller');
router.get('/profile', getCurrentUserProfile);

/**
 * DELETE /api/users/:id - Delete user account
 * Secured with authentication middleware
 */
router.delete(
  '/:id',
  require('../middleware/auth.middleware').requireAuth,
  require('../middleware/auth.middleware').requireAdmin,
  require('../controllers/user.controller').deleteUser
);

/**
 * GET /api/users - Get all users (admin only)
 */
router.get(
  '/',
  require('../middleware/auth.middleware').requireAuth,
  require('../middleware/auth.middleware').requireAdmin,
  require('../controllers/user.controller').getAllUsers
);

/**
 * GET /api/users/:id - Get user public profile by ID
 * Public route (no auth)
 */
const User = require('../models/User.model');
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch user', error: error.message });
  }
});

module.exports = router;
