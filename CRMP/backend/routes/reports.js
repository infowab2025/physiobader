const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const {
  getDashboardStats,
  getRevenueReport,
  getServiceReport,
  getKineReport
} = require('../controllers/reportController');

const router = express.Router();

// @route   GET /api/reports/dashboard
// @desc    Get dashboard statistics
// @access  Private
router.get('/dashboard', auth, getDashboardStats);

// @route   GET /api/reports/revenue
// @desc    Get revenue report
// @access  Private (Admin only)
router.get('/revenue', auth, authorize('admin'), getRevenueReport);

// @route   GET /api/reports/services
// @desc    Get service performance report
// @access  Private (Admin only)
router.get('/services', auth, authorize('admin'), getServiceReport);

// @route   GET /api/reports/kines
// @desc    Get kine performance report
// @access  Private (Admin only)
router.get('/kines', auth, authorize('admin'), getKineReport);

module.exports = router;