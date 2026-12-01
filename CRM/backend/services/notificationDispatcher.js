/* Central helper for creating user-facing notifications.
 *
 * Responsibilities:
 *  - honour the per-user notification preferences (channels + categories)
 *  - persist app notifications on the Notification collection
 *  - push the notification to the user's open realtime (SSE) stream
 *  - forward to the device push channel (FCM) when enabled
 *
 * Keeping this in one place guarantees every producer (messages, appointments,
 * reminders, reservations) applies the same rules.
 */

const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendPushToUsers } = require('./pushService');
const { emitToUser } = require('./realtimeService');

const CHANNEL_KEYS = ['inApp', 'push', 'email', 'whatsapp'];
const CATEGORY_KEYS = ['messages', 'appointments', 'reminders', 'reservations'];

// Mongoose leaves missing nested paths as `undefined` for documents created
// before the preference field existed: an undefined value means "enabled"
// (the schema default) so that the behaviour never regresses to silence.
const isDefinedEnabled = (value) => value !== false;

const normalizePreferences = (user) => {
  const stored = user?.notificationPreferences || {};
  const categories = stored.categories || {};

  const preferences = {};
  CHANNEL_KEYS.forEach((channel) => {
    preferences[channel] = isDefinedEnabled(stored[channel]);
  });
  preferences.categories = {};
  CATEGORY_KEYS.forEach((category) => {
    preferences.categories[category] = isDefinedEnabled(categories[category]);
  });

  return preferences;
};

const shouldNotify = (user, { channel = 'inApp', category } = {}) => {
  const preferences = normalizePreferences(user);
  if (!preferences[channel]) return false;
  if (category && !preferences.categories[category]) return false;
  return true;
};

// Returns the subset of `userIds` allowed to receive a notification on the
// given channel/category. Unknown users are excluded (fail closed on push
// spam, while app notifications simply need a valid recipient document).
const filterRecipients = async (userIds, { channel = 'inApp', category } = {}) => {
  const ids = Array.isArray(userIds) ? userIds : [userIds];
  const uniqueIds = [...new Set(ids.filter(Boolean).map((id) => String(id)))];
  if (uniqueIds.length === 0) return [];

  const users = await User.find({ _id: { $in: uniqueIds } })
    .select('firstName lastName role notificationPreferences');

  return users.filter((user) => shouldNotify(user, { channel, category })).map((user) => user._id);
};

const serializeNotification = (notification) => {
  const plain = typeof notification.toObject === 'function' ? notification.toObject() : { ...notification };
  return {
    _id: String(plain._id),
    recipient: plain.recipient ? String(plain.recipient) : undefined,
    type: plain.type,
    category: plain.category,
    message: plain.message,
    link: plain.link,
    isRead: Boolean(plain.isRead),
    channel: plain.channel,
    metadata: plain.metadata || {},
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt
  };
};

/**
 * Creates an app notification (and optionally a device push) for one recipient.
 * Returns the created Notification document, or null when preferences disabled it.
 */
const createNotification = async ({
  recipient,
  type,
  category,
  message,
  patient,
  kine,
  appointment,
  metadata = {},
  link,
  push = null
}) => {
  if (!recipient || !type || !message) return null;

  const user = await User.findById(recipient).select(
    'firstName lastName role notificationPreferences'
  );
  if (!user) return null;

  if (!shouldNotify(user, { channel: 'inApp', category })) {
    return null;
  }

  const notification = await Notification.create({
    channel: 'app',
    recipient: user._id,
    patient,
    kine,
    appointment,
    type,
    category,
    message,
    metadata,
    link,
    isRead: false
  });

  emitToUser(user._id, 'notification', serializeNotification(notification));

  if (push && shouldNotify(user, { channel: 'push', category })) {
    await sendPushToUsers({
      userIds: [user._id],
      title: push.title,
      body: push.body || message.slice(0, 160),
      data: push.data || { type, notificationId: String(notification._id) }
    }).catch((error) => {
      console.error('Notification push error:', error?.message || error);
    });
  }

  return notification;
};

/** Creates the same notification for several recipients at once. */
const createNotificationsForUsers = async (recipients, payload) => {
  const ids = [...new Set((Array.isArray(recipients) ? recipients : [recipients]).filter(Boolean))];
  const results = await Promise.allSettled(ids.map((recipient) => createNotification({ ...payload, recipient })));
  return results
    .filter((result) => result.status === 'fulfilled' && result.value)
    .map((result) => result.value);
};

module.exports = {
  CHANNEL_KEYS,
  CATEGORY_KEYS,
  normalizePreferences,
  shouldNotify,
  filterRecipients,
  createNotification,
  createNotificationsForUsers,
  serializeNotification
};
