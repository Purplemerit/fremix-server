const User = require('../models/User.model');

/**
 * Middleware to verify authentication
 * Checks if user has valid session cookie
 */
const authenticate = async (req, res, next) => {
  try {
    const sessionToken = req.cookies.session_token;

    if (!sessionToken) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    // Find session in database
    const session = await req.db.collection('sessions').findOne({
      token: sessionToken,
      expiresAt: { $gt: new Date() }
    });

    if (!session) {
      res.clearCookie('session_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        path: '/'
      });

      return res.status(401).json({
        success: false,
        message: 'Session expired or invalid'
      });
    }

    // Get user details
    const user = await User.findById(session.userId);

    if (!user || !user.isActive) {
      await req.db.collection('sessions').deleteOne({ token: sessionToken });
      res.clearCookie('session_token', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        path: '/'
      });

      return res.status(401).json({
        success: false,
        message: 'User not found or deactivated'
      });
    }

    // Attach user to request
    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({
      success: false,
      message: 'Authentication failed',
      error: error.message
    });
  }
};

/**
 * Middleware to check if user has admin role
 */
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Admin access required'
    });
  }

  next();
};

// Keep requireAuth as alias for backward compatibility
const requireAuth = authenticate;

module.exports = {
  authenticate,
  requireAuth,
  requireAdmin
};
