/**
 * Authentication middleware using Better Auth
 * Verifies the session and attaches user and auth instance to request
 */
const requireAuth = async (req, res, next) => {
  try {
    // Get auth instance from app (set in index.js)
    const auth = req.app.get('auth');
    const db = req.app.get('authDb');

    if (!auth || !db) {
      return res.status(503).json({
        success: false,
        message: 'Authentication service is not available'
      });
    }

    // Get session from request headers/cookies
    const session = await auth.api.getSession({
      headers: req.headers
    });

    if (!session || !session.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized - Please sign in'
      });
    }

    // Attach user, auth instance, and db to request for use in controllers
    req.user = session.user;
    req.session = session.session;
    req.auth = auth;
    req.db = db;

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(401).json({
      success: false,
      message: 'Authentication failed',
      error: error.message
    });
  }
};

module.exports = {
  requireAuth
};
