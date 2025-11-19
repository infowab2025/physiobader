const Notification = require('../models/Notification');
const Appointment = require('../models/Appointment');
const { buildMessageBody, sendWhatsAppMessage, computeReminderSchedule } = require('./whatsappService');
const { normalizePhoneNumber } = require('../utils/phone');

const DEFAULT_RETRY_SCHEDULE = [5, 15, 30]; // minutes

const parseRetrySchedule = () => {
  const raw = process.env.NOTIFICATION_RETRY_BACKOFF_MINUTES;
  if (!raw) {
    return DEFAULT_RETRY_SCHEDULE;
  }

  const parsed = raw
    .split(',')
    .map((value) => Number.parseInt(value.trim(), 10))
    .filter((value) => !Number.isNaN(value) && value >= 1);

  return parsed.length > 0 ? parsed : DEFAULT_RETRY_SCHEDULE;
};

const RETRY_BACKOFF_MINUTES = parseRetrySchedule();
const MAX_AUTO_RETRIES = Number.parseInt(process.env.NOTIFICATION_MAX_RETRIES || `${RETRY_BACKOFF_MINUTES.length}`, 10) || RETRY_BACKOFF_MINUTES.length;

const minuteToMs = (minutes) => minutes * 60 * 1000;

const calculateBackoffMs = (attemptNumber) => {
  const index = Math.min(attemptNumber, RETRY_BACKOFF_MINUTES.length - 1);
  return minuteToMs(RETRY_BACKOFF_MINUTES[index]);
};

const normalizeRecipientPhone = (appointment) => {
  return normalizePhoneNumber(appointment?.patient?.phone);
};

const refreshAppointmentSummary = async (appointmentId) => {
  if (!appointmentId) {
    return {};
  }

  const notifications = await Notification.find({ channel: 'whatsapp', appointment: appointmentId })
    .sort({ createdAt: -1 })
    .lean();

  const summary = {};

  notifications.forEach((notif) => {
    if (!summary[notif.type]) {
      summary[notif.type] = {
        status: notif.status,
        sentAt: notif.sentAt,
        scheduledAt: notif.scheduledAt,
        lastAttemptAt: notif.lastAttemptAt,
        messageSid: notif.messageSid,
        error: notif.error,
        retries: notif.retries
      };
    }
  });

  await Appointment.findByIdAndUpdate(appointmentId, { notificationSummary: summary }, { new: false }).catch(() => {});
  return summary;
};

const fetchAppointmentWithRelations = async (appointmentId, existingAppointment) => {
  if (existingAppointment) {
    return existingAppointment;
  }

  return Appointment.findById(appointmentId)
    .populate('patient', 'firstName lastName phone email')
    .populate('kine', 'firstName lastName specialization')
    .populate('service', 'name category price duration')
    .lean();
};

const handleMissingPhoneNumber = async ({ appointment, type, message }) => {
  const notification = await Notification.create({
    channel: 'whatsapp',
    appointment: appointment?._id,
    patient: appointment?.patient?._id,
    kine: appointment?.kine?._id,
    type,
    message,
    status: 'failed',
    error: 'Numéro de téléphone du patient manquant',
    retries: MAX_AUTO_RETRIES,
    maxRetries: MAX_AUTO_RETRIES,
    scheduledAt: null,
    metadata: { reason: 'missing_phone' }
  });

  await refreshAppointmentSummary(appointment?._id);
  return notification;
};

const createWhatsAppNotification = async ({ appointment, type, message, phoneNumber, scheduledAt, maxRetries = MAX_AUTO_RETRIES, metadata = {} }) => {
  const notification = await Notification.create({
    channel: 'whatsapp',
    appointment: appointment?._id,
    patient: appointment?.patient?._id,
    kine: appointment?.kine?._id,
    type,
    message,
    phoneNumber,
    status: 'pending',
    scheduledAt,
    retries: 0,
    maxRetries,
    metadata
  });

  await refreshAppointmentSummary(appointment?._id);
  return notification;
};

const createClaimNotification = async ({ baseNotification, appointment }) => {
  if (!baseNotification || baseNotification.metadata?.claimNotificationId) {
    return null;
  }

  const message = buildMessageBody(appointment, 'claim');
  const claimNotification = await Notification.create({
    channel: 'whatsapp',
    appointment: baseNotification.appointment,
    patient: baseNotification.patient,
    kine: baseNotification.kine,
    phoneNumber: baseNotification.phoneNumber,
    type: 'claim',
    message,
    status: 'pending',
    scheduledAt: new Date(),
    retries: 0,
    maxRetries: 1,
    parentNotification: baseNotification._id,
    metadata: {
      originNotification: baseNotification._id
    }
  });

  await Notification.findByIdAndUpdate(baseNotification._id, {
    $set: {
      'metadata.claimNotificationId': claimNotification._id
    }
  });

  await refreshAppointmentSummary(baseNotification.appointment);
  return claimNotification;
};

const finalizeNotificationProcessing = async (notificationId, update) => {
  const finalUpdate = {
    ...update,
    'metadata.processing': false
  };

  return Notification.findByIdAndUpdate(notificationId, finalUpdate, { new: true });
};

const handleSendFailure = async ({ notification, errorMessage, appointment }) => {
  const retries = (notification.retries || 0) + 1;
  const maxRetries = notification.maxRetries || MAX_AUTO_RETRIES;
  const now = new Date();

  const update = {
    error: errorMessage,
    lastAttemptAt: now,
    retries
  };

  if (retries < maxRetries) {
    update.status = 'retried';
    update.scheduledAt = new Date(now.getTime() + calculateBackoffMs(retries - 1));
  } else {
    update.status = 'failed';
    update.scheduledAt = null;
  }

  const updated = await finalizeNotificationProcessing(notification._id, update);

  if (update.status === 'failed' && notification.type !== 'claim') {
    await createClaimNotification({ baseNotification: updated, appointment });
  }

  await refreshAppointmentSummary(notification.appointment);
  return updated;
};

const attemptNotificationSend = async ({ notification, appointment }) => {
  if (!notification) {
    return null;
  }

  const hydratedAppointment = await fetchAppointmentWithRelations(notification.appointment, appointment);
  if (!hydratedAppointment) {
    await finalizeNotificationProcessing(notification._id, {
      status: 'failed',
      error: 'Rendez-vous introuvable',
      scheduledAt: null
    });
    return null;
  }

  if (!notification.phoneNumber) {
    return handleSendFailure({
      notification,
      errorMessage: 'Numéro de téléphone non défini',
      appointment: hydratedAppointment
    });
  }

  const now = new Date();

  let messageResponse = null;
  const senderPhone = process.env.TWILIO_WHATSAPP_FROM || 'twilio_sender_undefined';
  try {
    console.log(`[WhatsApp] Sending ${notification.type} notification`, {
      notificationId: notification._id.toString(),
      appointment: notification.appointment?.toString?.(),
      phone: notification.phoneNumber,
      from: senderPhone,
      retries: notification.retries,
      maxRetries: notification.maxRetries,
      message: notification.message
    });

    messageResponse = await sendWhatsAppMessage({
      to: notification.phoneNumber,
      body: notification.message
    });

    if (!messageResponse) {
      return handleSendFailure({
        notification,
        errorMessage: 'Configuration Twilio indisponible',
        appointment: hydratedAppointment
      });
    }

    const updated = await finalizeNotificationProcessing(notification._id, {
      status: 'sent',
      messageSid: messageResponse.sid || null,
      sentAt: now,
      lastAttemptAt: now,
      error: null,
      retries: notification.retries || 0
    });

    console.log(`[WhatsApp] Notification sent successfully`, {
      notificationId: notification._id.toString(),
      appointment: notification.appointment?.toString?.(),
      from: senderPhone,
      sid: messageResponse.sid,
      status: messageResponse.status,
      to: notification.phoneNumber
    });

    await refreshAppointmentSummary(notification.appointment);
    return updated;
  } catch (error) {
    const errorMessage = error?.message || 'Erreur inconnue lors de l\'envoi WhatsApp';
    console.error(`[WhatsApp] Notification send failed`, {
      notificationId: notification._id.toString(),
      appointment: notification.appointment?.toString?.(),
      phone: notification.phoneNumber,
      from: senderPhone,
      error: errorMessage,
      code: error?.code,
      status: error?.status,
      moreInfo: error?.moreInfo
    });
    return handleSendFailure({
      notification,
      errorMessage,
      appointment: hydratedAppointment
    });
  }
};

const queueConfirmationNotification = async (appointment) => {
  const phoneNumber = normalizeRecipientPhone(appointment);
  const message = buildMessageBody(appointment, 'confirmation');

  if (!phoneNumber) {
    return handleMissingPhoneNumber({ appointment, type: 'confirmation', message });
  }

  const notification = await createWhatsAppNotification({
    appointment,
    type: 'confirmation',
    message,
    phoneNumber,
    scheduledAt: new Date(),
    metadata: {
      origin: 'appointment_creation'
    }
  });

  return attemptNotificationSend({ notification, appointment });
};

const ensureReminderNotification = async (appointment) => {
  const phoneNumber = normalizeRecipientPhone(appointment);
  const message = buildMessageBody(appointment, 'reminder');

  if (!phoneNumber) {
    return handleMissingPhoneNumber({ appointment, type: 'reminder', message });
  }

  const scheduledAt = computeReminderSchedule(appointment);
  if (!scheduledAt) {
    return null;
  }

  const safeScheduledAt = scheduledAt < new Date() ? new Date(Date.now() + 60 * 1000) : scheduledAt;

  const existing = await Notification.findOne({
    channel: 'whatsapp',
    appointment: appointment._id,
    type: 'reminder',
    status: { $in: ['pending', 'retried'] }
  });

  if (existing) {
    existing.message = message;
    existing.phoneNumber = phoneNumber;
    existing.scheduledAt = safeScheduledAt;
    existing.status = 'pending';
    existing.retries = 0;
    existing.maxRetries = MAX_AUTO_RETRIES;
    existing.metadata = {
      ...(existing.metadata || {}),
      origin: 'appointment_reminder'
    };
    await existing.save();
    await refreshAppointmentSummary(appointment._id);
    return existing;
  }

  return createWhatsAppNotification({
    appointment,
    type: 'reminder',
    message,
    phoneNumber,
    scheduledAt: safeScheduledAt,
    metadata: {
      origin: 'appointment_reminder'
    }
  });
};

const fetchNextDueNotification = async () => {
  const now = new Date();

  return Notification.findOneAndUpdate(
    {
      channel: 'whatsapp',
      status: { $in: ['pending', 'retried'] },
      scheduledAt: { $lte: now },
      $or: [
        { 'metadata.processing': { $exists: false } },
        { 'metadata.processing': false }
      ]
    },
    {
      $set: {
        'metadata.processing': true
      }
    },
    {
      sort: { scheduledAt: 1 },
      new: true
    }
  );
};

const processPendingNotifications = async () => {
  let processed = 0;

  while (true) {
    const notification = await fetchNextDueNotification();
    if (!notification) {
      break;
    }

    await attemptNotificationSend({ notification });
    processed += 1;
  }

  if (processed > 0) {
    console.log(`Processed ${processed} WhatsApp notification(s)`);
  }
};

const retryNotificationById = async ({ notificationId, requestedBy }) => {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new Error('Notification introuvable');
  }

  if (notification.channel !== 'whatsapp') {
    throw new Error('Notification non compatible avec WhatsApp');
  }

  const updated = await Notification.findByIdAndUpdate(notificationId, {
    $set: {
      status: 'pending',
      error: null,
      scheduledAt: new Date(),
      'metadata.processing': false,
      'metadata.manualRetryBy': requestedBy?._id || null
    }
  }, { new: true });

  await refreshAppointmentSummary(updated.appointment);
  return attemptNotificationSend({ notification: updated });
};

const resolveNotification = async ({ notificationId, requestedBy, note }) => {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new Error('Notification introuvable');
  }

  const update = {
    isResolved: true,
    resolvedAt: new Date(),
    resolvedBy: requestedBy?._id || null,
    resolutionNote: note || notification.resolutionNote
  };

  const updated = await Notification.findByIdAndUpdate(notificationId, update, { new: true });
  await refreshAppointmentSummary(updated.appointment);
  return updated;
};

const getNotificationSummaryForAppointments = async (appointmentIds) => {
  if (!appointmentIds || appointmentIds.length === 0) {
    return {};
  }

  const notifications = await Notification.find({
    channel: 'whatsapp',
    appointment: { $in: appointmentIds }
  }).sort({ createdAt: -1 }).lean();

  const map = {};

  notifications.forEach((notif) => {
    const appointmentId = notif.appointment?.toString();
    if (!appointmentId) return;

    if (!map[appointmentId]) {
      map[appointmentId] = {};
    }

    if (!map[appointmentId][notif.type]) {
      map[appointmentId][notif.type] = notif;
    }
  });

  return map;
};

module.exports = {
  queueConfirmationNotification,
  ensureReminderNotification,
  processPendingNotifications,
  retryNotificationById,
  resolveNotification,
  refreshAppointmentSummary,
  getNotificationSummaryForAppointments,
  attemptNotificationSend
};
