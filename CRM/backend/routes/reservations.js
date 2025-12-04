const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const {
  listReservations,
  createReservation,
  completeReservation,
  cancelReservation
} = require('../controllers/reservationController');

const router = express.Router();

router.use(auth);

router.get('/', listReservations);
router.post('/', authorize('kine', 'admin'), createReservation);
router.post('/:id/complete', authorize('kine', 'admin'), completeReservation);
router.post('/:id/cancel', authorize('kine', 'admin'), cancelReservation);

module.exports = router;
