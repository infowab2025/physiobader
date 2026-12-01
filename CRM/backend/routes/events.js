const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { addClient, removeClient } = require('../services/realtimeService');

const router = express.Router();

const extractToken = (req) => {
  const header = req.header('Authorization');
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  // EventSource cannot set request headers, so the JWT may be provided as a
  // query parameter for the realtime stream.
  if (req.query.token) {
    return String(req.query.token);
  }
  return null;
};

const writeEvent = (res, event, data) => {
  try {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    return true;
  } catch (error) {
    return false;
  }
};

// @route   GET /api/events/stream?token=<jwt>
// @desc    Server-Sent Events stream (messages + notifications) for the user
// @access  Private (JWT via header or query string)
router.get('/stream', async (req, res) => {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ message: 'No token provided, access denied' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ message: 'Token is not valid' });
  }

  const user = await User.findById(decoded.userId).select('_id isActive');
  if (!user || !user.isActive) {
    return res.status(401).json({ message: 'Token is not valid' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type'
  });
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  // Ask the browser to reconnect after 3s when the connection drops.
  res.write('retry: 3000\n\n');
  addClient(user._id, res);
  writeEvent(res, 'connected', { userId: String(user._id), time: new Date().toISOString() });

  const cleanup = () => {
    removeClient(user._id, res);
  };

  req.on('close', cleanup);
  req.on('error', cleanup);
  res.on('close', cleanup);
  res.on('error', cleanup);
});

module.exports = router;
