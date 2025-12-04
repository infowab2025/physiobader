const mongoose = require('mongoose');

const lineItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  kine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  appointment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'transfer', 'check'],
    default: 'cash'
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'paid', 'cancelled'],
    default: 'pending'
  },
  dueDate: {
    type: Date,
  },
  notes: {
    type: String,
    trim: true
  },
  items: {
    type: [lineItemSchema],
    validate: [value => Array.isArray(value) && value.length > 0, 'Au moins une ligne de facture est requise']
  },
  subtotal: {
    type: Number,
    required: true,
    min: 0
  },
  discount: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  total: {
    type: Number,
    required: true,
    min: 0
  },
  invoiceNumber: {
    type: String,
    unique: true,
    required: true
  },
  payment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment'
  }
}, {
  timestamps: true
});

invoiceSchema.pre('validate', function computeTotals(next) {
  if (!this.items || this.items.length === 0) {
    return next(new Error('Au moins une ligne de facture est requise'));
  }

  const subtotal = this.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  this.subtotal = Number(subtotal.toFixed(2));
  const discountMultiplier = 1 - (Number(this.discount || 0) / 100);
  this.total = Number((this.subtotal * discountMultiplier).toFixed(2));

  if (!this.invoiceNumber) {
    const date = new Date();
    const prefix = `INV-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    this.invoiceNumber = `${prefix}-${random}`;
  }

  next();
});

module.exports = mongoose.model('Invoice', invoiceSchema);
