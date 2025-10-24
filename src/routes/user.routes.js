const express = require('express');
const router = express.Router();
const { updateUsername, updatePassword, updateProfileFields, getCurrentUserProfile, deleteUser, getAllUsers } = require('../controllers/user.controller');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');
const User = require('../models/User.model');

/**
 * PUBLIC ROUTES (no auth required)
 * These must be defined BEFORE router.use(requireAuth)
 */

/**
 * GET /api/users/:id - Get user public profile by ID
 * Public route (no auth)
 */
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

/**
 * PROTECTED ROUTES (auth required)
 * Apply authentication middleware to all routes below
 */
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
router.get('/profile', getCurrentUserProfile);

/**
 * GET /api/users - Get all users (admin only)
 */
router.get('/', requireAdmin, getAllUsers);

/**
 * DELETE /api/users/:id - Delete user account
 * Secured with authentication and admin middleware
 */
router.delete('/:id', requireAdmin, deleteUser);

module.exports = router;
