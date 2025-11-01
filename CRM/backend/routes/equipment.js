const express = require('express');
const {
  getEquipments,
  getEquipment,
  createEquipment,
  updateEquipment,
  deleteEquipment
} = require('../controllers/equipmentController');

const router = express.Router();

const { auth, authorize } = require('../middleware/auth');

router.route('/')
  .get(auth, getEquipments)
  .post(auth, authorize('admin'), createEquipment);

router.route('/:id')
  .get(auth, getEquipment)
  .put(auth, authorize('admin'), updateEquipment)
  .delete(auth, authorize('admin'), deleteEquipment);

module.exports = router;
