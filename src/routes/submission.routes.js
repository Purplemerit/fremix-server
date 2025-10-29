// Routes for component submission queue management

const express = require('express');
const router = express.Router();
const ComponentSubmission = require('../models/ComponentSubmission.model');
const Component = require('../models/Component.model');
const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');

// Submit a new component for review
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      title,
      componentType,
      technology,
      htmlCode,
      cssCode,
      tailwindCode,
      creatorStatus
    } = req.body;

    // Validation
    if (!title || !componentType || !technology || !creatorStatus) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: title, componentType, technology, creatorStatus'
      });
    }

    // Validate creator status
    if (!['original', 'found', 'modified'].includes(creatorStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid creator status'
      });
    }

    // Validate technology
    if (!['css', 'tailwind'].includes(technology)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid technology. Must be either css or tailwind'
      });
    }

    // Validate that appropriate code is provided
    if (technology === 'css' && (!htmlCode || !cssCode)) {
      return res.status(400).json({
        success: false,
        message: 'HTML and CSS code are required for CSS technology'
      });
    }

    if (technology === 'tailwind' && !tailwindCode) {
      return res.status(400).json({
        success: false,
        message: 'Tailwind code is required for Tailwind technology'
      });
    }

    // Create submission
    const submission = await ComponentSubmission.create({
      title,
      componentType,
      technology,
      htmlCode: htmlCode || '',
      cssCode: cssCode || '',
      tailwindCode: tailwindCode || '',
      createdBy: req.user.id,
      creatorStatus,
      status: 'pending'
    });

    // Populate user details
    await submission.populate('createdBy', 'name email avatar');

    res.status(201).json({
      success: true,
      message: 'Component submitted for review successfully',
      data: submission
    });
  } catch (err) {
    console.error('Submission error:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to submit component',
      error: err.message
    });
  }
});

// Get all submissions (admin only)
router.get('/all', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;

    const filter = {};
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      filter.status = status;
    }

    const submissions = await ComponentSubmission.find(filter)
      .populate('createdBy', 'name email avatar')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: submissions.length,
      data: submissions
    });
  } catch (err) {
    console.error('Error fetching submissions:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch submissions',
      error: err.message
    });
  }
});

// Get pending submissions (admin only)
router.get('/pending', requireAuth, requireAdmin, async (req, res) => {
  try {
    const submissions = await ComponentSubmission.find({ status: 'pending' })
      .populate('createdBy', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: submissions.length,
      data: submissions
    });
  } catch (err) {
    console.error('Error fetching pending submissions:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending submissions',
      error: err.message
    });
  }
});

// Get user's own submissions
router.get('/my-submissions', requireAuth, async (req, res) => {
  try {
    const submissions = await ComponentSubmission.find({ createdBy: req.user.id })
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: submissions.length,
      data: submissions
    });
  } catch (err) {
    console.error('Error fetching user submissions:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch your submissions',
      error: err.message
    });
  }
});

// Get single submission by ID
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const submission = await ComponentSubmission.findById(req.params.id)
      .populate('createdBy', 'name email avatar')
      .populate('reviewedBy', 'name email');

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found'
      });
    }

    // Check if user is admin or the creator
    if (req.user.role !== 'admin' && submission.createdBy._id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: submission
    });
  } catch (err) {
    console.error('Error fetching submission:', err);
    res.status(400).json({
      success: false,
      message: 'Failed to fetch submission',
      error: err.message
    });
  }
});

// Approve submission (admin only)
router.post('/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { reviewNotes, publishOption } = req.body;

    const submission = await ComponentSubmission.findById(req.params.id)
      .populate('createdBy', 'name email avatar');

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found'
      });
    }

    if (submission.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Submission has already been reviewed'
      });
    }

    // Validate publishOption
    const validSections = ['component', 'community'];
    const section = validSections.includes(publishOption) ? publishOption : 'component';

    // Create the component in the main collection
    const component = await Component.create({
      title: submission.title,
      type: submission.componentType,
      language: submission.technology,
      code: submission.technology === 'css'
        ? submission.htmlCode
        : submission.tailwindCode,
      htmlCode: submission.htmlCode,
      cssCode: submission.cssCode,
      tailwindCode: submission.tailwindCode,
      createdBy: submission.createdBy._id,
      creatorStatus: submission.creatorStatus,
      comments: [],
      likedBy: [],
      publishSection: section
    });

    // Update submission status
  submission.status = 'approved';
  submission.reviewedBy = req.user.id;
  submission.reviewedAt = new Date();
  submission.reviewNotes = reviewNotes || '';
  submission.approvedComponentId = component._id;
  submission.publishOption = section;
  await submission.save();

    // Populate the component with creator info
    await component.populate('createdBy', 'name email avatar');

    res.json({
      success: true,
      message: 'Submission approved successfully',
      data: {
        submission,
        component
      }
    });
  } catch (err) {
    console.error('Error approving submission:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to approve submission',
      error: err.message
    });
  }
});

// Reject submission (admin only)
router.post('/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { reviewNotes } = req.body;

    const submission = await ComponentSubmission.findById(req.params.id);

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found'
      });
    }

    if (submission.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Submission has already been reviewed'
      });
    }

    submission.status = 'rejected';
    submission.reviewedBy = req.user.id;
    submission.reviewedAt = new Date();
    submission.reviewNotes = reviewNotes || '';
    await submission.save();

    await submission.populate('createdBy', 'name email avatar');
    await submission.populate('reviewedBy', 'name email');

    res.json({
      success: true,
      message: 'Submission rejected',
      data: submission
    });
  } catch (err) {
    console.error('Error rejecting submission:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to reject submission',
      error: err.message
    });
  }
});

module.exports = router;
