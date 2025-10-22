// server/src/controllers/bugReport.controller.js

const BugReport = require('../models/BugReport.model');

/**
 * POST /api/bug-reports
 * Public: Create a new bug report
 */
exports.createBugReport = async (req, res, next) => {
  try {
    const { title, description, username } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required.' });
    }

    const bugReport = new BugReport({
      title,
      description,
      username: username || null,
      user: req.user ? req.user._id : null,
    });

    await bugReport.save();
    res.status(201).json({ message: 'Bug report submitted successfully.' });
  } catch (err) {
    next(err);
  }
};



/**
 * GET /api/bug-reports
 * Admin only: Get all bug reports
 */
exports.getAllBugReports = async (req, res, next) => {
  try {
    const bugReports = await BugReport.find().sort({ createdAt: -1 });
    res.json(bugReports);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/bug-reports/:id
 * Admin only: Get a single bug report by ID
 */
exports.getBugReportById = async (req, res, next) => {
  try {
    const bugReport = await BugReport.findById(req.params.id);
    if (!bugReport) {
      return res.status(404).json({ message: 'Bug report not found.' });
    }
    res.json(bugReport);
  } catch (err) {
    next(err);
  }
};