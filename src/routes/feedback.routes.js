const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedback.controller');
const { authenticate, requireAdmin } = require('../middleware/auth.middleware');

// POST /api/feedback - Authenticated users
router.post('/', authenticate, feedbackController.createFeedback);

// GET /api/feedback - Admin only
router.get('/', authenticate, requireAdmin, feedbackController.getAllFeedback);

// GET /api/feedback/:id - Admin only
router.get('/:id', authenticate, requireAdmin, feedbackController.getFeedbackById);

module.exports = router;