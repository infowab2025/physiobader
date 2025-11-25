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
const { startReminderScheduler } = require('./services/reminderScheduler');
const { verifyTwilioCredentials } = require('./services/whatsappService');
const SeedStatus = require('./models/SeedStatus');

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
const SHOULD_SEED_DATABASE = parseBoolean(process.env.SEED_DATABASE);
const ENSURE_BASELINE_DATA = process.env.ENSURE_BASELINE_DATA === undefined
  ? true
  : parseBoolean(process.env.ENSURE_BASELINE_DATA, true);
const ALLOW_IN_MEMORY_FALLBACK = process.env.ALLOW_IN_MEMORY_FALLBACK === undefined
  ? true
  : parseBoolean(process.env.ALLOW_IN_MEMORY_FALLBACK, true);
const INITIAL_SEED_KEY = 'crmp-initial-data';
const BASELINE_SEED_KEY = 'crmp-baseline-data';
if (!SHOULD_SEED_DATABASE) {
  console.log('ℹ️  Database seeding disabled (SEED_DATABASE=false). Set to true temporarily if you need demo data.');
}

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

  if (SHOULD_SEED_DATABASE) {
    if (await shouldSeedOnStartup()) {
      await seedInitialData();
    }
  }
  await ensureBaselineData();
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

  if (SHOULD_SEED_DATABASE) {
    if (await shouldSeedOnStartup()) {
      await seedInitialData();
    }
  }
  await ensureBaselineData();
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

// Seed initial data
const logSeed = (message, extra = '') => {
  if (extra) {
    console.log(`🌱 [seed] ${message}:`, extra);
  } else {
    console.log(`🌱 [seed] ${message}`);
  }
};

const hasExistingUsers = async () => {
  const User = require('./models/User');
  const existingUser = await User.exists({});
  return Boolean(existingUser);
};

const shouldSeedOnStartup = async () => {
  try {
    const seedMarkerPresent = await SeedStatus.exists({ key: INITIAL_SEED_KEY });
    if (seedMarkerPresent) {
      console.log('📊 Seed marker present - skipping automatic seed');
      return false;
    }
    if (await hasExistingUsers()) {
      console.log('📊 Existing users detected - skipping automatic seed');
      return false;
    }
    return true;
  } catch (error) {
    console.error('⚠️  Unable to verify existing users before seeding:', error.message);
    return true;
  }
};

async function seedInitialData(options = {}) {
  const { force = false, allowDisabled = false } = options;
  if (!SHOULD_SEED_DATABASE && !force && !allowDisabled) {
    console.log('ℹ️  Database seeding disabled (SEED_DATABASE != true)');
    return { status: 'skipped', reason: 'disabled' };
  }

  try {
    const User = require('./models/User');
    const Service = require('./models/Service');
    const Equipment = require('./models/Equipment');
    const Room = require('./models/Room');
    const SiteSettings = require('./models/SiteSettings');
    const SiteContent = require('./models/SiteContent');
    const PublicService = require('./models/PublicService');
    const seedMarkerQuery = { key: INITIAL_SEED_KEY };

    if (force) {
      console.log('⚠️  Force seeding enabled -> clearing demo collections');
      await Promise.all([
        User.deleteMany({}),
        Service.deleteMany({}),
        Equipment.deleteMany({}),
        Room.deleteMany({}),
        SiteSettings.deleteMany({}),
        SiteContent.deleteMany({}),
        PublicService.deleteMany({})
      ]);
      await SeedStatus.deleteMany(seedMarkerQuery);
    } else {
      const existingSeedMarker = await SeedStatus.findOne(seedMarkerQuery);
      if (existingSeedMarker) {
        console.log('📊 Database already seeded (seed marker present)');
        return { status: 'skipped', reason: 'already_seeded' };
      }

      // Check if data already exists
      const existingUsers = await User.countDocuments();
      if (existingUsers > 0) {
        console.log('📊 Database already seeded (users found)');
        await SeedStatus.updateOne(
          seedMarkerQuery,
          {
            $setOnInsert: {
              seededAt: new Date(),
              notes: 'auto-detected existing data'
            }
          },
          { upsert: true }
        );
        return { status: 'skipped', reason: 'already_seeded' };
      }
    }
    
    logSeed('Starting initial data creation');
    
    // Create admin user
    const admin = new User({
      firstName: 'Admin',
      lastName: 'KinéCare',
      email: 'admin@kinecare.com',
      password: 'admin123',
      role: 'admin',
      phone: '+212 6 12 34 56 78',
      isActive: true
    });
    await admin.save();
    logSeed('Admin user created', admin.email);
    
    // Create kine user
    const kine = new User({
      firstName: 'Ahmed',
      lastName: 'Benali',
      email: 'ahmed@kinecare.com',
      password: 'kine123',
      role: 'kine',
      phone: '+212 6 11 22 33 44',
      specialization: 'Rééducation et Drainage',
      commissionRate: 20,
      isActive: true,
      isAvailable: true
    });
    await kine.save();
    logSeed('Kiné user created', kine.email);
    
    // Create patient user
    const patient = new User({
      firstName: 'Fatima',
      lastName: 'Zahra',
      email: 'fatima@example.com',
      password: 'patient123',
      role: 'patient',
      phone: '+212 6 03 91 14 16',
      address: 'Casablanca, Maroc',
      birthDate: new Date('1985-03-15'),
      patientNumber: 1,
      isActive: true,
      assignedKine: kine._id, // Assign the created kine to the patient
      nombreDeSeance: 10,
      pathologies: [
        { name: 'Lombalgie', description: 'Douleur chronique au bas du dos' },
        { name: 'Sciatique', description: 'Douleur irradiante le long du nerf sciatique' }
      ]
    });
    // Create patient user
    const patient2 = new User({
      firstName: 'Yassir',
      lastName: 'Bakhalek',
      email: 'bakhalek@example.com',
      password: 'patient123',
      role: 'patient',
      phone: '+212 6 61 84 88 71',
      address: 'tanger, Maroc',
      birthDate: new Date('1982-04-27'),
      patientNumber: 1,
      isActive: true,
      assignedKine: kine._id, // Assign the created kine to the patient
      nombreDeSeance: 10,
      pathologies: [
        { name: 'Lombalgie', description: 'Douleur chronique au bas du dos' },
        { name: 'Sciatique', description: 'Douleur irradiante le long du nerf sciatique' }
      ]
    });
    
    // Create some services
    const services = [
      {
        name: 'Rééducation 1 Membre',
        category: 'reeducation',
        description: 'Rééducation fonctionnelle d\'un membre',
        price: 150.00,
        duration: 45,
        commissionRate: 20,
        isActive: true
      },
      {
        name: 'HydraFacial',
        category: 'soins_visage',
        description: 'Soin du visage hydratant et purifiant',
        price: 500.00,
        duration: 60,
        commissionRate: 10,
        isActive: true
      },
      {
        name: 'Cryothérapie',
        category: 'cryotherapie',
        description: 'Séance de cryothérapie corps entier',
        price: 400.00,
        duration: 15,
        commissionRate: 15,
        isActive: true
      }
    ];
    
    const createdServices = await Service.insertMany(services);
    logSeed(`Services created (${createdServices.length})`);

    patient.preferredServices = createdServices[0]?._id ? [createdServices[0]._id] : [];
    await patient.save();
    logSeed('Patient user created', patient.email);

    patient2.preferredServices = createdServices[1]?._id ? [createdServices[1]._id] : [];
    await patient2.save();
    logSeed('Patient user created', patient2.email);

    const equipments = [
      {
        name: 'Table de massage premium',
        description: 'Table pliante réglable pour séances de rééducation',
        quantity: 4,
        status: 'disponible'
      },
      {
        name: 'Appareil d\'électrothérapie',
        description: 'Matériel de stimulation musculaire',
        quantity: 2,
        status: 'disponible'
      }
    ];

    await Equipment.insertMany(equipments);
    logSeed(`Equipment entries created (${equipments.length})`);

    const rooms = [
      {
        name: 'Salle  1',
        number: 'Etage 1',
        capacity: 2,
        equipment: ['Table de massage premium', 'Appareil d\'électrothérapie'],
        specializations: ['reeducation', 'drainage'],
        assignedKines: [],
        schedule: {
          monday: { start: '08:00', end: '18:00', isOpen: true },
          tuesday: { start: '08:00', end: '18:00', isOpen: true },
          wednesday: { start: '08:00', end: '18:00', isOpen: true },
          thursday: { start: '08:00', end: '18:00', isOpen: true },
          friday: { start: '08:00', end: '18:00', isOpen: true },
          saturday: { start: '09:00', end: '17:00', isOpen: true },
          sunday: { start: '10:00', end: '16:00', isOpen: false }
        }
      },
      {
        name: 'Salle 2',
        number: 'Etage 2',
        capacity: 1,
        equipment: ['HydraFacial'],
        specializations: ['soins_visage'],
        assignedKines: [],
        schedule: {
          monday: { start: '09:00', end: '18:00', isOpen: true },
          tuesday: { start: '09:00', end: '18:00', isOpen: true },
          wednesday: { start: '09:00', end: '18:00', isOpen: true },
          thursday: { start: '09:00', end: '18:00', isOpen: true },
          friday: { start: '09:00', end: '18:00', isOpen: true },
          saturday: { start: '10:00', end: '17:00', isOpen: true },
          sunday: { start: '10:00', end: '16:00', isOpen: false }
        }
      }
    ];

    rooms[0].assignedKines = [kine._id];

    await Room.insertMany(rooms);
    logSeed(`Rooms created (${rooms.length})`);

    // Create public services for site vitrine
    const publicServices = [
      {
        name: 'Rééducation Complète',
        slug: 'reeducation-complete',
        category: 'reeducation',
        shortDescription: 'Rééducation fonctionnelle personnalisée pour retrouver votre mobilité',
        fullDescription: 'Notre programme de rééducation combine techniques manuelles et exercices thérapeutiques pour une récupération optimale.',
        benefits: ['Récupération rapide', 'Suivi personnalisé', 'Techniques modernes'],
        price: 150,
        duration: 45,
        icon: 'Heart',
        color: 'bg-blue-500',
        isActive: true,
        isFeatured: true,
        order: 1
      },
      {
        name: 'HydraFacial Premium',
        slug: 'hydrafacial-premium',
        category: 'soins_visage',
        shortDescription: 'Soin du visage révolutionnaire pour une peau éclatante',
        fullDescription: 'Traitement multi-étapes qui nettoie, exfolie et hydrate votre peau en profondeur.',
        benefits: ['Peau éclatante', 'Hydratation intense', 'Résultats immédiats'],
        price: 500,
        duration: 60,
        icon: 'Sparkles',
        color: 'bg-pink-500',
        isActive: true,
        isFeatured: true,
        order: 2
      },
      {
        name: 'Cryothérapie Corps Entier',
        slug: 'cryotherapie-corps-entier',
        category: 'cryotherapie',
        shortDescription: 'Thérapie par le froid pour récupération et bien-être',
        fullDescription: 'Séance de cryothérapie à -110°C pour stimuler la récupération et réduire l\'inflammation.',
        benefits: ['Récupération rapide', 'Anti-inflammatoire', 'Boost énergétique'],
        price: 400,
        duration: 15,
        icon: 'Snowflake',
        color: 'bg-cyan-500',
        isActive: true,
        isFeatured: true,
        order: 3
      }
    ];

    await PublicService.insertMany(publicServices);
    logSeed(`Public services created (${publicServices.length})`);

    // Create site settings
    const siteSettings = new SiteSettings({
      siteName: 'KinéCare',
      tagline: 'Centre de Kinésithérapie et Bien-être',
      colors: {
        primary: '#0A3A9C',
        secondary: '#303030',
        accent: '#C2784B'
      },
      contact: {
        address: {
          street: '123 Avenue de la Santé',
          city: 'Paris',
          postalCode: '75000',
          country: 'France'
        },
        phone: '01 23 45 67 89',
        email: 'contact@kinecare.fr',
        hours: {
          monday: { start: '08:00', end: '19:00', isOpen: true },
          tuesday: { start: '08:00', end: '19:00', isOpen: true },
          wednesday: { start: '08:00', end: '19:00', isOpen: true },
          thursday: { start: '08:00', end: '19:00', isOpen: true },
          friday: { start: '08:00', end: '19:00', isOpen: true },
          saturday: { start: '09:00', end: '17:00', isOpen: true },
          sunday: { start: '10:00', end: '16:00', isOpen: false }
        }
      }
    });
    await siteSettings.save();
    logSeed('Site settings created');

    // Create site content
    const siteContents = [
      {
        section: 'hero',
        title: 'KinéCare - Centre de Kinésithérapie',
        subtitle: 'Votre bien-être est notre priorité',
        description: 'Découvrez nos soins personnalisés dans un environnement moderne et bienveillant. Notre équipe d\'experts vous accompagne vers une meilleure santé.',
        isActive: true,
        order: 1
      },
      {
        section: 'features',
        title: 'Pourquoi choisir KinéCare ?',
        description: 'Une approche moderne et personnalisée pour votre bien-être',
        content: {
          features: [
            {
              icon: 'Shield',
              title: 'Équipe Certifiée',
              description: 'Kinésithérapeutes diplômés et spécialisés'
            },
            {
              icon: 'Clock',
              title: 'Horaires Flexibles',
              description: 'Ouvert 6 jours sur 7 pour votre confort'
            },
            {
              icon: 'Heart',
              title: 'Suivi Personnalisé',
              description: 'Programmes adaptés à vos besoins spécifiques'
            }
          ]
        },
        isActive: true,
        order: 2
      },
      {
        section: 'stats',
        title: 'Nos Chiffres',
        description: 'La confiance de nos patients',
        content: {
          stats: [
            { value: '500+', label: 'Patients suivis' },
            { value: '12', label: 'Kinésithérapeutes' },
            { value: '98%', label: 'Satisfaction client' },
            { value: '10+', label: 'Années d\'expérience' }
          ]
        },
        isActive: true,
        order: 3
      },
      {
        section: 'testimonials',
        title: 'Témoignages',
        description: 'Ce que disent nos patients',
        content: {
          testimonials: [
            {
              name: 'Marie Dubois',
              rating: 5,
              comment: 'Excellent centre, équipe professionnelle et à l\'écoute. Je recommande vivement !',
              service: 'Rééducation'
            },
            {
              name: 'Pierre Martin',
              rating: 5,
              comment: 'Les soins sont de qualité exceptionnelle. L\'équipe est très compétente.',
              service: 'Cure d\'amincissement'
            },
            {
              name: 'Sophie Laurent',
              rating: 5,
              comment: 'Accueil chaleureux et résultats au rendez-vous. Merci à toute l\'équipe !',
              service: 'Drainage lymphatique'
            }
          ]
        },
        isActive: true,
        order: 4
      }
    ];

    await SiteContent.insertMany(siteContents);
    logSeed(`Site content sections created (${siteContents.length})`);

    console.table([
      { role: 'Admin', email: 'admin@kinecare.com', password: 'admin123' },
      { role: 'Kiné', email: 'ahmed@kinecare.com', password: 'kine123' },
      { role: 'Patient', email: 'fatima@example.com', password: 'patient123' }
    ]);
    logSeed('Initial data creation completed ✅');
    
    console.log('✅ Initial data seeded successfully (users, services, equipment, rooms)');
    console.log('👤 Admin: admin@kinecare.com / admin123');
    console.log('👨‍⚕️ Kiné: ahmed@kinecare.com / kine123');
    console.log('🙋 Patient: fatima@example.com / patient123');
    console.log('🌐 Site content and services created');

    await SeedStatus.updateOne(
      seedMarkerQuery,
      {
        $set: {
          seededAt: new Date(),
          notes: 'seeded via seedInitialData'
        }
      },
      { upsert: true }
    );

    return { status: 'seeded' };
  } catch (error) {
    console.error('❌ Seeding error:', error.message);
    return { status: 'error', message: error.message };
  }
}

async function ensureDefaultAdminAccount() {
  try {
    const User = require('./models/User');
    const adminEmail = process.env.DEFAULT_ADMIN_EMAIL || 'admin@kinecare.com';
    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (existingAdmin) {
      return { status: 'exists', email: adminEmail };
    }

    const adminProfile = {
      firstName: 'Admin',
      lastName: 'KinéCare',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      phone: '+212661848871'
    };

    const admin = new User(adminProfile);
    await admin.save();
    console.log(`✅ Default admin account created: ${adminEmail}`);
    return { status: 'created', email: adminEmail };
  } catch (error) {
    console.error('⚠️  Unable to ensure default admin account:', error.message || error);
    return { status: 'error', message: error.message || String(error) };
  }
}

async function ensureBaselineData(options = {}) {
  const { force = false, allowDisabled = false } = options;
  if (!ENSURE_BASELINE_DATA && !force && !allowDisabled) {
    console.log('ℹ️  Baseline data check disabled (ENSURE_BASELINE_DATA=false)');
    return { status: 'skipped', reason: 'disabled' };
  }

  try {
    const baselineMarkerQuery = { key: BASELINE_SEED_KEY };

    if (force) {
      await SeedStatus.deleteMany(baselineMarkerQuery);
    } else {
      const baselineAlreadyEnsured = await SeedStatus.exists(baselineMarkerQuery);
      if (baselineAlreadyEnsured) {
        console.log('ℹ️  Baseline data already ensured (marker present)');
        return { status: 'skipped', reason: 'baseline_marker_present' };
      }
    }

    const User = require('./models/User');
    const Service = require('./models/Service');
    const Equipment = require('./models/Equipment');
    const Room = require('./models/Room');
    const SiteSettings = require('./models/SiteSettings');
    const SiteContent = require('./models/SiteContent');

    console.log('🔎 Verifying baseline demo data...');

    const ensureAccount = async (profile) => {
      const existing = await User.findOne({ email: profile.email });
      if (existing) {
        console.log(`ℹ️  Account already present: ${profile.email}`);
        return existing;
      }

      const user = new User(profile);
      await user.save();
      console.log(`✅ Created default ${profile.role} account: ${profile.email}`);
      return user;
    };

    const admin = await ensureAccount({
      firstName: 'Admin',
      lastName: 'KinéCare',
      email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@kinecare.com',
      password: process.env.DEFAULT_ADMIN_PASSWORD || 'admin123',
      role: 'admin',
      phone: '+212661848871'
    });

    const kine = await ensureAccount({
      firstName: 'Ahmed',
      lastName: 'Benali',
      email: process.env.DEFAULT_KINE_EMAIL || 'ahmed@kinecare.com',
      password: process.env.DEFAULT_KINE_PASSWORD || 'kine123',
      role: 'kine',
      phone: '+212611223344',
      specialization: 'Rééducation et Drainage',
      commissionRate: 20,
      isAvailable: true
    });

    const patientDemo = await ensureAccount({
      firstName: 'Fatima',
      lastName: 'Zahra',
      email: process.env.DEFAULT_PATIENT_EMAIL || 'fatima@example.com',
      password: process.env.DEFAULT_PATIENT_PASSWORD || 'patient123',
      role: 'patient',
      phone: '+212699887766',
      address: 'Casablanca, Maroc',
      assignedKine: kine._id,
      nombreDeSeance: 6,
      pathologies: [
        { name: 'Lombalgie', description: 'Douleur chronique au bas du dos' }
      ]
    });

    const services = [
      {
        name: 'Rééducation 1 Membre',
        category: 'reeducation',
        description: 'Séance individuelle de rééducation fonctionnelle avec exercices personnalisés.',
        price: 150,
        duration: 45
      },
      {
        name: 'HydraFacial',
        category: 'soins_visage',
        description: 'Soin complet du visage pour exfolier, hydrater et protéger la peau.',
        price: 500,
        duration: 60
      },
      {
        name: 'Drainage Lymphatique',
        category: 'drainage',
        description: 'Technique manuelle visant à stimuler la circulation lymphatique.',
        price: 300,
        duration: 50
      }
    ];

    const serviceIdsByName = {};
    for (const service of services) {
      const existingService = await Service.findOne({ name: service.name });
      if (!existingService) {
        const created = await Service.create({ ...service, commissionRate: 0, isActive: true });
        serviceIdsByName[service.name] = created._id;
        console.log(`✅ Created default service: ${service.name}`);
      } else {
        serviceIdsByName[service.name] = existingService._id;
        console.log(`ℹ️  Service already present: ${service.name}`);
      }
    }

    if (patientDemo && serviceIdsByName['Rééducation 1 Membre']) {
      await User.updateOne(
        { _id: patientDemo._id },
        { $addToSet: { preferredServices: serviceIdsByName['Rééducation 1 Membre'] } }
      );
      console.log('ℹ️  Ensured default patient has Rééducation 1 Membre service');
    }

    const equipments = [
      {
        name: 'Table de massage premium',
        description: 'Table pliante réglable pour séances de rééducation',
        quantity: 4,
        status: 'disponible'
      },
      {
        name: 'Appareil d\'électrothérapie',
        description: 'Matériel de stimulation musculaire',
        quantity: 2,
        status: 'disponible'
      }
    ];

    for (const equipment of equipments) {
      const existingEquipment = await Equipment.findOne({ name: equipment.name });
      if (!existingEquipment) {
        await Equipment.create(equipment);
        console.log(`✅ Created default equipment: ${equipment.name}`);
      } else {
        console.log(`ℹ️  Equipment already present: ${equipment.name}`);
      }
    }

    const rooms = [
      {
        name: 'Salle de soins 1',
        number: 'R-101',
        capacity: 1,
        equipment: ['Table de massage premium'],
        specializations: ['reeducation', 'drainage'],
        schedule: {
          monday: { start: '08:00', end: '19:00', isOpen: true },
          tuesday: { start: '08:00', end: '19:00', isOpen: true },
          wednesday: { start: '08:00', end: '19:00', isOpen: true },
          thursday: { start: '08:00', end: '19:00', isOpen: true },
          friday: { start: '08:00', end: '19:00', isOpen: true },
          saturday: { start: '09:00', end: '17:00', isOpen: true },
          sunday: { start: '10:00', end: '16:00', isOpen: false }
        }
      },
      {
        name: 'Cabine esthétique',
        number: 'R-201',
        capacity: 1,
        equipment: ['Appareil d\'électrothérapie'],
        specializations: ['soins_visage'],
        schedule: {
          monday: { start: '09:00', end: '18:00', isOpen: true },
          tuesday: { start: '09:00', end: '18:00', isOpen: true },
          wednesday: { start: '09:00', end: '18:00', isOpen: true },
          thursday: { start: '09:00', end: '18:00', isOpen: true },
          friday: { start: '09:00', end: '18:00', isOpen: true },
          saturday: { start: '09:00', end: '16:00', isOpen: true },
          sunday: { start: '10:00', end: '15:00', isOpen: false }
        }
      }
    ];

    for (const room of rooms) {
      const existingRoom = await Room.findOne({ number: room.number });
      if (!existingRoom) {
        await Room.create({ ...room, assignedKines: [kine._id] });
        console.log(`✅ Created default room: ${room.name}`);
      } else {
        console.log(`ℹ️  Room already present: ${room.name}`);
      }
    }

    const siteSettings = await SiteSettings.findOne();
    if (!siteSettings) {
      await SiteSettings.create({
        siteName: 'KinéCare',
        tagline: 'Centre de Kinésithérapie et Bien-être',
        colors: { primary: '#0A3A9C', secondary: '#303030', accent: '#C2784B' },
        contact: {
          address: {
            street: '123 Avenue de la Santé',
            city: 'Paris',
            postalCode: '75000',
            country: 'France'
          },
          phone: '01 23 45 67 89',
          email: 'contact@kinecare.fr',
          hours: {
            monday: { start: '08:00', end: '19:00', isOpen: true },
            tuesday: { start: '08:00', end: '19:00', isOpen: true },
            wednesday: { start: '08:00', end: '19:00', isOpen: true },
            thursday: { start: '08:00', end: '19:00', isOpen: true },
            friday: { start: '08:00', end: '19:00', isOpen: true },
            saturday: { start: '09:00', end: '17:00', isOpen: true },
            sunday: { start: '10:00', end: '16:00', isOpen: false }
          }
        }
      });
      console.log('✅ Created default site settings');
    } else {
      console.log('ℹ️  Site settings already present');
    }

    const hasHeroContent = await SiteContent.exists({ section: 'hero' });
    if (!hasHeroContent) {
      await SiteContent.create({
        section: 'hero',
        title: 'KinéCare - Centre de Kinésithérapie',
        subtitle: 'Votre bien-être est notre priorité',
        description: 'Découvrez nos soins personnalisés dans un environnement moderne et bienveillant. Notre équipe d\'experts vous accompagne vers une meilleure santé.',
        isActive: true,
        order: 1
      });
      console.log('✅ Created default hero content');
    } else {
      console.log('ℹ️  Site content already present');
    }

    const totalUsers = await User.countDocuments();
    const totalServices = await Service.countDocuments();
    const totalEquipment = await Equipment.countDocuments();
    const totalRooms = await Room.countDocuments();
    console.log(`📊 Baseline check complete => users: ${totalUsers}, services: ${totalServices}, equipment: ${totalEquipment}, rooms: ${totalRooms}`);
    console.log(`👤 Admin login: ${(process.env.DEFAULT_ADMIN_EMAIL || 'admin@kinecare.com')} / ${(process.env.DEFAULT_ADMIN_PASSWORD || 'admin123')}`);

    await SeedStatus.updateOne(
      baselineMarkerQuery,
      {
        $set: {
          seededAt: new Date(),
          notes: 'baseline ensured on startup'
        }
      },
      { upsert: true }
    );

    return { status: 'ensured' };
  } catch (error) {
    console.error('❌ Baseline data verification failed:', error.message || error);
    return { status: 'error', message: error.message || String(error) };
  }
}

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

if (process.env.NODE_ENV !== 'production') {
  app.post('/api/dev/seed', async (req, res) => {
    try {
      const { force = false, seed = true, baseline = true } = req.body || {};
      const seedResult = seed ? await seedInitialData({ force }) : { status: 'skipped', reason: 'seed_disabled' };
      const baselineResult = baseline ? await ensureBaselineData({ force }) : { status: 'skipped', reason: 'baseline_disabled' };

      res.json({
        message: 'Seeding pipeline executed',
        seed: seedResult,
        baseline: baselineResult
      });
    } catch (error) {
      console.error('❌ Manual seed error:', error.message || error);
      res.status(500).json({ message: error.message || 'Manual seeding failed' });
    }
  });
}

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
  seedInitialData,
  ensureBaselineData,
  startServer
};
