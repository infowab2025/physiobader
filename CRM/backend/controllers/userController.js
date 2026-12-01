const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const TemporaryAssignment = require('../models/TemporaryAssignment');
const { normalizePhoneNumber } = require('../utils/phone');

const USER_SORTABLE_FIELDS = ['firstName', 'lastName', 'email', 'role', 'isActive', 'createdAt', 'updatedAt', 'patientNumber'];

// @desc    Get all users
// @route   GET /api/users
// @access  Private (Admin only)
const getUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 10, sort = 'createdAt', order = 'desc' } = req.query;
    const filter = {};
    
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const sortField = USER_SORTABLE_FIELDS.includes(sort) ? sort : 'createdAt';
    const sortDirection = String(order).toLowerCase() === 'asc' ? 1 : -1;

    const users = await User.find(filter)
      .select('-password')
      .populate('assignedKine', 'firstName lastName')
      .populate('preferredServices', 'name category')
      .sort({ [sortField]: sortDirection })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    console.log('Users with populated Kines:', users);

    const total = await User.countDocuments(filter);

    res.json({
      users,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private
const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password')
      .populate('assignedKine', 'firstName lastName')
      .populate('preferredServices', 'name category');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private
const updateUser = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const isSelfUpdate = req.user._id.toString() === req.params.id;
    if (req.user.role !== 'admin' && !isSelfUpdate) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const {
      nombreDeSeance,
      pathologies,
      assignedKine,
      phone,
      preferredServices,
      birthDate,
      currentPassword,
      newPassword,
      ...otherFields
    } = req.body;

    const directFields = ['firstName', 'lastName', 'email', 'specialization', 'medicalHistory', 'gender', 'address', 'city', 'country'];
    directFields.forEach((field) => {
      if (otherFields[field] !== undefined) {
        user[field] = otherFields[field];
      }
    });

    if (otherFields.emergencyContact !== undefined) {
      user.emergencyContact = otherFields.emergencyContact;
    }

    if (otherFields.commissionRate !== undefined) {
      const parsedCommission = Number(otherFields.commissionRate);
      if (Number.isFinite(parsedCommission)) {
        user.commissionRate = parsedCommission;
      }
    }

    if (otherFields.isAvailable !== undefined) {
      user.isAvailable = Boolean(otherFields.isAvailable);
    }

    if (phone !== undefined) {
      const normalisedPhone = normalizePhoneNumber(phone);
      user.phone = normalisedPhone || null;
    }

    if (nombreDeSeance !== undefined) {
      user.nombreDeSeance = Number(nombreDeSeance);
    }

    if (pathologies !== undefined) {
      user.pathologies = pathologies;
    }

    if (assignedKine !== undefined) {
      user.assignedKine = assignedKine;
    }

    if (birthDate !== undefined) {
      user.birthDate = birthDate ? new Date(birthDate) : null;
    }

    if (preferredServices !== undefined) {
      const servicesArray = (Array.isArray(preferredServices)
        ? preferredServices
        : typeof preferredServices === 'string'
          ? [preferredServices]
          : [])
        .filter((id) => typeof id === 'string' && id.trim() !== '');
      user.preferredServices = servicesArray;
    }

    if (newPassword) {
      if (typeof newPassword !== 'string' || newPassword.length < 8) {
        return res.status(400).json({ message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' });
      }

      if (!req.user || (req.user.role !== 'admin' && !isSelfUpdate)) {
        return res.status(403).json({ message: 'Non autorisé à modifier ce mot de passe.' });
      }

      if (req.user.role !== 'admin') {
        if (!currentPassword) {
          return res.status(400).json({ message: 'Le mot de passe actuel est requis.' });
        }
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
          return res.status(400).json({ message: 'Mot de passe actuel incorrect.' });
        }
      }

      const salt = await bcrypt.genSalt(12);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    const savedUser = await user.save();
    const sanitizedUser = savedUser.toObject();
    delete sanitizedUser.password;

    return res.json({
      message: 'User updated successfully',
      user: sanitizedUser,
    });
  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private (Admin only)
const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get kines
// @route   GET /api/users/role/kines
// @access  Private
const getKines = async (req, res) => {
  try {
    const kines = await User.find({ 
      role: 'kine', 
      isActive: true 
    }).select('firstName lastName specialization commissionRate');

    res.json({ success: true, data: kines });
  } catch (error) {
    console.error('Get kines error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get patients
// @route   GET /api/users/role/patient
// @access  Private
const getPatients = async (req, res) => {
  try {
    const patients = await User.find({
      role: 'patient',
      isActive: true
    })
      .populate('preferredServices', 'name category');

    res.json({ success: true, data: patients });
  } catch (error) {
    console.error('Get patients error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get patients assigned to the authenticated kine
// @route   GET /api/users/my-patients
// @access  Private (Kine only)
const getMyPatients = async (req, res) => {
  try {
    const [permanentPatients, temporaryAssignments] = await Promise.all([
      User.find({
        role: 'patient',
        assignedKine: req.user._id,
        isActive: true
      })
        .select('-password')
        .populate('assignedKine', 'firstName lastName')
        .populate('preferredServices', 'name category'),
      TemporaryAssignment.find({
        toKine: req.user._id,
        status: { $in: ['scheduled', 'active'] }
      })
        .populate({
          path: 'patient',
          match: { isActive: true },
          select: 'firstName lastName email phone birthDate address assignedKine preferredServices nombreDeSeance pathologies createdAt patientNumber isActive',
          populate: [
            { path: 'assignedKine', select: 'firstName lastName' },
            { path: 'preferredServices', select: 'name category' }
          ]
        })
        .populate('fromKine', 'firstName lastName email phone specialization')
    ]);

    const patientMap = new Map();

    permanentPatients.forEach((patientDoc) => {
      const patient = patientDoc.toObject();
      patientMap.set(String(patient._id), patient);
    });

    temporaryAssignments.forEach((assignment) => {
      if (!assignment.patient) {
        return;
      }
      const patientDoc = assignment.patient;
      const patient = typeof patientDoc.toObject === 'function' ? patientDoc.toObject() : patientDoc;
      const existing = patientMap.get(String(patient._id)) || patient;
      existing.temporaryAssignment = {
        _id: assignment._id,
        start: assignment.start,
        end: assignment.end,
        status: assignment.status,
        reason: assignment.reason,
        notes: assignment.notes,
        fromKine: assignment.fromKine
          ? typeof assignment.fromKine.toObject === 'function'
            ? assignment.fromKine.toObject()
            : assignment.fromKine
          : undefined,
      };
      patientMap.set(String(patient._id), existing);
    });

    const patients = Array.from(patientMap.values()).sort((a, b) => {
      const lastNameCompare = (a.lastName || '').localeCompare(b.lastName || '', 'fr', { sensitivity: 'base' });
      if (lastNameCompare !== 0) return lastNameCompare;
      return (a.firstName || '').localeCompare(b.firstName || '', 'fr', { sensitivity: 'base' });
    });

    res.json(patients);
  } catch (error) {
    console.error('Get my patients error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getKines,
  getPatients,
  getMyPatients
};
