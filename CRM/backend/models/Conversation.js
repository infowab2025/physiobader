const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['admin', 'kine', 'patient', 'doctor'],
      required: true
    }
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    subject: {
      type: String,
      trim: true,
      maxlength: 120
    },
    participants: {
      type: [participantSchema],
      validate: [{ validator: (arr) => arr.length >= 2, message: 'At least two participants required.' }]
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    kine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    lastMessage: String,
    lastMessageAt: Date,
    lastSender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    unreadBy: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  },
  {
    timestamps: true
  }
);

conversationSchema.index({ 'participants.user': 1, updatedAt: -1 });
conversationSchema.index({ patient: 1, kine: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
