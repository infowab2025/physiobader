const express = require('express');
const { auth } = require('../middleware/auth');
const {
  getNotifications,
  markAsRead,
  deleteNotification,
  retryNotification,
  resolveNotification
} = require('../controllers/notificationController');

const router = express.Router();

// All notification routes require authentication
router.use(auth);

// @route   GET /api/notifications
// @desc    Get all notifications for the authenticated user
// @access  Private
router.get('/', getNotifications);

// @route   PUT /api/notifications/:id/read
// @desc    Mark a specific notification as read
// @access  Private
router.put('/:id/read', markAsRead);

// @route   POST /api/notifications/:id/retry
// @desc    Retry a WhatsApp notification (admin only)
// @access  Private
router.post('/:id/retry', retryNotification);

// @route   PATCH /api/notifications/:id/resolve
// @desc    Resolve a WhatsApp notification (admin only)
// @access  Private
router.patch('/:id/resolve', resolveNotification);

// @route   DELETE /api/notifications/:id
// @desc    Delete a specific notification
// @access  Private
router.delete('/:id', deleteNotification);

module.exports = router;
