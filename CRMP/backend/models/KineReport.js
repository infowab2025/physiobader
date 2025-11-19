const mongoose = require('mongoose');

const protocolSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      required: true,
    },
    details: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const kineReportSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    patientNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    kine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    kineNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    reportDate: {
      type: Date,
      required: true,
    },
    doctorName: {
      type: String,
      trim: true,
    },
    sessionsCount: {
      type: Number,
      min: 1,
      required: true,
    },
    conclusion: {
      type: String,
      required: true,
      trim: true,
    },
    protocols: {
      type: [protocolSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one protocol is required',
      },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('KineReport', kineReportSchema);
