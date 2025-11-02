import React, { useState, useEffect } from 'react';
import {
  Users,
  FileText,
  CalendarPlus,
  DollarSign,
  Search,
  UserCheck,
  Mail,
  Phone,
  Calendar,
  MapPin,
  AlertTriangle
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface Patient {
  _id: string;
  patientNumber?: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  birthDate?: string;
  address?: string;
  assignedKine?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  isActive: boolean;
  nombreDeSeance?: number;
  pathologies?: { name: string; description: string; }[];
  createdAt: string;
}

export const KinePatientList: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchPatients();
  }, []);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      // API endpoint to get patients assigned to the logged-in kine
      const response = await apiClient.get('/users/my-patients'); 
      console.log('Patients assigned to kine:', response.data);
      setPatients(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement de vos patients');
    } finally {
      setLoading(false);
    }
  };

  const filteredPatients = patients.filter(patient =>
    patient.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Mes Patients</h1>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">Chargement...</div>
        ) : filteredPatients.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">Aucun patient trouvé</div>
        ) : (
          filteredPatients.map((patient) => (
            <div key={patient._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                    <Users className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-secondary-900">{patient.firstName} {patient.lastName}</h3>
                    <p className="text-sm text-secondary-500">Patient depuis {new Date(patient.createdAt).toLocaleDateString('fr-FR')}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  {/* Actions will go here */}
                  <button className="text-blue-600 hover:text-blue-800" title="Ajouter Document">
                    <FileText className="w-4 h-4" />
                  </button>
                  <button className="text-green-600 hover:text-green-800" title="Prendre RDV">
                    <CalendarPlus className="w-4 h-4" />
                  </button>
                  <button className="text-purple-600 hover:text-purple-800" title="Voir Paiements">
                    <DollarSign className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-2 mb-4">
                {patient.patientNumber && (
                  <div className="flex items-center text-sm font-medium text-secondary-800">
                    <UserCheck className="w-4 h-4 mr-2 text-blue-500" />
                    Patient N° {patient.patientNumber}
                  </div>
                )}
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
                {patient.nombreDeSeance !== undefined && (
                  <div className="flex items-center text-sm text-secondary-600">
                    <Calendar className="w-4 h-4 mr-2" />
                    Séances restantes: {patient.nombreDeSeance}
                  </div>
                )}
                {patient.pathologies && patient.pathologies.length > 0 && (
                  <div className="flex items-start text-sm text-secondary-600">
                    <AlertTriangle className="w-4 h-4 mr-2 mt-1" />
                    <div>
                      <span className="font-medium">Pathologies:</span>
                      <ul className="list-disc list-inside ml-4">
                        {patient.pathologies.map((p, index) => (
                          <li key={index}>{p.name}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
              <div className="border-t pt-4">
                <div className="mt-3 flex items-center justify-end">
                  <span className={`px-2 py-1 rounded-full text-xs ${patient.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                    {patient.isActive ? 'Actif' : 'Inactif'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};