const User = require('../models/User.model');

// Helper function to get cookie options
const getCookieOptions = () => {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 2 * 60 * 60 * 1000, // 2 hours
    path: '/'
  };

  // Set domain for cookie sharing across subdomains
  if (process.env.NODE_ENV === 'production') {
    // In production, set domain if COOKIE_DOMAIN is specified
    // For cross-domain cookies (e.g., api.example.com and app.example.com)
    // set COOKIE_DOMAIN to .example.com
    if (process.env.COOKIE_DOMAIN) {
      options.domain = process.env.COOKIE_DOMAIN;
    }
    // Otherwise, don't set domain - cookie will be limited to the exact host
  } else {
    // Development: set to localhost
    options.domain = 'localhost';
  }

  return options;
};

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
      res.clearCookie('session_token', getCookieOptions());

      return res.status(401).json({
        success: false,
        message: 'Session expired or invalid'
      });
    }

    // Get user details
    const user = await User.findById(session.userId);

    if (!user || !user.isActive) {
      await req.db.collection('sessions').deleteOne({ token: sessionToken });
      res.clearCookie('session_token', getCookieOptions());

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

/**
 * Optional authentication middleware
 * Attaches user to request if authenticated, but doesn't require it
 */
const optionalAuth = async (req, res, next) => {
  try {
    const sessionToken = req.cookies.session_token;

    if (!sessionToken) {
      // No token, continue without user
      return next();
    }

    // Find session in database
    const session = await req.db.collection('sessions').findOne({
      token: sessionToken,
      expiresAt: { $gt: new Date() }
    });

    if (!session) {
      // Invalid session, continue without user
      return next();
    }

    // Get user details
    const user = await User.findById(session.userId);

    if (!user || !user.isActive) {
      // User not found or inactive, continue without user
      return next();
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
    console.error('Optional authentication error:', error);
    // On error, continue without user
    next();
  }
};

module.exports = {
  authenticate,
  requireAuth,
  requireAdmin,
  optionalAuth
};
