const Feedback = require('../models/Feedback.model');
const User = require('../models/User.model');

// POST /api/feedback - Authenticated users
exports.createFeedback = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
    }
    if (comment && comment.length > 2000) {
      return res.status(400).json({ message: 'Comment too long.' });
    }
    const user = req.user;
    const feedback = await Feedback.create({
      user: user.id || user._id,
      username: user.name,
      rating,
      comment,
    });
    res.status(201).json({ message: 'Feedback submitted.', feedbackId: feedback._id });
  } catch (err) {
    next(err);
  }
};

// GET /api/feedback - Admin only
exports.getAllFeedback = async (req, res, next) => {
  try {
    let { page = 1, limit = 20 } = req.query;
    page = parseInt(page, 10) || 1;
    limit = parseInt(limit, 10) || 20;
    if (limit > 100) limit = 100;
    const skip = (page - 1) * limit;

    const [feedbacks, total] = await Promise.all([
      Feedback.find({}, 'username rating').sort({ createdAt: -1 }).skip(skip).limit(limit),
      Feedback.countDocuments()
    ]);
    res.json({
      feedbacks,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/feedback/:id - Admin only
exports.getFeedbackById = async (req, res, next) => {
  try {
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found.' });
    }
    res.json(feedback);
  } catch (err) {
    next(err);
  }
};