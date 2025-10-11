const express = require('express');
const router = express.Router();
const passport = require('../config/passport');
const crypto = require('crypto');
const {
  register,
  login,
  logout,
  getSession
} = require('../controllers/auth.controller');

// Public routes
router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/session', getSession);

// Google OAuth routes
router.get('/google',
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false
  })
);

router.get('/google/callback',
  passport.authenticate('google', {
    session: false,
    failureRedirect: `${process.env.CLIENT_URL}/signin?error=google_auth_failed`
  }),
  async (req, res) => {
    try {
      // Create session for OAuth user
      const sessionToken = crypto.randomBytes(32).toString('hex');
      const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Store session in database
      await req.db.collection('sessions').insertOne({
        token: sessionToken,
        userId: req.user._id,
        expiresAt: sessionExpiry,
        createdAt: new Date()
      });

      // Set session cookie
      const isProduction = process.env.NODE_ENV === 'production';
      res.cookie('session_token', sessionToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/'
      });

      // Redirect to client
      res.redirect(`${process.env.CLIENT_URL}/components`);
    } catch (error) {
      console.error('Google callback error:', error);
      res.redirect(`${process.env.CLIENT_URL}/signin?error=session_creation_failed`);
    }
  }
);

// GitHub OAuth routes
router.get('/github',
  passport.authenticate('github', {
    scope: ['user:email'],
    session: false
  })
);

router.get('/github/callback',
  passport.authenticate('github', {
    session: false,
    failureRedirect: `${process.env.CLIENT_URL}/signin?error=github_auth_failed`
  }),
  async (req, res) => {
    try {
      // Create session for OAuth user
      const sessionToken = crypto.randomBytes(32).toString('hex');
      const sessionExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Store session in database
      await req.db.collection('sessions').insertOne({
        token: sessionToken,
        userId: req.user._id,
        expiresAt: sessionExpiry,
        createdAt: new Date()
      });

      // Set session cookie
      const isProduction = process.env.NODE_ENV === 'production';
      res.cookie('session_token', sessionToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/'
      });

      // Redirect to client
      res.redirect(`${process.env.CLIENT_URL}/components`);
    } catch (error) {
      console.error('GitHub callback error:', error);
      res.redirect(`${process.env.CLIENT_URL}/signin?error=session_creation_failed`);
    }
  }
);

module.exports = router;
