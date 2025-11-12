const DeviceSubscription = require('../models/DeviceSubscription');

const registerDevice = async (req, res) => {
  try {
    const { token, platform = 'other', deviceName } = req.body;
    if (!token) {
      return res.status(400).json({ message: 'Token requis' });
    }

    const payload = {
      user: req.user._id,
      token,
      platform,
      deviceName
    };

    const existing = await DeviceSubscription.findOne({ token });
    if (existing) {
      existing.user = req.user._id;
      existing.platform = platform;
      existing.deviceName = deviceName;
      existing.lastActiveAt = new Date();
      await existing.save();
      return res.status(200).json({ success: true, data: existing });
    }

    const subscription = await DeviceSubscription.create(payload);
    res.status(201).json({ success: true, data: subscription });
  } catch (error) {
    console.error('registerDevice error:', error);
    res.status(500).json({ message: 'Impossible d\'enregistrer l\'appareil.' });
  }
};

const listMyDevices = async (req, res) => {
  try {
    const devices = await DeviceSubscription.find({ user: req.user._id }).sort({ updatedAt: -1 });
    res.json({ success: true, data: devices });
  } catch (error) {
    console.error('listMyDevices error:', error);
    res.status(500).json({ message: 'Impossible de charger vos appareils.' });
  }
};

const deleteDevice = async (req, res) => {
  try {
    const subscription = await DeviceSubscription.findOne({ _id: req.params.id, user: req.user._id });
    if (!subscription) {
      return res.status(404).json({ message: 'Appareil introuvable.' });
    }
    await subscription.deleteOne();
    res.json({ success: true });
  } catch (error) {
    console.error('deleteDevice error:', error);
    res.status(500).json({ message: 'Impossible de supprimer cet appareil.' });
  }
};

module.exports = {
  registerDevice,
  listMyDevices,
  deleteDevice
};
