const mongoose = require('mongoose');

const KineUnavailabilitySchema = new mongoose.Schema(
  {
    kine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    start: {
      type: Date,
      required: true
    },
    end: {
      type: Date,
      required: true
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180
    },
    details: {
      type: String,
      trim: true,
      maxlength: 500
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

KineUnavailabilitySchema.index({ kine: 1, start: 1 });
KineUnavailabilitySchema.index({ start: 1, end: 1 });

module.exports = mongoose.model('KineUnavailability', KineUnavailabilitySchema);
