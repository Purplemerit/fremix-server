const express = require('express');
const router = express.Router();
const { updateUsername, updatePassword, updateProfileFields, getCurrentUserProfile, deleteUser, getAllUsers } = require('../controllers/user.controller');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');
const User = require('../models/User.model');

/**
 * PROTECTED ROUTES (auth required)
 * Apply authentication middleware to all routes below
 */
router.use(requireAuth);

// GET /api/user/profile - Get current authenticated user's profile
router.get('/profile', getCurrentUserProfile);

/**
 * PATCH /api/user/profile - Update profile fields (location, socialMedia, website, bio)
 * Requires authentication
 */
router.patch('/profile', updateProfileFields);

// PATCH /api/user/username - Update username
router.patch('/username', updateUsername);

// PATCH /api/user/password - Update password
router.patch('/password', updatePassword);

/**
 * GET /api/users - Get all users (admin only)
 */
router.get('/', requireAdmin, getAllUsers);

/**
 * PUBLIC ROUTES (no auth required)
 * Parameterized routes must be defined AFTER specific routes to avoid conflicts
 */

/**
 * GET /api/users/:id - Get user public profile by ID
 * Public route (no auth) - placed after specific routes to avoid matching conflicts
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
 * DELETE /api/users/:id - Delete user account
 * Secured with authentication and admin middleware
 */
router.delete('/:id', requireAdmin, deleteUser);

module.exports = router;
