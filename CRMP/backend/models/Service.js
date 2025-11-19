const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    enum: ['reeducation', 'amincissement', 'cupping', 'cryotherapie', 'soins_visage', 'laser', 'drainage']
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  priceUnit: {
    type: String,
    default: 'DH',
    enum: ['DH', 'EUR', 'USD']
  },
  duration: {
    type: Number,
    required: true,
    min: 15 // minimum 15 minutes
  },
  icon: {
    type: String,
    default: ''
  },
  isActive: {
    type: Boolean,
    default: true
  },
  commissionRate: {
    type: Number,
    default: 10,
    min: 0,
    max: 100
  },
  assignedRooms: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room'
  }],
  assignedKines: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isPackage: {
    type: Boolean,
    default: false
  },
  packageSessions: {
    type: Number,
    default: 1
  },
  originalPrice: {
    type: Number
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Service', serviceSchema);