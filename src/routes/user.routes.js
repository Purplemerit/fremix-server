const express = require('express');
const router = express.Router();
const {
  updateUsername,
  updatePassword,
  updateProfileFields,
  getCurrentUserProfile,
  deleteUser,
  getAllUsers,
  getUserById,
  getUserStats,
  getUserStatsChart
} = require('../controllers/user.controller');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');

/**
 * PROTECTED ROUTES (auth required)
 * These specific routes MUST be defined BEFORE the parameterized /:id route
 * to avoid route conflicts where "profile" or "stats" would be treated as IDs
 */

// GET /api/user/profile - Get current authenticated user's profile
router.get('/profile', requireAuth, getCurrentUserProfile);

// GET /api/user/stats - Get current authenticated user's statistics
router.get('/stats', requireAuth, getUserStats);

// GET /api/user/stats/chart - Get current authenticated user's statistics chart data
router.get('/stats/chart', requireAuth, getUserStatsChart);

/**
 * PUBLIC ROUTES (no auth required)
 */

/**
 * GET /api/users/:id - Get user public profile by ID
 * Public route - allows viewing user profiles without authentication
 * IMPORTANT: This must come AFTER specific routes like /profile and /stats
 */
router.get('/:id', getUserById);

/**
 * PATCH /api/user/profile - Update profile fields (location, socialMedia, website, bio)
 * Requires authentication
 */
router.patch('/profile', requireAuth, updateProfileFields);

// PATCH /api/user/username - Update username
router.patch('/username', requireAuth, updateUsername);

// PATCH /api/user/password - Update password
router.patch('/password', requireAuth, updatePassword);

/**
 * ADMIN ROUTES
 */

/**
 * GET /api/users - Get all users (admin only)
 * Note: This route is registered at /api/user/ but conflicts with /:id
 * Access via the specific /api/users mount point in index.js
 */
router.get('/', requireAuth, requireAdmin, getAllUsers);

/**
 * DELETE /api/user/:id - Delete user account
 * Users can delete their own account, admins can delete any account
 * Permission check is handled in the controller
 */
router.delete('/:id', requireAuth, deleteUser);

module.exports = router;
