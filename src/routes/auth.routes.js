const express = require('express');
const router = express.Router();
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

module.exports = router;
