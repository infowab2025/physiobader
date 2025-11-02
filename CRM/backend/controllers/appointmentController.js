const { validationResult } = require('express-validator');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const Service = require('../models/Service');

// @desc    Get appointments
// @route   GET /api/appointments
// @access  Private
const getAppointments = async (req, res) => {
  try {
    const { startDate, endDate, status, isPaid, page = 1, limit = 1000 } = req.query; // Increased default limit
    const filter = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    } else if (req.user.role === 'kine') {
      filter.kine = req.user._id;
    }

    // Date range filtering
    if (startDate && endDate) {
      filter.date = { 
        $gte: new Date(startDate), 
        $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) // Include whole end day
      };
    }

    if (status) filter.status = status;
    if (isPaid !== undefined) filter.isPaid = isPaid === 'true';

    const appointments = await Appointment.find(filter)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName specialization')
      .populate('service', 'name category price duration')
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Appointment.countDocuments(filter);

    res.json({
      appointments,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get appointments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create appointment
// @route   POST /api/appointments
// @access  Private
const createAppointment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patient, kine, service, date, time, notes, discount = 0 } = req.body;

    // Verify entities exist
    const [patientDoc, kineDoc, serviceDoc] = await Promise.all([
      User.findById(patient),
      User.findById(kine),
      Service.findById(service)
    ]);

    if (!patientDoc || patientDoc.role !== 'patient') {
      return res.status(400).json({ message: 'Invalid patient' });
    }
    if (!kineDoc || kineDoc.role !== 'kine') {
      return res.status(400).json({ message: 'Invalid kinesiotherapist' });
    }
    if (!serviceDoc) {
      return res.status(400).json({ message: 'Invalid service' });
    }

    // Check for conflicts
    const conflictingAppointment = await Appointment.findOne({
      kine,
      date: new Date(date),
      time,
      status: { $ne: 'cancelled' }
    });

    if (conflictingAppointment) {
      return res.status(400).json({ message: 'Time slot already booked' });
    }

    const appointment = new Appointment({
      patient,
      kine,
      service,
      date: new Date(date),
      time,
      notes,
      amount: serviceDoc.price,
      discount,
      finalAmount: serviceDoc.price * (1 - discount / 100)
    });

    await appointment.save();
    await appointment.populate([
      { path: 'patient', select: 'firstName lastName email phone' },
      { path: 'kine', select: 'firstName lastName specialization' },
      { path: 'service', select: 'name category price duration' }
    ]);

    res.status(201).json({
      message: 'Appointment created successfully',
      appointment
    });
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update appointment
// @route   PUT /api/appointments/:id
// @access  Private
const updateAppointment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Check permissions
    if (req.user.role === 'patient' && appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'kine' && appointment.kine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // If discount is being updated, recalculate final amount
    if (req.body.discount !== undefined) {
      req.body.finalAmount = appointment.amount * (1 - req.body.discount / 100);
    }

    const updatedAppointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate([
      { path: 'patient', select: 'firstName lastName email phone' },
      { path: 'kine', select: 'firstName lastName specialization' },
      { path: 'service', select: 'name category price duration' }
    ]);

    res.json({
      message: 'Appointment updated successfully',
      appointment: updatedAppointment
    });
  } catch (error) {
    console.error('Update appointment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete appointment
// @route   DELETE /api/appointments/:id
// @access  Private
const deleteAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Check permissions
    if (req.user.role === 'patient' && appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'kine' && appointment.kine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role !== 'admin' && req.user.role !== 'patient' && req.user.role !== 'kine') {
      return res.status(403).json({ message: 'Access denied' });
    }

    await Appointment.findByIdAndDelete(req.params.id);
    res.json({ message: 'Appointment deleted successfully' });
  } catch (error) {
    console.error('Delete appointment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName specialization')
      .populate('service', 'name category price duration');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Optional: Role-based access check
    if (req.user.role === 'patient' && appointment.patient._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'kine' && appointment.kine._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(appointment);
  } catch (error) {
    console.error('Get appointment by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getAppointments,
  createAppointment,
  getAppointmentById,
  updateAppointment,
  deleteAppointment
};