const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  getPayments,
  createPayment,
  updatePaymentStatus,
  getPaymentStats,
  getPatientPayments
} = require('../controllers/paymentController');

const router = express.Router();

// @route   GET /api/payments
// @desc    Get payments
// @access  Private
router.get('/', auth, getPayments);

// @route   GET /api/payments/stats
// @desc    Get payment statistics
// @access  Private (Admin only)
router.get('/stats', auth, authorize('admin'), getPaymentStats);

// @route   GET /api/payments/patient/:patientId
// @desc    Get all payments for a specific patient
// @access  Private (Kine/Admin)
router.get('/patient/:patientId', auth, authorize('kine', 'admin', 'patient'), getPatientPayments);

// @route   POST /api/payments
// @desc    Create payment
// @access  Private
router.post('/', [
  auth,
  body('appointment').optional().isMongoId().withMessage('Valid appointment ID is required if provided'),
  body('patient').if(body('appointment').not().exists()).isMongoId().withMessage('Valid patient ID is required if appointment is not provided'),
  body('kine').optional().isMongoId().withMessage('Valid kine ID is required if provided'),
  body('amount').isNumeric().isFloat({ min: 0 }).withMessage('Valid amount is required'),
  body('method').isIn(['cash', 'card', 'transfer', 'check']).withMessage('Valid payment method is required'),
  body('status').optional().isIn(['pending', 'completed', 'failed', 'refunded']).withMessage('Valid status is required'),
  body('invoice').optional().isMongoId().withMessage('Valid invoice ID is required if provided')
], createPayment);

// @route   PUT /api/payments/:id
// @desc    Update payment status
// @access  Private (Admin only)
router.put('/:id', [
  auth,
  authorize('admin'),
  body('status').isIn(['pending', 'completed', 'failed', 'refunded']).withMessage('Valid status is required')
], updatePaymentStatus);

module.exports = router;
