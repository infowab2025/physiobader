const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  demoPassword: {
    type: String,
    select: false
  },
  role: {
    type: String,
    enum: ['admin', 'kine', 'patient', 'doctor'],
    required: true
  },
  phone: {
    type: String,
    trim: true
  },
  address: {
    type: String,
    trim: true
  },
  birthDate: {
    type: Date
  },
  avatar: {
    type: String
  },
  // Kine-specific fields
  specialization: {
    type: String,
    trim: true
  },
  commissionRate: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  // Patient-specific fields
  emergencyContact: {
    name: String,
    phone: String,
    relationship: String
  },
  medicalHistory: {
    type: String,
    trim: true
  },
  patientNumber: {
    type: Number,
    unique: true,
    sparse: true // Allows multiple documents to have a null value for this field
  },
  isActive: {
    type: Boolean,
    default: true
  },
  nombreDeSeance: {
    type: Number,
    default: 0
  },
  pathologies: [
    {
      name: { type: String, required: true },
      description: { type: String, required: true }
    }
  ],
  preferredServices: {
    type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service'
    }],
    default: []
  },
  assignedKine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  // Per-user notification settings (see services/notificationDispatcher.js).
  // Missing/undefined values are treated as "enabled" by the dispatcher, so
  // existing accounts keep receiving notifications until they opt out.
  notificationPreferences: {
    inApp: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
    whatsapp: { type: Boolean, default: true },
    categories: {
      messages: { type: Boolean, default: true },
      appointments: { type: Boolean, default: true },
      reminders: { type: Boolean, default: true },
      reservations: { type: Boolean, default: true }
    },
    updatedAt: { type: Date }
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Handle patient number auto-increment
  if (this.isNew && this.role === 'patient') {
    try {
      const lastPatient = await this.constructor.findOne(
        { role: 'patient', patientNumber: { $ne: null } },
        {},
        { sort: { 'patientNumber': -1 } }
      );

      if (lastPatient) {
        this.patientNumber = lastPatient.patientNumber + 1;
      } else {
        this.patientNumber = 1;
      }
    } catch (error) {
      return next(error);
    }
  }

  // Handle password hashing
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function() {
  const user = this.toObject();
  delete user.password;
  delete user.demoPassword;
  return user;
};

module.exports = mongoose.model('User', userSchema);
