const { validationResult } = require('express-validator');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Appointment = require('../models/Appointment');
const User = require('../models/User');

const buildInvoiceFilter = async (req) => {
  const filter = {};
  if (req.user.role === 'patient') {
    filter.patient = req.user._id;
  }
  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.patientId) {
    filter.patient = req.query.patientId;
  }
  if (req.query.kineId) {
    filter.kine = req.query.kineId;
  }
  if (req.query.search) {
    const searchRegex = { $regex: String(req.query.search), $options: 'i' };
    const matchingPatients = await User.find({
      $or: [{ firstName: searchRegex }, { lastName: searchRegex }, { email: searchRegex }]
    }).limit(500);

    const orConditions = [{ invoiceNumber: searchRegex }];
    if (matchingPatients.length > 0) {
      orConditions.push({ patient: { $in: matchingPatients.map((patient) => patient._id) } });
    }
    filter.$or = orConditions;
  }
  return filter;
};

const ensurePatientExists = async (patientId) => {
  const patient = await User.findOne({ _id: patientId, role: 'patient' });
  return patient;
};

const ensureKineExists = async (kineId) => {
  if (!kineId) return null;
  const kine = await User.findOne({ _id: kineId, role: 'kine' });
  return kine;
};

const listInvoices = async (req, res) => {
  try {
    const filter = await buildInvoiceFilter(req);
    const { page, limit } = req.query;
    const query = Invoice.find(filter)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName email')
      .populate('appointment', 'date time service')
      .sort({ createdAt: -1 });

    if (page && limit) {
      const safeLimit = Math.max(1, Number.parseInt(limit, 10) || 10);
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
      const invoices = await query.limit(safeLimit).skip((safePage - 1) * safeLimit);
      const total = await Invoice.countDocuments(filter);
      return res.json({
        invoices,
        totalPages: Math.ceil(total / safeLimit),
        currentPage: safePage,
        total
      });
    }

    const invoices = await query;
    res.json({ invoices });
  } catch (error) {
    console.error('List invoices error:', error);
    res.status(500).json({ message: 'Erreur lors du chargement des factures' });
  }
};

const createInvoice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patientId, kineId, appointmentId, paymentMethod, dueDate, notes, discount = 0, items } = req.body;

    const patient = await ensurePatientExists(patientId);
    if (!patient) {
      return res.status(404).json({ message: 'Patient introuvable' });
    }

    let appointment = null;
    if (appointmentId) {
      appointment = await Appointment.findById(appointmentId);
      if (!appointment) {
        return res.status(404).json({ message: 'Rendez-vous introuvable' });
      }
    }

    const kine = await ensureKineExists(kineId || appointment?.kine);

    const invoice = await Invoice.create({
      patient: patient._id,
      kine: kine?._id,
      appointment: appointment?._id,
      paymentMethod,
      dueDate,
      notes,
      discount,
      items,
      status: 'pending'
    });

    await invoice.populate([
      { path: 'patient', select: 'firstName lastName email phone' },
      { path: 'kine', select: 'firstName lastName email' },
      { path: 'appointment', select: 'date time service' }
    ]);

    res.status(201).json({ invoice });
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ message: 'Erreur lors de la création de la facture' });
  }
};

const ensureInvoicePayment = async (invoice, { method, transactionId, notes } = {}) => {
  if (invoice.payment) {
    return invoice.payment;
  }

  const payment = new Payment({
    appointment: invoice.appointment,
    patient: invoice.patient,
    kine: invoice.kine,
    amount: invoice.total,
    method: method || invoice.paymentMethod,
    status: 'completed',
    transactionId,
    notes,
    invoice: invoice._id
  });

  await payment.save();
  invoice.payment = payment._id;
  await invoice.save();
  return payment;
};

const updateInvoiceStatus = async (req, res) => {
  try {
    const { status, transactionId, notes } = req.body;
    const invoice = await Invoice.findById(req.params.id)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName email')
      .populate('appointment', 'date time service');

    if (!invoice) {
      return res.status(404).json({ message: 'Facture introuvable' });
    }

    if (status) {
      invoice.status = status;
    }

    if (status === 'paid' && !invoice.payment) {
      await ensureInvoicePayment(invoice, {
        method: invoice.paymentMethod,
        transactionId,
        notes
      });
    }

    await invoice.save();

    const populatedInvoice = await Invoice.findById(req.params.id)
      .populate('patient', 'firstName lastName email phone')
      .populate('kine', 'firstName lastName email')
      .populate('appointment', 'date time service')
      .populate('payment');

    res.json({ invoice: populatedInvoice });
  } catch (error) {
    console.error('Update invoice status error:', error);
    res.status(500).json({ message: 'Erreur lors de la mise à jour de la facture' });
  }
};

const deleteInvoice = async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Facture introuvable' });
    }

    if (invoice.payment) {
      return res.status(400).json({ message: 'Impossible de supprimer une facture déjà payée' });
    }

    await Invoice.deleteOne({ _id: invoice._id });
    res.json({ message: 'Facture supprimée' });
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ message: 'Erreur lors de la suppression de la facture' });
  }
};

module.exports = {
  listInvoices,
  createInvoice,
  updateInvoiceStatus,
  deleteInvoice
};
