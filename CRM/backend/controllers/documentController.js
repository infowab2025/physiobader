const path = require('path');
const Document = require('../models/Document');
const User = require('../models/User');

const ALLOWED_DOCUMENT_CATEGORIES = ['ordonnance', 'analyse', 'imagerie', 'bilan', 'facture', 'autre'];

// @desc    Upload a document for a patient
// @route   POST /api/documents/upload
// @access  Private (Kine/Admin)
const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const { patientId, description, title, category, definition } = req.body;

    // Verify patient exists
    const patient = await User.findById(patientId);
    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const relativeFilePath = path
      .relative(path.join(__dirname, '..'), req.file.path)
      .replace(/\\/g, '/');

    const normalizedFilePath = relativeFilePath.startsWith('uploads')
      ? relativeFilePath
      : `uploads/${path.basename(req.file.filename || relativeFilePath)}`;

    const newDocument = new Document({
      patient: patientId,
      uploadedBy: req.user._id,
      title: (title || req.file.originalname).trim(),
      category: ALLOWED_DOCUMENT_CATEGORIES.includes(category) ? category : 'autre',
      definition: definition?.trim(),
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      filePath: normalizedFilePath.replace(/\\/g, '/'),
      description: description?.trim(),
    });

    await newDocument.save();

    await newDocument.populate('uploadedBy', 'firstName lastName role');

    res.status(201).json({
      message: 'Document uploaded successfully',
      document: newDocument,
    });
  } catch (error) {
    console.error('Upload document error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all documents for a specific patient
// @route   GET /api/documents/patient/:patientId
// @access  Private (Kine/Admin/Patient)
const getPatientDocuments = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { category } = req.query;

    // Verify patient exists
    const patient = await User.findById(patientId);
    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ message: 'Patient not found' });
    }

    if (req.user.role === 'patient' && req.user._id.toString() !== patientId) {
      return res.status(403).json({ message: 'Access denied: You can only view your own documents' });
    }

    // Ensure kine can only see documents for their assigned patients
    if (req.user.role === 'kine' && patient.assignedKine && patient.assignedKine.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: Not assigned to this patient' });
    }

    const filter = { patient: patientId };
    if (category && ALLOWED_DOCUMENT_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    const documents = await Document.find(filter)
      .sort({ createdAt: -1 })
      .populate('uploadedBy', 'firstName lastName role');

    res.json(documents);
  } catch (error) {
    console.error('Get patient documents error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete a document
// @route   DELETE /api/documents/:id
// @access  Private (Kine/Admin)
const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const document = await Document.findById(id);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    // Ensure only uploader or admin can delete
    if (document.uploadedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: Not authorized to delete this document' });
    }

    await document.remove();

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  uploadDocument,
  getPatientDocuments,
  deleteDocument,
};
