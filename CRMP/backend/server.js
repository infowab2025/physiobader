const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const appointmentRoutes = require('./routes/appointments');
const serviceRoutes = require('./routes/services');
const paymentRoutes = require('./routes/payments');
const sessionRoutes = require('./routes/sessions');
const reportRoutes = require('./routes/reports');
const roomRoutes = require('./routes/rooms');
const kineTrackingRoutes = require('./routes/kineTracking');
const siteRoutes = require('./routes/site');
const equipmentRoutes = require('./routes/equipment');
const kinesRoutes = require('./routes/kines');
const messageRoutes = require('./routes/messages');
const deviceRoutes = require('./routes/devices');
const notificationRoutes = require('./routes/notifications');
const documentRoutes = require('./routes/documents');
const adminRoutes = require('./routes/admin');
const bilanRoutes = require('./routes/bilans');
const { startReminderScheduler } = require('./services/reminderScheduler');
const { verifyTwilioCredentials } = require('./services/whatsappService');

const RETRY_DELAY_MS = Number(process.env.MONGO_RETRY_DELAY_MS || 5000);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let ongoingConnection = null;

const app = express();

const parseTrustProxyValue = (value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const trimmed = String(value).trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const normalized = trimmed.toLowerCase();
  if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) {
    return true;
  }
  if (['false', '0', 'no', 'n', 'off'].includes(normalized)) {
    return false;
  }
  return trimmed;
};

const trustProxySetting = parseTrustProxyValue(process.env.TRUST_PROXY);
if (trustProxySetting !== undefined) {
  app.set('trust proxy', trustProxySetting);
} else {
  // Default to trusting the first proxy so dev proxies (Vite, reverse proxies) work out of the box
  app.set('trust proxy', 1);
}

if (process.env.NODE_ENV === 'development') {
  app.use(require('morgan')('dev'));
}

// Security middleware
if (process.env.NODE_ENV !== 'production') {
  console.log('🧩 Helmet désactivé en mode développement pour plus de rapidité');
} else {
  app.use(helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false
  }));
}

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
  : [];

// CORS configuration kept lightweight for dev, restrictive for prod
// CORS configuration
app.use(cors({
  origin: ['http://51.44.215.145:5173', 'http://51.44.215.145:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));


// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Increased for development
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/uploads', express.static('uploads'));

// Lightweight request logging handled by morgan in development

const connectPersistentDatabase = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be defined to connect to MongoDB');
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  console.log('✅ MongoDB connected successfully');
  console.log('ℹ️  Connected to persistent MongoDB instance');
};

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!ongoingConnection) {
    ongoingConnection = (async () => {
      while (mongoose.connection.readyState !== 1) {
        console.log('🔄 Connecting to database...');
        try {
          await connectPersistentDatabase();
        } catch (error) {
          console.error('❌ MongoDB connection error:', error.message);
          const delay = Math.max(RETRY_DELAY_MS, 1000);
          console.log(`⏳ Retrying connection in ${Math.round(delay / 1000)}s...`);
          await wait(delay);
        }
      }
    })();
  }

  try {
    await ongoingConnection;
  } finally {
    ongoingConnection = null;
  }
}

// Server bootstrap
async function startServer() {
  mongoose.connection.on('error', (error) => {
    console.error('⚠️  MongoDB connection issue:', error.message || error);
  });

  mongoose.connection.on('connected', () => {
    try {
      startReminderScheduler();
      verifyTwilioCredentials().catch(() => {});
    } catch (error) {
      console.error('Failed to start reminder scheduler:', error.message || error);
    }
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...');
    connectDatabase().catch(() => {});
  });

  mongoose.connection.on('reconnected', () => {
    console.log('🔁 MongoDB reconnected');
  });

  await connectDatabase();

  const PORT = process.env.PORT || 9000;
  const server = app.listen(PORT, '0.0.0.0', () => { 
    console.log('🚀 Server running on port ' + PORT + ' [FORCE RELOAD]');
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 API Base URL: http://0.0.0.0:${PORT}/api`);
    console.log(`🌐 Accessible from: http://51.44.215.145:${PORT}/api`);
    console.log(`🔑 JWT Secret configured: ${!!process.env.JWT_SECRET}`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('❌ Failed to start server:', error.message || error);
    process.exit(1);
  });
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/kine-tracking', kineTrackingRoutes);
app.use('/api/site', siteRoutes);
app.use('/api/notifications', notificationRoutes);

app.use('/api/equipment', equipmentRoutes);
app.use('/api/kines', kinesRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/bilans', bilanRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// Test route
app.get('/api/test', (req, res) => {
  res.json({ 
    message: 'Backend is working!',
    env: process.env.NODE_ENV,
    jwt_configured: !!process.env.JWT_SECRET
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('❌ Server Error:', err.stack);
  res.status(500).json({ 
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  try {
    await mongoose.connection.close();
    console.log('MongoDB connection closed');
  } catch (err) {
    console.error('Error closing MongoDB connection', err);
  } finally {
    process.exit(0);
  }
});

module.exports = {
  app,
  connectDatabase,
  startServer
};
