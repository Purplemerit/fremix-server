const { ObjectId } = require('mongodb');
const crypto = require('crypto');
const util = require('util');

// Promisify scrypt for async/await usage
const scrypt = util.promisify(crypto.scrypt);

// Better Auth's scrypt configuration (from their source code)
const SCRYPT_CONFIG = {
  N: 16384,
  r: 16,
  p: 1,
  dkLen: 64
};

// Hash password using the same method as Better Auth
async function hashPasswordBetterAuth(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scrypt(password, salt, SCRYPT_CONFIG.dkLen, {
    N: SCRYPT_CONFIG.N,
    r: SCRYPT_CONFIG.r,
    p: SCRYPT_CONFIG.p,
    maxmem: 128 * SCRYPT_CONFIG.N * SCRYPT_CONFIG.r * 2
  });
  return `${salt}:${derivedKey.toString('hex')}`;
}

// Verify password using the same method as Better Auth
async function verifyPasswordBetterAuth(password, hash) {
  const [salt, key] = hash.split(':');
  if (!salt || !key) {
    throw new Error('Invalid password hash');
  }
  const derivedKey = await scrypt(password, salt, SCRYPT_CONFIG.dkLen, {
    N: SCRYPT_CONFIG.N,
    r: SCRYPT_CONFIG.r,
    p: SCRYPT_CONFIG.p,
    maxmem: 128 * SCRYPT_CONFIG.N * SCRYPT_CONFIG.r * 2
  });
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), derivedKey);
}

/**
 * Update user username
 * @route PATCH /api/user/username
 * @access Private
 */
const updateUsername = async (req, res) => {
  try {
    const { username } = req.body;
    const userId = req.user.id;
    const db = req.db;

    if (!username || username.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Username is required'
      });
    }

    // Validate username format (alphanumeric, underscore, hyphen, 3-20 chars)
    const usernameRegex = /^[a-zA-Z0-9_-]{3,20}$/;
    if (!usernameRegex.test(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3-20 characters and contain only letters, numbers, underscores, or hyphens'
      });
    }

    // Convert userId string to ObjectId
    const userObjectId = new ObjectId(userId);

    // Check if username already exists (case-insensitive)
    const existingUser = await db.collection('user').findOne({
      username: { $regex: new RegExp(`^${username}$`, 'i') },
      _id: { $ne: userObjectId }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Username already taken'
      });
    }

    // Update username
    const result = await db.collection('user').updateOne(
      { _id: userObjectId },
      {
        $set: {
          username: username,
          updatedAt: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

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
    const userEmail = req.user.email;
    const auth = req.auth;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    // Validate new password strength
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long'
      });
    }

    // Get current password hash and verify it
    const userObjectId = new ObjectId(req.user.id);
    const db = req.db;
    const account = await db.collection('account').findOne({
      userId: userObjectId,
      providerId: 'credential'
    });

    if (!account || !account.password) {
      return res.status(400).json({
        success: false,
        message: 'No password account found for this user'
      });
    }

    // Verify current password using our Better Auth-compatible verifyPassword function
    const isPasswordValid = await verifyPasswordBetterAuth(currentPassword, account.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash the new password using our Better Auth-compatible hashPassword function
    const newHashedPassword = await hashPasswordBetterAuth(newPassword);

    // Update password in accounts collection
    const result = await db.collection('account').updateOne(
      {
        userId: userObjectId,
        providerId: 'credential'
      },
      {
        $set: {
          password: newHashedPassword,
          updatedAt: new Date()
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(500).json({
        success: false,
        message: 'Failed to update password'
      });
    }

    // Invalidate all sessions for this user for security
    await db.collection('session').deleteMany({
      userId: userObjectId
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
