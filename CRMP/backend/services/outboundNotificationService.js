const Notification = require('../models/Notification');
const Appointment = require('../models/Appointment');
const {
  buildMessageBody,
  sendWhatsAppMessage,
  computeReminderSchedule,
  computeMorningReminderSchedule,
  getAppointmentDateTime,
  getReminderLeadMinutes,
  getMorningReminderHour,
  isMorningReminderEnabled,
  getActiveProvider,
  isWhatsAppEnabled,
  REMINDER_NOTIFICATION_TYPE,
  MORNING_REMINDER_NOTIFICATION_TYPE
} = require('./whatsappService');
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
  const phone = normalizePhoneNumber(appointment?.patient?.phone);
  if (!phone) return null;

  // Un numéro exploitable fait entre 8 et 15 chiffres ("+212" seul est invalide).
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.length < 8 || digits.length > 15) return null;

  return phone;
};

const resolveRecipient = (appointment) => {
  const phone = normalizeRecipientPhone(appointment);
  if (phone) return { phone };

  const raw = appointment?.patient?.phone;
  if (!raw || !String(raw).trim()) {
    return { error: 'Numéro de téléphone du patient manquant' };
  }
  return { error: `Numéro de téléphone du patient invalide (${raw})` };
};

// Les rappels (classique 3 h avant et rappel du matin 07:00) partagent la même
// validation avant envoi et le même traitement du numéro du patient.
const isReminderType = (type) =>
  type === REMINDER_NOTIFICATION_TYPE || type === MORNING_REMINDER_NOTIFICATION_TYPE;

const computeScheduleForType = (type, appointment) =>
  type === MORNING_REMINDER_NOTIFICATION_TYPE
    ? computeMorningReminderSchedule(appointment)
    : computeReminderSchedule(appointment);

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

const handleMissingPhoneNumber = async ({ appointment, type, message, errorMessage = 'Numéro de téléphone du patient manquant' }) => {
  // Un numéro invalide ne doit pas empiler plusieurs lignes d'échec.
  const existing = await Notification.findOne({
    channel: 'whatsapp',
    appointment: appointment?._id,
    type,
    status: { $ne: 'sent' }
  }).sort({ createdAt: -1 });

  if (existing) {
    existing.status = 'failed';
    existing.error = errorMessage;
    existing.retries = MAX_AUTO_RETRIES;
    existing.scheduledAt = null;
    existing.lastAttemptAt = new Date();
    existing.metadata = { ...(existing.metadata || {}), reason: 'missing_phone' };
    await existing.save();
    await refreshAppointmentSummary(appointment?._id);
    return existing;
  }

  const notification = await Notification.create({
    channel: 'whatsapp',
    appointment: appointment?._id,
    patient: appointment?.patient?._id,
    kine: appointment?.kine?._id,
    type,
    message,
    status: 'failed',
    error: errorMessage,
    retries: MAX_AUTO_RETRIES,
    maxRetries: MAX_AUTO_RETRIES,
    scheduledAt: null,
    metadata: { reason: 'missing_phone' }
  });

  await refreshAppointmentSummary(appointment?._id);
  return notification;
};

// "<appointmentId>:<type>" — valeur du champ `dedupeKey` (index unique).
const buildDedupeKey = (appointmentId, type) =>
  appointmentId && type ? `${String(appointmentId)}:${type}` : undefined;

const createWhatsAppNotification = async ({ appointment, type, message, phoneNumber, scheduledAt, maxRetries = MAX_AUTO_RETRIES, metadata = {}, dedupeKey }) => {
  const notification = await Notification.create({
    channel: 'whatsapp',
    appointment: appointment?._id,
    patient: appointment?.patient?._id,
    kine: appointment?.kine?._id,
    type,
    dedupeKey,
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

// Arrête définitivement un rappel (sans déclencher de message de réclamation).
const cancelReminder = async ({ notification, reason, logMessage }) => {
  console.log(`[WhatsApp] ${logMessage}`);
  return finalizeNotificationProcessing(notification._id, {
    status: 'failed',
    error: reason,
    lastAttemptAt: new Date(),
    scheduledAt: null
  });
};

// Vérifie qu'un rappel est toujours valide juste avant l'envoi :
// rendez-vous existant, toujours programmé, créneau inchangé.
const precheckReminder = async ({ notification, appointment }) => {
  const ctx = `RDV ${notification.appointment}`;
  const now = new Date();
  const appointmentStart = getAppointmentDateTime(appointment);

  if (!appointmentStart) {
    return {
      proceed: false,
      result: await cancelReminder({
        notification,
        reason: 'Rappel annulé : date ou heure du rendez-vous invalide',
        logMessage: `Rappel ignoré (${ctx}) : date ou heure invalide`
      })
    };
  }

  const status = String(appointment.status || 'scheduled');
  if (status !== 'scheduled') {
    return {
      proceed: false,
      result: await cancelReminder({
        notification,
        reason: `Rappel annulé : rendez-vous ${status}`,
        logMessage: `Rappel ignoré (${ctx}) : le rendez-vous n'est plus programmé (statut "${status}")`
      })
    };
  }

  if (appointmentStart.getTime() <= now.getTime()) {
    return {
      proceed: false,
      result: await cancelReminder({
        notification,
        reason: 'Rappel annulé : rendez-vous déjà commencé',
        logMessage: `Rappel ignoré (${ctx}) : le rendez-vous est déjà passé`
      })
    };
  }

  // Créneau déplacé depuis la programmation : on reprogramme au lieu
  // d'envoyer un rappel contenant une date/heure périmée.
  const slotStart = appointmentStart.toISOString();
  const programmedSlot = notification.metadata?.slotStart;
  if (programmedSlot && programmedSlot !== slotStart) {
    const newScheduledAt = computeScheduleForType(notification.type, appointment);
    const scheduledAt = !newScheduledAt || newScheduledAt < now
      ? new Date(now.getTime() + 60 * 1000)
      : newScheduledAt;

    const scheduleMetadata = notification.type === MORNING_REMINDER_NOTIFICATION_TYPE
      ? { 'metadata.hour': getMorningReminderHour() }
      : { 'metadata.leadMinutes': getReminderLeadMinutes() };

    const updated = await finalizeNotificationProcessing(notification._id, {
      status: 'pending',
      error: null,
      retries: 0,
      scheduledAt,
      phoneNumber: normalizeRecipientPhone(appointment) || notification.phoneNumber,
      message: buildMessageBody(appointment, notification.type),
      'metadata.slotStart': slotStart,
      ...scheduleMetadata
    });

    console.log(`[WhatsApp] Rappel reprogrammé (${ctx}) : créneau ${programmedSlot} -> ${slotStart}, envoi à ${scheduledAt.toISOString()}`);
    await refreshAppointmentSummary(notification.appointment);
    return { proceed: false, result: updated };
  }

  return { proceed: true };
};

const performNotificationSend = async ({ notification, appointment }) => {
  if (!notification) {
    return null;
  }

  if (!isWhatsAppEnabled()) {
    console.log(`[WhatsApp] Envoi désactivé (WHATSAPP_ENABLED=false) — notification ${notification._id} ignorée`);
    return finalizeNotificationProcessing(notification._id, {
      status: 'failed',
      error: 'Envoi WhatsApp désactivé (WHATSAPP_ENABLED=false)',
      lastAttemptAt: new Date(),
      scheduledAt: null
    });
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

  // Un rappel n'est envoyé que si le rendez-vous est toujours valide.
  if (isReminderType(notification.type)) {
    const precheck = await precheckReminder({ notification, appointment: hydratedAppointment });
    if (!precheck.proceed) {
      return precheck.result;
    }
  }

  // Rappel : on utilise toujours le numéro WhatsApp actuellement enregistré
  // côté patient (il peut avoir été modifié entre la programmation et l'envoi).
  const recipientPhone = isReminderType(notification.type)
    ? normalizeRecipientPhone(hydratedAppointment)
    : notification.phoneNumber;

  if (isReminderType(notification.type) && !recipientPhone) {
    return cancelReminder({
      notification,
      reason: 'Rappel annulé : numéro WhatsApp du patient invalide',
      logMessage: `Rappel ignoré (RDV ${notification.appointment}) : numéro WhatsApp du patient invalide ou manquant`
    });
  }

  if (!recipientPhone) {
    return handleSendFailure({
      notification,
      errorMessage: 'Numéro de téléphone non défini',
      appointment: hydratedAppointment
    });
  }

  if (recipientPhone !== notification.phoneNumber) {
    console.log(`[WhatsApp] Rappel (RDV ${notification.appointment}) : numéro patient mis à jour ${notification.phoneNumber} -> ${recipientPhone}`);
    notification.phoneNumber = recipientPhone;
    await Notification.findByIdAndUpdate(notification._id, { phoneNumber: recipientPhone });
  }

  const now = new Date();

  let messageResponse = null;
  const provider = getActiveProvider();
  const senderLabel = provider === 'openwa' ? 'OpenWA' : 'Twilio';
  try {
    console.log(`[WhatsApp] Sending ${notification.type} notification`, {
      notificationId: notification._id.toString(),
      appointment: notification.appointment?.toString?.(),
      phone: recipientPhone,
      provider,
      retries: notification.retries,
      maxRetries: notification.maxRetries,
      message: notification.message
    });

    messageResponse = await sendWhatsAppMessage({
      to: recipientPhone,
      body: notification.message
    });

    if (!messageResponse) {
      return handleSendFailure({
        notification,
        errorMessage: `Configuration ${senderLabel} indisponible`,
        appointment: hydratedAppointment
      });
    }

    const providerMessageId = messageResponse.messageId || messageResponse.sid || null;
    const updated = await finalizeNotificationProcessing(notification._id, {
      status: 'sent',
      messageSid: providerMessageId,
      sentAt: now,
      lastAttemptAt: now,
      error: null,
      retries: notification.retries || 0,
      'metadata.provider': provider,
      'metadata.messageId': providerMessageId
    });

    console.log(`[WhatsApp] Notification sent successfully`, {
      notificationId: notification._id.toString(),
      appointment: notification.appointment?.toString?.(),
      provider,
      messageId: providerMessageId,
      status: messageResponse.status,
      to: recipientPhone
    });

    if (isReminderType(notification.type)) {
      console.log(`[WhatsApp] ✅ Rappel envoyé à ${recipientPhone} (RDV ${notification.appointment}, envoyé le ${now.toISOString()})`);
    }

    await refreshAppointmentSummary(notification.appointment);
    return updated;
  } catch (error) {
    const errorMessage = error?.message || 'Erreur inconnue lors de l\'envoi WhatsApp';
    console.error(`[WhatsApp] Notification send failed`, {
      notificationId: notification._id.toString(),
      appointment: notification.appointment?.toString?.(),
      phone: recipientPhone,
      provider,
      error: errorMessage,
      code: error?.code,
      status: error?.status,
      moreInfo: error?.moreInfo
    });
    if (isReminderType(notification.type)) {
      console.error(`[WhatsApp] ❌ Rappel en échec (RDV ${notification.appointment}) -> ${errorMessage} (tentative ${(notification.retries || 0) + 1}/${notification.maxRetries || MAX_AUTO_RETRIES})`);
    }
    return handleSendFailure({
      notification,
      errorMessage,
      appointment: hydratedAppointment
    });
  }
};

// Envoi effectif d'une notification, avec verrou anti-double-envoi.
// Quand une notification repasse en "pending", le worker d'arrière-plan
// (traité toutes les 60s) peut tenter de l'envoyer en même temps que l'appel
// qui vient de la programmer : le verrou atomique garantit qu'un seul des deux
// envoie réellement le message (une seule notification par événement).
const attemptNotificationSend = async ({ notification, appointment }) => {
  if (!notification) {
    return null;
  }

  if (!notification.metadata?.processing) {
    const claimed = await Notification.findOneAndUpdate(
      {
        _id: notification._id,
        status: { $in: ['pending', 'retried'] },
        $or: [
          { 'metadata.processing': { $exists: false } },
          { 'metadata.processing': false }
        ]
      },
      { $set: { 'metadata.processing': true } },
      { new: true }
    );

    if (!claimed) {
      console.log(`[WhatsApp] Notification ${notification._id} déjà traitée ou en cours d'envoi — tentative ignorée`);
      return null;
    }
  }

  try {
    return await performNotificationSend({ notification, appointment });
  } catch (error) {
    // Un envoi interrompu ne doit pas laisser la notification verrouillée :
    // on relâche le verrou pour que le worker puisse la reprendre.
    await finalizeNotificationProcessing(notification._id, {}).catch(() => null);
    throw error;
  }
};

const queueConfirmationNotification = async (appointment, options = {}) => {
  const { force = false } = options;

  if (!appointment?._id) {
    return null;
  }

  // Exigence : pouvoir couper totalement l'envoi WhatsApp.
  if (!isWhatsAppEnabled()) {
    console.log(`[WhatsApp] Envoi désactivé (WHATSAPP_ENABLED=false) — confirmation du RDV ${appointment._id} ignorée`);
    return null;
  }

  const { phone, error: phoneError } = resolveRecipient(appointment);
  const message = buildMessageBody(appointment, 'confirmation');

  // Anti-doublon : un rendez-vous ne possède qu'une seule confirmation.
  const existing = await Notification.findOne({
    channel: 'whatsapp',
    appointment: appointment._id,
    type: 'confirmation'
  }).sort({ createdAt: -1 });

  if (existing) {
    if (!force) {
      console.log(`[WhatsApp] Confirmation déjà ${existing.status} pour le RDV ${appointment._id} — doublon évité`);
      await refreshAppointmentSummary(appointment._id);
      return existing;
    }

    if (!phone) {
      existing.error = phoneError;
      existing.lastAttemptAt = new Date();
      await existing.save();
      await refreshAppointmentSummary(appointment._id);
      return existing;
    }

    // Renvoi manuel : on réutilise la même ligne (aucun second envoi possible
    // n'est créé, la ligne reste unique pour ce rendez-vous).
    existing.message = message;
    existing.phoneNumber = phone;
    existing.status = 'pending';
    existing.retries = 0;
    existing.maxRetries = MAX_AUTO_RETRIES;
    existing.scheduledAt = new Date();
    existing.lastAttemptAt = new Date();
    existing.error = null;
    await existing.save();
    await refreshAppointmentSummary(appointment._id);
    return attemptNotificationSend({ notification: existing, appointment });
  }

  if (!phone) {
    return handleMissingPhoneNumber({
      appointment,
      type: 'confirmation',
      message,
      errorMessage: phoneError
    });
  }

  let notification;
  try {
    notification = await createWhatsAppNotification({
      appointment,
      type: 'confirmation',
      message,
      phoneNumber: phone,
      scheduledAt: new Date(),
      dedupeKey: buildDedupeKey(appointment._id, 'confirmation'),
      metadata: {
        origin: 'appointment_creation',
        provider: getActiveProvider()
      }
    });
  } catch (error) {
    if (error?.code === 11000) {
      console.log(`[WhatsApp] Confirmation déjà créée pour le RDV ${appointment._id} — doublon évité`);
      return null;
    }
    throw error;
  }

  return attemptNotificationSend({ notification, appointment });
};

// Envoi d'un message lié à un événement du rendez-vous (annulation, modification).
// Une seule notification par rendez-vous et par type (réutilisation de la ligne
// existante), avec un nouvel envoi uniquement quand un nouvel événement est enregistré
// (identifié par `updatedAt` du rendez-vous).
const queueEventNotification = async (appointment, { type, origin, label }) => {
  if (!appointment?._id) {
    return null;
  }

  if (!isWhatsAppEnabled()) {
    console.log(`[WhatsApp] Envoi désactivé (WHATSAPP_ENABLED=false) — ${label.toLowerCase()} du RDV ${appointment._id} ignorée`);
    return null;
  }

  const message = buildMessageBody(appointment, type);
  const { phone, error: phoneError } = resolveRecipient(appointment);
  // Clé d'événement : identifie l'événement en cours ( updatedAt du rendez-vous ).
  const eventKey = appointment.updatedAt ? new Date(appointment.updatedAt).toISOString() : null;

  const existing = await Notification.findOne({
    channel: 'whatsapp',
    appointment: appointment._id,
    type
  }).sort({ createdAt: -1 });

  if (existing) {
    if (existing.status === 'sent' && eventKey && existing.metadata?.eventKey === eventKey) {
      console.log(`[WhatsApp] ${label} du RDV ${appointment._id} déjà notifiée — doublon évité`);
      await refreshAppointmentSummary(appointment._id);
      return existing;
    }

    if (!phone) {
      existing.status = 'failed';
      existing.error = phoneError;
      existing.lastAttemptAt = new Date();
      await existing.save();
      await refreshAppointmentSummary(appointment._id);
      return existing;
    }

    existing.message = message;
    existing.phoneNumber = phone;
    existing.status = 'pending';
    existing.retries = 0;
    existing.maxRetries = MAX_AUTO_RETRIES;
    existing.scheduledAt = new Date();
    existing.lastAttemptAt = new Date();
    existing.error = null;
    existing.metadata = {
      ...(existing.metadata || {}),
      origin,
      eventKey,
      provider: getActiveProvider()
    };
    await existing.save();

    console.log(`[WhatsApp] ${label} du RDV ${appointment._id} → notification relancée vers ${phone}`);
    await refreshAppointmentSummary(appointment._id);
    return attemptNotificationSend({ notification: existing, appointment });
  }

  if (!phone) {
    console.log(`[WhatsApp] ${label} du RDV ${appointment._id} non notifiée : ${phoneError}`);
    return handleMissingPhoneNumber({
      appointment,
      type,
      message,
      errorMessage: phoneError
    });
  }

  let notification;
  try {
    notification = await createWhatsAppNotification({
      appointment,
      type,
      message,
      phoneNumber: phone,
      scheduledAt: new Date(),
      dedupeKey: buildDedupeKey(appointment._id, type),
      metadata: {
        origin,
        eventKey,
        provider: getActiveProvider()
      }
    });
  } catch (error) {
    if (error?.code === 11000) {
      console.log(`[WhatsApp] ${label} du RDV ${appointment._id} déjà notifiée — doublon évité`);
      return null;
    }
    throw error;
  }

  console.log(`[WhatsApp] ${label} du RDV ${appointment._id} → message programmé vers ${phone}`);
  return attemptNotificationSend({ notification, appointment });
};

// Message d'annulation envoyé lors de la suppression ou de l'annulation d'un rendez-vous.
// Une seule notification par annulation ; un nouvel envoi seulement après réactivation
// puis ré-annulation.
const queueCancellationNotification = (appointment) => queueEventNotification(appointment, {
  type: 'cancellation',
  origin: 'appointment_cancellation',
  label: 'Annulation'
});

// Message envoyé immédiatement au patient quand la date ou l'heure d'un rendez-vous
// est modifiée. Une seule notification par modification enregistrée.
const queueModificationNotification = (appointment) => queueEventNotification(appointment, {
  type: 'modification',
  origin: 'appointment_modification',
  label: 'Modification'
});

const ensureReminderNotification = async (appointment) => {
  if (!isWhatsAppEnabled()) {
    console.log(`[WhatsApp] Envoi désactivé (WHATSAPP_ENABLED=false) — rappel du RDV ${appointment?._id} ignoré`);
    return null;
  }

  if (!appointment?._id) {
    return null;
  }

  // Un rendez-vous annulé / terminé ne doit plus recevoir de rappel.
  const appointmentStatus = String(appointment.status || 'scheduled');
  if (appointmentStatus !== 'scheduled') {
    const existingReminder = await Notification.findOne({
      channel: 'whatsapp',
      appointment: appointment._id,
      type: 'reminder'
    }).sort({ createdAt: -1 });

    if (!existingReminder) {
      console.log(`[WhatsApp] Rappel du RDV ${appointment._id} non programmé : rendez-vous ${appointmentStatus}`);
      return null;
    }

    if (existingReminder.status !== 'failed') {
      existingReminder.status = 'failed';
      existingReminder.error = `Rappel annulé : rendez-vous ${appointmentStatus}`;
      existingReminder.scheduledAt = null;
      existingReminder.lastAttemptAt = new Date();
      await existingReminder.save();
      console.log(`[WhatsApp] ❌ Rappel annulé (RDV ${appointment._id}) : rendez-vous ${appointmentStatus}`);
      await refreshAppointmentSummary(appointment._id);
    }

    return existingReminder;
  }

  const { phone, error: phoneError } = resolveRecipient(appointment);
  const message = buildMessageBody(appointment, 'reminder');

  if (!phone) {
    console.log(`[WhatsApp] Rappel du RDV ${appointment._id} non programmé : ${phoneError}`);
    return handleMissingPhoneNumber({
      appointment,
      type: 'reminder',
      message,
      errorMessage: phoneError
    });
  }

  const appointmentStart = getAppointmentDateTime(appointment);
  const plannedAt = computeReminderSchedule(appointment);
  if (!appointmentStart || !plannedAt) {
    console.warn(`[WhatsApp] Rappel du RDV ${appointment._id} non programmé : date ou heure invalide`);
    return null;
  }

  const leadMinutes = getReminderLeadMinutes();
  const nowMs = Date.now();
  // Rendez-vous déjà trop proche : le rappel part dans la minute qui suit.
  const isLate = plannedAt.getTime() < nowMs;
  const safeScheduledAt = isLate ? new Date(nowMs + 60 * 1000) : plannedAt;
  const slotStart = appointmentStart.toISOString();
  const reminderMetadata = {
    origin: 'appointment_reminder',
    slotStart,
    leadMinutes,
    provider: getActiveProvider()
  };

  if (isLate) {
    console.log(`[WhatsApp] Rappel du RDV ${appointment._id} : rendez-vous à moins de ${leadMinutes} min — envoi programmé dans 60 s`);
  }

  // Anti-doublon : UNE SEULE ligne de rappel par rendez-vous.
  const existing = await Notification.findOne({
    channel: 'whatsapp',
    appointment: appointment._id,
    type: 'reminder'
  }).sort({ createdAt: -1 });

  if (existing) {
    const sameSlot = existing.metadata?.slotStart === slotStart;

    if (existing.status === 'sent' && sameSlot) {
      console.log(`[WhatsApp] Rappel déjà envoyé pour le RDV ${appointment._id} — doublon évité`);
      await refreshAppointmentSummary(appointment._id);
      return existing;
    }

    const previousStatus = existing.status;
    existing.message = message;
    existing.phoneNumber = phone;
    existing.scheduledAt = safeScheduledAt;
    existing.status = 'pending';
    existing.retries = 0;
    existing.maxRetries = MAX_AUTO_RETRIES;
    existing.error = null;
    existing.metadata = { ...(existing.metadata || {}), ...reminderMetadata };
    await existing.save();

    console.log(`[WhatsApp] Rappel du RDV ${appointment._id} programmé pour ${safeScheduledAt.toISOString()} (${leadMinutes} min avant le RDV, créneau ${slotStart}${previousStatus !== 'pending' ? `, réactivation depuis "${previousStatus}"` : ''})`);
    await refreshAppointmentSummary(appointment._id);
    return existing;
  }

  let created;
  try {
    created = await createWhatsAppNotification({
      appointment,
      type: 'reminder',
      message,
      phoneNumber: phone,
      scheduledAt: safeScheduledAt,
      dedupeKey: buildDedupeKey(appointment._id, 'reminder'),
      metadata: reminderMetadata
    });
  } catch (error) {
    if (error?.code === 11000) {
      console.log(`[WhatsApp] Rappel déjà créé pour le RDV ${appointment._id} — doublon évité`);
      return null;
    }
    throw error;
  }

  console.log(`[WhatsApp] Rappel du RDV ${appointment._id} programmé pour ${safeScheduledAt.toISOString()} (${leadMinutes} min avant le RDV, créneau ${slotStart})`);
  return created;
};

// ---------------------------------------------------------------------------
// Rappel du matin : programmé à 07:00 (heure locale) le jour du rendez-vous.
// Une seule notification par rendez-vous ; annulée si le rendez-vous est
// annulé, supprimé ou déjà commencé.
// ---------------------------------------------------------------------------
const ensureMorningReminderNotification = async (appointment) => {
  if (!appointment?._id) {
    return null;
  }

  if (!isMorningReminderEnabled()) {
    console.log(`[WhatsApp] Rappel du matin désactivé (WHATSAPP_ENABLED=false ou WHATSAPP_MORNING_REMINDER_ENABLED=false) — RDV ${appointment._id} ignoré`);
    return null;
  }

  const findExisting = () => Notification.findOne({
    channel: 'whatsapp',
    appointment: appointment._id,
    type: MORNING_REMINDER_NOTIFICATION_TYPE
  }).sort({ createdAt: -1 });

  const cancelExisting = async (reason, logMessage) => {
    const existingReminder = await findExisting();
    if (!existingReminder) {
      console.log(`[WhatsApp] Rappel du matin du RDV ${appointment._id} non programmé : ${logMessage}`);
      return null;
    }

    if (existingReminder.status !== 'failed') {
      existingReminder.status = 'failed';
      existingReminder.error = `Rappel annulé : ${reason}`;
      existingReminder.scheduledAt = null;
      existingReminder.lastAttemptAt = new Date();
      await existingReminder.save();
      console.log(`[WhatsApp] ❌ Rappel du matin annulé (RDV ${appointment._id}) : ${logMessage}`);
      await refreshAppointmentSummary(appointment._id);
    }

    return existingReminder;
  };

  // Un rendez-vous annulé / terminé ne doit plus recevoir de rappel.
  const appointmentStatus = String(appointment.status || 'scheduled');
  if (appointmentStatus !== 'scheduled') {
    return cancelExisting(`rendez-vous ${appointmentStatus}`, `rendez-vous ${appointmentStatus}`);
  }

  const { phone, error: phoneError } = resolveRecipient(appointment);
  const message = buildMessageBody(appointment, MORNING_REMINDER_NOTIFICATION_TYPE);

  if (!phone) {
    console.log(`[WhatsApp] Rappel du matin du RDV ${appointment._id} non programmé : ${phoneError}`);
    return handleMissingPhoneNumber({
      appointment,
      type: MORNING_REMINDER_NOTIFICATION_TYPE,
      message,
      errorMessage: phoneError
    });
  }

  const appointmentStart = getAppointmentDateTime(appointment);
  const plannedAt = computeMorningReminderSchedule(appointment);
  if (!appointmentStart || !plannedAt) {
    console.warn(`[WhatsApp] Rappel du matin du RDV ${appointment._id} non programmé : date ou heure invalide`);
    return null;
  }

  const hour = getMorningReminderHour();
  const nowMs = Date.now();
  const slotStart = appointmentStart.toISOString();

  // Rendez-vous déjà commencé : aucun rappel du matin.
  if (appointmentStart.getTime() <= nowMs) {
    return cancelExisting('rendez-vous déjà commencé', 'rendez-vous déjà commencé');
  }

  // 07:00 du jour déjà passé (rendez-vous pris dans la journée) :
  // le rappel part dans la minute qui suit pour informer le patient.
  const isLate = plannedAt.getTime() < nowMs;
  const safeScheduledAt = isLate ? new Date(nowMs + 60 * 1000) : plannedAt;
  const reminderMetadata = {
    origin: 'appointment_morning_reminder',
    slotStart,
    hour,
    provider: getActiveProvider()
  };

  if (isLate) {
    console.log(`[WhatsApp] Rappel du matin du RDV ${appointment._id} : ${String(hour).padStart(2, '0')}h00 déjà passé — envoi programmé dans 60 s`);
  }

  // Anti-doublon : UNE SEULE ligne de rappel du matin par rendez-vous.
  const existing = await findExisting();

  if (existing) {
    const sameSlot = existing.metadata?.slotStart === slotStart;

    if (existing.status === 'sent' && sameSlot) {
      console.log(`[WhatsApp] Rappel du matin déjà envoyé pour le RDV ${appointment._id} — doublon évité`);
      await refreshAppointmentSummary(appointment._id);
      return existing;
    }

    const previousStatus = existing.status;
    existing.message = message;
    existing.phoneNumber = phone;
    existing.scheduledAt = safeScheduledAt;
    existing.status = 'pending';
    existing.retries = 0;
    existing.maxRetries = MAX_AUTO_RETRIES;
    existing.error = null;
    existing.metadata = { ...(existing.metadata || {}), ...reminderMetadata };
    await existing.save();

    console.log(`[WhatsApp] Rappel du matin du RDV ${appointment._id} programmé pour ${safeScheduledAt.toISOString()} (jour du RDV à ${String(hour).padStart(2, '0')}h00, créneau ${slotStart}${previousStatus !== 'pending' ? `, réactivation depuis "${previousStatus}"` : ''})`);
    await refreshAppointmentSummary(appointment._id);
    return existing;
  }

  let created;
  try {
    created = await createWhatsAppNotification({
      appointment,
      type: MORNING_REMINDER_NOTIFICATION_TYPE,
      message,
      phoneNumber: phone,
      scheduledAt: safeScheduledAt,
      dedupeKey: buildDedupeKey(appointment._id, MORNING_REMINDER_NOTIFICATION_TYPE),
      metadata: reminderMetadata
    });
  } catch (error) {
    if (error?.code === 11000) {
      console.log(`[WhatsApp] Rappel du matin déjà créé pour le RDV ${appointment._id} — doublon évité`);
      return null;
    }
    throw error;
  }

  console.log(`[WhatsApp] Rappel du matin du RDV ${appointment._id} programmé pour ${safeScheduledAt.toISOString()} (jour du RDV à ${String(hour).padStart(2, '0')}h00, créneau ${slotStart})`);
  return created;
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
  queueCancellationNotification,
  queueModificationNotification,
  ensureReminderNotification,
  ensureMorningReminderNotification,
  processPendingNotifications,
  retryNotificationById,
  resolveNotification,
  refreshAppointmentSummary,
  getNotificationSummaryForAppointments,
  attemptNotificationSend
};
