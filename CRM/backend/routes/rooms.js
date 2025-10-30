const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom
} = require('../controllers/roomController');

const router = express.Router();

// @route   GET /api/rooms
// @desc    Get all rooms
// @access  Private
router.get('/', auth, getRooms);

// @route   GET /api/rooms/:id
// @desc    Get room by ID
// @access  Private
router.get('/:id', auth, getRoomById);

// @route   POST /api/rooms
// @desc    Create room
// @access  Private (Admin only)
router.post('/', [
  auth,
  authorize('admin'),
  body('name').trim().notEmpty().withMessage('Room name is required'),
  body('number').trim().notEmpty().withMessage('Room number is required'),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be at least 1')
], createRoom);

// @route   PUT /api/rooms/:id
// @desc    Update room
// @access  Private (Admin only)
router.put('/:id', [
  auth,
  authorize('admin'),
  body('name').optional().trim().notEmpty().withMessage('Room name cannot be empty'),
  body('capacity').optional().isInt({ min: 1 }).withMessage('Capacity must be at least 1')
], updateRoom);

// @route   DELETE /api/rooms/:id
// @desc    Delete room
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), deleteRoom);

module.exports = router;