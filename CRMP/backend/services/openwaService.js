const axios = require('axios');
const { normalizePhoneNumber } = require('../utils/phone');

const REQUEST_TIMEOUT_MS = 30000;
const SESSION_TIMEOUT_MS = 10000;

// OpenWA renvoie `ready` quand le moteur WhatsApp est connecté.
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

// Interrupteur global d'envoi WhatsApp (WHATSAPP_ENABLED=false pour couper).
const isWhatsAppEnabled = () => {
  const raw = getEnv('WHATSAPP_ENABLED').toLowerCase();
  if (!raw) return true;
  if (FALSY.includes(raw)) return false;
  if (TRUTHY.includes(raw)) return true;
  return true;
};

// "212XXXXXXXXX@c.us" — renvoie null si le numéro n'est pas exploitable.
const buildChatId = (phoneNumber) => {
  const raw = String(phoneNumber ?? '').trim();
  if (!raw) return null;

  const idPart = raw.includes('@') ? raw.split('@')[0] : raw;
  const digits = String(normalizePhoneNumber(idPart) || idPart).replace(/[^0-9]/g, '');
  if (digits.length < 8 || digits.length > 15) return null;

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
  try {
    const response = await axios.get(`${apiUrl}/api/sessions/${sessionId}`, {
      headers: authHeaders(),
      timeout: SESSION_TIMEOUT_MS
    });
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    const details = error.response?.data;
    const err = new Error(status
      ? `Impossible de vérifier la session OpenWA (HTTP ${status})`
      : `Impossible de vérifier la session OpenWA: ${error.message}`);
    err.status = status || null;
    err.details = details;
    throw err;
  }
}

const isSessionConnected = (session) => {
  const status = String(session?.status ?? '').toLowerCase();
  return CONNECTED_SESSION_STATUSES.includes(status);
};

// Exigence : ne jamais envoyer si la session OpenWA n'est pas connectée.
async function assertSessionConnected() {
  const session = await getSession();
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

// Envoi bas niveau : vérifie l'activation, la config, le numéro et la session.
async function sendWhatsAppMessage(phoneNumber, message) {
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
  if (!chatId) {
    throw new Error(`Numéro de téléphone invalide: ${phoneNumber}`);
  }

  await assertSessionConnected();
  return postTextMessage(chatId, message);
}

module.exports = {
  CONNECTED_SESSION_STATUSES,
  isConfigured,
  isWhatsAppEnabled,
  buildChatId,
  getSession,
  isSessionConnected,
  assertSessionConnected,
  sendWhatsAppMessage
};
