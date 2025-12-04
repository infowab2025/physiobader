const express = require('express');
const { body } = require('express-validator');
const { auth, authorize } = require('../middleware/auth');
const {
  listInvoices,
  createInvoice,
  updateInvoiceStatus,
  deleteInvoice
} = require('../controllers/invoiceController');

const router = express.Router();

router.use(auth);

router.get('/', authorize('admin', 'kine', 'patient'), listInvoices);
router.post('/', authorize('admin'), [
  body('patientId').notEmpty().withMessage('Patient requis'),
  body('items').isArray({ min: 1 }).withMessage('Au moins une ligne de facture est requise'),
  body('items.*.description').notEmpty().withMessage('Description requise'),
  body('items.*.quantity').isFloat({ min: 1 }).withMessage('Quantité invalide'),
  body('items.*.unitPrice').isFloat({ min: 0 }).withMessage('Prix invalide'),
  body('paymentMethod').isIn(['cash', 'card', 'transfer', 'check']).withMessage('Méthode de paiement invalide'),
  body('discount').optional().isFloat({ min: 0, max: 100 }).withMessage('Remise invalide')
], createInvoice);

router.patch('/:id/status', authorize('admin'), [
  body('status').isIn(['draft', 'pending', 'paid', 'cancelled']).withMessage('Statut invalide'),
], updateInvoiceStatus);

router.delete('/:id', authorize('admin'), deleteInvoice);

module.exports = router;
