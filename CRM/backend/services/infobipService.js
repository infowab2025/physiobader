const axios = require('axios');

const INFOBIP_BASE_URL = process.env.INFOBIP_BASE_URL || 'https://3ddqmm.api.infobip.com';
const INFOBIP_API_KEY = process.env.INFOBIP_API_KEY;
const INFOBIP_WHATSAPP_FROM = process.env.INFOBIP_WHATSAPP_FROM || '3ddqmm';
const DEFAULT_COUNTRY_CODE = process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || process.env.DEFAULT_COUNTRY_CODE || '+212';

const formatPhoneNumber = (phone) => {
  if (!phone) return null;
  const cleaned = String(phone).replace(/[\s\-\(\)]/g, '');
  if (cleaned.startsWith('+')) {
    return cleaned;
  }
  if (cleaned.startsWith('00')) {
    return '+' + cleaned.substring(2);
  }
  if (cleaned.startsWith('0')) {
    return DEFAULT_COUNTRY_CODE + cleaned.substring(1);
  }
  if (/^\d+$/.test(cleaned)) {
    return DEFAULT_COUNTRY_CODE + cleaned;
  }
  return cleaned;
};

const createInfobipClient = () => {
  return axios.create({
    baseURL: INFOBIP_BASE_URL,
    headers: {
      'Authorization': `App ${INFOBIP_API_KEY}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }
  });
};

const sendWhatsAppMessage = async (to, content) => {
  if (!INFOBIP_API_KEY) {
    throw new Error('Infobip API key not configured');
  }

  const toNumber = formatPhoneNumber(to);
  if (!toNumber) {
    throw new Error('Invalid phone number');
  }

  const client = createInfobipClient();

  const payload = {
    from: INFOBIP_WHATSAPP_FROM,
    to: toNumber,
    content: {
      type: 'text',
      text: content
    }
  };

  try {
    const response = await client.post('/whatsapp/1/message', payload);
    return {
      success: true,
      messageId: response.data?.messages?.[0]?.messageId,
      response: response.data
    };
  } catch (error) {
    const errorMessage = error.response?.data?.requestError?.serviceException?.message 
      || error.response?.data?.requestError?.actionException?.message
      || error.message;
    throw new Error(errorMessage);
  }
};

const sendWhatsAppConfirmation = async (appointment) => {
  if (!appointment?.patient?.phone) {
    console.warn('Cannot send WhatsApp confirmation: patient phone not found');
    return null;
  }

  const patientName = appointment.patient.firstName || 'Patient';
  const kineName = appointment.kine?.firstName || appointment.kine?.lastName || 'votre kinésithérapeute';
  const serviceName = appointment.service?.name || 'soin';
  const dateStr = appointment.date ? new Date(appointment.date).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }) : '';
  const timeStr = appointment.time || '';

  const message = `Bonjour ${patientName},

Votre rendez-vous a été confirmé :

📅 ${dateStr}
⏰ ${timeStr}
👨‍⚕️ Kinésithérapeute : ${kineName}
🩺 Service : ${serviceName}

En cas d'empêchement, merci de nous contacter.

À bientôt,
Votre équipe KinéCare`;

  try {
    const result = await sendWhatsAppMessage(appointment.patient.phone, message);
    console.log(`WhatsApp confirmation sent to ${appointment.patient.phone}:`, result.messageId);
    return result;
  } catch (error) {
    console.error('Failed to send WhatsApp confirmation:', error.message);
    throw error;
  }
};

const sendWhatsAppReminder = async (appointment) => {
  if (!appointment?.patient?.phone) {
    console.warn('Cannot send WhatsApp reminder: patient phone not found');
    return null;
  }

  const patientName = appointment.patient.firstName || 'Patient';
  const kineName = appointment.kine?.firstName || appointment.kine?.lastName || 'votre kinésithérapeute';
  const serviceName = appointment.service?.name || 'soin';
  const dateStr = appointment.date ? new Date(appointment.date).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }) : '';
  const timeStr = appointment.time || '';

  const message = `Rappel ${patientName},

Votre rendez-vous arrive bientôt :

📅 ${dateStr}
⏰ ${timeStr}
👨‍⚕️ ${kineName}
🩺 ${serviceName}

N'oubliez pas votre rendez-vous !

KinéCare`;

  try {
    const result = await sendWhatsAppMessage(appointment.patient.phone, message);
    console.log(`WhatsApp reminder sent to ${appointment.patient.phone}:`, result.messageId);
    return result;
  } catch (error) {
    console.error('Failed to send WhatsApp reminder:', error.message);
    throw error;
  }
};

module.exports = {
  sendWhatsAppConfirmation,
  sendWhatsAppReminder,
  sendWhatsAppMessage,
  formatPhoneNumber
};