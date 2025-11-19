const express = require('express');
const {
  getEquipments,
  getEquipment,
  createEquipment,
  updateEquipment,
  deleteEquipment,
  useEquipment,
  releaseEquipment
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

router.post('/:id/use', auth, authorize('kine', 'admin'), useEquipment);
router.post('/:id/release', auth, authorize('kine', 'admin'), releaseEquipment);

module.exports = router;
