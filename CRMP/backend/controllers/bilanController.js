const mongoose = require('mongoose');
const SessionBilan = require('../models/SessionBilan');
const KineReport = require('../models/KineReport');
const User = require('../models/User');

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const buildDisplayName = (userDoc) => {
  if (!userDoc) return 'Profil';
  const firstName = userDoc.firstName || '';
  const lastName = userDoc.lastName || '';
  return `${firstName} ${lastName}`.trim() || userDoc.email || 'Profil';
};

const ensurePatientAccess = async (patientId, requestingUser) => {
  if (!isValidObjectId(patientId)) {
    const err = new Error('Identifiant patient invalide.');
    err.statusCode = 400;
    throw err;
  }

  const patient = await User.findOne({ _id: patientId, role: 'patient', isActive: true }).select('firstName lastName assignedKine');
  if (!patient) {
    const err = new Error('Patient introuvable.');
    err.statusCode = 404;
    throw err;
  }

  if (
    requestingUser.role === 'kine' &&
    patient.assignedKine &&
    String(patient.assignedKine) !== String(requestingUser._id)
  ) {
    const err = new Error('Ce patient ne vous est pas assigné.');
    err.statusCode = 403;
    throw err;
  }

  return patient;
};

const resolveTargetKineId = async (patient, req) => {
  if (req.user.role === 'kine') {
    return req.user._id;
  }

  if (req.body.kineId) {
    if (!isValidObjectId(req.body.kineId)) {
      const err = new Error('Identifiant kiné invalide.');
      err.statusCode = 400;
      throw err;
    }
    return req.body.kineId;
  }

  if (patient.assignedKine) {
    return patient.assignedKine;
  }

  const err = new Error('Aucun kiné assigné pour ce patient, merci de le préciser.');
  err.statusCode = 400;
  throw err;
};

const parseDateOnly = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const sanitizeProtocols = (protocols = []) => {
  if (!Array.isArray(protocols)) return [];
  return protocols
    .map((protocol) => ({
      title: (protocol.title || '').trim(),
      details: (protocol.details || '').trim(),
    }))
    .filter((protocol) => protocol.title || protocol.details);
};

const formatSessionRecord = (record) => ({
  id: record._id,
  patientId: record.patient?._id?.toString() ?? record.patient?.toString(),
  patientName: record.patientNameSnapshot,
  kineId: record.kine?._id?.toString() ?? record.kine?.toString(),
  kineName: record.kineNameSnapshot,
  date: record.date,
  time: record.time,
  note: record.note,
  createdAt: record.createdAt,
});

const formatReportRecord = (record) => ({
  id: record._id,
  patientId: record.patient?._id?.toString() ?? record.patient?.toString(),
  patientName: record.patientNameSnapshot,
  kineId: record.kine?._id?.toString() ?? record.kine?.toString(),
  kineName: record.kineNameSnapshot,
  reportDate: record.reportDate,
  doctorName: record.doctorName,
  sessionsCount: record.sessionsCount,
  conclusion: record.conclusion,
  protocols: record.protocols,
  createdAt: record.createdAt,
});

const createSessionBilan = async (req, res) => {
  try {
    const { patientId, date, time, note } = req.body;
    if (!patientId || !date || !time || !note?.trim()) {
      return res.status(400).json({ message: 'Patient, date, heure et note sont requis.' });
    }

    const parsedDate = parseDateOnly(date);
    if (!parsedDate) {
      return res.status(400).json({ message: 'Date de séance invalide.' });
    }

    const patient = await ensurePatientAccess(patientId, req.user);
    const targetKineId = await resolveTargetKineId(patient, req);
    const kineProfile = await User.findOne({ _id: targetKineId, role: 'kine' }).select('firstName lastName');
    if (!kineProfile) {
      return res.status(404).json({ message: 'Kinésithérapeute introuvable.' });
    }

    const entry = await SessionBilan.create({
      patient: patient._id,
      patientNameSnapshot: buildDisplayName(patient),
      kine: kineProfile._id,
      kineNameSnapshot: buildDisplayName(kineProfile),
      date: parsedDate,
      time,
      note: note.trim(),
      createdBy: req.user._id,
    });

    const populated = await entry.populate([
      { path: 'patient', select: 'firstName lastName' },
      { path: 'kine', select: 'firstName lastName' },
    ]);

    return res.status(201).json({ success: true, data: formatSessionRecord(populated) });
  } catch (error) {
    console.error('createSessionBilan error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Erreur lors de l\'enregistrement du bilan.' });
  }
};

const listSessionBilans = async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'kine') {
      query.kine = req.user._id;
    } else if (req.query.kineId && isValidObjectId(req.query.kineId)) {
      query.kine = req.query.kineId;
    }

    if (req.user.role === 'patient') {
      query.patient = req.user._id;
    } else if (req.query.patientId && isValidObjectId(req.query.patientId)) {
      query.patient = req.query.patientId;
    }

    const records = await SessionBilan.find(query)
      .sort({ createdAt: -1 })
      .populate('patient', 'firstName lastName')
      .populate('kine', 'firstName lastName');

    return res.json({ success: true, data: records.map(formatSessionRecord) });
  } catch (error) {
    console.error('listSessionBilans error:', error);
    return res.status(500).json({ message: 'Erreur lors du chargement des bilans de séance.' });
  }
};

const createKineReport = async (req, res) => {
  try {
    const { patientId, reportDate, doctorName, sessionsCount, conclusion, protocols } = req.body;
    if (!patientId || !reportDate || !conclusion?.trim()) {
      return res.status(400).json({ message: 'Patient, date et conclusion sont requis.' });
    }

    const parsedDate = parseDateOnly(reportDate);
    if (!parsedDate) {
      return res.status(400).json({ message: 'Date de rapport invalide.' });
    }

    const sessionNumber = Number(sessionsCount);
    if (!sessionNumber || sessionNumber <= 0) {
      return res.status(400).json({ message: 'Le nombre de séances doit être supérieur à 0.' });
    }

    const cleanedProtocols = sanitizeProtocols(protocols);
    if (!cleanedProtocols.length) {
      return res.status(400).json({ message: 'Ajoutez au moins un protocole de suivi.' });
    }

    const patient = await ensurePatientAccess(patientId, req.user);
    const targetKineId = await resolveTargetKineId(patient, req);
    const kineProfile = await User.findOne({ _id: targetKineId, role: 'kine' }).select('firstName lastName');
    if (!kineProfile) {
      return res.status(404).json({ message: 'Kinésithérapeute introuvable.' });
    }

    const report = await KineReport.create({
      patient: patient._id,
      patientNameSnapshot: buildDisplayName(patient),
      kine: kineProfile._id,
      kineNameSnapshot: buildDisplayName(kineProfile),
      reportDate: parsedDate,
      doctorName: doctorName?.trim() || undefined,
      sessionsCount: sessionNumber,
      conclusion: conclusion.trim(),
      protocols: cleanedProtocols,
      createdBy: req.user._id,
    });

    const populated = await report.populate([
      { path: 'patient', select: 'firstName lastName' },
      { path: 'kine', select: 'firstName lastName' },
    ]);

    return res.status(201).json({ success: true, data: formatReportRecord(populated) });
  } catch (error) {
    console.error('createKineReport error:', error);
    const status = error.statusCode || 500;
    return res.status(status).json({ message: error.message || 'Erreur lors de l\'enregistrement du rapport.' });
  }
};

const listKineReports = async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'kine') {
      query.kine = req.user._id;
    } else if (req.query.kineId && isValidObjectId(req.query.kineId)) {
      query.kine = req.query.kineId;
    }

    if (req.query.patientId && isValidObjectId(req.query.patientId)) {
      query.patient = req.query.patientId;
    }

    const reports = await KineReport.find(query)
      .sort({ createdAt: -1 })
      .populate('patient', 'firstName lastName')
      .populate('kine', 'firstName lastName');

    return res.json({ success: true, data: reports.map(formatReportRecord) });
  } catch (error) {
    console.error('listKineReports error:', error);
    return res.status(500).json({ message: 'Erreur lors du chargement des rapports.' });
  }
};

module.exports = {
  createSessionBilan,
  listSessionBilans,
  createKineReport,
  listKineReports,
};
