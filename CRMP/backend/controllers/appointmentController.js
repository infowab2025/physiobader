const { validationResult } = require('express-validator');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const Service = require('../models/Service');
const Room = require('../models/Room');
const Equipment = require('../models/Equipment');
const KineUnavailability = require('../models/KineUnavailability');
const Notification = require('../models/Notification');
const {
  queueConfirmationNotification,
  queueCancellationNotification,
  queueModificationNotification,
  ensureReminderNotification,
  ensureMorningReminderNotification,
  refreshAppointmentSummary,
  getNotificationSummaryForAppointments
} = require('../services/outboundNotificationService');

// Un changement de date / d'heure justifie un message immédiat au patient.
const hasScheduleChange = (previous, next) =>
  new Date(previous.date).getTime() !== new Date(next.date).getTime() ||
  previous.time !== next.time;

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
    const appointmentIds = appointments.map((appt) => appt._id);
    const summaryMap = await getNotificationSummaryForAppointments(appointmentIds);

    const serializedAppointments = appointments.map((appointment) => {
      const plain = appointment.toObject ? appointment.toObject({ virtuals: true }) : appointment;
      const summary = summaryMap[appointment._id.toString()] || {};
      return {
        ...plain,
        notificationSummary: summary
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

    // Notifications WhatsApp : ne jamais bloquer la création du rendez-vous.
    try {
      await queueConfirmationNotification(appointment);
      await ensureReminderNotification(appointment);
      await ensureMorningReminderNotification(appointment);
    } catch (notificationError) {
      console.error('❌ WhatsApp notification error (appointment kept):', notificationError?.message || notificationError);
    }

    const summary = await refreshAppointmentSummary(appointment._id).catch(() => ({}));

    const appointmentData = appointment.toObject({ virtuals: true });
    appointmentData.notificationSummary = summary;

    res.status(201).json({
      message: 'Appointment created successfully',
      appointment: appointmentData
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

    let appointmentData = null;
    if (updatedAppointment) {
      const wasCancelled = appointment.status === 'cancelled';
      const isCancelled = updatedAppointment.status === 'cancelled';

      try {
        // Rappels reprogrammés (créneau déplacé) ou annulés (rendez-vous annulé).
        await ensureReminderNotification(updatedAppointment);
        await ensureMorningReminderNotification(updatedAppointment);

        // Annulation du rendez-vous : message WhatsApp immédiat au patient.
        // Déclenché uniquement lors d'une transition vers "cancelled" (une fois par annulation).
        if (isCancelled && !wasCancelled) {
          await queueCancellationNotification(updatedAppointment);
        } else if (hasScheduleChange(appointment, updatedAppointment) && updatedAppointment.status === 'scheduled') {
          // Créneau déplacé : message immédiat avec la nouvelle date / heure.
          // Une seule notification par modification enregistrée.
          await queueModificationNotification(updatedAppointment);
        }
      } catch (notificationError) {
        console.error('❌ WhatsApp notification error (appointment kept):', notificationError?.message || notificationError);
      }
      const summary = await refreshAppointmentSummary(updatedAppointment._id).catch(() => ({}));
      appointmentData = updatedAppointment.toObject({ virtuals: true });
      appointmentData.notificationSummary = summary;
    }

    res.json({
      message: 'Appointment updated successfully',
      appointment: appointmentData || updatedAppointment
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

    // Informations nécessaires au message d'annulation (jamais bloquant).
    try {
      await appointment.populate([
        { path: 'patient', select: 'firstName lastName email phone' },
        { path: 'kine', select: 'firstName lastName specialization' },
        { path: 'service', select: 'name category price duration' }
      ]);
    } catch (populateError) {
      console.warn('⚠️ Impossible de peupler le rendez-vous supprimé:', populateError.message);
    }

    // Un rendez-vous déjà annulé (ou terminé) n'a pas besoin d'un second message.
    const shouldNotifyCancellation = appointment.status === 'scheduled';

    await Appointment.findByIdAndDelete(req.params.id);

    // Message d'annulation envoyé en arrière-plan : il ne doit jamais
    // bloquer ni faire échouer la suppression du rendez-vous.
    if (shouldNotifyCancellation) {
      queueCancellationNotification(appointment).catch((notificationError) => {
        console.error('❌ WhatsApp cancellation notification failed (appointment deleted):', notificationError?.message || notificationError);
      });
    }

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

    const [summary, notifications] = await Promise.all([
      refreshAppointmentSummary(appointment._id),
      Notification.find({ channel: 'whatsapp', appointment: appointment._id })
        .sort({ createdAt: -1 })
        .lean()
    ]);

    const appointmentData = appointment.toObject({ virtuals: true });
    appointmentData.notificationSummary = summary;
    appointmentData.notifications = notifications;

    res.json(appointmentData);
  } catch (error) {
    console.error('Get appointment by ID error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const sendAppointmentNotification = async (req, res) => {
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

    const userId = req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isPatient = appointment.patient && appointment.patient._id?.toString() === userId;
    const isKine = appointment.kine && appointment.kine._id?.toString() === userId;

    if (!isAdmin && !isPatient && !isKine) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Renvoi manuel explicite : `force` contourne l'anti-doublon de confirmation.
    await queueConfirmationNotification(appointment, { force: true });
    const [summary, latestNotification] = await Promise.all([
      refreshAppointmentSummary(appointment._id),
      Notification.findOne({
        channel: 'whatsapp',
        appointment: appointment._id,
        type: 'confirmation'
      }).sort({ createdAt: -1 }).lean()
    ]);

    if (!latestNotification) {
      return res.status(202).json({
        message: 'Notification WhatsApp en cours de traitement',
        summary
      });
    }

    if (latestNotification.status === 'sent') {
      return res.json({
        message: 'Notification WhatsApp envoyée avec succès',
        notification: latestNotification,
        summary
      });
    }

    if (latestNotification.status === 'failed') {
      return res.status(202).json({
        message: latestNotification.error || 'Échec de l\'envoi de la notification WhatsApp',
        notification: latestNotification,
        summary
      });
    }

    return res.status(202).json({
      message: 'Notification WhatsApp planifiée',
      notification: latestNotification,
      summary
    });
  } catch (error) {
    console.error('Manual WhatsApp notification error:', error?.message || error);
    res.status(500).json({ message: 'Erreur interne lors de l\'envoi de la notification WhatsApp' });
  }
};

module.exports = {
  getAppointments,
  createAppointment,
  getAppointmentById,
  updateAppointment,
  deleteAppointment,
  sendAppointmentNotification
};
