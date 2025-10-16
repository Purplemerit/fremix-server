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
router.delete('/:id', requireAuth, require('../controllers/user.controller').deleteUser);

module.exports = router;
