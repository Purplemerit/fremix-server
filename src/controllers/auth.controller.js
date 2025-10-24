const User = require('../models/User.model');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

/**
 * Register a new user
 * @route POST /api/auth/register
 * @access Public
 */
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate input
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    const user = await User.create({
      name,
      email,
      password: hashedPassword
    });

    // Create session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionExpiry = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

    // Store session in database
    await req.db.collection('sessions').insertOne({
      token: sessionToken,
      userId: user._id,
      expiresAt: sessionExpiry,
      createdAt: new Date()
    });

    // Set session cookie
    // Always set cookie for cross-origin: SameSite=None, Secure=true, httpOnly, domain=localhost
    res.cookie('session_token', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      domain: process.env.NODE_ENV === 'production' ? '.vercel.app' : 'localhost',
      maxAge: 2 * 60 * 60 * 1000, // 2 hours
      path: '/'
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: (() => {
        const userObj = user.toJSON();
        console.log('Register response user:', userObj);
        return userObj;
      })()
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

/**
 * Login user
 * @route POST /api/auth/login
 * @access Public
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    // Find user with password field
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated'
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Create session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionExpiry = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours

    // Store session in database
    await req.db.collection('sessions').insertOne({
      token: sessionToken,
      userId: user._id,
      expiresAt: sessionExpiry,
      createdAt: new Date()
    });

    // Set session cookie
    // Always set cookie for cross-origin: SameSite=None, Secure=true, httpOnly, domain=localhost
    res.cookie('session_token', sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      domain: process.env.NODE_ENV === 'production' ? '.vercel.app' : 'localhost',
      maxAge: 2 * 60 * 60 * 1000, // 2 hours
      path: '/'
    });

    res.json({
      success: true,
      message: 'Login successful',
      user: (() => {
        const userObj = user.toJSON();
        console.log('Login response user:', userObj);
        return userObj;
      })()
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: error.message
    });
  }
};

/**
 * Logout user
 * @route POST /api/auth/logout
 * @access Private
 */
const logout = async (req, res) => {
  try {
    const sessionToken = req.cookies.session_token;

    if (sessionToken) {
      // Delete session from database
      await req.db.collection('sessions').deleteOne({ token: sessionToken });
    }

    // Clear cookie
    res.clearCookie('session_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      domain: process.env.NODE_ENV === 'production' ? '.vercel.app' : 'localhost',
      path: '/'
    });

    res.json({
      success: true,
      message: 'Logout successful'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed',
      error: error.message
    });
  }
};

/**
 * Get current user session
 * @route GET /api/auth/session
 * @access Private
 */
const getSession = async (req, res) => {
  try {
    const sessionToken = req.cookies.session_token;

    if (!sessionToken) {
      return res.json({
        success: true,
        user: null
      });
    }

    // Find session in database
    const session = await req.db.collection('sessions').findOne({
      token: sessionToken,
      expiresAt: { $gt: new Date() }
    });

    if (!session) {
      // Session expired or invalid
      res.clearCookie('session_token', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        domain: process.env.NODE_ENV === 'production' ? '.vercel.app' : 'localhost',
        path: '/'
      });

      return res.json({
        success: true,
        user: null
      });
    }

    // Get user details
    const user = await User.findById(session.userId);

    if (!user || !user.isActive) {
      // User not found or deactivated
      await req.db.collection('sessions').deleteOne({ token: sessionToken });
      res.clearCookie('session_token', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        domain: process.env.NODE_ENV === 'production' ? '.vercel.app' : 'localhost',
        path: '/'
      });

      return res.json({
        success: true,
        user: null
      });
    }

    res.json({
      success: true,
      user: (() => {
        const userObj = user.toJSON();
        console.log('Session response user:', userObj);
        return userObj;
      })()
    });
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get session',
      error: error.message
    });
  }
};

module.exports = {
  register,
  login,
  logout,
  getSession
};
