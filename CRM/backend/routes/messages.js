const express = require('express');
const { body } = require('express-validator');
const {
  getConversations,
  createConversation,
  getMessages,
  sendMessage,
  markConversationRead
} = require('../controllers/messageController');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/conversations', auth, getConversations);

router.post('/conversations', auth, authorize('admin', 'kine', 'patient'), [
  body('patientId').notEmpty().withMessage('Patient requis'),
  body('kineId').notEmpty().withMessage('Kiné requis'),
  body('initialMessage').optional().isString()
], createConversation);

router.get('/conversations/:id/messages', auth, getMessages);
router.post('/conversations/:id/messages', auth, body('content').notEmpty(), sendMessage);
router.post('/conversations/:id/read', auth, markConversationRead);

module.exports = router;
