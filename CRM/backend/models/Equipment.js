const mongoose = require('mongoose');

const EquipmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Le nom de l\'équipement est requis'],
    trim: true,
    unique: true
  },
  description: {
    type: String,
    trim: true
  },
  quantity: {
    type: Number,
    required: [true, 'La quantité est requise'],
    min: [0, 'La quantité ne peut pas être négative'],
    default: 1
  },
  status: {
    type: String,
    required: true,
    enum: ['disponible', 'en utilisation', 'en maintenance'],
    default: 'disponible'
  },
  currentKine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  lastUsedAt: {
    type: Date
  },
  purchaseDate: {
    type: Date
  },
  notes: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Equipment', EquipmentSchema);
