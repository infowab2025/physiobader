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
  // Notification family used for filtering/labeling in the UI
  // (messages | appointments | reminders | reservations).
  category: {
    type: String,
    enum: ['messages', 'appointments', 'reminders', 'reservations'],
    index: true
  },
  // "<appointmentId>:<type>" for one-shot WhatsApp messages (confirmation,
  // reminder, cancellation) — guarded by a unique index below.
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
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ appointment: 1, createdAt: -1 });
// Guarantees exactly ONE WhatsApp confirmation / reminder (3h) / cancellation
// per appointment (duplicate protection at DB level, not only in application code).
// MongoDB rejects several indexes sharing the same key pattern, so the deduplication
// is keyed on the dedicated `dedupeKey` field instead of `{ appointment, type }`.
notificationSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    name: 'whatsapp_dedupe_key',
    partialFilterExpression: { dedupeKey: { $exists: true } }
  }
);

module.exports = mongoose.model('Notification', notificationSchema);
