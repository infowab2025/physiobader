export type OfflineRole = 'admin' | 'kine' | 'patient' | 'doctor';

export interface OfflineUserRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: OfflineRole;
  phone?: string;
  specialization?: string;
  commissionRate?: number;
  password: string;
}

export const offlineUsers: OfflineUserRecord[] = [
  {
    id: 'offline-admin',
    firstName: 'Admin',
    lastName: 'KinéCare',
    email: 'admin@kinecare.com',
    role: 'admin',
    phone: '+212612345678',
    password: 'admin123'
  },
  {
    id: 'offline-kine',
    firstName: 'Ahmed',
    lastName: 'Benali',
    email: 'ahmed@kinecare.com',
    role: 'kine',
    phone: '+212611223344',
    specialization: 'Rééducation',
    commissionRate: 0.2,
    password: 'kine123'
  },
  {
    id: 'offline-doctor',
    firstName: 'Dr',
    lastName: 'Saidi',
    email: 'doctor@kinecare.com',
    role: 'doctor',
    phone: '+212600112233',
    password: 'doctor123'
  },
  {
    id: 'offline-patient',
    firstName: 'Sophie',
    lastName: 'Laurent',
    email: 'patient@kinecare.com',
    role: 'patient',
    phone: '+212633445566',
    password: 'patient123'
  }
];
