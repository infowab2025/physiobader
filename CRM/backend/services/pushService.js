const DeviceSubscription = require('../models/DeviceSubscription');

const callFetch = typeof fetch === 'function' ? fetch : (...args) => import('node-fetch').then(({ default: nodeFetch }) => nodeFetch(...args));

const FCM_URL = 'https://fcm.googleapis.com/fcm/send';
const FCM_SERVER_KEY = process.env.FCM_SERVER_KEY;

const sendPushNotification = async ({ tokens, title, body, data = {} }) => {
  if (!FCM_SERVER_KEY) {
    console.warn('⚠️  FCM_SERVER_KEY non configuré. Notification ignorée.');
    return;
  }
  if (!Array.isArray(tokens) || tokens.length === 0) {
    return;
  }

  const payload = {
    registration_ids: tokens,
    notification: {
      title,
      body
    },
    data,
    priority: 'high'
  };

  try {
    await callFetch(FCM_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `key=${FCM_SERVER_KEY}`
      },
      body: JSON.stringify(payload)
    });
  } catch (error) {
    console.error('Push notification error:', error.message || error);
  }
};

const sendPushToUsers = async ({ userIds, title, body, data }) => {
  if (!Array.isArray(userIds) || userIds.length === 0) return;
  const subscriptions = await DeviceSubscription.find({ user: { $in: userIds } });
  const tokens = subscriptions.map((sub) => sub.token);
  if (tokens.length === 0) return;
  await sendPushNotification({ tokens, title, body, data });
};

module.exports = {
  sendPushNotification,
  sendPushToUsers
};
