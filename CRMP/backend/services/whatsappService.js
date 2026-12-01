const twilio = require('twilio');
const { normalizePhoneNumber } = require('../utils/phone');
const openwaService = require('./openwaService');

let cachedClient = null;
let credentialsVerified = false;

const REQUIRED_ENV_VARS = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM'];

// OpenWA est prioritaire dès qu'il est configuré, sinon on garde Twilio.
const getActiveProvider = () => (openwaService.isConfigured() ? 'openwa' : 'twilio');

const isWhatsAppEnabled = () => openwaService.isWhatsAppEnabled();

const getTwilioClient = () => {
  if (cachedClient) {
    return cachedClient;
  }

  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.warn(`Twilio configuration missing (${missing.join(', ')}); skipping WhatsApp notification`);
    return null;
  }

  cachedClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  return cachedClient;
};

const verifyTwilioCredentials = async () => {
  if (credentialsVerified) {
    return true;
  }

  if (getActiveProvider() !== 'twilio') {
    return false;
  }

  const client = getTwilioClient();
  if (!client) {
    return false;
  }

  try {
    await client.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
    credentialsVerified = true;
    console.log('✅ Twilio credentials verified successfully');
    return true;
  } catch (error) {
    console.error('⚠️  Unable to verify Twilio credentials:', error?.message || error);
    return false;
  }
};

const withWhatsAppPrefix = (phoneNumber) => {
  if (!phoneNumber) return null;
  return phoneNumber.startsWith('whatsapp:') ? phoneNumber : `whatsapp:${phoneNumber}`;
};

const getAppointmentDateTime = (appointment) => {
  if (!appointment?.date || !appointment?.time) {
    return null;
  }

  const { time } = appointment;
  const [hours, minutes] = time.split(':').map((value) => Number.parseInt(value, 10));
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return null;
  }

  const appointmentDate = new Date(appointment.date);
  if (Number.isNaN(appointmentDate.getTime())) {
    return null;
  }

  appointmentDate.setHours(hours, minutes, 0, 0);
  return appointmentDate;
};

const formatDateTimeForMessage = (appointment) => {
  const appointmentDate = getAppointmentDateTime(appointment);
  if (!appointmentDate) {
    return { date: '', time: '' };
  }

  const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full' });
  const timeFormatter = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });

  return {
    date: dateFormatter.format(appointmentDate),
    time: timeFormatter.format(appointmentDate)
  };
};

const personName = (person, fallback) => {
  const name = `${person?.firstName || ''} ${person?.lastName || ''}`.trim();
  return name || fallback;
};

// Types de notifications WhatsApp liées à un rendez-vous.
const REMINDER_NOTIFICATION_TYPE = 'reminder';
const MORNING_REMINDER_NOTIFICATION_TYPE = 'morning_reminder';

const buildMessageBody = (appointment, type = 'confirmation') => {
  const patientName = personName(appointment?.patient, 'patient');
  const kineName = personName(appointment?.kine, 'votre kinésithérapeute');
  const serviceName = appointment?.service?.name || 'votre séance';
  const { date, time } = formatDateTimeForMessage(appointment);

  if (type === REMINDER_NOTIFICATION_TYPE) {
    return [
      `Bonjour ${patientName},`,
      '',
      'Rappel : votre rendez-vous au cabinet PhysioBader Kiné approche.',
      '',
      date ? `Date : ${date}` : null,
      time ? `Heure : ${time}` : null,
      `Kinésithérapeute : ${kineName}`,
      `Service : ${serviceName}`,
      '',
      'Merci de votre présence ponctuelle.',
      'Cabinet PhysioBader Kiné - KinéCare'
    ].filter((line) => line !== null && line !== undefined).join('\n');
  }

  // Rappel du matin : envoyé à 07:00 le jour même du rendez-vous.
  if (type === MORNING_REMINDER_NOTIFICATION_TYPE) {
    return [
      `Bonjour ${patientName},`,
      '',
      'Rappel du jour : votre rendez-vous au cabinet PhysioBader Kiné est aujourd\'hui.',
      '',
      date ? `Date : ${date}` : null,
      time ? `Heure : ${time}` : null,
      `Kinésithérapeute : ${kineName}`,
      `Service : ${serviceName}`,
      '',
      'Merci de votre présence ponctuelle.',
      'Cabinet PhysioBader Kiné - KinéCare'
    ].filter((line) => line !== null && line !== undefined).join('\n');
  }

  if (type === 'claim') {
    return 'Nous avons constaté que votre notification WhatsApp n’a pas été livrée. Merci de vérifier votre numéro ou de contacter l’accueil.';
  }

  if (type === 'modification') {
    return [
      `Bonjour ${patientName},`,
      '',
      'Votre rendez-vous au cabinet PhysioBader Kiné a été modifié.',
      '',
      date ? `Nouvelle date : ${date}` : null,
      time ? `Nouvelle heure : ${time}` : null,
      `Kinésithérapeute : ${kineName}`,
      `Service : ${serviceName}`,
      '',
      'Merci de prendre connaissance de ces nouvelles informations.',
      '',
      'Cabinet PhysioBader Kiné - KinéCare'
    ].filter((line) => line !== null && line !== undefined).join('\n');
  }

  if (type === 'cancellation') {
    return [
      `Bonjour ${patientName},`,
      '',
      'Votre rendez-vous au cabinet PhysioBader Kiné a été annulé.',
      '',
      date ? `Date : ${date}` : null,
      time ? `Heure : ${time}` : null,
      `Kinésithérapeute : ${kineName}`,
      `Service : ${serviceName}`,
      '',
      'Pour prendre un nouveau rendez-vous, contactez le cabinet.',
      '',
      'Cabinet PhysioBader Kiné - KinéCare'
    ].filter((line) => line !== null && line !== undefined).join('\n');
  }

  return [
    `Bonjour ${patientName},`,
    '',
    'Votre rendez-vous au cabinet PhysioBader Kiné est confirmé.',
    '',
    date ? `Date : ${date}` : null,
    time ? `Heure : ${time}` : null,
    `Kinésithérapeute : ${kineName}`,
    `Service : ${serviceName}`,
    '',
    'Merci de votre confiance.',
    'Cabinet PhysioBader Kiné - KinéCare'
  ].filter((line) => line !== null && line !== undefined).join('\n');
};

// Transport : OpenWA dès qu'il est configuré, sinon Twilio (comportement historique).
const sendWhatsAppMessage = async ({ to, body }) => {
  if (getActiveProvider() === 'openwa') {
    const recipient = normalizePhoneNumber(to);
    if (!recipient) {
      console.warn('[OpenWA] Numéro de patient invalide; notification WhatsApp ignorée');
      return null;
    }
    return openwaService.sendWhatsAppMessage(recipient, body);
  }

  const client = getTwilioClient();
  if (!client) {
    return null;
  }

  const recipient = normalizePhoneNumber(to);
  if (!recipient) {
    console.warn('Invalid patient phone number; skipping WhatsApp notification');
    return null;
  }

  const from = withWhatsAppPrefix(normalizePhoneNumber(process.env.TWILIO_WHATSAPP_FROM));
  const toNumber = withWhatsAppPrefix(recipient);

  if (!from || !toNumber) {
    console.warn('Twilio WhatsApp sender/recipient invalid; skipping notification');
    return null;
  }

  try {
    console.log('[Twilio] Sending message', { from, to: toNumber, body });
    const message = await client.messages.create({ from, to: toNumber, body });
    console.log('[Twilio] Message created', { sid: message.sid, status: message.status, from, to: toNumber, body });
    return message;
  } catch (error) {
    const details = error?.message || error;
    console.error('[Twilio] Failed to send WhatsApp message', {
      from,
      to: toNumber,
      body,
      error: details,
      code: error?.code,
      status: error?.status,
      moreInfo: error?.moreInfo
    });
    throw error;
  }
};

// Délai avant le rendez-vous pour le rappel WhatsApp (180 = 3 heures).
const DEFAULT_REMINDER_LEAD_MINUTES = 180;

const getReminderLeadMinutes = () => {
  const raw = Number.parseInt(process.env.WHATSAPP_REMINDER_LEAD_MINUTES || '', 10);
  if (Number.isNaN(raw) || raw < 0) {
    return DEFAULT_REMINDER_LEAD_MINUTES;
  }
  return raw;
};

const computeReminderSchedule = (appointment) => {
  const appointmentDateTime = getAppointmentDateTime(appointment);
  if (!appointmentDateTime) {
    return null;
  }

  const reminderDate = new Date(appointmentDateTime.getTime() - getReminderLeadMinutes() * 60 * 1000);
  if (Number.isNaN(reminderDate.getTime())) {
    return null;
  }

  return reminderDate;
};

// ---------------------------------------------------------------------------
// Rappel du matin : envoyé à 07:00 (heure locale) le jour même du rendez-vous.
// ---------------------------------------------------------------------------

const DEFAULT_MORNING_REMINDER_HOUR = 7;

const TRUTHY = ['true', '1', 'yes', 'y', 'on'];
const FALSY = ['false', '0', 'no', 'n', 'off'];

const getMorningReminderHour = () => {
  const raw = Number.parseInt(process.env.WHATSAPP_MORNING_REMINDER_HOUR || '', 10);
  if (Number.isNaN(raw) || raw < 0 || raw > 23) {
    return DEFAULT_MORNING_REMINDER_HOUR;
  }
  return raw;
};

// Interrupteur dédié au rappel du matin (toujours subordonné à WHATSAPP_ENABLED).
const isMorningReminderEnabled = () => {
  if (!isWhatsAppEnabled()) {
    return false;
  }

  const raw = String(process.env.WHATSAPP_MORNING_REMINDER_ENABLED ?? '').trim().toLowerCase();
  if (!raw) {
    return true;
  }
  if (FALSY.includes(raw)) {
    return false;
  }
  if (TRUTHY.includes(raw)) {
    return true;
  }
  return true;
};

// Moment exact du rappel du matin : jour du rendez-vous à HOUR:00 (heure locale).
const computeMorningReminderSchedule = (appointment) => {
  const appointmentDateTime = getAppointmentDateTime(appointment);
  if (!appointmentDateTime) {
    return null;
  }

  const reminderDate = new Date(appointmentDateTime);
  reminderDate.setHours(getMorningReminderHour(), 0, 0, 0);
  if (Number.isNaN(reminderDate.getTime())) {
    return null;
  }

  return reminderDate;
};

module.exports = {
  buildMessageBody,
  sendWhatsAppMessage,
  computeReminderSchedule,
  computeMorningReminderSchedule,
  getReminderLeadMinutes,
  getMorningReminderHour,
  isMorningReminderEnabled,
  getAppointmentDateTime,
  getActiveProvider,
  isWhatsAppEnabled,
  verifyTwilioCredentials,
  REMINDER_NOTIFICATION_TYPE,
  MORNING_REMINDER_NOTIFICATION_TYPE
};
