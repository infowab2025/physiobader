const mongoose = require('mongoose');
const ResourceReservation = require('../models/ResourceReservation');
const Equipment = require('../models/Equipment');
const Room = require('../models/Room');
const { sendCompletionNotifications } = require('../services/reservationNotificationService');

const RESERVATION_LIMIT = 200;

const buildResourceDisplayName = (resourceType, resource) => {
  if (!resource) return 'Ressource';
  if (resourceType === 'room') {
    const roomNumber = resource.number ? ` (Salle ${resource.number})` : '';
    return `${resource.name}${roomNumber}`;
  }
  return resource.name;
};

const findResourceEntry = async (resourceType, resourceId) => {
  if (!mongoose.Types.ObjectId.isValid(resourceId)) {
    return null;
  }

  if (resourceType === 'room') {
    return Room.findById(resourceId);
  }

  return Equipment.findById(resourceId);
};

const getStatsForKine = async (kineId) => {
  if (!kineId) {
    return { todayMinutes: 0, activeCount: 0, scheduledCount: 0 };
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const todaysReservations = await ResourceReservation.find({
    kine: kineId,
    startTime: { $gte: startOfDay, $lte: endOfDay },
    status: { $ne: 'cancelled' }
  }).select('durationMinutes');

  const todayMinutes = todaysReservations.reduce((sum, reservation) => sum + (reservation.durationMinutes || 0), 0);
  const activeCount = await ResourceReservation.countDocuments({ kine: kineId, status: 'active' });
  const scheduledCount = await ResourceReservation.countDocuments({ kine: kineId, status: 'scheduled' });

  return { todayMinutes, activeCount, scheduledCount };
};

const listReservations = async (req, res) => {
  try {
    const {
      resourceType,
      resourceId,
      status,
      scope = 'my',
      limit = 100,
      includeStats = 'false',
      kineId
    } = req.query;

    const filter = {};

    if (resourceType) {
      filter.resourceType = resourceType;
    }

    if (resourceId && mongoose.Types.ObjectId.isValid(resourceId)) {
      filter.resource = resourceId;
    }

    if (status) {
      const statuses = String(status).split(',').map((value) => value.trim()).filter(Boolean);
      if (statuses.length > 0) {
        filter.status = statuses.length === 1 ? statuses[0] : { $in: statuses };
      }
    }

    if (scope === 'all' && req.user.role === 'admin') {
      if (kineId && mongoose.Types.ObjectId.isValid(kineId)) {
        filter.kine = kineId;
      }
    } else {
      filter.kine = req.user._id;
    }

    if (req.query.from || req.query.to) {
      filter.startTime = {};
      if (req.query.from) {
        filter.startTime.$gte = new Date(req.query.from);
      }
      if (req.query.to) {
        filter.startTime.$lte = new Date(req.query.to);
      }
    }

    const maxLimit = Math.min(Number.parseInt(limit, 10) || 100, RESERVATION_LIMIT);

    const reservations = await ResourceReservation.find(filter)
      .sort({ startTime: -1 })
      .limit(maxLimit)
      .populate('kine', 'firstName lastName email role');

    const stats = includeStats === 'true'
      ? await getStatsForKine(filter.kine)
      : undefined;

    res.json({ reservations, stats });
  } catch (error) {
    console.error('Error listing reservations:', error);
    res.status(500).json({ message: 'Erreur lors de la récupération des réservations' });
  }
};

const createReservation = async (req, res) => {
  try {
    const {
      resourceType,
      resourceId,
      startTime,
      durationMinutes,
      notes
    } = req.body;

    if (!resourceType || !resourceId || !startTime || !durationMinutes) {
      return res.status(400).json({ message: 'Paramètres de réservation manquants' });
    }

    const parsedDuration = Number.parseInt(durationMinutes, 10);
    if (Number.isNaN(parsedDuration) || parsedDuration < 5) {
      return res.status(400).json({ message: 'La durée minimale est de 5 minutes' });
    }

    const resource = await findResourceEntry(resourceType, resourceId);
    if (!resource) {
      return res.status(404).json({ message: 'Ressource introuvable' });
    }

    const startDate = new Date(startTime);
    if (Number.isNaN(startDate.getTime())) {
      return res.status(400).json({ message: 'Horodatage invalide' });
    }

    const now = new Date();
    const status = startDate <= now ? 'active' : 'scheduled';
    const endDate = new Date(startDate.getTime() + parsedDuration * 60_000);

    const reservation = await ResourceReservation.create({
      resourceType,
      resource: resource._id,
      resourceName: buildResourceDisplayName(resourceType, resource),
      resourceNumber: resource.number,
      startTime: startDate,
      expectedEndTime: endDate,
      durationMinutes: parsedDuration,
      status,
      notes,
      kine: req.user._id,
      createdBy: req.user._id,
      activatedAt: status === 'active' ? now : undefined
    });

    await reservation.populate('kine', 'firstName lastName email role');

    res.status(201).json({ reservation });
  } catch (error) {
    console.error('Error creating reservation:', error);
    res.status(500).json({ message: 'Impossible de créer la réservation' });
  }
};

const ensureReservationAccess = (reservation, user) => {
  if (!reservation) {
    return { error: 'Réservation introuvable', status: 404 };
  }

  const isOwner = reservation.kine?.toString?.() === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    return { error: 'Accès refusé', status: 403 };
  }

  if (reservation.status === 'cancelled') {
    return { error: 'La réservation est déjà annulée', status: 400 };
  }

  return null;
};

const completeReservation = async (req, res) => {
  try {
    const { notify = true, reason } = req.body || {};
    const reservation = await ResourceReservation.findById(req.params.id).populate('kine', 'firstName lastName email role');

    const accessError = ensureReservationAccess(reservation, req.user);
    if (accessError) {
      return res.status(accessError.status).json({ message: accessError.error });
    }

    if (reservation.status === 'completed') {
      return res.json({ reservation });
    }

    reservation.status = 'completed';
    reservation.completedAt = new Date();
    reservation.completionReason = reason || 'manual';
    await reservation.save();

    if (notify) {
      await sendCompletionNotifications(reservation).catch((error) => {
        console.error('Reservation completion notification error:', error?.message || error);
      });
    }

    res.json({ reservation });
  } catch (error) {
    console.error('Error completing reservation:', error);
    res.status(500).json({ message: 'Impossible de finaliser la réservation' });
  }
};

const cancelReservation = async (req, res) => {
  try {
    const { reason } = req.body || {};
    const reservation = await ResourceReservation.findById(req.params.id);

    const accessError = ensureReservationAccess(reservation, req.user);
    if (accessError) {
      return res.status(accessError.status).json({ message: accessError.error });
    }

    if (reservation.status === 'completed') {
      return res.status(400).json({ message: 'La réservation est déjà terminée' });
    }

    reservation.status = 'cancelled';
    reservation.cancelledAt = new Date();
    reservation.cancellationReason = reason || 'Cancelled by kine';
    await reservation.save();

    res.json({ reservation });
  } catch (error) {
    console.error('Error cancelling reservation:', error);
    res.status(500).json({ message: 'Impossible d\'annuler la réservation' });
  }
};

module.exports = {
  listReservations,
  createReservation,
  completeReservation,
  cancelReservation
};
