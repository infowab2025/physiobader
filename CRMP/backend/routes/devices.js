const express = require('express');
const { registerDevice, listMyDevices, deleteDevice } = require('../controllers/deviceController');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, listMyDevices);
router.post('/', auth, registerDevice);
router.delete('/:id', auth, deleteDevice);

module.exports = router;
