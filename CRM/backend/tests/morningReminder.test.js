/* Standalone functional test for the automatic WhatsApp reminder sent at 07:00
 * on the day of the appointment.
 *
 * Run from `backend/`:  npm test
 * (or: node tests/morningReminder.test.js)
 *
 * Uses mongodb-memory-server + a fake OpenWA HTTP server, so no real message is sent. */

const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const waitUntil = async (predicate, timeoutMs = 6000) => {
  const start = Date.now();
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() - start > timeoutMs) return false;
    await sleep(50);
  }
};

const pad = (value) => String(value).padStart(2, '0');

async function main() {
  const sentPayloads = [];

  const fakeOpenwa = http.createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET' && req.url.startsWith('/api/sessions/')) {
      res.end(JSON.stringify({ id: 's1', status: 'ready' }));
      return;
    }
    if (req.method === 'POST' && req.url.includes('/messages/send-text')) {
      let raw = '';
      req.on('data', (chunk) => { raw += chunk; });
      req.on('end', () => {
        sentPayloads.push(JSON.parse(raw));
        res.end(JSON.stringify({ messageId: `msg-${sentPayloads.length}` }));
      });
      return;
    }
    res.statusCode = 404;
    res.end('{}');
  });
  await new Promise((resolve) => fakeOpenwa.listen(0, '127.0.0.1', resolve));
  const port = fakeOpenwa.address().port;

  process.env.OPENWA_API_URL = `http://127.0.0.1:${port}`;
  process.env.OPENWA_SESSION_ID = 's1';
  process.env.OPENWA_API_KEY = 'test-key';
  process.env.WHATSAPP_ENABLED = 'true';
  process.env.WHATSAPP_REMINDER_ENABLED = 'true';
  process.env.WHATSAPP_MORNING_REMINDER_ENABLED = 'true';
  process.env.WHATSAPP_MORNING_REMINDER_HOUR = '7';
  process.env.WHATSAPP_REMINDER_LEAD_MINUTES = '60';
  delete process.env.DEFAULT_COUNTRY_CODE;

  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const User = require('../models/User');
  const Service = require('../models/Service');
  const Appointment = require('../models/Appointment');
  const Notification = require('../models/Notification');
  const reminders = require('../services/whatsappReminderService');

  const patient = await User.create({
    firstName: 'Amina', lastName: 'Patient', email: 'patient@test.ma',
    password: 'secret1', role: 'patient', phone: '0612345678'
  });
  const kine = await User.create({
    firstName: 'Karim', lastName: 'Kine', email: 'kine@test.ma',
    password: 'secret1', role: 'kine'
  });
  const service = await Service.create({
    name: 'Rééducation genou', category: 'reeducation', description: 'desc',
    price: 200, duration: 45
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const beforeSeven = new Date(today);
  beforeSeven.setHours(6, 59, 0, 0);
  const atSeven = new Date(today);
  atSeven.setHours(7, 0, 0, 0);

  const mkAppointment = (date, time, extra = {}) => Appointment.create({
    patient: patient._id, kine: kine._id, service: service._id,
    date, time, amount: 200, finalAmount: 200, ...extra
  });

  const dueToday = await mkAppointment(today, '15:00'); // dû à 07h00
  const tomorrowOne = await mkAppointment(tomorrow, '10:00'); // pas aujourd'hui
  const cancelled = await mkAppointment(today, '16:00', { status: 'cancelled' });
  const deleted = await mkAppointment(today, '17:00'); // supprimé avant le cycle

  const morningCount = (appointmentId) => Notification.countDocuments({
    appointment: appointmentId,
    type: reminders.MORNING_REMINDER_NOTIFICATION_TYPE
  });
  const morningMessages = () =>
    sentPayloads.filter((payload) => String(payload.text).includes('Rappel du jour'));

  // 1. Avant 07h00 : rien n'est envoyé.
  const beforeCycle = await reminders.sendDueMorningReminders(beforeSeven);
  assert.strictEqual(beforeCycle.due, 0, 'no candidate before 07:00');
  assert.strictEqual(sentPayloads.length, 0, 'nothing sent before 07:00');
  assert.strictEqual(await morningCount(dueToday._id), 0, 'no notification before 07:00');
  console.log('OK 1 - no reminder before 07:00');

  // 2. À 07h00 : un seul rappel pour le RDV du jour (annulé/supprimé/autre jour ignorés).
  await Appointment.deleteOne({ _id: deleted._id });
  const cycle = await reminders.sendDueMorningReminders(atSeven);
  assert.strictEqual(cycle.sent, 1, 'only the scheduled appointment of the day is reminded');
  const reached = await waitUntil(async () => morningMessages().length === 1);
  assert.ok(reached, 'morning reminder must reach WhatsApp');
  const message = morningMessages()[0].text;
  assert.ok(message.includes('aujourd\'hui'), 'message states the appointment is today');
  assert.ok(message.includes('Date :'), 'message contains the date');
  assert.ok(message.includes('Heure : 15:00'), 'message contains the appointment time');
  assert.strictEqual(await morningCount(dueToday._id), 1, 'one stored notification for the appointment');
  const stored = await Notification.findOne({
    appointment: dueToday._id,
    type: reminders.MORNING_REMINDER_NOTIFICATION_TYPE
  });
  assert.strictEqual(stored.status, 'sent', 'notification recorded as sent');
  assert.strictEqual(await morningCount(tomorrowOne._id), 0, 'no reminder for tomorrow\'s appointment');
  assert.strictEqual(await morningCount(cancelled._id), 0, 'no reminder for a cancelled appointment');
  assert.strictEqual(await morningCount(deleted._id), 0, 'no reminder for a deleted appointment');
  assert.ok(!sentPayloads.some((payload) => payload.text.includes('16:00')),
    'cancelled appointment receives no message');
  console.log('OK 2 - 07:00 reminder sent once, cancelled/deleted/other-day skipped');

  // 3. Cycle suivant : aucun doublon.
  const nextCycle = await reminders.sendDueMorningReminders(atSeven);
  assert.strictEqual(nextCycle.sent, 0, 'no second send on a following cycle');
  assert.strictEqual(morningMessages().length, 1, 'still exactly one WhatsApp message');
  assert.strictEqual(await morningCount(dueToday._id), 1, 'still exactly one notification');
  console.log('OK 3 - single reminder per appointment (deduplicated)');

  // 4. Existant conservé : le rappel classique (1 h avant) fonctionne toujours.
  const laterStart = new Date(Date.now() + 45 * 60 * 1000);
  const soon = await mkAppointment(
    new Date(laterStart),
    `${pad(laterStart.getHours())}:${pad(laterStart.getMinutes())}`
  );
  const legacyCycle = await reminders.sendDueWhatsAppReminders();
  assert.ok(legacyCycle.sent >= 1, 'existing 1h reminder still sends');
  const legacyStored = await waitUntil(async () =>
    (await Notification.findOne({
      appointment: soon._id,
      type: reminders.REMINDER_NOTIFICATION_TYPE,
      status: 'sent'
    })) !== null);
  assert.ok(legacyStored, '1h reminder notification still stored');
  assert.ok(sentPayloads.some((payload) => payload.text.includes('Rappel : votre rendez-vous')),
    '1h reminder message still sent');
  console.log('OK 4 - existing 1h reminder preserved');

  // 5. Traitement automatique backend : le scheduler déclenche le rappel du matin.
  const schedulerSource = fs.readFileSync(
    path.join(__dirname, '..', 'services', 'reminderScheduler.js'),
    'utf8'
  );
  assert.ok(schedulerSource.includes('sendDueMorningReminders'),
    'reminder scheduler runs the morning reminder cycle');
  console.log('OK 5 - scheduler wired for automatic backend processing');

  await mongoose.disconnect();
  await mongo.stop();
  await new Promise((r) => fakeOpenwa.close(r));
  console.log('\nALL CHECKS PASSED');
}

main().catch(async (error) => {
  console.error('VERIFICATION FAILED:', error);
  process.exitCode = 1;
  try { await mongoose.disconnect(); } catch (_) { /* ignore */ }
  process.exit(1);
});
