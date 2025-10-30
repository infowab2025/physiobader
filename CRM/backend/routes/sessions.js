const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  getSessions,
  createSession,
  updateSession,
  getKineEarnings
} = require('../controllers/sessionController');

const router = express.Router();

// @route   GET /api/sessions
// @desc    Get sessions
// @access  Private
router.get('/', auth, getSessions);

// @route   GET /api/sessions/earnings
// @desc    Get kine earnings
// @access  Private (Kine only)
router.get('/earnings', auth, authorize('kine'), getKineEarnings);

// @route   POST /api/sessions
// @desc    Create session
// @access  Private (Kine only)
router.post('/', [
  auth,
  authorize('kine'),
  body('appointment').isMongoId().withMessage('Valid appointment ID is required'),
  body('attendance').isIn(['present', 'absent', 'late']).withMessage('Valid attendance status is required'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid start time format required'),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time format required')
], createSession);

// @route   PUT /api/sessions/:id
// @desc    Update session
// @access  Private (Kine only)
router.put('/:id', [
  auth,
  authorize('kine'),
  body('attendance').optional().isIn(['present', 'absent', 'late']).withMessage('Valid attendance status required'),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid end time format required')
], updateSession);

module.exports = router;