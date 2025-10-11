const { ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const User = require('../models/User.model');

/**
 * Update user username (or name)
 * @route PATCH /api/user/username
 * @access Private
 */
const updateUsername = async (req, res) => {
  try {
    const { username } = req.body;
    const userId = req.user.id;

    if (!username || username.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Username is required'
      });
    }

    // Validate username format (alphanumeric, underscore, hyphen, space, 3-50 chars)
    const usernameRegex = /^[a-zA-Z0-9_\s-]{3,50}$/;
    if (!usernameRegex.test(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3-50 characters and contain only letters, numbers, spaces, underscores, or hyphens'
      });
    }

    // Get user
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update name (we're using the name field for display names)
    user.name = username;
    await user.save();

    res.json({
      success: true,
      message: 'Username updated successfully',
      data: { username }
    });
  } catch (error) {
    console.error('Update username error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update username',
      error: error.message
    });
  }
};

/**
 * Update user password
 * @route PATCH /api/user/password
 * @access Private
 */
const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    // Validate new password strength
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long'
      });
    }

    // Get user with password field
    const user = await User.findById(req.user.id).select('+password');

    if (!user || !user.password) {
      return res.status(400).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const newHashedPassword = await bcrypt.hash(newPassword, salt);

    // Update password
    user.password = newHashedPassword;
    await user.save();

    // Invalidate all sessions for this user for security
    await req.db.collection('sessions').deleteMany({
      userId: new ObjectId(req.user.id)
    });

    res.json({
      success: true,
      message: 'Password updated successfully. Please sign in again with your new password.'
    });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update password',
      error: error.message
    });
  }
};

module.exports = {
  updateUsername,
  updatePassword
};
