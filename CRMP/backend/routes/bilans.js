const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const {
  createSessionBilan,
  listSessionBilans,
  createKineReport,
  listKineReports,
} = require('../controllers/bilanController');

const router = express.Router();

router
  .route('/sessions')
  .get(auth, authorize('kine', 'admin', 'patient'), listSessionBilans)
  .post(auth, authorize('kine', 'admin'), createSessionBilan);

router
  .route('/reports')
  .get(auth, authorize('kine', 'admin'), listKineReports)
  .post(auth, authorize('kine', 'admin'), createKineReport);

module.exports = router;
