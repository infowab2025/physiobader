const Notification = require('../models/Notification');
const { sendEmail } = require('./emailService');
const { sendPushToUsers } = require('./pushService');

const formatReservationMessage = (reservation) => {
  const start = reservation.startTime ? new Date(reservation.startTime) : null;
  const end = reservation.expectedEndTime ? new Date(reservation.expectedEndTime) : null;
  const startLabel = start ? start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
  const endLabel = end ? end.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';

  return `Le chrono pour ${reservation.resourceName} est terminé (${startLabel} → ${endLabel}).`;
};

const sendCompletionNotifications = async (reservation, { force = false } = {}) => {
  if (!reservation) {
    return null;
  }

  if (reservation.notificationSentAt && !force) {
    return null;
  }

  const message = formatReservationMessage(reservation);
  const now = new Date();

  const notification = await Notification.create({
    channel: 'app',
    recipient: reservation.kine,
    kine: reservation.kine,
    type: 'reservation_completed',
    message,
    metadata: {
      reservationId: reservation._id,
      resourceType: reservation.resourceType,
      resourceName: reservation.resourceName,
      expectedEndTime: reservation.expectedEndTime,
      durationMinutes: reservation.durationMinutes
    },
    link: '/kine/equipment'
  });

  const emailPromise = reservation?.kine?.email
    ? sendEmail({
        to: reservation.kine.email,
        subject: `Chrono terminé - ${reservation.resourceName}`,
        text: `${message}\nConsultez vos ressources : ${process.env.FRONT_OFFICE_URL || ''}`
      })
    : Promise.resolve();

  const pushPromise = sendPushToUsers({
    userIds: [reservation.kine],
    title: 'Chrono terminé',
    body: message,
    data: {
      type: 'reservation_completed',
      reservationId: reservation._id.toString(),
      resourceType: reservation.resourceType
    }
  });

  await Promise.all([emailPromise, pushPromise]).catch((error) => {
    console.error('Reservation notification error:', error?.message || error);
  });

  await reservation.updateOne({
    notificationSentAt: now,
    notificationChannels: ['app', 'email', 'push']
  }).catch(() => {});

  return notification;
};

module.exports = {
  sendCompletionNotifications
};
