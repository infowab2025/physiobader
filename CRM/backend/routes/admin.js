const express = require('express');
const { auth, authorize } = require('../middleware/auth');
const { getAdminDashboardStats } = require('../controllers/adminDashboardController');

const router = express.Router();

router.get('/dashboard', auth, authorize('admin'), getAdminDashboardStats);

module.exports = router;
