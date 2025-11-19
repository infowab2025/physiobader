const Appointment = require('../models/Appointment');
const Notification = require('../models/Notification');
const { sendPushToUsers } = require('./pushService');

const DEFAULT_WINDOWS = (process.env.DAILY_REMINDER_WINDOWS || '08:00,13:00')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const WINDOW_TOLERANCE_MINUTES = Number(process.env.DAILY_REMINDER_TOLERANCE_MINUTES || 15);

const buildDateTime = (dateValue, timeValue) => {
  if (!dateValue || !timeValue) return null;
  const base = new Date(dateValue);
  if (Number.isNaN(base.getTime())) return null;
  const [hours, minutes] = String(timeValue).split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  const dt = new Date(base);
  dt.setHours(hours, minutes, 0, 0);
  return dt;
};

const getWindowDate = (windowStr) => {
  const [hours, minutes] = windowStr.split(':').map(Number);
  if (Number.isNaN(hours)) return null;
  const now = new Date();
  const windowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, Number.isNaN(minutes) ? 0 : minutes, 0, 0);
  return windowDate;
};

const isWithinWindow = (windowDate) => {
  const now = new Date();
  const diffMs = Math.abs(now.getTime() - windowDate.getTime());
  return diffMs <= WINDOW_TOLERANCE_MINUTES * 60 * 1000;
};

const hasReminderBeenSent = async (appointmentId, windowKey) => {
  const existing = await Notification.findOne({
    appointment: appointmentId,
    type: 'appointment:daily-reminder',
    'metadata.window': windowKey,
    createdAt: {
      $gte: new Date(new Date().setHours(0, 0, 0, 0))
    }
  });
  return Boolean(existing);
};

const recordReminder = async ({ appointmentId, recipientId, windowKey, body }) => {
  await Notification.create({
    channel: 'app',
    recipient: recipientId,
    appointment: appointmentId,
    type: 'appointment:daily-reminder',
    message: body,
    metadata: { window: windowKey },
    isRead: false
  });
};

const buildReminderMessage = (appointment, audience) => {
  const dateTime = buildDateTime(appointment.date, appointment.time);
  const timeLabel = dateTime ? dateTime.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'aujourd\'hui';
  const serviceName = appointment.service?.name || 'votre rendez-vous';
  if (audience === 'patient') {
    return `Rappel : ${serviceName} aujourd'hui à ${timeLabel}. Merci d'arriver 5 min en avance.`;
  }
  return `Rappel : séance ${serviceName} avec ${appointment.patient?.firstName || 'patient'} ${appointment.patient?.lastName || ''} à ${timeLabel}.`;
};

const sendDailyPushReminders = async () => {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  const activeWindows = DEFAULT_WINDOWS.filter((windowStr) => {
    const windowDate = getWindowDate(windowStr);
    return windowDate && isWithinWindow(windowDate);
  });

  if (activeWindows.length === 0) {
    return;
  }

  const appointments = await Appointment.find({
    date: { $gte: startOfDay, $lte: endOfDay },
    status: { $nin: ['cancelled', 'no-show'] }
  })
    .populate('patient', 'firstName lastName email role')
    .populate('kine', 'firstName lastName email role')
    .populate('service', 'name');

  for (const windowKey of activeWindows) {
    for (const appointment of appointments) {
      const reminderSentPatient = await hasReminderBeenSent(appointment._id, `${windowKey}-patient`);
      const reminderSentKine = await hasReminderBeenSent(appointment._id, `${windowKey}-kine`);
      const targetUsers = [];

      if (!reminderSentPatient && appointment.patient) {
        const body = buildReminderMessage(appointment, 'patient');
        await sendPushToUsers({
          userIds: [appointment.patient._id],
          title: 'Rappel de rendez-vous',
          body,
          data: {
            type: 'appointment',
            appointmentId: appointment._id.toString()
          }
        });
        await recordReminder({ appointmentId: appointment._id, recipientId: appointment.patient._id, windowKey: `${windowKey}-patient`, body });
      }

      if (!reminderSentKine && appointment.kine) {
        const body = buildReminderMessage(appointment, 'kine');
        await sendPushToUsers({
          userIds: [appointment.kine._id],
          title: 'Rappel patient du jour',
          body,
          data: {
            type: 'appointment',
            appointmentId: appointment._id.toString()
          }
        });
        await recordReminder({ appointmentId: appointment._id, recipientId: appointment.kine._id, windowKey: `${windowKey}-kine`, body });
      }
    }
  }
};

module.exports = {
  sendDailyPushReminders
};
