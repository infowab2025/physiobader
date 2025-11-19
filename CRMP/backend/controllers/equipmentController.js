const Equipment = require('../models/Equipment');

// @desc    Get all equipment
// @route   GET /api/equipment
// @access  Private (Admin)
const getEquipments = async (req, res) => {
  try {
    const { name, status } = req.query;
    const filter = {};

    if (name) {
      filter.name = { $regex: name, $options: 'i' };
    }

    if (status) {
      filter.status = status;
    }

    const equipments = await Equipment.find(filter)
      .populate('currentKine', 'firstName lastName');
    res.status(200).json({ success: true, count: equipments.length, data: equipments });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
};

// @desc    Get single equipment
// @route   GET /api/equipment/:id
// @access  Private (Admin)
const getEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id)
      .populate('currentKine', 'firstName lastName');
    if (!equipment) {
      return res.status(404).json({ success: false, error: 'Equipment not found' });
    }
    res.status(200).json({ success: true, data: equipment });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
};

// @desc    Create equipment
// @route   POST /api/equipment
// @access  Private (Admin)
const createEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.create(req.body);
    res.status(201).json({ success: true, data: equipment });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

// @desc    Update equipment
// @route   PUT /api/equipment/:id
// @access  Private (Admin)
const updateEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    }).populate('currentKine', 'firstName lastName');
    if (!equipment) {
      return res.status(404).json({ success: false, error: 'Equipment not found' });
    }
    res.status(200).json({ success: true, data: equipment });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

// @desc    Delete equipment
// @route   DELETE /api/equipment/:id
// @access  Private (Admin)
const deleteEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findByIdAndDelete(req.params.id);
    if (!equipment) {
      return res.status(404).json({ success: false, error: 'Equipment not found' });
    }
    res.status(200).json({ success: true, data: {} });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
};

const useEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }

    if (equipment.status === 'en maintenance') {
      return res.status(400).json({ message: 'Equipment currently in maintenance' });
    }

    if (
      equipment.status === 'en utilisation' &&
      equipment.currentKine &&
      equipment.currentKine.toString() !== req.user._id.toString()
    ) {
      return res.status(400).json({ message: 'Equipment already in use by another kine' });
    }

    equipment.status = 'en utilisation';
    equipment.currentKine = req.user._id;
    equipment.lastUsedAt = new Date();
    await equipment.save();
    await equipment.populate('currentKine', 'firstName lastName');

    res.json({ message: 'Équipement réservé', data: equipment });
  } catch (error) {
    console.error('Use equipment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const releaseEquipment = async (req, res) => {
  try {
    const equipment = await Equipment.findById(req.params.id);
    if (!equipment) {
      return res.status(404).json({ message: 'Equipment not found' });
    }

    if (
      equipment.currentKine &&
      equipment.currentKine.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Vous ne pouvez pas libérer un matériel utilisé par un autre kiné' });
    }

    equipment.status = 'disponible';
    equipment.currentKine = null;
    await equipment.save();
    await equipment.populate('currentKine', 'firstName lastName');

    res.json({ message: 'Équipement libéré', data: equipment });
  } catch (error) {
    console.error('Release equipment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getEquipments,
  getEquipment,
  createEquipment,
  updateEquipment,
  deleteEquipment,
  useEquipment,
  releaseEquipment
};
