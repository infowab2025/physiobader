const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { MongoMemoryServer } = require('mongodb-memory-server');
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
const SeedStatus = require('./models/SeedStatus');
const { seedData } = require('./seedData');
const { startReminderScheduler } = require('./services/reminderScheduler');
const { verifyTwilioCredentials } = require('./services/whatsappService');

const parseBoolean = (value, defaultValue = false) => {
  if (value === undefined || value === null || value === '') {
    return defaultValue;
  }
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) {
    return true;
  }
  if (['false', '0', 'no', 'n', 'off'].includes(normalized)) {
    return false;
  }
  return defaultValue;
};

const USE_IN_MEMORY_DB = parseBoolean(process.env.USE_IN_MEMORY_DB);
const ALLOW_IN_MEMORY_FALLBACK = parseBoolean(process.env.ALLOW_IN_MEMORY_FALLBACK, false);
const SHOULD_SEED_DATABASE = parseBoolean(process.env.SEED_DATABASE);
const DATABASE_SEED_KEY = 'initial_seed';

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

let inMemoryMongoServer = null;
let databaseInitializationPromise = null;

const connectPersistentDatabase = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be defined to connect to MongoDB');
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    serverSelectionTimeoutMS: 5000
  });

  console.log('✅ MongoDB connected successfully');
  console.log('ℹ️  Connected to persistent MongoDB instance');
  await ensureDefaultAdminAccount();
};

const connectInMemoryDatabase = async () => {
  if (!inMemoryMongoServer) {
    console.log('⚠️  Starting in-memory MongoDB server');
    inMemoryMongoServer = await MongoMemoryServer.create({
      instance: {
        port: 27017,
        dbName: 'kinecare'
      }
    });
  } else {
    console.log('♻️  Reusing existing in-memory MongoDB server');
  }

  const uri = inMemoryMongoServer.getUri();
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  console.log('✅ MongoDB connected successfully (in-memory)');
  console.log('⚠️  Using in-memory database - data will not persist between restarts');
  console.log('ℹ️  Connected to temporary in-memory MongoDB instance');
  await ensureDefaultAdminAccount();
};

// Database connection with automatic fallback to in-memory MongoDB
async function connectDatabase() {
  console.log('🔄 Connecting to database...');

  if (USE_IN_MEMORY_DB) {
    try {
      await connectInMemoryDatabase();
      return;
    } catch (error) {
      console.error('❌ MongoDB connection error (in-memory):', error.message);
      process.exit(1);
    }
  }

  try {
    await connectPersistentDatabase();
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    if (ALLOW_IN_MEMORY_FALLBACK) {
      console.warn('⚠️  Falling back to in-memory MongoDB (persistent connection failed)');
      try {
        await connectInMemoryDatabase();
      } catch (fallbackError) {
        console.error('❌ In-memory MongoDB fallback failed:', fallbackError.message);
        process.exit(1);
      }
    } else {
      process.exit(1);
    }
  }
}

async function ensureDefaultAdminAccount() {
  try {
    const User = require('./models/User');
    const adminEmail = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@kinecare.com').toLowerCase();
    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (existingAdmin) {
      console.log(`ℹ️  Admin account present (${adminEmail})`);
      return { status: 'exists', email: adminEmail };
    }

    const admin = new User({
      firstName: 'Admin',
      lastName: 'KinéCare',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      phone: process.env.DEFAULT_ADMIN_PHONE || '+212000000000'
    });

    await admin.save();
    console.log(`✅ Default admin account created (${adminEmail})`);
    return { status: 'created', email: adminEmail };
  } catch (error) {
    console.error('⚠️  Unable to ensure default admin account:', error.message || error);
    return { status: 'error', message: error.message || String(error) };
  }
}

async function performDatabaseInitialization() {
  if (!SHOULD_SEED_DATABASE) {
    return { status: 'disabled' };
  }

  const existingSeed = await SeedStatus.findOne({ key: DATABASE_SEED_KEY });
  if (existingSeed) {
    console.log(`ℹ️  Database seed already applied on ${existingSeed.seededAt.toISOString()}`);
    return { status: 'already_seeded', seededAt: existingSeed.seededAt };
  }

  const seedResult = await seedData({ dropExisting: false, silent: true });
  const notes = seedResult?.skipped
    ? 'Skipped: collections already contained data'
    : `users=${seedResult?.usersCreated || 0}; rooms=${seedResult?.roomsCreated || 0}; services=${seedResult?.servicesCreated || 0}`;

  await SeedStatus.create({ key: DATABASE_SEED_KEY, notes });

  if (seedResult?.skipped) {
    console.log('ℹ️  Automatic seed skipped (data already present)');
    return { status: 'skipped' };
  }

  console.log('✅ Automatic seed applied');
  return { status: 'seeded', result: seedResult };
}

function initializeDatabaseOnce() {
  if (!SHOULD_SEED_DATABASE) {
    return Promise.resolve({ status: 'disabled' });
  }

  if (!databaseInitializationPromise) {
    databaseInitializationPromise = performDatabaseInitialization().catch((error) => {
      databaseInitializationPromise = null;
      console.error('❌ Automatic database initialization failed:', error.message || error);
      throw error;
    });
  }

  return databaseInitializationPromise;
}

// Server bootstrap
async function startServer() {
  mongoose.connection.on('connected', () => {
    try {
      startReminderScheduler();
      verifyTwilioCredentials().catch(() => {});
    } catch (error) {
      console.error('Failed to start reminder scheduler:', error.message || error);
    }
  });

  await connectDatabase();
  await initializeDatabaseOnce();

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
    if (inMemoryMongoServer) {
      await inMemoryMongoServer.stop();
      inMemoryMongoServer = null;
      console.log('In-memory MongoDB server stopped');
    }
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
