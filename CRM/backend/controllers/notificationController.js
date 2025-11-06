const Notification = require('../models/Notification');
const {
  retryNotificationById,
  resolveNotification: resolveNotificationEntry,
  refreshAppointmentSummary
} = require('../services/outboundNotificationService');

const parseFilterList = (value) => {
  if (!value) return null;
  const list = Array.isArray(value) ? value : String(value).split(',');
  const cleaned = list.map((item) => item.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  return cleaned.length === 1 ? cleaned[0] : { $in: cleaned };
};

// @desc    Get notifications (app or WhatsApp logs)
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const channel = req.query.channel || 'app';
    const limit = Math.min(Number.parseInt(req.query.limit || '50', 10) || 50, 200);

    if (channel === 'whatsapp') {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
      }

      const filter = { channel: 'whatsapp' };
      const statusFilter = parseFilterList(req.query.status);
      const typeFilter = parseFilterList(req.query.type);

      if (statusFilter) {
        filter.status = statusFilter;
      }

      if (typeFilter) {
        filter.type = typeFilter;
      }

      if (req.query.appointmentId) {
        filter.appointment = req.query.appointmentId;
      }

      if (req.query.patientId) {
        filter.patient = req.query.patientId;
      }

      if (req.query.phone) {
        filter.phoneNumber = new RegExp(req.query.phone.replace(/[+\s]/g, ''), 'i');
      }

      const notifications = await Notification.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('patient', 'firstName lastName phone email')
        .populate('kine', 'firstName lastName')
        .populate('appointment', 'date time service');

      return res.json({ notifications });
    }

    const notifications = await Notification.find({ channel: 'app', recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 100));

    return res.json(notifications);
  } catch (error) {
    console.error('Error getting notifications:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Mark notification as read (app channel)
// @route   PUT /api/notifications/:id/read
// @access  Private
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id, channel: 'app' },
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json(notification);
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete notification (app channel)
// @route   DELETE /api/notifications/:id
// @access  Private
const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id,
      channel: 'app'
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ message: 'Notification deleted' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Retry a failed WhatsApp notification
// @route   POST /api/notifications/:id/retry
// @access  Private/Admin
const retryNotification = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
  }

  try {
    const notification = await retryNotificationById({
      notificationId: req.params.id,
      requestedBy: req.user
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification introuvable' });
    }

    const summary = notification.appointment
      ? await refreshAppointmentSummary(notification.appointment)
      : null;

    res.json({
      notification: notification.toObject ? notification.toObject() : notification,
      summary
    });
  } catch (error) {
    console.error('Error retrying notification:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// @desc    Resolve a WhatsApp notification (mark as treated)
// @route   PATCH /api/notifications/:id/resolve
// @access  Private/Admin
const resolveNotification = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès réservé aux administrateurs' });
  }

  try {
    const notification = await resolveNotificationEntry({
      notificationId: req.params.id,
      requestedBy: req.user,
      note: req.body?.note
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification introuvable' });
    }

    const summary = notification.appointment
      ? await refreshAppointmentSummary(notification.appointment)
      : null;

    res.json({
      notification: notification.toObject ? notification.toObject() : notification,
      summary
    });
  } catch (error) {
    console.error('Error resolving notification:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  deleteNotification,
  retryNotification,
  resolveNotification
};
