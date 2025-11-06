const twilio = require('twilio');
const { normalizePhoneNumber } = require('../utils/phone');

let cachedClient = null;
let credentialsVerified = false;

const REQUIRED_ENV_VARS = ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM'];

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

const buildMessageBody = (appointment, type = 'confirmation') => {
  const patientName = `${appointment?.patient?.firstName || ''} ${appointment?.patient?.lastName || ''}`.trim() || 'patient';
  const serviceName = appointment?.service?.name || 'votre séance';
  const { date, time } = formatDateTimeForMessage(appointment);

  if (type === 'reminder') {
    return [
      `Rappel : votre rendez-vous pour ${serviceName} commence à ${time || 'l\'heure prévue'}.`,
      date ? `Date : ${date}.` : null,
      'À tout de suite !'
    ].filter(Boolean).join(' ');
  }

  if (type === 'claim') {
    return 'Nous avons constaté que votre notification WhatsApp n’a pas été livrée. Merci de vérifier votre numéro ou de contacter l’accueil.';
  }

  return [
    `Bonjour ${patientName},`,
    `Votre rendez-vous pour ${serviceName} est confirmé le ${date || 'date à préciser'} à ${time || 'heure à préciser'}.`,
    'Merci de votre confiance.'
    ].filter(Boolean).join(' ');
};

const sendWhatsAppMessage = async ({ to, body }) => {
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

const computeReminderSchedule = (appointment) => {
  const appointmentDateTime = getAppointmentDateTime(appointment);
  if (!appointmentDateTime) {
    return null;
  }

  const reminderDate = new Date(appointmentDateTime.getTime() - 60 * 60 * 1000);
  if (Number.isNaN(reminderDate.getTime())) {
    return null;
  }

  return reminderDate;
};

module.exports = {
  buildMessageBody,
  sendWhatsAppMessage,
  computeReminderSchedule,
  getAppointmentDateTime,
  verifyTwilioCredentials
};
