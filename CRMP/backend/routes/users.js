const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getKines,
  getPatients,
  getMyPatients
} = require('../controllers/userController');

const router = express.Router();

// @route   GET /api/users
// @desc    Get all users
// @access  Private (Admin only)
router.get('/', auth, authorize('admin'), getUsers);

// @route   GET /api/users/role/kines
// @desc    Get kines
// @access  Private
router.get('/role/kines', auth, getKines);

// @route   GET /api/users/role/patient
// @desc    Get patients
// @access  Private
router.get('/role/patient', auth, getPatients);

// @route   GET /api/users/my-patients
// @desc    Get patients assigned to the authenticated kine
// @access  Private (Kine only)
router.get('/my-patients', auth, authorize('kine'), getMyPatients);

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Private
router.get('/:id', auth, getUserById);

// @route   PUT /api/users/:id
// @desc    Update user
// @access  Private
router.put('/:id', [
  auth,
  body('firstName').optional().trim().notEmpty().withMessage('First name cannot be empty'),
  body('lastName').optional().trim().notEmpty().withMessage('Last name cannot be empty'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('phone').optional().trim()
], updateUser);

// @route   DELETE /api/users/:id
// @desc    Delete user
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), deleteUser);

module.exports = router;