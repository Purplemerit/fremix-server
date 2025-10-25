const express = require('express');
const router = express.Router();
const {
  updateUsername,
  updatePassword,
  updateProfileFields,
  getCurrentUserProfile,
  deleteUser,
  getAllUsers,
  getUserById
} = require('../controllers/user.controller');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');

/**
 * PUBLIC ROUTES (no auth required)
 * These must be defined BEFORE protected routes
 */

/**
 * GET /api/users/:id - Get user public profile by ID
 * Public route - allows viewing user profiles without authentication
 */
router.get('/:id', getUserById);

/**
 * PROTECTED ROUTES (auth required)
 * These routes require authentication
 */

// GET /api/user/profile - Get current authenticated user's profile
router.get('/profile', requireAuth, getCurrentUserProfile);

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
 * DELETE /api/users/:id - Delete user account
 * Secured with authentication and admin middleware
 */
router.delete('/:id', requireAuth, requireAdmin, deleteUser);

module.exports = router;
