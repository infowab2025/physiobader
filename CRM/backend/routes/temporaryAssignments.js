const express = require('express');
const {
  createTemporaryAssignment,
  getTemporaryAssignments,
  updateTemporaryAssignment,
  updateTemporaryAssignmentStatus,
  deleteTemporaryAssignment
} = require('../controllers/temporaryAssignmentController');

const router = express.Router();
const { auth, authorize } = require('../middleware/auth');

router.route('/')
  .get(auth, authorize('admin'), getTemporaryAssignments)
  .post(auth, authorize('admin'), createTemporaryAssignment);

router.route('/:id')
  .put(auth, authorize('admin'), updateTemporaryAssignment)
  .delete(auth, authorize('admin'), deleteTemporaryAssignment);

router.route('/:id/status')
  .patch(auth, authorize('admin'), updateTemporaryAssignmentStatus);

module.exports = router;
