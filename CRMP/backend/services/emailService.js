const nodemailer = require('nodemailer');

let transporterPromise = null;

const getTransporter = async () => {
  if (transporterPromise) {
    return transporterPromise;
  }

  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASSWORD,
    SMTP_SECURE,
    SMTP_FROM
  } = process.env;

  if (!SMTP_HOST) {
    console.warn('✉️  Aucun serveur SMTP configuré. Email ignoré.');
    transporterPromise = Promise.resolve(null);
    return transporterPromise;
  }

  const port = Number.parseInt(SMTP_PORT || '587', 10);
  const secure = SMTP_SECURE ? SMTP_SECURE === 'true' : port === 465;

  transporterPromise = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure,
    auth: SMTP_USER && SMTP_PASSWORD ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined
  });

  // Verify transporter once to fail fast
  try {
    const transporter = await transporterPromise;
    if (transporter) {
      await transporter.verify();
      console.log('✉️  SMTP prêt pour l\'envoi de mails');
    }
  } catch (error) {
    console.error('✉️  Impossible de vérifier le transport SMTP:', error.message || error);
  }

  return transporterPromise;
};

const sendEmail = async ({ to, subject, text, html }) => {
  if (!to) {
    return;
  }

  const transporter = await getTransporter();
  if (!transporter) {
    console.warn('✉️  Transporteur SMTP indisponible, email ignoré.');
    return;
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@physiobader.com';

  try {
    await transporter.sendMail({ from, to, subject, text, html });
  } catch (error) {
    console.error('✉️  Erreur d\'envoi email:', error.message || error);
  }
};

module.exports = {
  sendEmail
};
