const { validationResult } = require('express-validator');
const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Appointment = require('../models/Appointment');
const Invoice = require('../models/Invoice');
const User = require('../models/User');

// @desc    Get payments
// @route   GET /api/payments
// @access  Private
const getPayments = async (req, res) => {
  try {
    const { status, method, page = 1, limit = 10, startDate, endDate, search } = req.query;
    const filter = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    }

    if (status) filter.status = status;
    if (method) filter.method = method;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = new Date(`${startDate}T00:00:00.000`);
      }
      if (endDate) {
        filter.createdAt.$lte = new Date(`${endDate}T23:59:59.999`);
      }
    }

    if (search) {
      const searchRegex = { $regex: search, $options: 'i' };
      const matchingPatients = await User.find({
        $or: [{ firstName: searchRegex }, { lastName: searchRegex }, { email: searchRegex }]
      }).limit(500);

      const orConditions = [
        { receiptNumber: searchRegex },
        { transactionId: searchRegex },
        { notes: searchRegex }
      ];
      if (matchingPatients.length > 0) {
        orConditions.push({ patient: { $in: matchingPatients.map((patient) => patient._id) } });
      }
      filter.$or = orConditions;
    }

    const payments = await Payment.find(filter)
      .populate('appointment')
      .populate('patient', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Payment.countDocuments(filter);

    res.json({
      payments,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get payments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create payment
// @route   POST /api/payments
// @access  Private
const createPayment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      appointment: appointmentId,
      patient: patientIdBody,
      kine: kineIdBody,
      amount,
      method,
      transactionId,
      notes,
      status = 'completed',
      invoice: invoiceId
    } = req.body;

    let patientToAssociate = patientIdBody;
    let kineToAssociate = kineIdBody;
    let appointmentToUpdate = null;
    let invoiceToAssociate = null;

    if (appointmentId) {
      // Verify appointment exists
      const appointment = await Appointment.findById(appointmentId);
      if (!appointment) {
        return res.status(400).json({ message: 'Appointment not found' });
      }
      appointmentToUpdate = appointment;
      patientToAssociate = appointment.patient;
      kineToAssociate = appointment.kine; // Assuming appointment has a kine field

      // Check if payment already exists for this appointment
      const existingPayment = await Payment.findOne({ appointment: appointmentId });
      if (existingPayment) {
        return res.status(400).json({ message: 'Payment already exists for this appointment' });
      }
    } else if (!patientToAssociate) {
      // This case should ideally be caught by validation, but as a fallback
      return res.status(400).json({ message: 'Patient ID is required if appointment is not provided' });
    }

    if (invoiceId) {
      invoiceToAssociate = await mongoose.model('Invoice').findById(invoiceId);
      if (!invoiceToAssociate) {
        return res.status(404).json({ message: 'Invoice not found' });
      }
      patientToAssociate = invoiceToAssociate.patient;
      kineToAssociate = invoiceToAssociate.kine;
      if (!transactionId && invoiceToAssociate.paymentMethod !== 'cash') {
        // optional but nice to enforce? skip
      }
    }

    const payment = new Payment({
      appointment: appointmentId,
      patient: patientToAssociate,
      kine: kineToAssociate,
      amount,
      method,
      transactionId,
      notes,
      status,
      invoice: invoiceToAssociate?._id,
      receiptNumber: `REC-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`
    });

    await payment.save();

    if (appointmentToUpdate) {
      // Update appointment payment status
      appointmentToUpdate.isPaid = true;
      appointmentToUpdate.paymentMethod = method;
      await appointmentToUpdate.save();
    }

    if (invoiceToAssociate) {
      invoiceToAssociate.status = status === 'completed' ? 'paid' : invoiceToAssociate.status;
      invoiceToAssociate.payment = payment._id;
      await invoiceToAssociate.save();
    }

    await payment.populate([
      { path: 'appointment' },
      { path: 'patient', select: 'firstName lastName email' },
      { path: 'kine', select: 'firstName lastName email' },
      { path: 'invoice' }
    ]);

    res.status(201).json({
      message: 'Payment created successfully',
      payment
    });
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update payment status
// @route   PUT /api/payments/:id
// @access  Private (Admin only)
const updatePaymentStatus = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    ).populate([
      { path: 'appointment' },
      { path: 'patient', select: 'firstName lastName email' },
      { path: 'invoice' }
    ]);

    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }

    if (payment.invoice && req.body.status === 'completed') {
      await Invoice.findByIdAndUpdate(payment.invoice, { status: 'paid', payment: payment._id });
    }

    res.json({
      message: 'Payment updated successfully',
      payment
    });
  } catch (error) {
    console.error('Update payment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get payment statistics
// @route   GET /api/payments/stats
// @access  Private (Admin only)
const getPaymentStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const matchFilter = { status: 'completed' };

    if (startDate && endDate) {
      matchFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const stats = await Payment.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: null,
          totalAmount: { $sum: '$amount' },
          totalPayments: { $sum: 1 },
          averageAmount: { $avg: '$amount' },
          paymentMethods: {
            $push: '$method'
          }
        }
      }
    ]);

    const methodStats = await Payment.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$method',
          count: { $sum: 1 },
          total: { $sum: '$amount' }
        }
      }
    ]);

    res.json({
      overview: stats[0] || { totalAmount: 0, totalPayments: 0, averageAmount: 0 },
      byMethod: methodStats
    });
  } catch (error) {
    console.error('Get payment stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all payments for a specific patient
// @route   GET /api/payments/patient/:patientId
// @access  Private (Kine/Admin)
const getPatientPayments = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Verify patient exists and get assigned kine
    const patient = await User.findById(patientId);
    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Authorization: patient may view own payments, kine only assigned patients, admin all
    if (req.user.role === 'patient' && req.user._id.toString() !== patientId) {
      return res.status(403).json({ message: 'Accès refusé : vous ne pouvez consulter que vos paiements' });
    }

    if (req.user.role === 'kine' && patient.assignedKine && patient.assignedKine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: Not assigned to this patient' });
    }

    const payments = await Payment.find({ patient: patientId })
      .populate('appointment', 'date time service')
      .populate('patient', 'firstName lastName')
      .sort({ createdAt: -1 });

    res.json(payments);
  } catch (error) {
    console.error('Get patient payments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getPayments,
  createPayment,
  updatePaymentStatus,
  getPaymentStats,
  getPatientPayments
};
