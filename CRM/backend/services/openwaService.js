const axios = require('axios');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { normalizePhoneNumber } = require('../utils/phone');

const REQUEST_TIMEOUT_MS = 30000;
const SESSION_TIMEOUT_MS = 10000;

// Notification type used to guarantee one WhatsApp confirmation per appointment.
const CONFIRMATION_NOTIFICATION_TYPE = 'appointment:whatsapp-confirmation';
// Notification type used to guarantee one WhatsApp cancellation per appointment.
const CANCELLATION_NOTIFICATION_TYPE = 'appointment:whatsapp-cancellation';
// Notification type used to send ONE WhatsApp notice per recorded modification.
const MODIFICATION_NOTIFICATION_TYPE = 'appointment:whatsapp-modification';

// OpenWA reports `ready` when the WhatsApp engine is connected (`connected` kept as alias).
const CONNECTED_SESSION_STATUSES = ['ready', 'connected', 'working'];

const TRUTHY = ['true', '1', 'yes', 'y', 'on'];
const FALSY = ['false', '0', 'no', 'n', 'off'];

const getEnv = (key) => String(process.env[key] ?? '').trim();

const getConfig = () => ({
  apiUrl: getEnv('OPENWA_API_URL').replace(/\/+$/, ''),
  sessionId: getEnv('OPENWA_SESSION_ID'),
  apiKey: getEnv('OPENWA_API_KEY')
});

const isConfigured = () => {
  const { apiUrl, sessionId, apiKey } = getConfig();
  return Boolean(apiUrl && sessionId && apiKey);
};

// Master switch for outbound WhatsApp (set WHATSAPP_ENABLED=false to disable).
const isWhatsAppEnabled = () => {
  const raw = getEnv('WHATSAPP_ENABLED').toLowerCase();
  if (!raw) return true;
  if (FALSY.includes(raw)) return false;
  if (TRUTHY.includes(raw)) return true;
  return true;
};

const buildChatId = (phoneNumber) => {
  const raw = String(phoneNumber ?? '').trim();
  if (!raw) {
    throw new Error('Numéro de téléphone invalide');
  }
  if (raw.includes('@')) {
    const [id] = raw.split('@');
    const digits = String(id).replace(/[^0-9]/g, '');
    if (digits.length < 8) {
      throw new Error('Numéro de téléphone invalide');
    }
    return `${digits}@c.us`;
  }

  const normalized = normalizePhoneNumber(raw);
  const digits = String(normalized || '').replace(/[^0-9]/g, '');
  if (digits.length < 8) {
    throw new Error('Numéro de téléphone invalide');
  }
  return `${digits}@c.us`;
};

const authHeaders = () => {
  const { apiKey } = getConfig();
  return {
    'x-api-key': apiKey,
    'Content-Type': 'application/json'
  };
};

// GET /api/sessions/{sessionId} -> { id, status, phone, ... }
async function getSession() {
  if (!isConfigured()) {
    throw new Error('OpenWA n\'est pas configuré (OPENWA_API_URL, OPENWA_SESSION_ID, OPENWA_API_KEY requis)');
  }
  const { apiUrl, sessionId } = getConfig();
  const response = await axios.get(`${apiUrl}/api/sessions/${sessionId}`, {
    headers: authHeaders(),
    timeout: SESSION_TIMEOUT_MS
  });
  return response.data;
}

const isSessionConnected = (session) => {
  const status = String(session?.status ?? '').toLowerCase();
  return CONNECTED_SESSION_STATUSES.includes(status);
};

// Requirement: never send unless the OpenWA session is connected.
async function assertSessionConnected() {
  let session;
  try {
    session = await getSession();
  } catch (error) {
    const err = new Error(`Impossible de vérifier la session OpenWA: ${error.message}`);
    err.cause = error;
    throw err;
  }

  if (!isSessionConnected(session)) {
    throw new Error(`Session OpenWA non connectée (statut: ${session?.status || 'inconnu'})`);
  }

  return session;
}

async function postTextMessage(chatId, message) {
  const { apiUrl, sessionId } = getConfig();
  const url = `${apiUrl}/api/sessions/${sessionId}/messages/send-text`;

  let response;
  try {
    response = await axios.post(
      url,
      { chatId, text: String(message) },
      {
        headers: authHeaders(),
        timeout: REQUEST_TIMEOUT_MS
      }
    );
  } catch (error) {
    const status = error.response?.status;
    const details = error.response?.data;
    const err = new Error(status
      ? `Échec de l'envoi OpenWA (HTTP ${status})`
      : `Échec de l'envoi OpenWA: ${error.message}`);
    err.status = status || null;
    err.details = details;
    console.error('[OpenWA] send error:', err.message, details ? JSON.stringify(details) : '');
    throw err;
  }

  const messageId = response.data?.messageId
    || response.data?.id
    || response.data?._id
    || null;

  return {
    success: true,
    chatId,
    messageId,
    response: response.data
  };
}

async function sendWhatsAppMessage(phoneNumber, message, options = {}) {
  const { skipSessionCheck = false } = options;

  if (!isWhatsAppEnabled()) {
    throw new Error('Envoi WhatsApp désactivé (WHATSAPP_ENABLED=false)');
  }
  if (!isConfigured()) {
    throw new Error('OpenWA n\'est pas configuré (OPENWA_API_URL, OPENWA_SESSION_ID, OPENWA_API_KEY requis)');
  }
  if (!phoneNumber) {
    throw new Error('Numéro de téléphone manquant');
  }
  if (message === undefined || message === null || String(message).trim() === '') {
    throw new Error('Message manquant');
  }

  const chatId = buildChatId(phoneNumber);

  if (!skipSessionCheck) {
    await assertSessionConnected();
  }

  return postTextMessage(chatId, message);
}

const formatDateFr = (value) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

const personName = (person, fallback) => {
  if (!person || typeof person !== 'object') return fallback;
  const name = [person.firstName, person.lastName].filter(Boolean).join(' ').trim();
  return name || fallback;
};

const buildAppointmentConfirmationMessage = (appointment, patient) => {
  const patientName = personName(patient, 'Patient');
  const kineName = personName(appointment?.kine, 'votre kinésithérapeute');
  const serviceName = typeof appointment?.service === 'object' && appointment?.service?.name
    ? appointment.service.name
    : 'votre séance';
  const dateStr = formatDateFr(appointment?.date);
  const timeStr = appointment?.time ? String(appointment.time) : '';

  const lines = [`Bonjour ${patientName},`, '', 'Votre rendez-vous au cabinet PhysioBader Kiné est confirmé.', ''];

  if (dateStr) lines.push(`Date : ${dateStr}`);
  if (timeStr) lines.push(`Heure : ${timeStr}`);
  lines.push(`Kinésithérapeute : ${kineName}`);
  lines.push(`Service : ${serviceName}`);
  lines.push('');
  lines.push('En cas d\'empêchement, merci de nous prévenir à l\'avance.');
  lines.push('');
  lines.push('Cabinet PhysioBader Kiné - KinéCare');

  return lines.join('\n');
};

const buildAppointmentCancellationMessage = (appointment, patient) => {
  const patientName = personName(patient, 'Patient');
  const kineName = personName(appointment?.kine, 'votre kinésithérapeute');
  const serviceName = typeof appointment?.service === 'object' && appointment?.service?.name
    ? appointment.service.name
    : 'votre séance';
  const dateStr = formatDateFr(appointment?.date);
  const timeStr = appointment?.time ? String(appointment.time) : '';

  const lines = [`Bonjour ${patientName},`, ''];
  lines.push('Votre rendez-vous au cabinet PhysioBader Kiné a été annulé.');
  lines.push('');
  if (dateStr) lines.push(`Date : ${dateStr}`);
  if (timeStr) lines.push(`Heure : ${timeStr}`);
  lines.push(`Kinésithérapeute : ${kineName}`);
  lines.push(`Service : ${serviceName}`);
  lines.push('');
  lines.push('Pour prendre un nouveau rendez-vous, contactez le cabinet.');
  lines.push('');
  lines.push('Cabinet PhysioBader Kiné - KinéCare');

  return lines.join('\n');
};

// Sent when an appointment is modified: highlights the new date / time.
const buildAppointmentModificationMessage = (appointment, patient, previous = {}) => {
  const patientName = personName(patient, 'Patient');
  const kineName = personName(appointment?.kine, 'votre kinésithérapeute');
  const serviceName = typeof appointment?.service === 'object' && appointment?.service?.name
    ? appointment.service.name
    : 'votre séance';
  const dateStr = formatDateFr(appointment?.date);
  const timeStr = appointment?.time ? String(appointment.time) : '';
  const previousDateStr = formatDateFr(previous?.date);
  const previousTimeStr = previous?.time ? String(previous.time) : '';

  const lines = [`Bonjour ${patientName},`, ''];
  lines.push('Votre rendez-vous au cabinet PhysioBader Kiné a été modifié.');
  lines.push('');
  if (previousDateStr && previousDateStr !== dateStr) lines.push(`Ancienne date : ${previousDateStr}`);
  if (previousTimeStr && timeStr && previousTimeStr !== timeStr) lines.push(`Ancienne heure : ${previousTimeStr}`);
  if (dateStr) lines.push(`Nouvelle date : ${dateStr}`);
  if (timeStr) lines.push(`Nouvelle heure : ${timeStr}`);
  lines.push(`Kinésithérapeute : ${kineName}`);
  lines.push(`Service : ${serviceName}`);
  lines.push('');
  lines.push('Merci de prendre note de ces nouvelles informations.');
  lines.push('');
  lines.push('Cabinet PhysioBader Kiné - KinéCare');

  return lines.join('\n');
};

const resolvePatient = async (patientRef) => {
  if (!patientRef) return null;
  if (typeof patientRef === 'object' && patientRef.phone !== undefined && patientRef._id) {
    return patientRef;
  }
  const id = typeof patientRef === 'object' && patientRef._id ? patientRef._id : patientRef;
  try {
    return await User.findById(id).select('firstName lastName phone role');
  } catch (error) {
    console.error('[OpenWA] Impossible de charger le patient:', error.message);
    return null;
  }
};

const notificationFilter = (appointmentId, type, dedupeKey) => ({
  appointment: appointmentId,
  channel: 'whatsapp',
  type,
  ...(dedupeKey ? { dedupeKey } : {})
});

// Value of the unique `dedupeKey` field (DB-level duplicate protection).
const buildDedupeKey = (appointmentId, type) =>
  appointmentId && type ? `${String(appointmentId)}:${type}` : undefined;

// One dedupe key per RECORDED modification (appointment revision), so each saved
// modification gets exactly one message while a retry of the same event is blocked.
const buildModificationDedupeKey = (appointment) => {
  const appointmentId = appointment?._id;
  if (!appointmentId) return undefined;
  const revision = appointment.updatedAt
    ? new Date(appointment.updatedAt).getTime()
    : Date.now();
  const date = appointment.date ? new Date(appointment.date).getTime() : 'na';
  const time = appointment.time || 'na';
  return `${String(appointmentId)}:${MODIFICATION_NOTIFICATION_TYPE}:${revision}:${date}:${time}`;
};

// Atomically reserve the single message slot for this appointment + type.
// A `dedupeKey` override scopes the slot to one specific event (modification).
const claimAppointmentNotification = async ({ appointmentId, type, dedupeKey, patient, kine, chatId, message }) => {
  const key = dedupeKey || buildDedupeKey(appointmentId, type);
  const filter = notificationFilter(appointmentId, type, dedupeKey);
  const existing = await Notification.findOne(filter).sort({ createdAt: -1 });

  if (existing) {
    if (existing.status === 'sent') {
      return { proceed: false, reason: 'already_sent', notification: existing };
    }
    if ((existing.retries || 0) >= (existing.maxRetries || 3)) {
      return { proceed: false, reason: 'retries_exhausted', notification: existing };
    }
    existing.status = 'pending';
    existing.retries = (existing.retries || 0) + 1;
    existing.lastAttemptAt = new Date();
    existing.error = undefined;
    await existing.save();
    return { proceed: true, reason: 'retry', notification: existing };
  }

  try {
    const notification = await Notification.create({
      channel: 'whatsapp',
      recipient: patient?._id,
      patient: patient?._id,
      kine: kine || undefined,
      appointment: appointmentId,
      phoneNumber: chatId,
      type,
      dedupeKey: key,
      message,
      status: 'pending',
      retries: 0,
      maxRetries: 3,
      lastAttemptAt: new Date(),
      metadata: {
        provider: 'openwa',
        origin: type === CANCELLATION_NOTIFICATION_TYPE
          ? 'appointment_cancellation'
          : type === MODIFICATION_NOTIFICATION_TYPE
            ? 'appointment_modification'
            : 'appointment_confirmation',
        chatId
      }
    });
    return { proceed: true, reason: 'claimed', notification };
  } catch (error) {
    if (error?.code === 11000) {
      return { proceed: false, reason: 'duplicate' };
    }
    throw error;
  }
};

const persistSent = async (notification, result) => {
  if (!notification) return;
  try {
    notification.status = 'sent';
    notification.sentAt = new Date();
    notification.lastAttemptAt = new Date();
    notification.error = undefined;
    notification.messageSid = result?.messageId || undefined;
    notification.metadata = {
      ...(notification.metadata || {}),
      provider: 'openwa',
      messageId: result?.messageId || null
    };
    await notification.save();
  } catch (error) {
    console.error('[OpenWA] Impossible d\'enregistrer la notification envoyée:', error.message);
  }
};

const persistFailure = async (notification, error) => {
  if (!notification) return;
  try {
    notification.status = 'failed';
    notification.lastAttemptAt = new Date();
    notification.error = String(error?.message || error).slice(0, 500);
    await notification.save();
  } catch (saveError) {
    console.error('[OpenWA] Impossible d\'enregistrer l\'échec de notification:', saveError.message);
  }
};

// Core entry point: sends (once per type) one appointment message to the patient.
// Never throws for "disabled / not configured / no phone / session down":
// it only throws when the actual WhatsApp send fails (callers must .catch()).
async function sendAppointmentMessageOnce(appointment, { type, label, buildMessage, dedupeKey }) {
  const appointmentId = appointment?._id || null;
  const logCtx = appointmentId ? `RDV ${appointmentId}` : 'RDV';
  const logLabel = label.toLowerCase();

  if (!appointment) {
    return { skipped: true, reason: 'no_appointment' };
  }

  if (!isWhatsAppEnabled()) {
    console.log(`[OpenWA] Envoi WhatsApp désactivé (WHATSAPP_ENABLED=false) — ${logLabel} ${logCtx} ignorée`);
    return { skipped: true, reason: 'disabled' };
  }

  if (!isConfigured()) {
    console.warn(`[OpenWA] Non configuré — ${logLabel} ${logCtx} ignorée (OPENWA_API_URL, OPENWA_SESSION_ID, OPENWA_API_KEY)`);
    return { skipped: true, reason: 'not_configured' };
  }

  const patient = await resolvePatient(appointment.patient);
  if (!patient) {
    console.warn(`[OpenWA] Patient introuvable — ${logLabel} ${logCtx} ignorée`);
    return { skipped: true, reason: 'patient_not_found' };
  }

  if (!patient.phone) {
    console.warn(`[OpenWA] Patient sans numéro — ${logLabel} ${logCtx} ignorée`);
    return { skipped: true, reason: 'no_phone' };
  }

  let chatId;
  try {
    chatId = buildChatId(patient.phone);
  } catch (error) {
    console.warn(`[OpenWA] ${error.message} (${patient.phone}) — ${logLabel} ${logCtx} ignorée`);
    return { skipped: true, reason: 'invalid_phone', error: error.message };
  }

  // Requirement: verify the OpenWA session is connected before sending.
  try {
    await assertSessionConnected();
  } catch (error) {
    console.error(`[OpenWA] Session non prête — ${logLabel} ${logCtx} non envoyée: ${error.message}`);
    return { skipped: true, reason: 'session_not_connected', error: error.message };
  }

  const message = buildMessage(appointment, patient);

  let claim;
  try {
    claim = await claimAppointmentNotification({
      appointmentId,
      type,
      dedupeKey,
      patient,
      kine: typeof appointment.kine === 'object' && appointment.kine?._id ? appointment.kine._id : appointment.kine,
      chatId,
      message
    });
  } catch (error) {
    console.error(`[OpenWA] Impossible de réserver la ${logLabel} ${logCtx}: ${error.message}`);
    return { skipped: true, reason: 'claim_failed', error: error.message };
  }

  if (!claim.proceed) {
    console.log(`[OpenWA] ${label} ${logCtx} ignorée (${claim.reason})`);
    return { skipped: true, reason: claim.reason };
  }

  try {
    const result = await postTextMessage(chatId, message);
    await persistSent(claim.notification, result);
    console.log(`[OpenWA] ${label} envoyée à ${chatId}${result.messageId ? ` (messageId ${result.messageId})` : ''} — ${logCtx}`);
    return { success: true, chatId, messageId: result.messageId, notificationId: claim.notification?._id };
  } catch (error) {
    await persistFailure(claim.notification, error);
    console.error(`[OpenWA] Échec de la ${logLabel} ${logCtx} -> ${chatId}: ${error.message}`);
    throw error;
  }
}

// Confirmation sent when an appointment is created / updated.
function sendAppointmentConfirmation(appointment) {
  return sendAppointmentMessageOnce(appointment, {
    type: CONFIRMATION_NOTIFICATION_TYPE,
    label: 'Confirmation',
    buildMessage: buildAppointmentConfirmationMessage
  });
}

// Cancellation notice sent when an appointment is cancelled or deleted.
function sendAppointmentCancellation(appointment) {
  return sendAppointmentMessageOnce(appointment, {
    type: CANCELLATION_NOTIFICATION_TYPE,
    label: 'Annulation',
    buildMessage: buildAppointmentCancellationMessage
  });
}

// Modification notice sent when an appointment is updated (new date / new time).
// One message per recorded modification: the dedupe key embeds the appointment revision.
function sendAppointmentModification(appointment, context = {}) {
  const previous = { date: context.previousDate, time: context.previousTime };
  return sendAppointmentMessageOnce(appointment, {
    type: MODIFICATION_NOTIFICATION_TYPE,
    label: 'Modification',
    dedupeKey: buildModificationDedupeKey(appointment),
    buildMessage: (apt, patient) => buildAppointmentModificationMessage(apt, patient, previous)
  });
}

module.exports = {
  CONFIRMATION_NOTIFICATION_TYPE,
  CANCELLATION_NOTIFICATION_TYPE,
  MODIFICATION_NOTIFICATION_TYPE,
  buildChatId,
  buildDedupeKey,
  buildModificationDedupeKey,
  buildAppointmentConfirmationMessage,
  buildAppointmentCancellationMessage,
  buildAppointmentModificationMessage,
  getSession,
  isSessionConnected,
  assertSessionConnected,
  isConfigured,
  isWhatsAppEnabled,
  sendWhatsAppMessage,
  sendAppointmentConfirmation,
  sendAppointmentCancellation,
  sendAppointmentModification
};
