const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  channel: {
    type: String,
    enum: ['app', 'whatsapp'],
    default: 'app'
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  kine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  appointment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  parentNotification: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Notification'
  },
  phoneNumber: String,
  type: {
    type: String,
    required: true
  },
  // "<appointmentId>:<type>" — garantit au niveau base qu'un rendez-vous
  // n'envoie jamais deux fois le même message de confirmation.
  dedupeKey: String,
  message: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'sent', 'failed', 'retried'],
    default: 'sent'
  },
  messageSid: String,
  error: String,
  scheduledAt: Date,
  sentAt: Date,
  lastAttemptAt: Date,
  retries: {
    type: Number,
    default: 0
  },
  maxRetries: {
    type: Number,
    default: 3
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: () => ({})
  },
  isRead: {
    type: Boolean,
    default: false
  },
  link: String,
  isResolved: {
    type: Boolean,
    default: false
  },
  resolvedAt: Date,
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolutionNote: String
}, {
  timestamps: true
});

notificationSchema.index({ channel: 1, status: 1, scheduledAt: 1 });
notificationSchema.index({ appointment: 1, createdAt: -1 });
// Index unique : une seule confirmation WhatsApp par rendez-vous (doublons
// bloqués par MongoDB, pas seulement par le code applicatif).
notificationSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    name: 'whatsapp_dedupe_key',
    partialFilterExpression: { dedupeKey: { $exists: true } }
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
