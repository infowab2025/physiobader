const ResourceReservation = require('../models/ResourceReservation');
const { sendCompletionNotifications } = require('./reservationNotificationService');

const WATCH_INTERVAL_MS = Number.parseInt(process.env.RESERVATION_WATCH_INTERVAL_MS || '30000', 10);
let watcherHandle = null;
let isProcessing = false;

const hydrateReservation = async (reservation) => {
  if (!reservation) return null;
  return reservation.populate('kine', 'firstName lastName email');
};

const activateDueReservations = async (now) => {
  const dueReservations = await ResourceReservation.find({
    status: 'scheduled',
    startTime: { $lte: now }
  }).limit(100);

  if (dueReservations.length === 0) {
    return;
  }

  await Promise.all(dueReservations.map(async (reservation) => {
    reservation.status = 'active';
    reservation.activatedAt = reservation.activatedAt || now;
    await reservation.save();
  }));
};

const completeOverdueReservations = async (now) => {
  const overdue = await ResourceReservation.find({
    status: { $in: ['active', 'scheduled'] },
    expectedEndTime: { $lte: now }
  }).limit(100);

  if (overdue.length === 0) {
    return;
  }

  await Promise.all(overdue.map(async (reservation) => {
    reservation.status = 'completed';
    reservation.completedAt = reservation.completedAt || now;
    reservation.completionReason = reservation.completionReason || 'auto';
    await reservation.save();
    await hydrateReservation(reservation);
    await sendCompletionNotifications(reservation).catch((error) => {
      console.error('Reservation notification failure:', error?.message || error);
    });
  }));
};

const tickReservations = async () => {
  if (isProcessing) {
    return;
  }
  isProcessing = true;

  try {
    const now = new Date();
    await activateDueReservations(now);
    await completeOverdueReservations(now);
  } catch (error) {
    console.error('Reservation watcher error:', error?.message || error);
  } finally {
    isProcessing = false;
  }
};

const startReservationWatcher = () => {
  if (watcherHandle) {
    return;
  }

  console.log(`⏱️  Reservation watcher running every ${WATCH_INTERVAL_MS / 1000}s`);
  watcherHandle = setInterval(tickReservations, WATCH_INTERVAL_MS);
  tickReservations().catch(() => {});
};

module.exports = {
  startReservationWatcher
};
