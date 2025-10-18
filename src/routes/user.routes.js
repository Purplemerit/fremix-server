const express = require('express');
const router = express.Router();
const { updateUsername, updatePassword } = require('../controllers/user.controller');
const { requireAuth } = require('../middleware/auth.middleware');

// Apply authentication middleware to all routes
router.use(requireAuth);

// PATCH /api/user/username - Update username
router.patch('/username', updateUsername);

// PATCH /api/user/password - Update password
router.patch('/password', updatePassword);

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

module.exports = router;
