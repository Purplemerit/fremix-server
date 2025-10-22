// server/src/routes/bugReport.routes.js

const express = require('express');
const router = express.Router();
const bugReportController = require('../controllers/bugReport.controller');
const { authenticate, requireAdmin } = require('../middleware/auth.middleware');

// POST /api/bug-reports (public)
router.post('/bug-reports', bugReportController.createBugReport);

// GET /api/bug-reports (admin only)
router.get('/bug-reports', authenticate, requireAdmin, bugReportController.getAllBugReports);

// GET /api/bug-reports/:id (admin only)
router.get('/bug-reports/:id', authenticate, requireAdmin, bugReportController.getBugReportById);

module.exports = router;