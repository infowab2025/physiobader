const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const { normalizePhoneNumber } = require('../utils/phone');

// Generate JWT token
const generateToken = (userId) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    console.log('📝 Registration attempt:', req.body.email, req.body.role);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { firstName, lastName, email, password, role, phone, specialization, commissionRate, preferredServices } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log('❌ User already exists:', email);
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Create user
    const userData = {
      firstName,
      lastName,
      email,
      password,
      demoPassword: password,
      role,
      phone: normalizePhoneNumber(phone)
    };

    // Add role-specific fields
    if (role === 'kine') {
      userData.specialization = specialization;
      userData.commissionRate = commissionRate || 10;
    } else if (role === 'patient') {
      userData.nombreDeSeance = Number(req.body.nombreDeSeance ?? 0);
      userData.pathologies = Array.isArray(req.body.pathologies) ? req.body.pathologies : [];
      userData.assignedKine = req.body.assignedKine || null;
      if (req.body.birthDate === null || req.body.birthDate === '') {
        userData.birthDate = undefined;
      }
      if (preferredServices !== undefined) {
        const servicesArray = (Array.isArray(preferredServices)
          ? preferredServices
          : typeof preferredServices === 'string'
            ? [preferredServices]
            : [])
          .filter((id) => typeof id === 'string' && id.trim() !== '');
        userData.preferredServices = servicesArray;
      }
    }

    const user = new User(userData);
    await user.save();
    
    console.log('✅ User created successfully:', user.email);

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('❌ Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    console.log('🔐 Login attempt:', req.body.email);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      console.log('❌ User not found:', email);
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      console.log('❌ Invalid password for:', email);
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check if user is active
    if (!user.isActive) {
      console.log('❌ Account deactivated:', email);
      return res.status(400).json({ message: 'Account is deactivated' });
    }

    // Generate token
    const token = generateToken(user._id);
    
    console.log('✅ Login successful:', user.email, user.role);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    console.log('👤 Get current user:', req.user.email);
    res.json({ user: req.user });
  } catch (error) {
    console.error('❌ Get user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
const logout = (req, res) => {
  console.log('👋 Logout:', req.user.email);
  res.json({ message: 'Logout successful' });
};

// @desc    Quick-login accounts for the login page (kinés)
// @route   GET /api/auth/demo-accounts
// @access  Public
const getDemoAccounts = async (req, res) => {
  try {
    const users = await User.find({ role: 'kine', isActive: true })
      .select('firstName lastName email demoPassword')
      .sort({ firstName: 1, lastName: 1 });

    res.json({
      accounts: users
        .filter((u) => !!u.demoPassword)
        .map((u) => ({
          firstName: u.firstName,
          lastName: u.lastName,
          email: u.email,
          password: u.demoPassword
        }))
    });
  } catch (error) {
    console.error('❌ Demo accounts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  register,
  login,
  getMe,
  logout,
  getDemoAccounts
};
