import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Upload,
  FileText,
  UserCheck,
  Phone,
  Mail,
  Calendar,
  MapPin,
  AlertCircle,
  CheckCircle,
  X,
  Download,
  Eye
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface Patient {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  address?: string;
  socialSecurityNumber?: string;
  mutuelle?: string;
  assignedKine?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  assignedDoctor?: {
    _id: string;
    firstName: string;
    lastName: string;
  };

  isActive: boolean;
  createdAt: string;
}



interface CreatePatientForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  address: string;
  socialSecurityNumber: string;
  mutuelle: string;
  assignedKineId: string;
  assignedDoctorId: string;
  role: string;
  password?:string
}

export const PatientManagement: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [kines, setKines] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showDocumentModal, setShowDocumentModal] = useState(false);

  const [newPatient, setNewPatient] = useState<CreatePatientForm>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    birthDate: '',
    address: '',
    socialSecurityNumber: '',
    mutuelle: '',
    assignedKineId: '',
    assignedDoctorId: '',
    role: 'patient',
    password:'password'
  });

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      await Promise.all([
        fetchPatients(),
        fetchKines(),
        fetchDoctors()
      ]);
      setLoading(false);
    }
    fetchAll();
  }, []);

  const fetchPatients = async () => {
    try {
      const response = await apiClient.get('/users?role=patient');
      const patientData = response.data;
      if (Array.isArray(patientData)) {
        setPatients(patientData);
      } else if (patientData && Array.isArray(patientData.users)) {
        setPatients(patientData.users);
      } else {
        setPatients([]);
      }
    } catch (error) {
      toast.error('Erreur lors du chargement des patients');
    }
  };

  const fetchKines = async () => {
    try {
      const response = await apiClient.get('/users?role=kine');
      const kineData = response.data;
      if (Array.isArray(kineData)) {
        setKines(kineData);
      } else if (kineData && Array.isArray(kineData.users)) {
        setKines(kineData.users);
      } else {
        setKines([]);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des kinés');
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await apiClient.get('/users?role=doctor');
      const doctorData = response.data;
      if (Array.isArray(doctorData)) {
        setDoctors(doctorData);
      } else if (doctorData && Array.isArray(doctorData.users)) {
        setDoctors(doctorData.users);
      } else {
        setDoctors([]);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des médecins');
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/auth/register', newPatient);
      toast.success('Patient créé avec succès');
      setShowCreateModal(false);
      setNewPatient({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        birthDate: '',
        address: '',
        socialSecurityNumber: '',
        mutuelle: '',
        assignedKineId: '',
        assignedDoctorId: '',
        role: 'patient',
        password:'password'
      });
      fetchPatients();
    } catch (error: any) {
      toast.error('Erreur lors de la création du patient');
    }
  };

  // const handleDocumentApproval = async (patientId: string, documentId: string, approved: boolean) => {
  //   // Document management is not yet implemented in the backend.
  //   // This function is commented out until the backend supports document approval.
  //   // try {
  //   //   setPatients(prev => prev.map(patient => 
  //   //     patient._id === patientId 
  //   //       ? {
  //   //           ...patient,
  //   //           documents: patient.documents.map(doc => 
  //   //             doc._id === documentId ? { ...doc, isApproved: approved } : doc
  //   //           )
  //   //         }
  //   //       : patient
  //   //   ));
  //   //   toast.success(`Document ${approved ? 'approuvé' : 'rejeté'}`);
  //   // } catch (error) {
  //   //   toast.error('Erreur lors de la mise à jour');
  //   // }
  // };

  const filteredPatients = patients.filter(patient =>
    patient.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Patients</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau Patient</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Rechercher un patient..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Patients List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Chargement...
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Aucun patient trouvé
          </div>
        ) : (
          filteredPatients.map((patient) => (
            <div key={patient.id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                    <Users className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-secondary-900">
                      {patient.firstName} {patient.lastName}
                    </h3>
                    <p className="text-sm text-secondary-500">
                      Patient depuis {new Date(patient.createdAt).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setSelectedPatient(patient)}
                    className="text-blue-600 hover:text-blue-800"
                    title="Voir détails"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  
                  <button className="text-primary-600 hover:text-primary-800" title="Modifier">
                    <Edit className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center text-sm text-secondary-600">
                  <Mail className="w-4 h-4 mr-2" />
                  {patient.email}
                </div>
                {patient.phone && (
                  <div className="flex items-center text-sm text-secondary-600">
                    <Phone className="w-4 h-4 mr-2" />
                    {patient.phone}
                  </div>
                )}
                {patient.birthDate && (
                  <div className="flex items-center text-sm text-secondary-600">
                    <Calendar className="w-4 h-4 mr-2" />
                    {new Date(patient.birthDate).toLocaleDateString('fr-FR')}
                  </div>
                )}
                {patient.address && (
                  <div className="flex items-center text-sm text-secondary-600">
                    <MapPin className="w-4 h-4 mr-2" />
                    {patient.address}
                  </div>
                )}
              </div>

              <div className="border-t pt-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-secondary-500">Kiné assigné:</span>
                    <p className="font-medium text-secondary-900">
                      {patient.assignedKine ? 
                        `${patient.assignedKine.firstName} ${patient.assignedKine.lastName}` : 
                        'Non assigné'
                      }
                    </p>
                  </div>
                  <div>
                    <span className="text-secondary-500">Médecin:</span>
                    <p className="font-medium text-secondary-900">
                      {patient.assignedDoctor ? 
                        `${patient.assignedDoctor.firstName} ${patient.assignedDoctor.lastName}` : 
                        'Non assigné'
                      }
                    </p>
                  </div>
                </div>
                

              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Patient Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Créer un nouveau patient</h2>
            <form onSubmit={handleCreatePatient} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prénom</label>
                  <input
                    type="text"
                    value={newPatient.firstName}
                    onChange={(e) => setNewPatient({ ...newPatient, firstName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nom</label>
                  <input
                    type="text"
                    value={newPatient.lastName}
                    onChange={(e) => setNewPatient({ ...newPatient, lastName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={newPatient.email}
                  onChange={(e) => setNewPatient({ ...newPatient, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={newPatient.phone}
                    onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date de naissance</label>
                  <input
                    type="date"
                    value={newPatient.birthDate}
                    onChange={(e) => setNewPatient({ ...newPatient, birthDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Adresse</label>
                <input
                  type="text"
                  value={newPatient.address}
                  onChange={(e) => setNewPatient({ ...newPatient, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Numéro de sécurité sociale</label>
                  <input
                    type="text"
                    value={newPatient.socialSecurityNumber}
                    onChange={(e) => setNewPatient({ ...newPatient, socialSecurityNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mutuelle</label>
                  <input
                    type="text"
                    value={newPatient.mutuelle}
                    onChange={(e) => setNewPatient({ ...newPatient, mutuelle: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kinésithérapeute assigné</label>
                  <select
                    value={newPatient.assignedKineId}
                    onChange={(e) => setNewPatient({ ...newPatient, assignedKineId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Sélectionner un kiné</option>
                    {kines.map(kine => (
                      <option key={kine.id} value={kine.id}>
                        {kine.firstName} {kine.lastName} - {kine.specialization}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Médecin assigné</label>
                  <select
                    value={newPatient.assignedDoctorId}
                    onChange={(e) => setNewPatient({ ...newPatient, assignedDoctorId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Sélectionner un médecin</option>
                    {doctors.map(doctor => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.firstName} {doctor.lastName} - {doctor.specialization}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer le patient
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


    </div>
  );
};