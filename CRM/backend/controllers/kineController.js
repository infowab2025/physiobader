const User = require('../models/User');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const { normalizePhoneNumber } = require('../utils/phone');

// @desc    Get all kines
// @route   GET /api/kines
// @access  Private (Admin)
const getKines = async (req, res) => {
  try {
    const kines = await User.find({ role: 'kine' }).select('-password');
    res.status(200).json({ success: true, count: kines.length, data: kines });
  } catch (error) {
    console.error('Get kines error:', error);
    res.status(500).json({ success: false, error: 'Server Error' });
  }
};

// @desc    Get single kine
// @route   GET /api/kines/:id
// @access  Private (Admin)
const getKine = async (req, res) => {
  try {
    const kine = await User.findOne({ _id: req.params.id, role: 'kine' }).select('-password');
    if (!kine) {
      return res.status(404).json({ success: false, error: 'Kine not found' });
    }
    res.status(200).json({ success: true, data: kine });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
};

// @desc    Create kine
// @route   POST /api/kines
// @access  Private (Admin)
const createKine = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { firstName, lastName, email, password, phone, specialization, commissionRate, isAvailable } = req.body;

  try {
    let kine = await User.findOne({ email });
    if (kine) {
      return res.status(400).json({ message: 'Kine with that email already exists' });
    }

    const normalisedPhone = normalizePhoneNumber(phone);

    kine = new User({
      firstName,
      lastName,
      email,
      password,
      role: 'kine',
      phone: normalisedPhone,
      specialization,
      commissionRate,
      isAvailable
    });

    await kine.save();
    res.status(201).json({ success: true, data: kine.toJSON() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Update kine
// @route   PUT /api/kines/:id
// @access  Private (Admin)
const updateKine = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const kine = await User.findOne({ _id: req.params.id, role: 'kine' });
    if (!kine) {
      return res.status(404).json({ success: false, error: 'Kine not found' });
    }

    console.log('req.body for updateKine:', req.body);

    // Update fields
    kine.firstName = req.body.firstName || kine.firstName;
    kine.lastName = req.body.lastName || kine.lastName;
    kine.email = req.body.email || kine.email;
    if (req.body.phone !== undefined) {
      const normalisedPhone = normalizePhoneNumber(req.body.phone);
      kine.phone = normalisedPhone || null;
    }
    kine.specialization = req.body.specialization || kine.specialization;
    kine.commissionRate = req.body.commissionRate !== undefined ? req.body.commissionRate : kine.commissionRate;
    kine.isAvailable = req.body.isAvailable !== undefined ? req.body.isAvailable : kine.isAvailable;

    if (req.body.password) {
      const salt = await bcrypt.genSalt(12);
      kine.password = await bcrypt.hash(req.body.password, salt);
    }
    
    console.log('Kine object before save:', kine);
    await kine.save();
    res.status(200).json({ success: true, data: kine.toJSON() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// @desc    Delete kine
// @route   DELETE /api/kines/:id
// @access  Private (Admin)
const deleteKine = async (req, res) => {
  try {
    const kine = await User.findOneAndDelete({ _id: req.params.id, role: 'kine' });
    if (!kine) {
      return res.status(404).json({ success: false, error: 'Kine not found' });
    }
    res.status(200).json({ success: true, message: 'Kine removed' });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
};

module.exports = {
  getKines,
  getKine,
  createKine,
  updateKine,
  deleteKine
};
