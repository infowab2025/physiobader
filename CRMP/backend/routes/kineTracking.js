const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const { getKineTracking } = require('../controllers/kineTrackingController');

const router = express.Router();

router.get('/', auth, authorize('admin'), getKineTracking);

module.exports = router;
