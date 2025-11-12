const User = require('../models/User');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const { normalizePhoneNumber } = require('../utils/phone');
const KineUnavailability = require('../models/KineUnavailability');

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

// Helpers for unavailability management
const parseDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const ensureKineUser = async (kineId) => {
  if (!kineId) {
    return null;
  }
  const user = await User.findOne({ _id: kineId, role: 'kine' });
  return user;
};

// @desc    Create a kine unavailability slot
// @route   POST /api/kines/unavailability
// @access  Private (Kine/Admin)
const createKineUnavailability = async (req, res) => {
  try {
    const { start, end, reason, details, kineId } = req.body;

    const startDate = parseDate(start);
    const endDate = parseDate(end);

    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Dates de début et de fin invalides.' });
    }

    if (startDate >= endDate) {
      return res.status(400).json({ message: 'La date de fin doit être postérieure à la date de début.' });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: 'Le motif est requis.' });
    }

    const targetKineId = req.user.role === 'admin' ? (kineId || req.body.kine || req.user._id) : req.user._id;
    const kine = await ensureKineUser(targetKineId);
    if (!kine) {
      return res.status(404).json({ message: 'Kinésithérapeute introuvable.' });
    }

    // Prevent overlapping entries for the same kine
    const overlap = await KineUnavailability.findOne({
      kine: targetKineId,
      $or: [
        {
          start: { $lt: endDate },
          end: { $gt: startDate }
        }
      ]
    });

    if (overlap) {
      return res.status(409).json({ message: 'Une indisponibilité est déjà planifiée sur ce créneau.' });
    }

    const slot = await KineUnavailability.create({
      kine: targetKineId,
      start: startDate,
      end: endDate,
      reason: reason.trim(),
      details: details?.trim() || undefined,
      createdBy: req.user._id
    });

    res.status(201).json({ success: true, data: slot });
  } catch (error) {
    console.error('Create unavailability error:', error);
    res.status(500).json({ message: 'Erreur serveur lors de la création de l\'indisponibilité.' });
  }
};

// @desc    Get kine unavailability slots
// @route   GET /api/kines/unavailability
// @access  Private (Kine/Admin)
const getKineUnavailability = async (req, res) => {
  try {
    const { start, end, kineId } = req.query;
    const startDate = parseDate(start);
    const endDate = parseDate(end);

    const targetKineId = req.user.role === 'admin' ? (kineId || req.user._id) : req.user._id;
    const kine = await ensureKineUser(targetKineId);
    if (!kine) {
      return res.status(404).json({ message: 'Kinésithérapeute introuvable.' });
    }

    const query = { kine: targetKineId };
    if (startDate || endDate) {
      query.$and = [];
      if (startDate) {
        query.$and.push({ end: { $gte: startDate } });
      }
      if (endDate) {
        query.$and.push({ start: { $lte: endDate } });
      }
      if (!query.$and.length) {
        delete query.$and;
      }
    }

    const slots = await KineUnavailability.find(query).sort({ start: 1 });
    res.status(200).json({ success: true, data: slots });
  } catch (error) {
    console.error('Get unavailability error:', error);
    res.status(500).json({ message: 'Erreur serveur lors de la récupération des indisponibilités.' });
  }
};

// @desc    Delete a kine unavailability slot
// @route   DELETE /api/kines/unavailability/:id
// @access  Private (Kine/Admin)
const deleteKineUnavailability = async (req, res) => {
  try {
    const slot = await KineUnavailability.findById(req.params.id);
    if (!slot) {
      return res.status(404).json({ message: 'Indisponibilité introuvable.' });
    }

    const isOwner = String(slot.kine) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: 'Vous ne pouvez pas supprimer cette indisponibilité.' });
    }

    await slot.deleteOne();
    res.status(200).json({ success: true, message: 'Indisponibilité supprimée.' });
  } catch (error) {
    console.error('Delete unavailability error:', error);
    res.status(500).json({ message: 'Erreur serveur lors de la suppression.' });
  }
};

module.exports = {
  getKines,
  getKine,
  createKine,
  updateKine,
  deleteKine,
  createKineUnavailability,
  getKineUnavailability,
  deleteKineUnavailability
};
