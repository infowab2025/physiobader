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

const app = express();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const RETRY_DELAY_MS = Math.max(Number(process.env.MONGO_RETRY_DELAY_MS) || 5000, 1000);
const SERVER_SELECTION_TIMEOUT_MS = Math.max(Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000, 1000);
let connectionPromise = null;
let schedulerStarted = false;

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
  // Allow proxy headers (Vite dev server / reverse proxies) so rate limiter can identify clients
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
  origin: ['http://15.237.107.242:5173', 'http://15.237.107.242:5173'],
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

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be defined to connect to MongoDB');
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    const attemptConnection = async () => {
      while (mongoose.connection.readyState !== 1) {
        console.log('🔄 Connecting to database...');
        try {
          await mongoose.connect(process.env.MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS
          });

          console.log('✅ MongoDB connected successfully');
          console.log('ℹ️  Connected to persistent MongoDB instance');
        } catch (error) {
          console.error('❌ MongoDB connection error:', error.message);
          const delay = Math.max(RETRY_DELAY_MS, 1000);
          console.log(`⏳ Nouvelle tentative de connexion dans ${Math.ceil(delay / 1000)}s...`);
          await wait(delay);
        }
      }
    };

    const promise = attemptConnection();
    connectionPromise = promise.finally(() => {
      if (connectionPromise === promise) {
        connectionPromise = null;
      }
    });
  }

  await connectionPromise;
}

// Server bootstrap
async function startServer() {
  mongoose.connection.on('error', (error) => {
    console.error('⚠️  MongoDB connection issue:', error.message || error);
  });

  mongoose.connection.on('connected', () => {
    try {
      if (!schedulerStarted) {
        startReminderScheduler();
        schedulerStarted = true;
      }
      verifyTwilioCredentials().catch(() => {});
    } catch (error) {
      console.error('Failed to start reminder scheduler:', error.message || error);
    }
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected. Nouvelle tentative de reconnexion...');
    connectDatabase().catch((error) => {
      console.error('❌ Échec de la reconnexion à MongoDB:', error.message || error);
    });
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
    console.log(`🌐 Accessible from: http://15.237.107.242:${PORT}/api`);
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
