const axios = require('axios');
const { normalizePhoneNumber } = require('../utils/phone');

const WHATSAPP_API_VERSION = process.env.WHATSAPP_API_VERSION || 'v17.0';
const BASE_URL = 'https://graph.facebook.com';

const buildTemplateBodyParameters = (appointment) => {
  const formatter = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long'
  });

  const appointmentDate = appointment?.date ? formatter.format(new Date(appointment.date)) : '';

  return [
    `${appointment?.patient?.firstName || ''} ${appointment?.patient?.lastName || ''}`.trim(),
    appointment?.service?.name || '',
    appointmentDate,
    appointment?.time || '',
    `${appointment?.finalAmount ?? appointment?.amount ?? ''}`,
    `${appointment?.kine?.firstName || ''} ${appointment?.kine?.lastName || ''}`.trim()
  ].map(text => ({ type: 'text', text }));
};

const sendAppointmentWhatsApp = async ({ to, appointment }) => {
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID || !process.env.WHATSAPP_TEMPLATE) {
    console.warn('WhatsApp configuration missing; skipping notification');
    return;
  }

  const recipient = normalizePhoneNumber(to);
  if (!recipient) {
    console.warn('Invalid patient phone number; skipping WhatsApp notification');
    return;
  }

  const url = `${BASE_URL}/${WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const payload = {
    messaging_product: 'whatsapp',
    to: recipient,
    type: 'template',
    template: {
      name: process.env.WHATSAPP_TEMPLATE,
      language: {
        code: process.env.WHATSAPP_TEMPLATE_LANG || 'fr'
      },
      components: [
        {
          type: 'body',
          parameters: buildTemplateBodyParameters(appointment)
        }
      ]
    }
  };

  try {
    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });

    console.log('WhatsApp message sent', response.data);
    return response.data;
  } catch (error) {
    const details = error.response?.data || error.message;
    console.error('Failed to send WhatsApp message', details);
    throw error;
  }
};

module.exports = {
  sendAppointmentWhatsApp
};
