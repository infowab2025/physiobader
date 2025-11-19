const { validationResult } = require('express-validator');
const Session = require('../models/Session');
const Appointment = require('../models/Appointment');
const User = require('../models/User');

// @desc    Get sessions
// @route   GET /api/sessions
// @access  Private
const getSessions = async (req, res) => {
  try {
    const { date, attendance, page = 1, limit = 10 } = req.query;
    const filter = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    } else if (req.user.role === 'kine') {
      filter.kine = req.user._id;
    }

    if (date) filter.date = { $gte: new Date(date), $lt: new Date(date + 'T23:59:59') };
    if (attendance) filter.attendance = attendance;

    const sessions = await Session.find(filter)
      .populate('patient', 'firstName lastName email')
      .populate('kine', 'firstName lastName specialization')
      .populate('service', 'name category price')
      .populate('appointment')
      .sort({ date: -1, startTime: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Session.countDocuments(filter);

    res.json({
      sessions,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get sessions error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create session
// @route   POST /api/sessions
// @access  Private (Kine only)
const createSession = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { appointment: appointmentId, attendance, startTime, endTime, notes, treatmentNotes, patientSatisfaction } = req.body;

    // Verify appointment exists and belongs to this kine
    const appointment = await Appointment.findById(appointmentId)
      .populate('service');
    
    if (!appointment) {
      return res.status(400).json({ message: 'Appointment not found' });
    }

    if (appointment.kine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Check if session already exists
    const existingSession = await Session.findOne({ appointment: appointmentId });
    if (existingSession) {
      return res.status(400).json({ message: 'Session already exists for this appointment' });
    }

    // Calculate kine commission
    const kine = await User.findById(req.user._id);
    const commissionRate = appointment.service.commissionRate || kine.commissionRate || 10;
    const kineCommission = (appointment.finalAmount * commissionRate) / 100;

    const session = new Session({
      appointment: appointmentId,
      patient: appointment.patient,
      kine: appointment.kine,
      service: appointment.service._id,
      date: appointment.date,
      startTime,
      endTime,
      attendance,
      notes,
      treatmentNotes,
      patientSatisfaction,
      kineCommission
    });

    await session.save();

    // Update appointment status
    appointment.status = attendance === 'present' ? 'completed' : 'no_show';
    await appointment.save();

    await session.populate([
      { path: 'patient', select: 'firstName lastName email' },
      { path: 'kine', select: 'firstName lastName specialization' },
      { path: 'service', select: 'name category price' },
      { path: 'appointment' }
    ]);

    res.status(201).json({
      message: 'Session created successfully',
      session
    });
  } catch (error) {
    console.error('Create session error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update session
// @route   PUT /api/sessions/:id
// @access  Private (Kine only)
const updateSession = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    if (session.kine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const updatedSession = await Session.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate([
      { path: 'patient', select: 'firstName lastName email' },
      { path: 'kine', select: 'firstName lastName specialization' },
      { path: 'service', select: 'name category price' },
      { path: 'appointment' }
    ]);

    res.json({
      message: 'Session updated successfully',
      session: updatedSession
    });
  } catch (error) {
    console.error('Update session error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get kine earnings
// @route   GET /api/sessions/earnings
// @access  Private (Kine only)
const getKineEarnings = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const matchFilter = { 
      kine: req.user._id,
      attendance: 'present'
    };

    if (startDate && endDate) {
      matchFilter.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const earnings = await Session.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          totalCommission: { $sum: '$kineCommission' },
          totalSessions: { $sum: 1 },
          averageCommission: { $avg: '$kineCommission' }
        }
      }
    ]);

    const sessionsByService = await Session.aggregate([
      { $match: matchFilter },
      {
        $lookup: {
          from: 'services',
          localField: 'service',
          foreignField: '_id',
          as: 'serviceInfo'
        }
      },
      { $unwind: '$serviceInfo' },
      {
        $group: {
          _id: '$serviceInfo.name',
          count: { $sum: 1 },
          totalCommission: { $sum: '$kineCommission' }
        }
      }
    ]);

    res.json({
      overview: earnings[0] || { totalCommission: 0, totalSessions: 0, averageCommission: 0 },
      byService: sessionsByService
    });
  } catch (error) {
    console.error('Get earnings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getSessions,
  createSession,
  updateSession,
  getKineEarnings
};