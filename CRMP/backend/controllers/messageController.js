const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendPushToUsers } = require('../services/pushService');

const isParticipant = (conversation, userId) =>
  conversation.participants.some((participant) => participant.user.toString() === userId.toString());

const serializeConversation = (conversation, currentUserId) => ({
  _id: conversation._id,
  subject: conversation.subject,
  participants: conversation.participants,
  patient: conversation.patient,
  kine: conversation.kine,
  lastMessage: conversation.lastMessage,
  lastMessageAt: conversation.lastMessageAt,
  lastSender: conversation.lastSender,
  unread: conversation.unreadBy?.some((id) => id.toString() === currentUserId.toString()) || false,
  createdAt: conversation.createdAt,
  updatedAt: conversation.updatedAt
});

const serializeMessage = (message) => ({
  _id: message._id,
  conversation: message.conversation,
  sender: message.sender,
  content: message.content,
  attachments: message.attachments,
  createdAt: message.createdAt,
  readBy: message.readBy
});

const ensureUserExists = async (userId) => {
  if (!userId) return null;
  const user = await User.findById(userId).select('firstName lastName role email');
  return user;
};

const ensureConversationAccess = async (conversationId, currentUserId) => {
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    return null;
  }
  const conversation = await Conversation.findById(conversationId)
    .populate('participants.user', 'firstName lastName email role')
    .populate('patient', 'firstName lastName email role')
    .populate('kine', 'firstName lastName email role');
  if (!conversation) {
    return null;
  }
  if (!isParticipant(conversation, currentUserId)) {
    return null;
  }
  return conversation;
};

const getConversations = async (req, res) => {
  try {
    const filter = { 'participants.user': req.user._id };

    if (req.user.role === 'kine') {
      filter.kine = req.user._id;
    } else if (req.user.role === 'patient') {
      filter.patient = req.user._id;
    } else if (req.user.role === 'admin' && req.query.kineId) {
      filter.kine = req.query.kineId;
    } else if (req.user.role === 'admin' && req.query.patientId) {
      filter.patient = req.query.patientId;
    }

    const conversations = await Conversation.find(filter)
      .populate('participants.user', 'firstName lastName email role')
      .populate('patient', 'firstName lastName email role')
      .populate('kine', 'firstName lastName email role')
      .sort({ updatedAt: -1 });

    res.json({
      success: true,
      data: conversations.map((conversation) => serializeConversation(conversation, req.user._id))
    });
  } catch (error) {
    console.error('getConversations error:', error);
    res.status(500).json({ message: 'Erreur lors du chargement des conversations.' });
  }
};

const createConversation = async (req, res) => {
  try {
    const { patientId, kineId, subject, initialMessage } = req.body;

    const patient = await ensureUserExists(patientId);
    const kine = await ensureUserExists(kineId);

    if (!patient || patient.role !== 'patient') {
      return res.status(400).json({ message: 'Patient invalide.' });
    }
    if (!kine || kine.role !== 'kine') {
      return res.status(400).json({ message: 'Kinésithérapeute invalide.' });
    }

    // Reuse existing conversation if already exists between this patient & kine
    let conversation = await Conversation.findOne({ patient: patient._id, kine: kine._id });

    if (!conversation) {
      conversation = await Conversation.create({
        subject: subject?.trim() || undefined,
        participants: [
          { user: patient._id, role: 'patient' },
          { user: kine._id, role: 'kine' },
          ...(req.user.role === 'admin' ? [{ user: req.user._id, role: 'admin' }] : [])
        ],
        patient: patient._id,
        kine: kine._id,
        createdBy: req.user._id,
        unreadBy: []
      });
    }

    if (initialMessage) {
      await sendMessageInternal({
        conversation,
        sender: req.user,
        content: initialMessage,
        attachments: []
      });
    }

    const populated = await Conversation.findById(conversation._id)
      .populate('participants.user', 'firstName lastName email role')
      .populate('patient', 'firstName lastName email role')
      .populate('kine', 'firstName lastName email role');

    res.status(201).json({ success: true, data: serializeConversation(populated, req.user._id) });
  } catch (error) {
    console.error('createConversation error:', error);
    res.status(500).json({ message: 'Impossible de créer la conversation.' });
  }
};

const getMessages = async (req, res) => {
  try {
    const conversation = await ensureConversationAccess(req.params.id, req.user._id);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation introuvable.' });
    }

    const limit = Number(req.query.limit) || 50;
    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'firstName lastName email role')
      .lean();

    const serialized = messages.reverse().map((message) => serializeMessage(message));

    res.json({ success: true, data: serialized });
  } catch (error) {
    console.error('getMessages error:', error);
    res.status(500).json({ message: 'Impossible de charger les messages.' });
  }
};

const sendMessageInternal = async ({ conversation, sender, content, attachments }) => {
  const message = await Message.create({
    conversation: conversation._id,
    sender: sender._id,
    content,
    attachments,
    readBy: [sender._id]
  });

  const otherParticipants = conversation.participants
    .filter((participant) => participant.user.toString() !== sender._id.toString())
    .map((participant) => participant.user);

  await Conversation.findByIdAndUpdate(conversation._id, {
    lastMessage: content,
    lastMessageAt: new Date(),
    lastSender: sender._id,
    unreadBy: otherParticipants
  });

  // Persist app notifications for other participants
  const notifications = otherParticipants.map((recipient) => ({
    channel: 'app',
    recipient,
    patient: conversation.patient,
    kine: conversation.kine,
    type: 'message:new',
    message: content.slice(0, 250),
    metadata: {
      conversationId: conversation._id,
      sender: sender._id
    },
    isRead: false
  }));

  if (notifications.length > 0) {
    await Notification.insertMany(notifications);
    await sendPushToUsers({
      userIds: otherParticipants,
      title: sender.firstName ? `${sender.firstName} ${sender.lastName || ''}`.trim() : 'Nouveau message',
      body: content.slice(0, 120),
      data: {
        type: 'message',
        conversationId: conversation._id.toString()
      }
    });
  }

  return message;
};

const sendMessage = async (req, res) => {
  try {
    const conversation = await ensureConversationAccess(req.params.id, req.user._id);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation introuvable.' });
    }

    const { content, attachments = [] } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Le message ne peut pas être vide.' });
    }

    const message = await sendMessageInternal({
      conversation,
      sender: req.user,
      content: content.trim(),
      attachments
    });

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'firstName lastName email role');

    res.status(201).json({ success: true, data: serializeMessage(populatedMessage) });
  } catch (error) {
    console.error('sendMessage error:', error);
    res.status(500).json({ message: 'Impossible d\'envoyer le message.' });
  }
};

const markConversationRead = async (req, res) => {
  try {
    const conversation = await ensureConversationAccess(req.params.id, req.user._id);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation introuvable.' });
    }

    await Conversation.findByIdAndUpdate(conversation._id, {
      $pull: { unreadBy: req.user._id }
    });

    await Message.updateMany(
      { conversation: conversation._id, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );

    res.json({ success: true });
  } catch (error) {
    console.error('markConversationRead error:', error);
    res.status(500).json({ message: 'Impossible de mettre à jour la lecture.' });
  }
};

module.exports = {
  getConversations,
  createConversation,
  getMessages,
  sendMessage,
  markConversationRead
};
