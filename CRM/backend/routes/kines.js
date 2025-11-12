const express = require('express');
const { body } = require('express-validator');
const {
  getKines,
  getKine,
  createKine,
  updateKine,
  deleteKine,
  createKineUnavailability,
  getKineUnavailability,
  deleteKineUnavailability
} = require('../controllers/kineController');

const router = express.Router();

const { auth, authorize } = require('../middleware/auth');

router.route('/')
  .get(auth, authorize('admin'), getKines)
  .post(auth, authorize('admin'), [
    body('firstName').notEmpty().withMessage('First name is required'),
    body('lastName').notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('Please include a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be 6 characters or more'),
    body('specialization').notEmpty().withMessage('Specialization is required'),
    body('commissionRate').isFloat({ min: 0, max: 100 }).withMessage('Commission rate must be between 0 and 100'),
  ], createKine);

// Unavailability routes must be declared before dynamic :id
router.route('/unavailability')
  .get(auth, authorize('kine', 'admin'), getKineUnavailability)
  .post(auth, authorize('kine', 'admin'), createKineUnavailability);

router.route('/unavailability/:id')
  .delete(auth, authorize('kine', 'admin'), deleteKineUnavailability);

router.route('/:id')
  .get(auth, authorize('admin'), getKine)
  .put(auth, authorize('admin'), [
    body('firstName').optional().notEmpty().withMessage('First name is required'),
    body('lastName').optional().notEmpty().withMessage('Last name is required'),
    body('email').optional().isEmail().withMessage('Please include a valid email'),
    body('password').optional().isLength({ min: 6 }).withMessage('Password must be 6 characters or more'),
    body('specialization').optional().notEmpty().withMessage('Specialization is required'),
    body('commissionRate').optional().isFloat({ min: 0, max: 100 }).withMessage('Commission rate must be between 0 and 100'),
  ], updateKine)
  .delete(auth, authorize('admin'), deleteKine);

module.exports = router;
