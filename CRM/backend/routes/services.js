const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  getServices,
  getServiceById,
  createService,
  updateService,
  deleteService
} = require('../controllers/serviceController');

const router = express.Router();

// @route   GET /api/services
// @desc    Get all services
// @access  Public
router.get('/', getServices);

// @route   GET /api/services/:id
// @desc    Get service by ID
// @access  Public
router.get('/:id', getServiceById);

// @route   POST /api/services
// @desc    Create service
// @access  Private (Admin only)
router.post('/', [
  auth,
  authorize('admin'),
  body('name').trim().notEmpty().withMessage('Service name is required'),
  body('category').isIn(['reeducation', 'amincissement', 'cupping', 'cryotherapie', 'soins_visage', 'laser', 'drainage']).withMessage('Valid category is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('price').isNumeric().isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('duration').isInt({ min: 15 }).withMessage('Duration must be at least 15 minutes')
], createService);

// @route   PUT /api/services/:id
// @desc    Update service
// @access  Private (Admin only)
router.put('/:id', [
  auth,
  authorize('admin'),
  body('name').optional().trim().notEmpty().withMessage('Service name cannot be empty'),
  body('price').optional().isNumeric().isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('duration').optional().isInt({ min: 15 }).withMessage('Duration must be at least 15 minutes')
], updateService);

// @route   DELETE /api/services/:id
// @desc    Delete service
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), deleteService);

module.exports = router;