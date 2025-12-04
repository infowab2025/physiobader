const mongoose = require('mongoose');

const resourceReservationSchema = new mongoose.Schema({
  resourceType: {
    type: String,
    enum: ['equipment', 'room'],
    required: true
  },
  resource: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  resourceName: {
    type: String,
    required: true,
    trim: true
  },
  resourceNumber: {
    type: String,
    trim: true
  },
  startTime: {
    type: Date,
    required: true
  },
  expectedEndTime: {
    type: Date,
    required: true
  },
  durationMinutes: {
    type: Number,
    required: true,
    min: 5,
    max: 480
  },
  status: {
    type: String,
    enum: ['scheduled', 'active', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  notes: {
    type: String,
    trim: true
  },
  kine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  activatedAt: Date,
  completedAt: Date,
  completionReason: {
    type: String,
    trim: true
  },
  cancelledAt: Date,
  cancellationReason: {
    type: String,
    trim: true
  },
  notificationSentAt: Date,
  notificationChannels: {
    type: [String],
    default: () => []
  }
}, {
  timestamps: true
});

resourceReservationSchema.pre('save', function computeEndTime(next) {
  if (this.startTime && this.durationMinutes && (this.isModified('startTime') || this.isModified('durationMinutes'))) {
    const durationMs = this.durationMinutes * 60 * 1000;
    this.expectedEndTime = new Date(this.startTime.getTime() + durationMs);
  }
  next();
});

resourceReservationSchema.virtual('resourceId').get(function getResourceId() {
  return this.resource?.toString();
});

resourceReservationSchema.virtual('kineId').get(function getKineId() {
  return this.kine?.toString();
});

resourceReservationSchema.set('toJSON', { virtuals: true });
resourceReservationSchema.set('toObject', { virtuals: true });

resourceReservationSchema.index({ resource: 1, resourceType: 1, startTime: -1 });
resourceReservationSchema.index({ kine: 1, status: 1, startTime: -1 });
resourceReservationSchema.index({ expectedEndTime: 1, status: 1 });

module.exports = mongoose.model('ResourceReservation', resourceReservationSchema);
