const { validationResult } = require('express-validator');
const User = require('../models/User');
const { normalizePhoneNumber } = require('../utils/phone');

// @desc    Get all users
// @route   GET /api/users
// @access  Private (Admin only)
const getUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 10 } = req.query;
    const filter = {};
    
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(filter)
      .select('-password')
      .populate('assignedKine', 'firstName lastName')
      .populate('preferredServices', 'name category')
      .sort({ createdAt: -1 })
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

    // Check permissions
    if (req.user.role !== 'admin' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { nombreDeSeance, pathologies, assignedKine, phone, preferredServices, ...otherFields } = req.body;
    const updateFields = { ...otherFields };

    if (phone !== undefined) {
      const normalisedPhone = normalizePhoneNumber(phone);
      updateFields.phone = normalisedPhone || null;
    }

    if (nombreDeSeance !== undefined) {
      updateFields.nombreDeSeance = Number(nombreDeSeance);
    }

    if (pathologies !== undefined) {
      updateFields.pathologies = pathologies; 
    }

    if (assignedKine !== undefined) {
      updateFields.assignedKine = assignedKine; 
    }

    if (req.body.birthDate !== undefined) {
      updateFields.birthDate = req.body.birthDate ? new Date(req.body.birthDate) : null;
    }

    if (preferredServices !== undefined) {
      const servicesArray = (Array.isArray(preferredServices)
        ? preferredServices
        : typeof preferredServices === 'string'
          ? [preferredServices]
          : [])
        .filter((id) => typeof id === 'string' && id.trim() !== '');
      updateFields.preferredServices = servicesArray;
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: updateFields },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'User updated successfully',
      user
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ message: 'Server error' });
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
    const patients = await User.find({
      role: 'patient',
      assignedKine: req.user._id,
      isActive: true
    })
    .select('-password')
    .populate('assignedKine', 'firstName lastName')
    .populate('preferredServices', 'name category')
    .sort({ lastName: 1, firstName: 1 });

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
