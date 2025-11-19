const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  appointment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment',
    required: true
  },
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  kine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  startTime: {
    type: String,
    required: true
  },
  endTime: {
    type: String
  },
  attendance: {
    type: String,
    enum: ['present', 'absent', 'late'],
    default: 'present'
  },
  notes: {
    type: String,
    trim: true
  },
  treatmentNotes: {
    type: String,
    trim: true
  },
  nextAppointmentRecommended: {
    type: Boolean,
    default: false
  },
  patientSatisfaction: {
    type: Number,
    min: 1,
    max: 5
  },
  kineCommission: {
    type: Number,
    min: 0
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Session', sessionSchema);