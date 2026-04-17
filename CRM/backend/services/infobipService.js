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
    timeout: 30000,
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

  const fromNumber = INFOBIP_WHATSAPP_FROM;

  const client = createInfobipClient();

  console.log('='.repeat(60));
  console.log('📱 WHATSAPP MESSAGE DEBUG INFO');
  console.log('='.repeat(60));
  console.log(`📤 FROM (Expéditeur): ${fromNumber}`);
  console.log(`📥 TO (Destinataire):  ${toNumber}`);
  console.log(`✍️  MESSAGE CONTENT:`);
  console.log('-'.repeat(60));
  console.log(content);
  console.log('-'.repeat(60));

  let response;
  const endpointsToTry = [
    '/messages',
    '/sms/v2/message',
    '/whatsapp/1/message',
    '/conversation/1/message'
  ];

  let lastError = null;

  const payloadVariants = [
    {
      from: fromNumber,
      to: toNumber,
      content: {
        type: 'text',
        text: content
      }
    },
    {
      from: fromNumber,
      to: toNumber,
      text: content
    },
    {
      channel: 'whatsapp',
      from: fromNumber,
      to: toNumber,
      content: {
        type: 'text',
        text: content
      }
    },
    {
      messages: [{
        from: fromNumber,
        to: toNumber,
        content: {
          type: 'text',
          text: content
        }
      }]
    }
  ];

  for (const endpoint of endpointsToTry) {
    console.log(`🌐 Essaye endpoint: ${endpoint}`);

    for (const [index, payload] of payloadVariants.entries()) {
      console.log(`   📦 Essaye payload variant ${index + 1}:`, JSON.stringify(payload, null, 2).substring(0, 100) + '...');

      try {
        response = await client.post(endpoint, payload);
        console.log('✅ WhatsApp message sent successfully');
        console.log(`   Message ID: ${response.data?.messages?.[0]?.messageId || response.data?.MessageId || response.data?.messageId || 'N/A'}`);
        console.log(`   Response:`, JSON.stringify(response.data, null, 2));
        console.log(`   ✅ PAYLOAD QUI MARCHE:`, JSON.stringify(payload, null, 2));
        break;
      } catch (error) {
        lastError = error;
        console.error(`   ❌ Payload ${index + 1} failed: ${error.message}`);
        if (error.response) {
          console.error(`      Status: ${error.response.status}`);
          console.error(`      Response:`, JSON.stringify(error.response.data, null, 2));
        }
        if (error.response?.status === 404) {
          if (index < payloadVariants.length - 1) continue;
        } else {
          throw error;
        }
      }
    }

    if (response) break;
  }
    };

    try {
      response = await client.post(endpoint, payload);
      console.log('✅ WhatsApp message sent successfully');
      console.log(`   Message ID: ${response.data?.messages?.[0]?.messageId || response.data?.messageId || 'N/A'}`);
      console.log(`   Response:`, JSON.stringify(response.data, null, 2));
      break;
    } catch (error) {
      lastError = error;
      console.error(`❌ Endpoint ${endpoint} failed: ${error.message}`);
      if (error.response) {
        console.error(`   Status: ${error.response.status}`);
        console.error(`   Response:`, JSON.stringify(error.response.data, null, 2));
      }
      if (error.response?.status === 404) continue;
      throw error;
    }
  }

  if (!response) {
    throw new Error(`Tous les endpoints WhatsApp ont échoué. Dernière erreur: ${lastError?.message}`);
  }

  console.log('='.repeat(60));

  const messageId = response.data?.messages?.[0]?.messageId 
    || response.data?.MessageId 
    || response.data?.messageId;

  return {
    success: true,
    messageId: messageId || `infobip_${Date.now()}`,
    response: response.data
  };
};

const sendWhatsAppConfirmation = async (appointment) => {
  console.log('='.repeat(60));
  console.log('🔔 WHATSAPP CONFIRMATION DEBUG');
  console.log('='.repeat(60));

  if (!appointment?.patient?.phone) {
    console.warn('⚠️ Cannot send WhatsApp confirmation: patient phone not found');
    console.log(`   Appointment ID: ${appointment?._id || 'N/A'}`);
    console.log(`   Patient: ${appointment?.patient?.firstName || 'N/A'} ${appointment?.patient?.lastName || ''}`);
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

  console.log(`   Appointment ID: ${appointment._id}`);
  console.log(`   Recipient: ${patientName} (${appointment.patient.phone})`);
  console.log(`   Phone formatted: ${formatPhoneNumber(appointment.patient.phone)}`);
  console.log(`   Date: ${dateStr}, Time: ${timeStr}`);
  console.log(`   Kine: ${kineName}`);
  console.log(`   Service: ${serviceName}`);

  const message = `Bonjour ${patientName},

Votre rendez-vous a été confirmé :

📅 ${dateStr}
⏰ ${timeStr}
👨‍⚕️ Kinésithérapeute : ${kineName}
🩺 Service : ${serviceName}

En cas d'empêchement, merci de nous contacter.

À bientôt,
Votre équipe KinéCare`;

  console.log(`   Message Preview: ${message.substring(0, 100)}...`);

  try {
    const result = await sendWhatsAppMessage(appointment.patient.phone, message);
    console.log('✅ WhatsApp confirmation sent successfully');
    console.log(`   Message ID: ${result.messageId}`);
    return result;
  } catch (error) {
    console.error('❌ Failed to send WhatsApp confirmation');
    console.error(`   Error: ${error.message}`);
    throw error;
  } finally {
    console.log('='.repeat(60));
  }
};

const sendWhatsAppReminder = async (appointment) => {
  console.log('='.repeat(60));
  console.log('🔔 WHATSAPP REMINDER DEBUG');
  console.log('='.repeat(60));

  if (!appointment?.patient?.phone) {
    console.warn('⚠️ Cannot send WhatsApp reminder: patient phone not found');
    console.log(`   Appointment ID: ${appointment?._id || 'N/A'}`);
    console.log(`   Patient: ${appointment?.patient?.firstName || 'N/A'} ${appointment?.patient?.lastName || ''}`);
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

  console.log(`   Appointment ID: ${appointment._id}`);
  console.log(`   Recipient: ${patientName} (${appointment.patient.phone})`);
  console.log(`   Phone formatted: ${formatPhoneNumber(appointment.patient.phone)}`);
  console.log(`   Date: ${dateStr}, Time: ${timeStr}`);
  console.log(`   Kine: ${kineName}`);
  console.log(`   Service: ${serviceName}`);

  const message = `Rappel ${patientName},

Votre rendez-vous arrive bientôt :

📅 ${dateStr}
⏰ ${timeStr}
👨‍⚕️ ${kineName}
🩺 ${serviceName}

N'oubliez pas votre rendez-vous !

KinéCare`;

  console.log(`   Message Preview: ${message.substring(0, 100)}...`);

  try {
    const result = await sendWhatsAppMessage(appointment.patient.phone, message);
    console.log('✅ WhatsApp reminder sent successfully');
    console.log(`   Message ID: ${result.messageId}`);
    return result;
  } catch (error) {
    console.error('❌ Failed to send WhatsApp reminder');
    console.error(`   Error: ${error.message}`);
    throw error;
  } finally {
    console.log('='.repeat(60));
  }
};

module.exports = {
  sendWhatsAppConfirmation,
  sendWhatsAppReminder,
  sendWhatsAppMessage,
  formatPhoneNumber
};