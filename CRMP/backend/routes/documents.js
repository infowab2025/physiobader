const express = require('express');
const multer = require('multer');
const path = require('path');
const { auth, authorize } = require('../middleware/auth');
const {
  uploadDocument,
  getPatientDocuments,
  deleteDocument,
} = require('../controllers/documentController');

const router = express.Router();

// Set up multer for file storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // Files will be stored in the 'uploads/' directory
  },
  filename: function (req, file, cb) {
    cb(null, `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`);
  },
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB file size limit
  fileFilter: function (req, file, cb) {
    const filetypes = /jpeg|jpg|png|pdf|doc|docx/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb('Error: Images and PDFs only!');
    }
  }
});

// @route   POST /api/documents/upload
// @desc    Upload a document for a patient
// @access  Private (Kine/Admin)
router.post('/upload', auth, authorize('kine', 'admin'), upload.single('document'), uploadDocument);

// @route   GET /api/documents/patient/:patientId
// @desc    Get all documents for a specific patient
// @access  Private (Kine/Admin)
router.get('/patient/:patientId', auth, authorize('kine', 'admin', 'patient'), getPatientDocuments);

// @route   DELETE /api/documents/:id
// @desc    Delete a document
// @access  Private (Kine/Admin)
router.delete('/:id', auth, authorize('kine', 'admin'), deleteDocument);

module.exports = router;
