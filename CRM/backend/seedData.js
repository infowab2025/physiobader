const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Service = require('./models/Service');
const Room = require('./models/Room');
require('dotenv').config();

const DEFAULT_URI = 'mongodb://15.237.107.242:27017/kinecare';

const ensureConnection = async (mongoUri, silent) => {
  if (mongoose.connection.readyState === 1) {
    return { connectedHere: false };
  }

  const uri = mongoUri || process.env.MONGODB_URI || DEFAULT_URI;
  await mongoose.connect(uri, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  if (!silent) {
    console.log('Connected to MongoDB');
  }

  return { connectedHere: true };
};

const closeConnectionIfNeeded = async (connectedHere, silent) => {
  if (connectedHere) {
    await mongoose.connection.close();
    if (!silent) {
      console.log('MongoDB connection closed');
    }
  }
};

const seedData = async (options = {}) => {
  const {
    dropExisting = true,
    mongoUri,
    silent = false
  } = options;

  const { connectedHere } = await ensureConnection(mongoUri, silent);

  try {
    if (dropExisting) {
      await Promise.all([
        User.deleteMany({}),
        Service.deleteMany({}),
        Room.deleteMany({})
      ]);
    } else {
      const existingDocuments = await Promise.all([
        User.exists({}),
        Service.exists({}),
        Room.exists({})
      ]);

      if (existingDocuments.some(Boolean)) {
        if (!silent) {
          console.log('Seed skipped: collections already contain data (dropExisting=false)');
        }
        return { skipped: true };
      }
    }

    const adminPassword = await bcrypt.hash('admin123', 12);
    const admin = await User.create({
      firstName: 'Admin',
      lastName: 'KinéCare',
      email: 'admin@kinecare.com',
      password: adminPassword,
      role: 'admin',
      phone: '+212 6 12 34 56 78',
      isActive: true
    });

    const kinePassword = await bcrypt.hash('kine123', 12);

    const ahmed = await User.create({
      firstName: 'Ahmed',
      lastName: 'Benali',
      email: 'ahmed@kinecare.com',
      password: kinePassword,
      role: 'kine',
      phone: '+212 6 11 22 33 44',
      specialization: 'Rééducation et Drainage',
      commissionRate: 20,
      isActive: true,
      isAvailable: true
    });

    const sara = await User.create({
      firstName: 'Sara',
      lastName: 'Alami',
      email: 'sara@kinecare.com',
      password: kinePassword,
      role: 'kine',
      phone: '+212 6 55 66 77 88',
      specialization: 'Soins esthétiques et Laser',
      commissionRate: 15,
      isActive: true,
      isAvailable: true
    });

    const doctorPassword = await bcrypt.hash('doctor123', 12);
    const doctor = await User.create({
      firstName: 'Doctor',
      lastName: 'Test',
      email: 'doctor@kinecare.com',
      password: doctorPassword,
      role: 'doctor',
      phone: '+212 6 00 00 00 00',
      specialization: 'Médecine du sport',
      rppsNumber: '123456789',
      isActive: true
    });

    const patientPassword = await bcrypt.hash('patient123', 12);

    const patients = await User.insertMany([
      {
        firstName: 'Fatima',
        lastName: 'Zahra',
        email: 'fatima@example.com',
        password: patientPassword,
        role: 'patient',
        phone: '+212 6 99 88 77 66',
        address: 'Casablanca, Maroc',
        birthDate: new Date('1985-03-15'),
        isActive: true
      },
      {
        firstName: 'Mohammed',
        lastName: 'Alaoui',
        email: 'mohammed@example.com',
        password: patientPassword,
        role: 'patient',
        phone: '+212 6 77 66 55 44',
        address: 'Rabat, Maroc',
        birthDate: new Date('1990-07-22'),
        isActive: true
      },
      {
        firstName: 'Aicha',
        lastName: 'Bennani',
        email: 'aicha@example.com',
        password: patientPassword,
        role: 'patient',
        phone: '+212 6 33 44 55 66',
        address: 'Marrakech, Maroc',
        birthDate: new Date('1988-11-10'),
        isActive: true
      },
      {
        firstName: 'Youssef',
        lastName: 'Tazi',
        email: 'youssef@example.com',
        password: patientPassword,
        role: 'patient',
        phone: '+212 6 22 33 44 55',
        address: 'Fès, Maroc',
        birthDate: new Date('1992-05-18'),
        isActive: true
      },
      {
        firstName: 'Khadija',
        lastName: 'Idrissi',
        email: 'khadija@example.com',
        password: patientPassword,
        role: 'patient',
        phone: '+212 6 11 22 33 44',
        address: 'Agadir, Maroc',
        birthDate: new Date('1987-09-25'),
        isActive: true
      }
    ]);

    const createdRooms = await Room.insertMany([
      {
        name: 'Salle de Rééducation 1',
        number: 'R1',
        capacity: 2,
        equipment: ['Tapis de marche', 'Électrostimulation', 'Ultrasons'],
        specializations: ['reeducation', 'drainage'],
        assignedKines: [ahmed._id],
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
        name: 'Salle Esthétique & Laser',
        number: 'E1',
        capacity: 1,
        equipment: ['Laser IPL', 'Microneedling', 'HydraFacial'],
        specializations: ['soins_visage', 'laser'],
        assignedKines: [sara._id],
        schedule: {
          monday: { start: '09:00', end: '19:00', isOpen: true },
          tuesday: { start: '09:00', end: '19:00', isOpen: true },
          wednesday: { start: '09:00', end: '19:00', isOpen: true },
          thursday: { start: '09:00', end: '19:00', isOpen: true },
          friday: { start: '09:00', end: '19:00', isOpen: true },
          saturday: { start: '10:00', end: '18:00', isOpen: true },
          sunday: { start: '10:00', end: '16:00', isOpen: false }
        }
      },
      {
        name: 'Salle Cryothérapie',
        number: 'C1',
        capacity: 1,
        equipment: ['Cryosauna', 'Cryothérapie localisée'],
        specializations: ['cryotherapie'],
        assignedKines: [ahmed._id, sara._id],
        schedule: {
          monday: { start: '08:00', end: '20:00', isOpen: true },
          tuesday: { start: '08:00', end: '20:00', isOpen: true },
          wednesday: { start: '08:00', end: '20:00', isOpen: true },
          thursday: { start: '08:00', end: '20:00', isOpen: true },
          friday: { start: '08:00', end: '20:00', isOpen: true },
          saturday: { start: '09:00', end: '18:00', isOpen: true },
          sunday: { start: '10:00', end: '16:00', isOpen: false }
        }
      }
    ]);

    const roomMap = createdRooms.reduce((acc, room) => {
      acc[room.number] = room._id;
      return acc;
    }, {});

    const services = await Service.insertMany([
      {
        name: 'Rééducation 1 Membre',
        category: 'reeducation',
        description: "Rééducation fonctionnelle d'un membre (bras ou jambe)",
        price: 150.00,
        priceUnit: 'DH',
        duration: 45,
        commissionRate: 20,
        assignedRooms: [roomMap['R1']],
        assignedKines: [ahmed._id],
        isActive: true
      },
      {
        name: 'HydraFacial',
        category: 'soins_visage',
        description: 'Soin du visage hydratant et purifiant profond',
        price: 500.00,
        priceUnit: 'DH',
        duration: 60,
        commissionRate: 10,
        assignedRooms: [roomMap['E1']],
        assignedKines: [sara._id],
        isActive: true
      },
      {
        name: 'Pack Illimité Laser',
        category: 'laser',
        description: 'Forfait laser épilation illimitée',
        price: 825.00,
        priceUnit: 'DH',
        duration: 90,
        commissionRate: 10,
        assignedRooms: [roomMap['E1']],
        assignedKines: [sara._id],
        isPackage: true,
        packageSessions: 12,
        isActive: true
      },
      {
        name: 'Cryothérapie',
        category: 'cryotherapie',
        description: 'Séance de cryothérapie corps entier',
        price: 400.00,
        priceUnit: 'DH',
        duration: 15,
        commissionRate: 15,
        assignedRooms: [roomMap['C1']],
        assignedKines: [ahmed._id, sara._id],
        isActive: true
      },
      {
        name: 'Microneedling',
        category: 'soins_visage',
        description: 'Stimulation du collagène par micro-perforations',
        price: 500.00,
        priceUnit: 'DH',
        duration: 45,
        commissionRate: 10,
        assignedRooms: [roomMap['E1']],
        assignedKines: [sara._id],
        isActive: true
      },
      {
        name: 'Drainage Lymphatique 1 Zone',
        category: 'drainage',
        description: 'Drainage lymphatique manuel d\'une zone corporelle',
        price: 200.00,
        priceUnit: 'DH',
        duration: 30,
        commissionRate: 18,
        assignedRooms: [roomMap['R1']],
        assignedKines: [ahmed._id],
        isActive: true
      },
      {
        name: 'Pack Amincissement 3900',
        category: 'amincissement',
        description: "Programme complet d'amincissement (12 séances)",
        price: 3900.00,
        priceUnit: 'DH',
        duration: 60,
        commissionRate: 12,
        assignedRooms: [roomMap['R1'], roomMap['E1']],
        assignedKines: [ahmed._id, sara._id],
        isPackage: true,
        packageSessions: 12,
        originalPrice: 4680.00,
        isActive: true
      },
      {
        name: 'Rééducation + Matériel',
        category: 'reeducation',
        description: 'Rééducation avec équipement spécialisé',
        price: 150.00,
        priceUnit: 'DH',
        duration: 60,
        commissionRate: 20,
        assignedRooms: [roomMap['R1']],
        assignedKines: [ahmed._id],
        isActive: true
      },
      {
        name: 'Cupping Therapy',
        category: 'cupping',
        description: 'Thérapie par ventouses traditionnelle',
        price: 180.00,
        priceUnit: 'DH',
        duration: 30,
        commissionRate: 15,
        assignedRooms: [roomMap['R1']],
        assignedKines: [ahmed._id],
        isActive: true
      },
      {
        name: 'Laser Épilation Zone',
        category: 'laser',
        description: 'Épilation laser d\'une zone corporelle',
        price: 250.00,
        priceUnit: 'DH',
        duration: 30,
        commissionRate: 12,
        assignedRooms: [roomMap['E1']],
        assignedKines: [sara._id],
        isActive: true
      }
    ]);

    const rehabService = services.find(service => service.name === 'Rééducation 1 Membre');
    const hydraService = services.find(service => service.name === 'HydraFacial');

    if (patients[0] && rehabService) {
      await User.updateOne({ _id: patients[0]._id }, { $set: { preferredServices: [rehabService._id] } });
    }
    if (patients[1] && hydraService) {
      await User.updateOne({ _id: patients[1]._id }, { $set: { preferredServices: [hydraService._id] } });
    }

    if (!silent) {
      console.log('✅ Seed data created successfully!');
      console.log(`👤 Admin: ${admin.email} / admin123`);
      console.log(`👨‍⚕️ Kiné Ahmed: ${ahmed.email} / kine123`);
      console.log(`👩‍⚕️ Kiné Sara: ${sara.email} / kine123`);
      console.log(`👨‍⚕️ Doctor: ${doctor.email} / doctor123`);
      console.log(`🙋 Patient: ${patients[0]?.email} / patient123`);
      console.log(`📊 Created ${services.length} services`);
      console.log(`🏠 Created ${createdRooms.length} rooms`);
      console.log(`👥 Created ${patients.length + 4} users au total`);
    }

    return {
      skipped: false,
      adminEmail: admin.email,
      usersCreated: patients.length + 4,
      roomsCreated: createdRooms.length,
      servicesCreated: services.length
    };
  } catch (error) {
    if (!silent) {
      console.error('❌ Seed error:', error);
    }
    throw error;
  } finally {
    await closeConnectionIfNeeded(connectedHere, silent);
  }
};

if (require.main === module) {
  seedData()
    .then((result) => {
      if (result?.skipped) {
        console.log('ℹ️  Seed skipped - data already present');
      }
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Seed error:', error);
      process.exit(1);
    });
}

module.exports = { seedData };
