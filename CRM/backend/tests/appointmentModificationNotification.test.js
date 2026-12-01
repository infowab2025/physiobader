/* Standalone functional test for the WhatsApp notification sent when an appointment
 * is modified (new date / new time).
 *
 * Run from `backend/`:  npm test
 * (or: node tests/appointmentModificationNotification.test.js)
 *
 * Uses mongodb-memory-server + a fake OpenWA HTTP server, so no real message is sent. */

const http = require('http');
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

const mockRes = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.body = payload; return this; }
});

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
  delete process.env.DEFAULT_COUNTRY_CODE;

  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  const User = require('../models/User');
  const Service = require('../models/Service');
  const Appointment = require('../models/Appointment');
  const Notification = require('../models/Notification');
  const openwa = require('../services/openwaService');
  const { updateAppointment } = require('../controllers/appointmentController');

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
    date: new Date('2026-10-10T00:00:00.000Z'), time: '10:00',
    amount: 200, finalAmount: 200
  });
  await appointment.populate([
    { path: 'patient', select: 'firstName lastName email phone' },
    { path: 'kine', select: 'firstName lastName specialization' },
    { path: 'service', select: 'name category price duration' }
  ]);

  const modCount = () => Notification.countDocuments({ type: openwa.MODIFICATION_NOTIFICATION_TYPE });

  // 1. Same revision => ONE notification only.
  const first = await openwa.sendAppointmentModification(appointment, {
    previousDate: new Date('2026-10-09T00:00:00.000Z'), previousTime: '09:00'
  });
  const second = await openwa.sendAppointmentModification(appointment, {
    previousDate: new Date('2026-10-09T00:00:00.000Z'), previousTime: '09:00'
  });
  assert.strictEqual(first.success, true, 'first modification send should succeed');
  assert.strictEqual(second.skipped, true, 'duplicate modification must be skipped');
  assert.strictEqual(second.reason, 'already_sent');
  assert.strictEqual(await modCount(), 1, 'exactly one modification notification stored');
  assert.strictEqual(sentPayloads.length, 1, 'exactly one WhatsApp message sent');
  const msg1 = sentPayloads[0].text;
  assert.ok(msg1.includes('modifié'), 'message must state the appointment was modified');
  assert.ok(msg1.includes('Nouvelle date'), 'message must contain the new date');
  assert.ok(msg1.includes('Nouvelle heure : 10:00'), 'message must contain the new time');
  console.log('OK 1 - one notification per modification (dedupe)');

  // 2. WhatsApp failure must NOT block the update.
  sendMode = 'fail';
  const failingRes = mockRes();
  await updateAppointment({
    params: { id: appointment._id.toString() },
    body: { date: '2026-10-12T00:00:00.000Z', time: '15:30' },
    user: { _id: admin._id, role: 'admin' }
  }, failingRes);
  assert.strictEqual(failingRes.statusCode, 200, 'update must succeed even if WhatsApp fails');
  assert.strictEqual(failingRes.body.message, 'Appointment updated successfully');
  const failedStored = await waitUntil(async () =>
    (await Notification.findOne({ type: openwa.MODIFICATION_NOTIFICATION_TYPE, status: 'failed' })) !== null);
  assert.ok(failedStored, 'failed modification notification must be recorded');
  const reloaded = await Appointment.findById(appointment._id);
  assert.strictEqual(reloaded.time, '15:30', 'date/time change must be persisted');
  assert.strictEqual(reloaded.date.toISOString(), '2026-10-12T00:00:00.000Z');
  assert.strictEqual(await modCount(), 2, 'second modification = second notification');
  console.log('OK 2 - WhatsApp failure does not block the modification');

  // 3. A new recorded modification sends a NEW notification (service back up).
  sendMode = 'ok';
  const okRes = mockRes();
  await updateAppointment({
    params: { id: appointment._id.toString() },
    body: { date: '2026-10-14T00:00:00.000Z', time: '11:15' },
    user: { _id: admin._id, role: 'admin' }
  }, okRes);
  assert.strictEqual(okRes.statusCode, 200);
  const thirdSent = await waitUntil(async () => sentPayloads.length === 2);
  assert.ok(thirdSent, 'third modification must reach WhatsApp');
  assert.strictEqual(sentPayloads[1].text.includes('11:15'), true, 'new time in message');
  assert.strictEqual(await modCount(), 3, 'one notification per recorded modification');
  console.log('OK 3 - each recorded modification sends its own notification');

  // 4. Existing behaviour preserved: cancellation still sends a cancellation notice.
  const beforeCancel = await modCount();
  const cancelRes = mockRes();
  await updateAppointment({
    params: { id: appointment._id.toString() },
    body: { status: 'cancelled' },
    user: { _id: admin._id, role: 'admin' }
  }, cancelRes);
  assert.strictEqual(cancelRes.statusCode, 200);
  const cancelStored = await waitUntil(async () =>
    (await Notification.findOne({ type: openwa.CANCELLATION_NOTIFICATION_TYPE })) !== null);
  assert.ok(cancelStored, 'cancellation notice still sent on update');
  assert.strictEqual(await modCount(), beforeCancel, 'cancellation does not add a modification notice');
  console.log('OK 4 - existing cancellation behaviour preserved');

  // 5. Existing behaviour preserved: creation still sends the confirmation notice.
  const { createAppointment } = require('../controllers/appointmentController');
  const createRes = mockRes();
  await createAppointment({
    body: {
      patient: patient._id.toString(), kine: kine._id.toString(),
      service: service._id.toString(), date: '2026-11-02T00:00:00.000Z', time: '09:00'
    },
    user: { _id: admin._id, role: 'admin' }
  }, createRes);
  assert.strictEqual(createRes.statusCode, 201, 'creation must still work');
  const confirmationSent = await waitUntil(async () =>
    (await Notification.findOne({ type: openwa.CONFIRMATION_NOTIFICATION_TYPE, status: 'sent' })) !== null);
  assert.ok(confirmationSent, 'creation must still send the WhatsApp confirmation');

  // 6. A no-op update must not emit a modification notice.
  const noopRes = mockRes();
  await updateAppointment({
    params: { id: createRes.body.appointment._id },
    body: { date: '2026-11-02T00:00:00.000Z', time: '09:00', status: 'scheduled' },
    user: { _id: admin._id, role: 'admin' }
  }, noopRes);
  assert.strictEqual(noopRes.statusCode, 200);
  await sleep(400);
  const noopModifications = await Notification.countDocuments({
    type: openwa.MODIFICATION_NOTIFICATION_TYPE,
    appointment: createRes.body.appointment._id
  });
  assert.strictEqual(noopModifications, 0, 'unchanged appointment must not be announced as modified');
  console.log('OK 5/6 - creation confirmation intact, no-op update silent');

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
