const TemporaryAssignment = require('../models/TemporaryAssignment');
const User = require('../models/User');

const VALID_STATUSES = ['scheduled', 'active', 'completed', 'cancelled'];

const parseDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const computeStatus = (start, end) => {
  const now = new Date();
  if (now < start) return 'scheduled';
  if (now > end) return 'completed';
  return 'active';
};

const refreshAssignmentStatuses = async () => {
  const now = new Date();
  await TemporaryAssignment.updateMany(
    { status: { $in: ['scheduled', 'active'] }, end: { $lt: now } },
    { status: 'completed' }
  );
  await TemporaryAssignment.updateMany(
    { status: 'scheduled', start: { $lte: now }, end: { $gte: now } },
    { status: 'active' }
  );
};

const findKine = async (kineId) => {
  if (!kineId) return null;
  return User.findOne({ _id: kineId, role: 'kine' }).select('firstName lastName email phone specialization');
};

const findPatient = async (patientId) => {
  if (!patientId) return null;
  return User.findOne({ _id: patientId, role: 'patient' }).select('firstName lastName phone assignedKine');
};

const overlapExists = async ({ patientId, start, end, excludeId }) => {
  const query = {
    patient: patientId,
    status: { $in: ['scheduled', 'active'] },
    start: { $lt: end },
    end: { $gt: start }
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const overlap = await TemporaryAssignment.findOne(query);
  return Boolean(overlap);
};

const populateAssignment = async (assignment) => {
  if (!assignment) return assignment;
  await assignment.populate('patient', 'firstName lastName phone assignedKine email');
  await assignment.populate('fromKine', 'firstName lastName email phone specialization');
  await assignment.populate('toKine', 'firstName lastName email phone specialization');
  return assignment;
};

const createTemporaryAssignment = async (req, res) => {
  try {
    const { patientId, fromKineId, toKineId, start, end, reason, notes } = req.body;

    if (!patientId || !toKineId || !start || !end) {
      return res.status(400).json({ message: 'Patient, kiné remplaçant et dates sont requis.' });
    }

    const startDate = parseDate(start);
    const endDate = parseDate(end);

    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Format de date invalide.' });
    }

    if (startDate >= endDate) {
      return res.status(400).json({ message: 'La date de fin doit être postérieure à la date de début.' });
    }

    const patient = await findPatient(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient introuvable.' });
    }

    const primaryKineId = fromKineId || patient.assignedKine;
    if (!primaryKineId) {
      return res.status(400).json({ message: 'Le patient ne possède pas de kiné titulaire.' });
    }

    const fromKine = await findKine(primaryKineId);
    if (!fromKine) {
      return res.status(404).json({ message: 'Kiné principal introuvable.' });
    }

    const toKine = await findKine(toKineId);
    if (!toKine) {
      return res.status(404).json({ message: 'Kiné remplaçant introuvable.' });
    }

    if (String(toKine._id) === String(fromKine._id)) {
      return res.status(400).json({ message: 'Le kiné remplaçant doit être différent du kiné principal.' });
    }

    const hasOverlap = await overlapExists({ patientId, start: startDate, end: endDate });
    if (hasOverlap) {
      return res.status(409).json({ message: 'Une affectation existe déjà sur ce créneau pour ce patient.' });
    }

    const assignment = await TemporaryAssignment.create({
      patient: patientId,
      fromKine: primaryKineId,
      toKine: toKineId,
      start: startDate,
      end: endDate,
      reason: reason?.trim() || 'Remplacement pour congé',
      notes: notes?.trim() || undefined,
      status: computeStatus(startDate, endDate),
      createdBy: req.user._id
    });

    await refreshAssignmentStatuses();
    const populated = await populateAssignment(assignment);
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    console.error('Create temporary assignment error:', error);
    res.status(500).json({ message: 'Erreur lors de la création de l\'affectation temporaire.' });
  }
};

const getTemporaryAssignments = async (req, res) => {
  try {
    await refreshAssignmentStatuses();
    const { status, patientId } = req.query;
    const query = {};
    if (status && VALID_STATUSES.includes(status)) {
      query.status = status;
    }
    if (patientId) {
      query.patient = patientId;
    }

    const assignments = await TemporaryAssignment.find(query)
      .sort({ start: -1 })
      .populate('patient', 'firstName lastName phone assignedKine email')
      .populate('fromKine', 'firstName lastName email phone specialization')
      .populate('toKine', 'firstName lastName email phone specialization');

    res.status(200).json({ success: true, data: assignments });
  } catch (error) {
    console.error('Get temporary assignments error:', error);
    res.status(500).json({ message: 'Erreur lors du chargement des affectations temporaires.' });
  }
};

const updateTemporaryAssignment = async (req, res) => {
  try {
    const { start, end, toKineId, reason, notes, status } = req.body;
    const assignment = await TemporaryAssignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Affectation introuvable.' });
    }

    const update = {};
    if (reason !== undefined) {
      update.reason = reason?.trim() || undefined;
    }
    if (notes !== undefined) {
      update.notes = notes?.trim() || undefined;
    }

    if (toKineId) {
      const newKine = await findKine(toKineId);
      if (!newKine) {
        return res.status(404).json({ message: 'Kiné remplaçant introuvable.' });
      }
      if (String(newKine._id) === String(assignment.fromKine)) {
        return res.status(400).json({ message: 'Le kiné remplaçant doit être différent du kiné principal.' });
      }
      update.toKine = newKine._id;
    }

    if (start) {
      const startDate = parseDate(start);
      if (!startDate) {
        return res.status(400).json({ message: 'Date de début invalide.' });
      }
      update.start = startDate;
    }

    if (end) {
      const endDate = parseDate(end);
      if (!endDate) {
        return res.status(400).json({ message: 'Date de fin invalide.' });
      }
      update.end = endDate;
    }

    const nextStart = update.start || assignment.start;
    const nextEnd = update.end || assignment.end;
    if (nextStart >= nextEnd) {
      return res.status(400).json({ message: 'La date de fin doit être postérieure à la date de début.' });
    }

    const overlap = await overlapExists({
      patientId: assignment.patient,
      start: nextStart,
      end: nextEnd,
      excludeId: assignment._id
    });
    if (overlap) {
      return res.status(409).json({ message: 'Une affectation existe déjà sur ce créneau pour ce patient.' });
    }

    Object.assign(assignment, update);

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Statut invalide.' });
      }
      assignment.status = status;
    } else if (assignment.status !== 'cancelled') {
      assignment.status = computeStatus(assignment.start, assignment.end);
    }

    await assignment.save();
    const populated = await populateAssignment(assignment);
    res.status(200).json({ success: true, data: populated });
  } catch (error) {
    console.error('Update temporary assignment error:', error);
    res.status(500).json({ message: 'Erreur lors de la mise à jour de l\'affectation.' });
  }
};

const updateTemporaryAssignmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Statut invalide.' });
    }

    const assignment = await TemporaryAssignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Affectation introuvable.' });
    }

    assignment.status = status;
    if (status === 'completed' && assignment.end > new Date()) {
      assignment.end = new Date();
    }
    await assignment.save();
    const populated = await populateAssignment(assignment);
    res.status(200).json({ success: true, data: populated });
  } catch (error) {
    console.error('Update assignment status error:', error);
    res.status(500).json({ message: 'Erreur lors de la mise à jour du statut.' });
  }
};

const deleteTemporaryAssignment = async (req, res) => {
  try {
    const assignment = await TemporaryAssignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Affectation introuvable.' });
    }

    await assignment.deleteOne();
    res.status(200).json({ success: true, message: 'Affectation supprimée.' });
  } catch (error) {
    console.error('Delete assignment error:', error);
    res.status(500).json({ message: 'Erreur lors de la suppression.' });
  }
};

module.exports = {
  createTemporaryAssignment,
  getTemporaryAssignments,
  updateTemporaryAssignment,
  updateTemporaryAssignmentStatus,
  deleteTemporaryAssignment
};
