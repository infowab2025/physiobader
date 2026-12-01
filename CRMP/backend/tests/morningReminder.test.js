/* Test fonctionnel autonome : rappel WhatsApp automatique envoyé à 07:00 le
 * jour du rendez-vous.
 *
 * Lancement depuis `backend/` :  npm test
 * (ou : node tests/morningReminder.test.js)
 *
 * Utilise mongodb-memory-server + un faux serveur OpenWA : aucun vrai message
 * n'est envoyé. */

const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const waitUntil = async (predicate, timeoutMs = 6000) => {
  const start = Date.now();
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() - start > timeoutMs) return false;
    await sleep(50);
  }
};

const dayFromNow = (offset) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
};

const populate = (appointment) => appointment.populate([
  { path: 'patient', select: 'firstName lastName email phone' },
  { path: 'kine', select: 'firstName lastName specialization' },
  { path: 'service', select: 'name category price duration' }
]);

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
  process.env.WHATSAPP_MORNING_REMINDER_ENABLED = 'true';
  process.env.WHATSAPP_MORNING_REMINDER_HOUR = '7';
  process.env.WHATSAPP_REMINDER_LEAD_MINUTES = '180';
  delete process.env.DEFAULT_COUNTRY_CODE;

  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const User = require('../models/User');
  const Service = require('../models/Service');
  const Appointment = require('../models/Appointment');
  const Notification = require('../models/Notification');
  const {
    ensureMorningReminderNotification,
    ensureReminderNotification,
    processPendingNotifications
  } = require('../services/outboundNotificationService');
  const {
    MORNING_REMINDER_NOTIFICATION_TYPE,
    REMINDER_NOTIFICATION_TYPE
  } = require('../services/whatsappService');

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

  const mkAppointment = (date, time, extra = {}) => Appointment.create({
    patient: patient._id, kine: kine._id, service: service._id,
    date, time, amount: 200, finalAmount: 200, ...extra
  });

  const morningMessages = () =>
    sentPayloads.filter((payload) => String(payload.text).includes('Rappel du jour'));
  const morningRow = (appointmentId) => Notification.findOne({
    appointment: appointmentId,
    type: MORNING_REMINDER_NOTIFICATION_TYPE
  }).sort({ createdAt: -1 });
  const makeDue = async (appointmentId) => {
    const row = await morningRow(appointmentId);
    assert.ok(row, 'morning reminder row expected before making it due');
    row.status = 'pending';
    row.scheduledAt = new Date(Date.now() - 1000);
    await row.save();
    return row;
  };

  const dueTomorrow = await mkAppointment(dayFromNow(1), '15:00');
  const cancelled = await mkAppointment(dayFromNow(1), '16:00', { status: 'cancelled' });
  const toCancel = await mkAppointment(dayFromNow(1), '18:00');
  const toDelete = await mkAppointment(dayFromNow(1), '17:00');
  const legacy = await mkAppointment(dayFromNow(2), '10:00');

  // 1. Programmation à 07:00 le jour du rendez-vous (aucun envoi immédiat).
  const scheduled = await ensureMorningReminderNotification(await populate(dueTomorrow));
  assert.ok(scheduled, 'morning reminder must be scheduled');
  const expectedMorning = dayFromNow(1);
  expectedMorning.setHours(7, 0, 0, 0);
  assert.strictEqual(scheduled.scheduledAt.toISOString(), expectedMorning.toISOString(),
    'reminder is scheduled at 07:00 on the appointment day');
  assert.strictEqual(scheduled.status, 'pending');
  assert.strictEqual(scheduled.metadata.hour, 7, '07:00 stored in the notification metadata');
  const firstMessage = scheduled.message;
  assert.ok(firstMessage.includes('Rappel du jour'), 'message announces the appointment day');
  assert.ok(firstMessage.includes('Date :'), 'message contains the date');
  assert.ok(firstMessage.includes('Heure : 15:00'), 'message contains the appointment time');
  assert.strictEqual(sentPayloads.length, 0, 'nothing is sent before 07:00');
  console.log('OK 1 - reminder scheduled at 07:00 the day of the appointment');

  // 2. Un seul rappel par rendez-vous (anti-doublon).
  const scheduledAgain = await ensureMorningReminderNotification(await populate(dueTomorrow));
  assert.strictEqual(String(scheduledAgain._id), String(scheduled._id), 'same reminder row reused');
  assert.strictEqual(await Notification.countDocuments({
    appointment: dueTomorrow._id, type: MORNING_REMINDER_NOTIFICATION_TYPE
  }), 1, 'exactly one reminder per appointment');
  console.log('OK 2 - single morning reminder per appointment');

  // 3. Rendez-vous déjà annulé : aucun rappel programmé.
  const cancelledScheduled = await ensureMorningReminderNotification(await populate(cancelled));
  assert.strictEqual(cancelledScheduled, null, 'no reminder for a cancelled appointment');
  assert.strictEqual(await Notification.countDocuments({
    appointment: cancelled._id, type: MORNING_REMINDER_NOTIFICATION_TYPE
  }), 0, 'no reminder row for a cancelled appointment');
  console.log('OK 3 - cancelled appointment gets no reminder');

  // 4. 07:00 : le worker backend envoie le rappel.
  await makeDue(dueTomorrow._id);
  await processPendingNotifications();
  assert.strictEqual(morningMessages().length, 1, 'exactly one WhatsApp reminder sent');
  const sentRow = await morningRow(dueTomorrow._id);
  assert.strictEqual(sentRow.status, 'sent', 'reminder recorded as sent');
  assert.ok(sentRow.sentAt, 'send timestamp recorded');
  console.log('OK 4 - 07:00 reminder sent once by the backend worker');

  // 5. Cycle suivant : aucun doublon.
  await processPendingNotifications();
  assert.strictEqual(morningMessages().length, 1, 'no second reminder on a later cycle');
  assert.strictEqual(await Notification.countDocuments({
    appointment: dueTomorrow._id, type: MORNING_REMINDER_NOTIFICATION_TYPE
  }), 1, 'still one stored reminder');
  console.log('OK 5 - no duplicate reminder on the next cycle');

  // 6. Annulé entre la programmation et 07:00 => aucun envoi.
  await ensureMorningReminderNotification(await populate(toCancel));
  await Appointment.findByIdAndUpdate(toCancel._id, { status: 'cancelled' });
  await makeDue(toCancel._id);
  await processPendingNotifications();
  assert.ok(!sentPayloads.some((payload) => String(payload.text).includes('18:00')),
    'cancelled appointment receives no message');
  const cancelledReminder = await morningRow(toCancel._id);
  assert.strictEqual(cancelledReminder.status, 'failed', 'reminder cancelled before sending');
  assert.ok(String(cancelledReminder.error).includes('Rappel annulé'));
  assert.strictEqual(morningMessages().length, 1, 'morning message count unchanged');
  console.log('OK 6 - appointment cancelled before 07:00 sends nothing');

  // 7. Supprimé entre la programmation et 07:00 => aucun envoi.
  await ensureMorningReminderNotification(await populate(toDelete));
  await Appointment.deleteOne({ _id: toDelete._id });
  await makeDue(toDelete._id);
  await processPendingNotifications();
  assert.ok(!sentPayloads.some((payload) => String(payload.text).includes('17:00')),
    'deleted appointment receives no message');
  const deletedReminder = await morningRow(toDelete._id);
  assert.strictEqual(deletedReminder.status, 'failed', 'reminder stopped after deletion');
  assert.strictEqual(morningMessages().length, 1, 'morning message count still unchanged');
  console.log('OK 7 - deleted appointment sends nothing');

  // 8. Existant conservé : le rappel classique (3 h avant) fonctionne toujours.
  const legacyReminder = await ensureReminderNotification(await populate(legacy));
  assert.ok(legacyReminder, '3h reminder still scheduled');
  assert.strictEqual(legacyReminder.type, REMINDER_NOTIFICATION_TYPE);
  const legacyStart = dayFromNow(2);
  legacyStart.setHours(10, 0, 0, 0);
  const expectedLegacy = new Date(legacyStart.getTime() - 180 * 60 * 1000);
  assert.strictEqual(legacyReminder.scheduledAt.toISOString(), expectedLegacy.toISOString(),
    '3h reminder scheduled 180 minutes before the appointment');
  legacyReminder.scheduledAt = new Date(Date.now() - 1000);
  await legacyReminder.save();
  await processPendingNotifications();
  assert.ok(sentPayloads.some((payload) => String(payload.text).includes('Rappel : votre rendez-vous')),
    'existing 3h reminder message still sent');
  console.log('OK 8 - existing 3h reminder preserved');

  // 9. Traitement automatique côté backend (sans ouverture de l'application).
  const schedulerSource = fs.readFileSync(
    path.join(__dirname, '..', 'services', 'reminderScheduler.js'), 'utf8');
  assert.ok(schedulerSource.includes('processPendingNotifications'),
    'reminder scheduler runs the notification worker');
  const serverSource = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(serverSource.includes('startReminderScheduler'),
    'server starts the scheduler automatically');
  console.log('OK 9 - scheduler wired for automatic backend processing');

  await mongoose.disconnect();
  await mongo.stop();
  await new Promise((resolve) => fakeOpenwa.close(resolve));
  console.log('\nALL CHECKS PASSED');
}

main().catch(async (error) => {
  console.error('VERIFICATION FAILED:', error);
  process.exitCode = 1;
  try { await mongoose.disconnect(); } catch (_) { /* ignore */ }
  process.exit(1);
});
