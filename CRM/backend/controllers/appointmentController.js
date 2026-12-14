const { validationResult } = require('express-validator');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const Service = require('../models/Service');
const Room = require('../models/Room');
const Equipment = require('../models/Equipment');
const KineUnavailability = require('../models/KineUnavailability');
const Notification = require('../models/Notification');

const { sendAppointmentConfirmation, sendAppointmentCancellation, sendAppointmentModification } = require('../services/openwaService');

const minutesToMs = (minutes = 0) => Number(minutes) * 60 * 1000;

const buildDateTime = (dateValue, timeValue) => {
  if (!dateValue || !timeValue) return null;
  const datePart = new Date(dateValue);
  if (Number.isNaN(datePart.getTime())) return null;
  const [hours, minutes] = String(timeValue).split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  const start = new Date(datePart);
  start.setHours(hours, minutes, 0, 0);
  return start;
};

const ensureKineAvailability = async ({ kineId, startDate, endDate }) => {
  if (!kineId || !startDate || !endDate) return null;
  return KineUnavailability.findOne({
    kine: kineId,
    start: { $lt: endDate },
    end: { $gt: startDate }
  });
};

const hasValueChanged = (current, incoming) => {
  if (incoming === undefined) return false;
  if (current instanceof Date || incoming instanceof Date) {
    const currentMs = current ? new Date(current).getTime() : null;
    const incomingMs = new Date(incoming).getTime();
    if (Number.isNaN(incomingMs)) return String(current ?? '') !== String(incoming ?? '');
    return currentMs !== incomingMs;
  }
  if (Array.isArray(current) || Array.isArray(incoming)) {
    const toSortedStrings = (value) => (Array.isArray(value) ? value : value ? [value] : [])
      .map(String)
      .sort();
    return JSON.stringify(toSortedStrings(current)) !== JSON.stringify(toSortedStrings(incoming));
  }
  return String(current ?? '') !== String(incoming ?? '');
};

// Detects whether this update actually changes the stored appointment.
const hasAppointmentChanged = (appointment, payload) =>
  Object.entries(payload || {}).some(([field, value]) => hasValueChanged(appointment[field], value));

// Only these fields are described by the WhatsApp modification message:
// announcing a "modification" for a status / room / note change would confuse the patient.
const hasRelevantChange = (appointment, payload) => {
  const kine = payload.kine || payload.kineId;
  const service = payload.service || payload.serviceId;
  return ['date', 'time'].some((field) => hasValueChanged(appointment[field], payload[field]))
    || (kine !== undefined && hasValueChanged(appointment.kine, kine))
    || (service !== undefined && hasValueChanged(appointment.service, service));
};

// WhatsApp notification types stored by openwaService / whatsappReminderService,
// mapped to the keys displayed by the UI (confirmation / reminder).
const SUMMARY_TYPE_MAP = {
  'appointment:whatsapp-confirmation': 'confirmation',
  confirmation: 'confirmation',
  'appointment:whatsapp-reminder': 'reminder',
  reminder: 'reminder',
  'appointment:whatsapp-morning-reminder': 'reminder'
};

const toSummaryEntry = (notification) => ({
  status: notification.status,
  sentAt: notification.sentAt,
  scheduledAt: notification.scheduledAt,
  lastAttemptAt: notification.lastAttemptAt,
  messageSid: notification.messageSid,
  error: notification.error,
  retries: notification.retries
});

// Newest WhatsApp notification per family (confirmation / reminder) for a list of appointments.
const getNotificationSummaryForAppointments = async (appointmentIds) => {
  if (!appointmentIds || appointmentIds.length === 0) return {};

  const notifications = await Notification.find({ channel: 'whatsapp', appointment: { $in: appointmentIds } })
    .sort({ createdAt: -1 })
    .lean();

  const summaryMap = {};
  notifications.forEach((notification) => {
    const appointmentId = notification.appointment?.toString();
    const key = SUMMARY_TYPE_MAP[notification.type];
    if (!appointmentId || !key) return;
    if (!summaryMap[appointmentId]) summaryMap[appointmentId] = {};
    if (!summaryMap[appointmentId][key]) {
      summaryMap[appointmentId][key] = toSummaryEntry(notification);
    }
  });
  return summaryMap;
};

// The summary is auxiliary data: a failure here must never break the appointment response.
const loadNotificationSummary = async (appointmentIds) => {
  try {
    return await getNotificationSummaryForAppointments(appointmentIds);
  } catch (error) {
    console.error('Notification summary error:', error?.message || error);
    return {};
  }
};

// @desc    Get appointments
// @route   GET /api/appointments
// @access  Private
const getAppointments = async (req, res) => {
  try {
    const { startDate, endDate, status, isPaid, page = 1, limit = 1000 } = req.query; // Increased default limit
    const filter = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    } else if (req.user.role === 'kine') {
      filter.kine = req.user._id;
    }

    // Date range filtering
    if (startDate && endDate) {
      filter.date = { 
        $gte: new Date(startDate), 
        $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) // Include whole end day
      };
    }

    if (status) filter.status = status;
    if (isPaid !== undefined) filter.isPaid = isPaid === 'true';

    const appointments = await Appointment.find(filter)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName specialization')
      .populate('service', 'name category price duration')
      .populate('room', 'name number')
      .populate('equipment', 'name status')
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Appointment.countDocuments(filter);
    const summaryMap = await loadNotificationSummary(appointments.map((appointment) => appointment._id));

    const serializedAppointments = appointments.map((appointment) => {
      const plain = appointment.toObject ? appointment.toObject({ virtuals: true }) : appointment;
      return {
        ...plain,
        notificationSummary: summaryMap[appointment._id.toString()] || {}
      };
    });

    res.json({
      appointments: serializedAppointments,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get appointments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Create appointment
// @route   POST /api/appointments
// @access  Private
const createAppointment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const payload = {
      ...req.body,
      patient: req.body.patient || req.body.patientId,
      kine: req.body.kine || req.body.kineId,
      service: req.body.service || req.body.serviceId,
      room: req.body.room || req.body.roomId,
      equipment: req.body.equipment || req.body.equipmentIds
    };

    const normalizedEquipment = Array.isArray(payload.equipment)
      ? payload.equipment.filter(Boolean)
      : payload.equipment
        ? [payload.equipment]
        : [];

    const { patient, kine, service, date, time, notes, discount = 0, room } = payload;

    // Verify entities exist
    const [patientDoc, kineDoc, serviceDoc, roomDoc] = await Promise.all([
      User.findById(patient),
      User.findById(kine),
      Service.findById(service),
      room ? Room.findById(room) : Promise.resolve(null)
    ]);

    if (!patientDoc || patientDoc.role !== 'patient') {
      return res.status(400).json({ message: 'Invalid patient' });
    }
    if (room && !roomDoc) {
      return res.status(400).json({ message: 'Invalid room' });
    }

    if (normalizedEquipment.length > 0) {
      const equipments = await Equipment.find({ _id: { $in: normalizedEquipment } });
      if (equipments.length !== normalizedEquipment.length) {
        return res.status(400).json({ message: 'Invalid equipment selection' });
      }
    }
    if (!kineDoc || kineDoc.role !== 'kine') {
      return res.status(400).json({ message: 'Invalid kinesiotherapist' });
    }
    if (!serviceDoc) {
      return res.status(400).json({ message: 'Invalid service' });
    }

    // Check for conflicts
    const conflictingAppointment = await Appointment.findOne({
      kine,
      date: new Date(date),
      time,
      status: { $ne: 'cancelled' }
    });

    if (conflictingAppointment) {
      return res.status(400).json({ message: 'Time slot already booked' });
    }

    const appointmentStart = buildDateTime(date, time);
    if (!appointmentStart) {
      return res.status(400).json({ message: 'Date ou heure du rendez-vous invalide.' });
    }
    const serviceDuration = serviceDoc.duration || 60;
    const appointmentEnd = new Date(appointmentStart.getTime() + minutesToMs(serviceDuration));

    const overlappingUnavailability = await ensureKineAvailability({
      kineId: kine,
      startDate: appointmentStart,
      endDate: appointmentEnd
    });

    if (overlappingUnavailability) {
      return res.status(409).json({ message: 'Ce kinésithérapeute est indisponible sur ce créneau.' });
    }

    const appointment = new Appointment({
      patient,
      kine,
      service,
      date: new Date(date),
      time,
      notes,
      room: room || undefined,
      equipment: normalizedEquipment,
      amount: serviceDoc.price,
      discount,
      finalAmount: serviceDoc.price * (1 - discount / 100)
    });

    await appointment.save();
    await appointment.populate([
      { path: 'patient', select: 'firstName lastName email phone' },
      { path: 'kine', select: 'firstName lastName specialization' },
      { path: 'service', select: 'name category price duration' },
      { path: 'room', select: 'name number' },
      { path: 'equipment', select: 'name status' }
    ]);

    console.log('🔔 Attempting to send WhatsApp confirmation for appointment:', appointment._id);
    sendAppointmentConfirmation(appointment).catch(err => {
      console.error('❌ WhatsApp notification failed:', err?.message || err);
    });

    res.status(201).json({
      message: 'Appointment created successfully',
      appointment: appointment.toObject({ virtuals: true })
    });
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update appointment
// @route   PUT /api/appointments/:id
// @access  Private
const updateAppointment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Check permissions
    if (req.user.role === 'patient' && appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'kine' && appointment.kine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // If discount is being updated, recalculate final amount
    if (req.body.discount !== undefined) {
      req.body.finalAmount = appointment.amount * (1 - req.body.discount / 100);
    }

    if (req.body.room === '') {
      delete req.body.room;
    }

    if (req.body.room) {
      const roomExists = await Room.findById(req.body.room);
      if (!roomExists) {
        return res.status(400).json({ message: 'Invalid room' });
      }
    }

    const updatedKineId = req.body.kine || appointment.kine;
    const updatedServiceId = req.body.service || appointment.service;
    const updatedDate = req.body.date ? new Date(req.body.date) : appointment.date;
    const updatedTime = req.body.time || appointment.time;

    const [updatedServiceDoc, updatedKineDoc] = await Promise.all([
      Service.findById(updatedServiceId),
      User.findById(updatedKineId)
    ]);

    if (!updatedServiceDoc) {
      return res.status(400).json({ message: 'Invalid service' });
    }
    if (!updatedKineDoc || updatedKineDoc.role !== 'kine') {
      return res.status(400).json({ message: 'Invalid kinesiotherapist' });
    }

    const updatedStart = buildDateTime(updatedDate, updatedTime);
    if (!updatedStart) {
      return res.status(400).json({ message: 'Date ou heure du rendez-vous invalide.' });
    }
    const updatedEnd = new Date(updatedStart.getTime() + minutesToMs(updatedServiceDoc.duration || 60));

    const overlappingUnavailability = await ensureKineAvailability({
      kineId: updatedKineId,
      startDate: updatedStart,
      endDate: updatedEnd
    });

    if (overlappingUnavailability && overlappingUnavailability.kine.toString() === updatedKineId.toString()) {
      return res.status(409).json({ message: 'Ce kinésithérapeute est indisponible sur ce créneau.' });
    }

    if (req.body.equipment !== undefined) {
      const normalizedEquipment = Array.isArray(req.body.equipment)
        ? req.body.equipment.filter(Boolean)
        : req.body.equipment
          ? [req.body.equipment]
          : [];

      if (normalizedEquipment.length > 0) {
        const equipments = await Equipment.find({ _id: { $in: normalizedEquipment } });
        if (equipments.length !== normalizedEquipment.length) {
          return res.status(400).json({ message: 'Invalid equipment selection' });
        }
      }

      req.body.equipment = normalizedEquipment;
    }

    const updatedAppointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate([
      { path: 'patient', select: 'firstName lastName email phone' },
      { path: 'kine', select: 'firstName lastName specialization' },
      { path: 'service', select: 'name category price duration' },
      { path: 'room', select: 'name number' },
      { path: 'equipment', select: 'name status' }
    ]);

    if (updatedAppointment) {
      const isCancelled = updatedAppointment.status === 'cancelled';
      const isModified = hasAppointmentChanged(appointment, req.body);
      // A date / time / kiné / service change gets its own notice; status, room,
      // equipment or note updates stay silent (the confirmation dedupe absorbs them).
      const isRelevantModification = isModified && hasRelevantChange(appointment, req.body);

      // A cancelled appointment gets a cancellation notice instead of a confirmation.
      if (isCancelled) {
        console.log('🔔 Attempting to send WhatsApp cancellation for appointment:', updatedAppointment._id);
        sendAppointmentCancellation(updatedAppointment).catch(err => {
          console.error('❌ WhatsApp notification failed on cancellation:', err?.message || err);
        });
      } else if (isRelevantModification) {
        // One modification notice per recorded modification (new date / new time).
        console.log('🔔 Attempting to send WhatsApp modification for appointment:', updatedAppointment._id);
        sendAppointmentModification(updatedAppointment, {
          previousDate: appointment.date,
          previousTime: appointment.time
        }).catch(err => {
          console.error('❌ WhatsApp notification failed on update:', err?.message || err);
        });
      } else {
        console.log('🔔 Attempting to send WhatsApp confirmation for appointment:', updatedAppointment._id);
        sendAppointmentConfirmation(updatedAppointment).catch(err => {
          console.error('❌ WhatsApp notification failed on update:', err?.message || err);
        });
      }
    } else {
      console.warn('⚠️ Updated appointment not found, skipping WhatsApp notification');
    }

    res.json({
      message: 'Appointment updated successfully',
      appointment: updatedAppointment ? updatedAppointment.toObject({ virtuals: true }) : null
    });
  } catch (error) {
    console.error('Update appointment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete appointment
// @route   DELETE /api/appointments/:id
// @access  Private
const deleteAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Check permissions
    if (req.user.role === 'patient' && appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'kine' && appointment.kine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role !== 'admin' && req.user.role !== 'patient' && req.user.role !== 'kine') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Populate appointment details for the cancellation notice (never blocks the deletion).
    try {
      await appointment.populate([
        { path: 'patient', select: 'firstName lastName email phone' },
        { path: 'kine', select: 'firstName lastName specialization' },
        { path: 'service', select: 'name category price duration' }
      ]);
    } catch (populateError) {
      console.warn('⚠️ Impossible de peupler le rendez-vous supprimé:', populateError.message);
    }

    await Appointment.findByIdAndDelete(req.params.id);

    console.log('🔔 Attempting to send WhatsApp cancellation for DELETED appointment:', appointment._id);
    sendAppointmentCancellation(appointment).catch(err => {
      console.error('❌ WhatsApp cancellation notification failed:', err?.message || err);
    });

    res.json({ message: 'Appointment deleted successfully' });
  } catch (error) {
    console.error('Delete appointment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getAppointmentById = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName specialization')
      .populate('service', 'name category price duration')
      .populate('room', 'name number')
      .populate('equipment', 'name status');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Optional: Role-based access check
    if (req.user.role === 'patient' && appointment.patient._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }
    if (req.user.role === 'kine' && appointment.kine._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const summaryMap = await loadNotificationSummary([appointment._id]);
    const appointmentData = appointment.toObject({ virtuals: true });
    appointmentData.notificationSummary = summaryMap[appointment._id.toString()] || {};

    res.json(appointmentData);
  } catch (error) {
console.error('Get appointment by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getAppointments,
  createAppointment,
  getAppointmentById,
  updateAppointment,
  deleteAppointment
};
