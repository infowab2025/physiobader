/* Test fonctionnel autonome : message WhatsApp envoyé quand un rendez-vous est
 * modifié (nouvelle date / nouvelle heure).
 *
 * Lancement depuis `backend/` :  npm test
 * (ou : node tests/appointmentModificationNotification.test.js)
 *
 * Utilise mongodb-memory-server + un faux serveur OpenWA : aucun vrai message
 * n'est envoyé. */

const http = require('http');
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

const mockRes = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; }
});

const dayFromNow = (offset) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
};

const MODIFICATION_TYPE = 'modification';

async function main() {
  let sendMode = 'ok';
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
        if (sendMode === 'fail') {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'openwa down' }));
          return;
        }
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
  process.env.WHATSAPP_REMINDER_LEAD_MINUTES = '60';
  delete process.env.DEFAULT_COUNTRY_CODE;

  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const User = require('../models/User');
  const Service = require('../models/Service');
  const Appointment = require('../models/Appointment');
  const Notification = require('../models/Notification');
  const { updateAppointment, createAppointment } = require('../controllers/appointmentController');

  const patient = await User.create({
    firstName: 'Amina', lastName: 'Patient', email: 'patient@test.ma',
    password: 'secret1', role: 'patient', phone: '0612345678'
  });
  const kine = await User.create({
    firstName: 'Karim', lastName: 'Kine', email: 'kine@test.ma',
    password: 'secret1', role: 'kine'
  });
  const admin = await User.create({
    firstName: 'Admin', lastName: 'Admin', email: 'admin@test.ma',
    password: 'secret1', role: 'admin'
  });
  const service = await Service.create({
    name: 'Rééducation genou', category: 'reeducation', description: 'desc',
    price: 200, duration: 45
  });

  const appointment = await Appointment.create({
    patient: patient._id, kine: kine._id, service: service._id,
    date: dayFromNow(5), time: '10:00',
    amount: 200, finalAmount: 200
  });

  const modRows = () => Notification.countDocuments({
    appointment: appointment._id,
    type: MODIFICATION_TYPE
  });
  const modMessages = () =>
    sentPayloads.filter((payload) => String(payload.text).includes('a été modifié'));

  const put = async (id, body) => {
    const res = mockRes();
    await updateAppointment({
      params: { id: String(id) },
      body,
      user: { _id: admin._id, role: 'admin' }
    }, res);
    return res;
  };

  // 1. Nouvelle date + nouvelle heure => UN seul message immédiat au patient.
  const first = await put(appointment._id, {
    date: dayFromNow(6).toISOString(),
    time: '15:30'
  });
  assert.strictEqual(first.statusCode, 200, 'update must succeed');
  assert.strictEqual(first.body.message, 'Appointment updated successfully');
  assert.strictEqual(modMessages().length, 1, 'exactly one modification message');
  assert.strictEqual(await modRows(), 1, 'exactly one modification notification stored');
  const firstText = modMessages()[0].text;
  assert.ok(firstText.includes('a été modifié'), 'message states the appointment was modified');
  assert.ok(firstText.includes('Nouvelle date'), 'message contains the new date');
  assert.ok(firstText.includes('Nouvelle heure'), 'message contains the new time');
  assert.ok(firstText.includes('15:30'), 'message contains the new time value');
  const storedFirst = await Notification.findOne({
    appointment: appointment._id, type: MODIFICATION_TYPE
  });
  assert.strictEqual(storedFirst.status, 'sent', 'modification notification recorded as sent');
  const reloaded = await Appointment.findById(appointment._id);
  assert.strictEqual(reloaded.time, '15:30', 'new time persisted');
  assert.strictEqual(reloaded.date.toISOString(), dayFromNow(6).toISOString(), 'new date persisted');
  console.log('OK 1 - new date/time triggers one immediate WhatsApp message');

  // 2. Mise à jour sans changement de créneau => AUCUN nouveau message.
  const noop = await put(appointment._id, {
    date: dayFromNow(6).toISOString(),
    time: '15:30',
    status: 'scheduled'
  });
  assert.strictEqual(noop.statusCode, 200);
  await sleep(400);
  assert.strictEqual(modMessages().length, 1, 'no-op update must not send a modification message');
  assert.strictEqual(await modRows(), 1, 'no-op update must not add a notification');
  console.log('OK 2 - unchanged appointment is not announced as modified');

  // 3. OpenWA en échec => la modification reste enregistrée (jamais bloquante).
  sendMode = 'fail';
  const failing = await put(appointment._id, { time: '11:15' });
  assert.strictEqual(failing.statusCode, 200, 'update must succeed even if WhatsApp fails');
  assert.strictEqual(failing.body.message, 'Appointment updated successfully');
  const afterFailure = await Appointment.findById(appointment._id);
  assert.strictEqual(afterFailure.time, '11:15', 'date/time change persisted despite WhatsApp failure');
  const failedNotification = await Notification.findOne({
    appointment: appointment._id, type: MODIFICATION_TYPE
  });
  assert.ok(['retried', 'failed'].includes(failedNotification.status),
    `failed send recorded (status=${failedNotification.status})`);
  assert.ok(failedNotification.error, 'failure reason stored');
  assert.strictEqual(modMessages().length, 1, 'failed attempt sends no message');
  console.log('OK 3 - WhatsApp failure never blocks the appointment update');

  // 4. Modification suivante (OpenWA de retour) => un NOUVEAU message.
  sendMode = 'ok';
  const next = await put(appointment._id, { time: '16:45' });
  assert.strictEqual(next.statusCode, 200);
  assert.strictEqual(modMessages().length, 2, 'each recorded modification sends its own message');
  assert.ok(modMessages()[1].text.includes('16:45'), 'latest modification time is in the message');
  assert.strictEqual(await modRows(), 1, 'one notification row reused per appointment (anti-doublon)');
  console.log('OK 4 - one message per recorded modification');

  // 5. Annulation => message d'annulation, pas de message de modification.
  const beforeCancel = modMessages().length;
  const cancelled = await put(appointment._id, { status: 'cancelled' });
  assert.strictEqual(cancelled.statusCode, 200);
  const cancellationStored = await waitUntil(async () =>
    (await Notification.countDocuments({
      appointment: appointment._id, type: 'cancellation'
    })) > 0);
  assert.ok(cancellationStored, 'cancellation notice still sent');
  assert.strictEqual(modMessages().length, beforeCancel, 'cancellation adds no modification message');
  console.log('OK 5 - existing cancellation behaviour preserved');

  // 6. Création => confirmation + rappel 1 h + rappel 07:00 (existant conservé).
  const createRes = mockRes();
  await createAppointment({
    body: {
      patient: patient._id.toString(), kine: kine._id.toString(),
      service: service._id.toString(), date: dayFromNow(3).toISOString(), time: '09:00'
    },
    user: { _id: admin._id, role: 'admin' }
  }, createRes);
  assert.strictEqual(createRes.statusCode, 201, 'creation must still work');
  const createdId = createRes.body.appointment._id;
  const confirmationSent = await waitUntil(async () =>
    (await Notification.countDocuments({ appointment: createdId, type: 'confirmation', status: 'sent' })) === 1);
  assert.ok(confirmationSent, 'creation still sends the WhatsApp confirmation');

  const createdReminder = await Notification.findOne({ appointment: createdId, type: 'reminder' });
  assert.ok(createdReminder, '1h reminder still scheduled on creation');
  const createdStart = dayFromNow(3);
  createdStart.setHours(9, 0, 0, 0);
  const expectedReminder = new Date(createdStart.getTime() - 60 * 60 * 1000);
  assert.strictEqual(createdReminder.scheduledAt.toISOString(), expectedReminder.toISOString(),
    'reminder scheduled 60 minutes before the appointment');

  const createdMorning = await Notification.findOne({
    appointment: createdId, type: 'morning_reminder'
  });
  assert.ok(createdMorning, 'morning reminder scheduled on creation');
  const expectedMorning = dayFromNow(3);
  expectedMorning.setHours(7, 0, 0, 0);
  assert.strictEqual(createdMorning.scheduledAt.toISOString(), expectedMorning.toISOString(),
    'morning reminder scheduled at 07:00 on the appointment day');
  console.log('OK 6 - creation keeps confirmation, 1h reminder and 07:00 reminder');

  // 7. Pas de faux positif : une PUT identique sur ce rendez-vous reste muette.
  const noopCreated = await put(createdId, {
    date: dayFromNow(3).toISOString(),
    time: '09:00'
  });
  assert.strictEqual(noopCreated.statusCode, 200);
  await sleep(400);
  assert.strictEqual(await Notification.countDocuments({ appointment: createdId, type: MODIFICATION_TYPE }),
    0, 'unchanged appointment never gets a modification notice');
  console.log('OK 7 - no-op update on the new appointment stays silent');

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
