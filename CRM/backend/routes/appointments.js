const express = require('express');
const { body } = require('express-validator');
const { auth } = require('../middleware/auth');
const {
  getAppointments,
  createAppointment,
  getAppointmentById,
  updateAppointment,
  deleteAppointment,
  sendAppointmentNotification
} = require('../controllers/appointmentController');

const router = express.Router();

// @route   GET /api/appointments
// @desc    Get appointments
// @access  Private
router.get('/', auth, getAppointments);

// @route   POST /api/appointments/:id/notify
// @desc    Send WhatsApp notification for an appointment
// @access  Private
router.post('/:id/notify', auth, sendAppointmentNotification);

// @route   GET /api/appointments/:id
// @desc    Get appointment by ID
// @access  Private
router.get('/:id', auth, getAppointmentById);

// @route   POST /api/appointments
// @desc    Create appointment
// @access  Private
router.post('/', [
  auth,
  body('patient').custom((_, { req }) => {
    const id = req.body.patient || req.body.patientId;
    if (!id) {
      throw new Error('Valid patient ID is required');
    }
    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      throw new Error('Valid patient ID is required');
    }
    req.body.patient = id;
    return true;
  }),
  body('kine').custom((_, { req }) => {
    const id = req.body.kine || req.body.kineId;
    if (!id) {
      throw new Error('Valid kine ID is required');
    }
    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      throw new Error('Valid kine ID is required');
    }
    req.body.kine = id;
    return true;
  }),
  body('service').custom((_, { req }) => {
    const id = req.body.service || req.body.serviceId;
    if (!id) {
      throw new Error('Valid service ID is required');
    }
    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      throw new Error('Valid service ID is required');
    }
    req.body.service = id;
    return true;
  }),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('time').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time format required (HH:MM)'),
  body('discount').optional().isNumeric().isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100')
], createAppointment);

// @route   PUT /api/appointments/:id
// @desc    Update appointment
// @access  Private
router.put('/:id', [
  auth,
  body('date').optional().isISO8601().withMessage('Valid date is required'),
  body('time').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time format required'),
  body('status').optional().isIn(['scheduled', 'completed', 'cancelled', 'no_show']).withMessage('Valid status required'),
  body('discount').optional().isNumeric().isFloat({ min: 0, max: 100 }).withMessage('Discount must be between 0 and 100')
], updateAppointment);

// @route   DELETE /api/appointments/:id
// @desc    Delete appointment
// @access  Private
router.delete('/:id', auth, deleteAppointment);

module.exports = router;
