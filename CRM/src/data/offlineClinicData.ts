export interface OfflinePatient {
  _id: string;
  patientNumber?: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  address?: string;
  assignedDoctor?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  assignedKine?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  preferredServices?: {
    _id: string;
    name: string;
    category?: string;
  }[];
  isActive: boolean;
  nombreDeSeance?: number;
  pathologies?: { name: string; description: string }[];
  createdAt: string;
}

export interface OfflineStaff {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  specialization?: string;
}

export interface OfflineServiceOption {
  _id: string;
  name: string;
  category: string;
}

const now = new Date().toISOString();

export const offlinePatients: OfflinePatient[] = [
  {
    _id: 'offline-patient-1',
    patientNumber: 101,
    firstName: 'Sophie',
    lastName: 'Laurent',
    email: 'sophie.laurent@example.com',
    phone: '+212633445566',
    birthDate: '1990-05-12',
    address: '23 Rue des Lilas, Casablanca',
    assignedDoctor: { _id: 'offline-doctor-1', firstName: 'Dr. Amine', lastName: 'Saidi' },
    assignedKine: { _id: 'offline-kine-1', firstName: 'Ahmed', lastName: 'Benali' },
    preferredServices: [{ _id: 'offline-service-1', name: 'Rééducation genou', category: 'Rééducation' }],
    nombreDeSeance: 8,
    pathologies: [{ name: 'Ligament croisé', description: 'Phase de renforcement musculaire.' }],
    isActive: true,
    createdAt: now
  },
  {
    _id: 'offline-patient-2',
    patientNumber: 102,
    firstName: 'Paul',
    lastName: 'Leroy',
    email: 'paul.leroy@example.com',
    phone: '+212612223334',
    address: '12 Avenue Hassan II, Rabat',
    assignedDoctor: { _id: 'offline-doctor-2', firstName: 'Dr. Salma', lastName: 'El Idrissi' },
    assignedKine: { _id: 'offline-kine-2', firstName: 'Sara', lastName: 'Alami' },
    preferredServices: [{ _id: 'offline-service-2', name: 'Drainage lymphatique', category: 'Bien-être' }],
    nombreDeSeance: 5,
    isActive: true,
    createdAt: now
  },
  {
    _id: 'offline-patient-3',
    patientNumber: 103,
    firstName: 'Mounia',
    lastName: 'El Idrissi',
    email: 'mounia.idrissi@example.com',
    phone: '+212677889900',
    address: 'Résidence Andalouses, Marrakech',
    assignedKine: { _id: 'offline-kine-1', firstName: 'Ahmed', lastName: 'Benali' },
    preferredServices: [{ _id: 'offline-service-3', name: 'Massage thérapeutique', category: 'Massage' }],
    nombreDeSeance: 3,
    isActive: false,
    createdAt: now
  }
];

export const offlineKines: OfflineStaff[] = [
  {
    _id: 'offline-kine-1',
    firstName: 'Ahmed',
    lastName: 'Benali',
    email: 'ahmed@kinecare.com',
    phone: '+212611223344',
    specialization: 'Rééducation et drainages'
  },
  {
    _id: 'offline-kine-2',
    firstName: 'Sara',
    lastName: 'Alami',
    email: 'sara@kinecare.com',
    phone: '+212622334455',
    specialization: 'Rééducation sportive'
  }
];

export const offlineServices: OfflineServiceOption[] = [
  { _id: 'offline-service-1', name: 'Rééducation genou', category: 'Rééducation' },
  { _id: 'offline-service-2', name: 'Drainage lymphatique', category: 'Bien-être' },
  { _id: 'offline-service-3', name: 'Massage thérapeutique', category: 'Massage' }
];
