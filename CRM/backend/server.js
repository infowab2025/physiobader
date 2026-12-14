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
const eventRoutes = require('./routes/events');
const documentRoutes = require('./routes/documents');
const adminRoutes = require('./routes/admin');
const bilanRoutes = require('./routes/bilans');
const reservationRoutes = require('./routes/reservations');
const invoiceRoutes = require('./routes/invoices');
const temporaryAssignmentRoutes = require('./routes/temporaryAssignments');
const { startReminderScheduler } = require('./services/reminderScheduler');
const { startReservationWatcher } = require('./services/reservationWatcher');
const ensureDefaultAccounts = async () => {
  try {
    const User = require('./models/User');
    const demoAccounts = [
      {
        firstName: 'Admin',
        lastName: 'KinéCare',
        email: (process.env.DEFAULT_ADMIN_EMAIL || 'admin@kinecare.com').toLowerCase(),
        password: process.env.DEFAULT_ADMIN_PASSWORD || 'admin123',
        role: 'admin',
        phone: process.env.DEFAULT_ADMIN_PHONE || '+212000000000'
      },
      {
        firstName: 'Ahmed',
        lastName: 'Benali',
        email: 'ahmed@kinecare.com',
        password: 'kine123',
        role: 'kine',
        specialization: 'Kinésithérapie générale',
        commissionRate: 10
      },
      {
        firstName: 'Fatima',
        lastName: 'Alaoui',
        email: 'fatima@example.com',
        password: 'patient123',
        role: 'patient'
      },
      {
        firstName: 'Karim',
        lastName: 'Berrada',
        email: 'doctor@kinecare.com',
        password: 'doctor123',
        role: 'doctor'
      }
    ];

    for (const account of demoAccounts) {
      const existing = await User.findOne({ email: account.email });
      if (existing) {
        console.log(`ℹ️  Account present (${account.email})`);
        continue;
      }
      await new User({ ...account, demoPassword: account.password }).save();
      console.log(`✅ Default account created (${account.email})`);
    }
  } catch (error) {
    console.error('⚠️  Unable to ensure default accounts:', error.message || error);
  }
};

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
  app.set('trust proxy', 1);
}

if (process.env.NODE_ENV === 'development') {
  app.use(require('morgan')('dev'));
}

if (process.env.NODE_ENV !== 'production') {
  console.log('🧩 Helmet désactivé en mode développement pour plus de rapidité');
} else {
  app.use(helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false
  }));
}

// CORS configuration
app.use(cors({
  origin: [
    'http://154.146.250.249:3000',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://154.146.250.249:4000',
    'http://localhost:4000',
    'http://127.0.0.1:4000',
    'http://154.146.250.249:4001',
    'http://localhost:4001',
    'http://127.0.0.1:4001',
    // Origins des applications mobiles (Capacitor)
    'http://localhost',
    'https://localhost',
    'capacitor://localhost'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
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

async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be defined to connect to MongoDB');
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  console.log('🔄 Connecting to database...');

  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });

    console.log('✅ MongoDB connected successfully');
    console.log('ℹ️  Connected to persistent MongoDB instance');
    await ensureDefaultAccounts();
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    throw error;
  }
}

// Server bootstrap
async function startServer() {
  await connectDatabase();

  try {
    startReminderScheduler();
    startReservationWatcher();
  } catch (error) {
    console.error('Failed to start reminder scheduler:', error.message || error);
  }

  const PORT = process.env.PORT || 9000;
  const server = app.listen(PORT, '0.0.0.0', () => { 
    console.log('🚀 Server CRM running on port ' + PORT);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 API Base URL: http://0.0.0.0:${PORT}/api`);
    console.log(`🌐 Accessible from: http://154.146.250.249:${PORT}/api`);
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
app.use('/api/events', eventRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/kines', kinesRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/bilans', bilanRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/temporary-assignments', temporaryAssignmentRoutes);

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
    message: 'CRM Backend is working!',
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
