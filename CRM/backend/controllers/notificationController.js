const Notification = require('../models/Notification');

const parseFilterList = (value) => {
  if (!value) return null;
  const list = Array.isArray(value) ? value : String(value).split(',');
  const cleaned = list.map((item) => item.trim()).filter(Boolean);
  if (cleaned.length === 0) return null;
  return cleaned.length === 1 ? cleaned[0] : { $in: cleaned };
};

// @desc    Get notifications (app channel only)
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const limit = Math.min(Number.parseInt(req.query.limit || '50', 10) || 50, 200);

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

module.exports = {
  getNotifications,
  markAsRead,
  deleteNotification
};
