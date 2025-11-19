export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'kine' | 'patient' | 'doctor';
  phone?: string;
  avatar?: string;
  isActive: boolean;
  createdAt: string;
}

export interface Patient extends User {
  role: 'patient';
  address?: string;
  birthDate?: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  medicalHistory?: string;
  assignedKine?: string;
  assignedDoctor?: string;
  socialSecurityNumber?: string;
  mutuelle?: string;
}

export interface Kine extends User {
  role: 'kine';
  specialization: string;
  commissionRate: number;
  isAvailable: boolean;
  unavailabilityReasons?: UnavailabilityReason[];
}

export interface Doctor extends User {
  role: 'doctor';
  specialization: string;
  rppsNumber: string;
  patients?: string[];
}

export interface Equipment {
  id: string;
  name: string;
  description: string;
  image?: string;
  category: string;
  isActive: boolean;
  usageCount: number;
  maintenanceDate?: string;
}

export interface Session {
  id: string;
  patientId: string;
  kineId: string;
  date: string;
  startTime: string;
  endTime?: string;
  equipmentUsed: string[];
  consumablesUsed: ConsumableUsage[];
  notes: string;
  isCompleted: boolean;
  hasOrdonnance: boolean;
  clinicalTests: ClinicalTest[];
  billing?: Billing;
}

export interface ConsumableUsage {
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
}

export interface ClinicalTest {
  testName: string;
  result: boolean;
  notes?: string;
}

export interface Billing {
  id: string;
  sessionId: string;
  patientId: string;
  amount: number;
  equipmentCosts: number;
  consumableCosts: number;
  sessionCost: number;
  isPaid: boolean;
  pdfUrl?: string;
  createdAt: string;
}

export interface Document {
  id: string;
  name: string;
  type: 'ordonnance' | 'imagerie' | 'rapport' | 'facture' | 'autre';
  url: string;
  uploadedBy: string;
  patientId: string;
  isApproved: boolean;
  uploadDate: string;
}

export interface OrdonnanceRequest {
  id: string;
  patientId: string;
  doctorId: string;
  requestedBy: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  response?: string;
  createdAt: string;
  respondedAt?: string;
}

export interface UnavailabilityReason {
  id: string;
  kineId: string;
  startDate: string;
  endDate: string;
  reason: 'conge' | 'maladie' | 'domicile' | 'autre';
  description?: string;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  attachments?: string[];
  isRead: boolean;
  createdAt: string;
}

export interface WaitingQueue {
  id: string;
  patientId: string;
  kineId: string;
  estimatedWaitTime: number;
  position: number;
  status: 'waiting' | 'in_session' | 'completed';
  createdAt: string;
}