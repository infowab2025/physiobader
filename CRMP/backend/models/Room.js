const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  number: {
    type: String,
    required: true,
    unique: true
  },
  capacity: {
    type: Number,
    default: 1,
    min: 1
  },
  equipment: [{
    type: String,
    trim: true
  }],
  specializations: [{
    type: String,
    enum: ['reeducation', 'amincissement', 'cupping', 'cryotherapie', 'soins_visage', 'laser', 'drainage']
  }],
  assignedKines: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  schedule: {
    monday: { start: String, end: String, isOpen: { type: Boolean, default: true } },
    tuesday: { start: String, end: String, isOpen: { type: Boolean, default: true } },
    wednesday: { start: String, end: String, isOpen: { type: Boolean, default: true } },
    thursday: { start: String, end: String, isOpen: { type: Boolean, default: true } },
    friday: { start: String, end: String, isOpen: { type: Boolean, default: true } },
    saturday: { start: String, end: String, isOpen: { type: Boolean, default: true } },
    sunday: { start: String, end: String, isOpen: { type: Boolean, default: false } }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Room', roomSchema);