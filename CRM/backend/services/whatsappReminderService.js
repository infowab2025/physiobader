const Appointment = require('../models/Appointment');
const Notification = require('../models/Notification');
const User = require('../models/User');
const {
  isConfigured,
  isWhatsAppEnabled,
  assertSessionConnected,
  buildChatId,
  buildDedupeKey,
  sendWhatsAppMessage
} = require('./openwaService');

// Notification type used to guarantee one WhatsApp reminder per appointment.
const REMINDER_NOTIFICATION_TYPE = 'appointment:whatsapp-reminder';
// Notification type used to guarantee ONE morning reminder (07:00) per appointment.
const MORNING_REMINDER_NOTIFICATION_TYPE = 'appointment:whatsapp-morning-reminder';

// 3 hours before the appointment by default (WHATSAPP_REMINDER_LEAD_MINUTES).
const DEFAULT_LEAD_MINUTES = 180;
// Morning reminder sent at 07:00 local time on the appointment day.
const DEFAULT_MORNING_REMINDER_HOUR = 7;
const DEFAULT_MAX_RETRIES = 5;
const DEFAULT_RETRY_DELAY_MS = 5 * 60 * 1000;
const DATE_LOOKBACK_MS = 48 * 60 * 60 * 1000;
const DATE_LOOKAHEAD_BUFFER_MS = 48 * 60 * 60 * 1000;

const TRUTHY = ['true', '1', 'yes', 'y', 'on'];
const FALSY = ['false', '0', 'no', 'n', 'off'];

const getEnv = (key) => String(process.env[key] ?? '').trim();

// Master switch (WHATSAPP_ENABLED) + dedicated switch for the reminder.
const isReminderEnabled = () => {
  if (!isWhatsAppEnabled()) return false;
  const raw = getEnv('WHATSAPP_REMINDER_ENABLED').toLowerCase();
  if (!raw) return true;
  if (FALSY.includes(raw)) return false;
  if (TRUTHY.includes(raw)) return true;
  return true;
};

const getLeadMinutes = () => {
  const raw = getEnv('WHATSAPP_REMINDER_LEAD_MINUTES');
  if (!raw) return DEFAULT_LEAD_MINUTES;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_LEAD_MINUTES;
  return parsed;
};

// Master switch (WHATSAPP_ENABLED) + dedicated switch for the morning reminder.
const isMorningReminderEnabled = () => {
  if (!isWhatsAppEnabled()) return false;
  const raw = getEnv('WHATSAPP_MORNING_REMINDER_ENABLED').toLowerCase();
  if (!raw) return true;
  if (FALSY.includes(raw)) return false;
  if (TRUTHY.includes(raw)) return true;
  return true;
};

// Hour (local time) of the morning reminder, default 07:00.
const getMorningReminderHour = () => {
  const raw = getEnv('WHATSAPP_MORNING_REMINDER_HOUR');
  if (!raw) return DEFAULT_MORNING_REMINDER_HOUR;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 23) return DEFAULT_MORNING_REMINDER_HOUR;
  return parsed;
};

const isSameLocalDay = (a, b) => {
  const left = a instanceof Date ? a : new Date(a);
  const right = b instanceof Date ? b : new Date(b);
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate();
};

// Moment when the morning reminder becomes due (local day of `now` at `hour`).
const getMorningDueAt = (now, hour) => {
  const dueAt = new Date(now);
  dueAt.setHours(hour, 0, 0, 0);
  return dueAt;
};

// Delay between two send attempts (avoids burning all retries in one minute).
const getRetryDelayMs = () => {
  const raw = getEnv('WHATSAPP_REMINDER_RETRY_DELAY_MS');
  if (!raw) return DEFAULT_RETRY_DELAY_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_RETRY_DELAY_MS;
  return parsed;
};

const getMaxRetries = () => {
  const raw = getEnv('WHATSAPP_REMINDER_MAX_RETRIES');
  if (!raw) return DEFAULT_MAX_RETRIES;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_MAX_RETRIES;
  return Math.floor(parsed);
};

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

const formatCountdown = (remainingMs) => {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return '';
  const totalMinutes = Math.round(remainingMs / 60000);
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (minutes === 0) return `dans ${hours} heure${hours > 1 ? 's' : ''}`;
    if (hours >= 1) return `dans ${hours} h ${minutes} min`;
    return `dans ${minutes} minutes`;
  }
  const minutes = Math.max(1, totalMinutes);
  return `dans ${minutes} minute${minutes > 1 ? 's' : ''}`;
};

const buildReminderMessage = (appointment, patient, startAt) => {
  const patientName = personName(patient, 'Patient');
  const kineName = personName(appointment?.kine, 'votre kinésithérapeute');
  const serviceName = typeof appointment?.service === 'object' && appointment?.service?.name
    ? appointment.service.name
    : 'votre séance';
  const dateStr = formatDateFr(startAt);
  const timeStr = appointment?.time ? String(appointment.time) : '';
  const countdown = formatCountdown(startAt.getTime() - Date.now());

  const lines = [`Bonjour ${patientName},`, ''];
  lines.push(countdown
    ? `Rappel : votre rendez-vous au cabinet PhysioBader Kiné est ${countdown}.`
    : 'Rappel : votre rendez-vous au cabinet PhysioBader Kiné approche.');
  lines.push('');
  if (dateStr) lines.push(`Date : ${dateStr}`);
  if (timeStr) lines.push(`Heure : ${timeStr}`);
  lines.push(`Kinésithérapeute : ${kineName}`);
  lines.push(`Service : ${serviceName}`);
  lines.push('');
  lines.push('Merci d\'arriver 5 minutes en avance.');
  lines.push('En cas d\'empêchement, merci de nous prévenir à l\'avance.');
  lines.push('');
  lines.push('Cabinet PhysioBader Kiné - KinéCare');

  return lines.join('\n');
};

// Morning reminder: sent at 07:00 on the appointment day, states the date and time.
const buildMorningReminderMessage = (appointment, patient, startAt) => {
  const patientName = personName(patient, 'Patient');
  const kineName = personName(appointment?.kine, 'votre kinésithérapeute');
  const serviceName = typeof appointment?.service === 'object' && appointment?.service?.name
    ? appointment.service.name
    : 'votre séance';
  const dateStr = formatDateFr(startAt);
  const timeStr = appointment?.time ? String(appointment.time) : '';

  const lines = [`Bonjour ${patientName},`, ''];
  lines.push('Rappel du jour : votre rendez-vous au cabinet PhysioBader Kiné est aujourd\'hui.');
  lines.push('');
  if (dateStr) lines.push(`Date : ${dateStr}`);
  if (timeStr) lines.push(`Heure : ${timeStr}`);
  lines.push(`Kinésithérapeute : ${kineName}`);
  lines.push(`Service : ${serviceName}`);
  lines.push('');
  lines.push('Merci d\'arriver 5 minutes en avance.');
  lines.push('En cas d\'empêchement, merci de nous prévenir à l\'avance.');
  lines.push('');
  lines.push('Cabinet PhysioBader Kiné - KinéCare');

  return lines.join('\n');
};

// Avoid repeating the same skip log on every worker cycle.
const loggedSkips = new Set();
const logSkipOnce = (key, message) => {
  const logKey = `${key}`;
  if (loggedSkips.has(logKey)) return;
  loggedSkips.add(logKey);
  if (loggedSkips.size > 5000) loggedSkips.clear();
  console.log(message);
};

const loadReminderCandidates = async (now, leadMs) => {
  const dateFrom = new Date(now - DATE_LOOKBACK_MS);
  const dateTo = new Date(now + leadMs + DATE_LOOKAHEAD_BUFFER_MS);

  const appointments = await Appointment.find({
    date: { $gte: dateFrom, $lte: dateTo }
  })
    .populate('patient', 'firstName lastName email phone role')
    .populate('kine', 'firstName lastName specialization')
    .populate('service', 'name category price duration');

  const due = [];
  for (const appointment of appointments) {
    const startAt = buildDateTime(appointment.date, appointment.time);
    if (!startAt) continue;
    const startMs = startAt.getTime();
    // Never remind after the appointment started.
    if (startMs <= now) continue;
    // Due when start - lead <= now.
    if (startMs - leadMs > now) continue;
    due.push({ appointment, startAt });
  }
  return due;
};

const claimReminderNotification = async ({
  appointment,
  patient,
  chatId,
  message,
  startAt,
  leadMinutes,
  type = REMINDER_NOTIFICATION_TYPE,
  scheduledAt = startAt,
  extraMetadata = {}
}) => {
  const filter = {
    appointment: appointment._id,
    channel: 'whatsapp',
    type
  };
  const existing = await Notification.findOne(filter).sort({ createdAt: -1 });

  if (existing) {
    if (existing.status === 'sent') {
      return { proceed: false, reason: 'already_sent', notification: existing };
    }
    const retries = existing.retries || 0;
    const maxRetries = existing.maxRetries ?? getMaxRetries();
    if (retries >= maxRetries) {
      return { proceed: false, reason: 'retries_exhausted', notification: existing };
    }

    // Backoff: never retry (or double-send) before the configured delay.
    const retryDelayMs = getRetryDelayMs();
    const lastAttempt = existing.lastAttemptAt ? existing.lastAttemptAt.getTime() : 0;
    const sinceLastAttempt = lastAttempt ? Date.now() - lastAttempt : Number.MAX_SAFE_INTEGER;
    if (sinceLastAttempt < retryDelayMs) {
      return { proceed: false, reason: 'retry_backoff', notification: existing };
    }

    existing.status = 'pending';
    existing.retries = retries + 1;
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
      kine: appointment.kine?._id || appointment.kine || undefined,
      appointment: appointment._id,
      phoneNumber: chatId,
      type,
      dedupeKey: buildDedupeKey(appointment._id, type),
      message,
      status: 'pending',
      retries: 0,
      maxRetries: getMaxRetries(),
      scheduledAt,
      lastAttemptAt: new Date(),
      metadata: {
        provider: 'openwa',
        origin: type === MORNING_REMINDER_NOTIFICATION_TYPE
          ? 'appointment_morning_reminder'
          : 'appointment_reminder',
        chatId,
        leadMinutes,
        ...extraMetadata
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
    console.error('[OpenWA-Rappel] Impossible d\'enregistrer le rappel envoyé:', error.message);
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
    console.error('[OpenWA-Rappel] Impossible d\'enregistrer l\'échec du rappel:', saveError.message);
  }
};

// Sends the reminder for one appointment. Returns { status, reason }.
const sendReminderForAppointment = async ({ appointment, startAt }, leadMinutes) => {
  const appointmentId = appointment._id;
  const logCtx = `RDV ${appointmentId}`;

  // Re-read the appointment right before sending: it may have been cancelled
  // or rescheduled since the candidate query.
  const fresh = await Appointment.findById(appointmentId)
    .populate('patient', 'firstName lastName email phone role')
    .populate('kine', 'firstName lastName specialization')
    .populate('service', 'name category price duration');

  if (!fresh) {
    logSkipOnce(`${appointmentId}:not_found`, `[OpenWA-Rappel] ${logCtx} introuvable — rappel ignoré`);
    return { status: 'skipped', reason: 'not_found' };
  }

  const freshStart = buildDateTime(fresh.date, fresh.time);
  if (!freshStart) {
    logSkipOnce(`${appointmentId}:invalid_datetime`, `[OpenWA-Rappel] ${logCtx} date/heure invalide — rappel ignoré`);
    return { status: 'skipped', reason: 'invalid_datetime' };
  }
  if (freshStart.getTime() <= Date.now()) {
    logSkipOnce(`${appointmentId}:already_started`, `[OpenWA-Rappel] ${logCtx} déjà commencé — rappel ignoré`);
    return { status: 'skipped', reason: 'already_started' };
  }

  // Validity check: cancelled / completed appointments never get a reminder.
  if (fresh.status !== 'scheduled') {
    logSkipOnce(`${appointmentId}:invalid_status`,
      `[OpenWA-Rappel] ${logCtx} annulé/terminé (statut: ${fresh.status}) — rappel ignoré`);
    return { status: 'skipped', reason: 'invalid_status' };
  }

  const patient = fresh.patient;
  if (!patient) {
    logSkipOnce(`${appointmentId}:patient_missing`, `[OpenWA-Rappel] ${logCtx} patient introuvable — rappel ignoré`);
    return { status: 'skipped', reason: 'patient_not_found' };
  }
  if (!patient.phone) {
    logSkipOnce(`${appointmentId}:no_phone`, `[OpenWA-Rappel] Patient sans numéro WhatsApp — ${logCtx} ignoré`);
    return { status: 'skipped', reason: 'no_phone' };
  }

  let chatId;
  try {
    chatId = buildChatId(patient.phone);
  } catch (error) {
    logSkipOnce(`${appointmentId}:invalid_phone`,
      `[OpenWA-Rappel] ${error.message} (${patient.phone}) — ${logCtx} ignoré`);
    return { status: 'skipped', reason: 'invalid_phone' };
  }

  // Requirement: session must be connected before any send.
  try {
    await assertSessionConnected();
  } catch (error) {
    logSkipOnce(`${appointmentId}:session`,
      `[OpenWA-Rappel] Session non prête — ${logCtx} non envoyé: ${error.message}`);
    return { status: 'skipped', reason: 'session_not_connected' };
  }

  const message = buildReminderMessage(fresh, patient, freshStart);

  let claim;
  try {
    claim = await claimReminderNotification({
      appointment: fresh,
      patient,
      chatId,
      message,
      startAt: freshStart,
      leadMinutes
    });
  } catch (error) {
    console.error(`[OpenWA-Rappel] Impossible de réserver le rappel ${logCtx}: ${error.message}`);
    return { status: 'failed', reason: 'claim_failed' };
  }

  if (!claim.proceed) {
    logSkipOnce(`${appointmentId}:${claim.reason}`, `[OpenWA-Rappel] Rappel ${logCtx} ignoré (${claim.reason})`);
    return { status: 'skipped', reason: claim.reason };
  }

  try {
    const result = await sendWhatsAppMessage(patient.phone, message, { skipSessionCheck: true });
    await persistSent(claim.notification, result);
    console.log(`[OpenWA-Rappel] Rappel envoyé à ${result.chatId}${result.messageId ? ` (messageId ${result.messageId})` : ''} — ${logCtx} le ${formatDateFr(freshStart)} à ${fresh.time}`);
    return { status: 'sent', reason: 'sent' };
  } catch (error) {
    await persistFailure(claim.notification, error);
    console.error(`[OpenWA-Rappel] Échec du rappel ${logCtx}: ${error.message}`);
    return { status: 'failed', reason: 'send_failed' };
  }
};

// Worker entry point: called on every scheduler cycle, no user interaction needed.
async function sendDueWhatsAppReminders() {
  if (!isReminderEnabled()) {
    logSkipOnce('disabled', '[OpenWA-Rappel] Rappels WhatsApp désactivés (WHATSAPP_ENABLED=false ou WHATSAPP_REMINDER_ENABLED=false)');
    return { skipped: true, reason: 'disabled' };
  }

  if (!isConfigured()) {
    logSkipOnce('not_configured', '[OpenWA-Rappel] OpenWA non configuré — rappels ignorés (OPENWA_API_URL, OPENWA_SESSION_ID, OPENWA_API_KEY)');
    return { skipped: true, reason: 'not_configured' };
  }

  const leadMinutes = getLeadMinutes();
  const leadMs = leadMinutes * 60 * 1000;
  const now = Date.now();

  let due;
  try {
    due = await loadReminderCandidates(now, leadMs);
  } catch (error) {
    console.error('[OpenWA-Rappel] Lecture des rendez-vous à rappeler en échec:', error.message);
    return { skipped: true, reason: 'query_failed' };
  }

  if (due.length === 0) {
    return { due: 0, sent: 0, failed: 0 };
  }

  const summary = { due: due.length, sent: 0, failed: 0, skipped: 0 };

  for (const candidate of due) {
    try {
      const result = await sendReminderForAppointment(candidate, leadMinutes);
      if (result.status === 'sent') summary.sent += 1;
      else if (result.status === 'failed') summary.failed += 1;
      else summary.skipped += 1;
    } catch (error) {
      summary.failed += 1;
      console.error(`[OpenWA-Rappel] ERREUR inattendue pour RDV ${candidate.appointment._id}:`, error.message);
    }
  }

  if (summary.sent > 0 || summary.failed > 0) {
    console.log(`[OpenWA-Rappel] Cycle terminé — candidats: ${summary.due}, envoyés: ${summary.sent}, échecs: ${summary.failed}, ignorés: ${summary.skipped}`);
  }

  return summary;
}

// ---------------------------------------------------------------------------
// Rappel du matin (07:00 heure locale, le jour du rendez-vous)
// ---------------------------------------------------------------------------

// Appointments happening on the local day of `now` and not yet started,
// due once the local clock reaches the morning hour.
const loadMorningReminderCandidates = async (now, hour) => {
  const dueAt = getMorningDueAt(now, hour);
  if (now.getTime() < dueAt.getTime()) return [];

  const dateFrom = new Date(now.getTime() - DATE_LOOKBACK_MS);
  const dateTo = new Date(now.getTime() + DATE_LOOKAHEAD_BUFFER_MS);

  const appointments = await Appointment.find({
    date: { $gte: dateFrom, $lte: dateTo }
  })
    .populate('patient', 'firstName lastName email phone role')
    .populate('kine', 'firstName lastName specialization')
    .populate('service', 'name category price duration');

  const due = [];
  for (const appointment of appointments) {
    const startAt = buildDateTime(appointment.date, appointment.time);
    if (!startAt) continue;
    // Only appointments taking place on the local day of `now`.
    if (!isSameLocalDay(startAt, now)) continue;
    // Never remind for an appointment that already started.
    if (startAt.getTime() <= now.getTime()) continue;
    due.push({ appointment, startAt });
  }
  return due;
};

// Sends the morning reminder for one appointment. Returns { status, reason }.
const sendMorningReminderForAppointment = async ({ appointment, startAt }, now, hour) => {
  const appointmentId = appointment._id;
  const logCtx = `RDV ${appointmentId}`;
  const dueAt = getMorningDueAt(now, hour);

  if (now.getTime() < dueAt.getTime()) {
    return { status: 'skipped', reason: 'too_early' };
  }

  // Re-read the appointment right before sending: it may have been cancelled,
  // rescheduled or deleted since the candidate query.
  const fresh = await Appointment.findById(appointmentId)
    .populate('patient', 'firstName lastName email phone role')
    .populate('kine', 'firstName lastName specialization')
    .populate('service', 'name category price duration');

  if (!fresh) {
    logSkipOnce(`${appointmentId}:morning:not_found`,
      `[OpenWA-Rappel-Matin] ${logCtx} introuvable (supprimé) — rappel ignoré`);
    return { status: 'skipped', reason: 'not_found' };
  }

  const freshStart = buildDateTime(fresh.date, fresh.time);
  if (!freshStart) {
    logSkipOnce(`${appointmentId}:morning:invalid_datetime`,
      `[OpenWA-Rappel-Matin] ${logCtx} date/heure invalide — rappel ignoré`);
    return { status: 'skipped', reason: 'invalid_datetime' };
  }
  if (!isSameLocalDay(freshStart, now)) {
    logSkipOnce(`${appointmentId}:morning:other_day`,
      `[OpenWA-Rappel-Matin] ${logCtx} déplacé hors du jour courant — rappel ignoré`);
    return { status: 'skipped', reason: 'other_day' };
  }
  if (freshStart.getTime() <= now.getTime()) {
    logSkipOnce(`${appointmentId}:morning:already_started`,
      `[OpenWA-Rappel-Matin] ${logCtx} déjà commencé — rappel ignoré`);
    return { status: 'skipped', reason: 'already_started' };
  }

  // Validity check: cancelled / completed appointments never get a reminder.
  if (fresh.status !== 'scheduled') {
    logSkipOnce(`${appointmentId}:morning:invalid_status`,
      `[OpenWA-Rappel-Matin] ${logCtx} annulé/terminé (statut: ${fresh.status}) — rappel ignoré`);
    return { status: 'skipped', reason: 'invalid_status' };
  }

  const patient = fresh.patient;
  if (!patient) {
    logSkipOnce(`${appointmentId}:morning:patient_missing`,
      `[OpenWA-Rappel-Matin] ${logCtx} patient introuvable — rappel ignoré`);
    return { status: 'skipped', reason: 'patient_not_found' };
  }
  if (!patient.phone) {
    logSkipOnce(`${appointmentId}:morning:no_phone`,
      `[OpenWA-Rappel-Matin] Patient sans numéro WhatsApp — ${logCtx} ignoré`);
    return { status: 'skipped', reason: 'no_phone' };
  }

  let chatId;
  try {
    chatId = buildChatId(patient.phone);
  } catch (error) {
    logSkipOnce(`${appointmentId}:morning:invalid_phone`,
      `[OpenWA-Rappel-Matin] ${error.message} (${patient.phone}) — ${logCtx} ignoré`);
    return { status: 'skipped', reason: 'invalid_phone' };
  }

  // Requirement: session must be connected before any send.
  try {
    await assertSessionConnected();
  } catch (error) {
    logSkipOnce(`${appointmentId}:morning:session`,
      `[OpenWA-Rappel-Matin] Session non prête — ${logCtx} non envoyé: ${error.message}`);
    return { status: 'skipped', reason: 'session_not_connected' };
  }

  const message = buildMorningReminderMessage(fresh, patient, freshStart);

  let claim;
  try {
    claim = await claimReminderNotification({
      appointment: fresh,
      patient,
      chatId,
      message,
      startAt: freshStart,
      type: MORNING_REMINDER_NOTIFICATION_TYPE,
      scheduledAt: dueAt,
      extraMetadata: { hour }
    });
  } catch (error) {
    console.error(`[OpenWA-Rappel-Matin] Impossible de réserver le rappel ${logCtx}: ${error.message}`);
    return { status: 'failed', reason: 'claim_failed' };
  }

  if (!claim.proceed) {
    logSkipOnce(`${appointmentId}:morning:${claim.reason}`,
      `[OpenWA-Rappel-Matin] Rappel ${logCtx} ignoré (${claim.reason})`);
    return { status: 'skipped', reason: claim.reason };
  }

  try {
    const result = await sendWhatsAppMessage(patient.phone, message, { skipSessionCheck: true });
    await persistSent(claim.notification, result);
    console.log(`[OpenWA-Rappel-Matin] Rappel envoyé à ${result.chatId}${result.messageId ? ` (messageId ${result.messageId})` : ''} — ${logCtx} le ${formatDateFr(freshStart)} à ${fresh.time}`);
    return { status: 'sent', reason: 'sent' };
  } catch (error) {
    await persistFailure(claim.notification, error);
    console.error(`[OpenWA-Rappel-Matin] Échec du rappel ${logCtx}: ${error.message}`);
    return { status: 'failed', reason: 'send_failed' };
  }
};

// Worker entry point: called on every scheduler cycle, no user interaction needed.
// `now` is injectable for tests; the scheduler uses the real clock.
async function sendDueMorningReminders(now = new Date()) {
  const current = now instanceof Date ? now : new Date(now);

  if (!isMorningReminderEnabled()) {
    logSkipOnce('morning:disabled',
      '[OpenWA-Rappel-Matin] Rappels du matin désactivés (WHATSAPP_ENABLED=false ou WHATSAPP_MORNING_REMINDER_ENABLED=false)');
    return { skipped: true, reason: 'disabled' };
  }

  if (!isConfigured()) {
    logSkipOnce('morning:not_configured',
      '[OpenWA-Rappel-Matin] OpenWA non configuré — rappels ignorés (OPENWA_API_URL, OPENWA_SESSION_ID, OPENWA_API_KEY)');
    return { skipped: true, reason: 'not_configured' };
  }

  const hour = getMorningReminderHour();
  const dueAt = getMorningDueAt(current, hour);
  if (current.getTime() < dueAt.getTime()) {
    // Before 07:00: nothing to do (cheap early return on every cycle).
    return { due: 0, sent: 0, failed: 0, beforeDue: true };
  }

  let due;
  try {
    due = await loadMorningReminderCandidates(current, hour);
  } catch (error) {
    console.error('[OpenWA-Rappel-Matin] Lecture des rendez-vous à rappeler en échec:', error.message);
    return { skipped: true, reason: 'query_failed' };
  }

  if (due.length === 0) {
    return { due: 0, sent: 0, failed: 0 };
  }

  const summary = { due: due.length, sent: 0, failed: 0, skipped: 0 };

  for (const candidate of due) {
    try {
      const result = await sendMorningReminderForAppointment(candidate, current, hour);
      if (result.status === 'sent') summary.sent += 1;
      else if (result.status === 'failed') summary.failed += 1;
      else summary.skipped += 1;
    } catch (error) {
      summary.failed += 1;
      console.error(`[OpenWA-Rappel-Matin] ERREUR inattendue pour RDV ${candidate.appointment._id}:`, error.message);
    }
  }

  if (summary.sent > 0 || summary.failed > 0) {
    console.log(`[OpenWA-Rappel-Matin] Cycle terminé — candidats: ${summary.due}, envoyés: ${summary.sent}, échecs: ${summary.failed}, ignorés: ${summary.skipped}`);
  }

  return summary;
}

module.exports = {
  REMINDER_NOTIFICATION_TYPE,
  MORNING_REMINDER_NOTIFICATION_TYPE,
  isReminderEnabled,
  isMorningReminderEnabled,
  getLeadMinutes,
  getMorningReminderHour,
  getRetryDelayMs,
  getMaxRetries,
  buildDateTime,
  buildReminderMessage,
  buildMorningReminderMessage,
  formatCountdown,
  sendDueWhatsAppReminders,
  sendDueMorningReminders
};
