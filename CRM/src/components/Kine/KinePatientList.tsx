import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  FileText,
  CalendarPlus,
  DollarSign,
  UserCheck,
  Mail,
  Phone,
  Calendar,
  MapPin,
  AlertTriangle
} from 'lucide-react';
import { PatientPayments } from './PatientPayments';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';

type TemporaryAssignmentInfo = {
  _id: string;
  start: string;
  end: string;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  reason?: string;
  notes?: string;
  fromKine?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
  };
};

const assignmentStatusLabels: Record<TemporaryAssignmentInfo['status'], string> = {
  scheduled: 'à venir',
  active: 'en cours',
  completed: 'terminée',
  cancelled: 'annulée'
};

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
  temporaryAssignment?: TemporaryAssignmentInfo;
}

export const KinePatientList: React.FC = () => {
  const { user } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAppointmentModal, setShowAppointmentModal] = useState(false);
  const [selectedPatientForAppointment, setSelectedPatientForAppointment] = useState<Patient | null>(null);
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [selectedPatientForDocument, setSelectedPatientForDocument] = useState<Patient | null>(null);
  const [showPaymentsModal, setShowPaymentsModal] = useState(false);
  const [selectedPatientForPayments, setSelectedPatientForPayments] = useState<Patient | null>(null);
  const [services, setServices] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);

  const formatDateTime = (value: string) => {
    try {
      return new Intl.DateTimeFormat('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(value));
    } catch (error) {
      return value;
    }
  };

  useEffect(() => {
    fetchPatients();
    fetchServices();
    fetchRooms();
  }, []);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      // API endpoint to get patients assigned to the logged-in kine
      const response = await apiClient.get('users/my-patients'); 
      console.log('Patients assigned to kine:', response.data);
      setPatients(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement de vos patients');
    } finally {
      setLoading(false);
    }
  };

  const fetchServices = async () => {
    try {
      const response = await apiClient.get('services');
      setServices(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des services');
    }
  };

  const fetchRooms = async () => {
    try {
      const response = await apiClient.get('rooms');
      setRooms(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des salles');
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForDocument) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    
    const file = formData.get('document') as File;
    const description = formData.get('description') as string;

    if (!file) {
      toast.error('Veuillez sélectionner un fichier à uploader.');
      return;
    }

    const uploadFormData = new FormData();
    uploadFormData.append('document', file);
    uploadFormData.append('patientId', selectedPatientForDocument._id);
    uploadFormData.append('description', description);

    try {
      await apiClient.post('documents/upload', uploadFormData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      toast.success('Document uploadé avec succès');
      setShowDocumentModal(false);
      setSelectedPatientForDocument(null);
      // Optionally refresh patient list or documents if needed
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de l\'upload du document');
    }
  };

  const handleScheduleAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientForAppointment) return;
    if (!user?._id) {
      toast.error('Utilisateur non identifié. Veuillez vous reconnecter.');
      return;
    }

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const appointmentData = {
        patient: selectedPatientForAppointment._id,
        kine: user._id,
        service: data.service,
        room: data.room,
        date: data.date,
        time: data.time,
        status: data.status,
      };
      await apiClient.post('appointments', appointmentData);
      toast.success('Rendez-vous planifié avec succès');
      setShowAppointmentModal(false);
      setSelectedPatientForAppointment(null);
      // Optionally refresh patient list or appointments if needed
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la planification du rendez-vous');
    }
  };

  const filteredPatients = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return patients;
    return patients.filter(patient =>
      patient.firstName.toLowerCase().includes(term) ||
      patient.lastName.toLowerCase().includes(term) ||
      patient?.email?.toLowerCase().includes(term || '') ||
      `${patient.firstName} ${patient.lastName}`.toLowerCase().includes(term)
    );
  }, [patients, searchTerm]);

  const patientSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredPatients.slice(0, 8).map(patient => ({
      id: patient._id,
      label: `${patient.firstName} ${patient.lastName}`,
      description: patient?.email || '',
      meta: patient.temporaryAssignment
        ? assignmentStatusLabels[patient.temporaryAssignment.status]
        : undefined
    }));
  }, [filteredPatients, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    focusSearchTarget(suggestion.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Mes Patients</h1>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="relative">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            suggestions={patientSuggestions}
            onSelect={handleSelectSuggestion}
            placeholder="Rechercher un patient..."
            ariaLabel="Rechercher un patient"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">Chargement...</div>
        ) : filteredPatients.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">Aucun patient trouvé</div>
        ) : (
          filteredPatients.map((patient) => {
            const isTemporary = Boolean(patient.temporaryAssignment);
            const assignment = patient.temporaryAssignment;
            const replacementLabel = assignment?.fromKine
              ? `${assignment.fromKine.firstName || ''} ${assignment.fromKine.lastName || ''}`.trim() || 'kiné titulaire'
              : 'kiné titulaire';
            const statusLabel = assignment ? assignmentStatusLabels[assignment.status] : '';
            return (
            <div
              key={patient._id}
              data-search-id={patient._id}
              className={`bg-white rounded-lg p-6 shadow-sm transition-shadow ${
                isTemporary
                  ? 'border-primary-200 ring-1 ring-primary-100 hover:shadow-primary-100'
                  : 'border-gray-200 hover:shadow-lg'
              }`}
            >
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
                                    <button 
                                      className="text-blue-600 hover:text-blue-800" 
                                      title="Ajouter Document"
                                      onClick={() => {
                                        setSelectedPatientForDocument(patient);
                                        setShowDocumentModal(true);
                                      }}
                                    >
                                      <FileText className="w-4 h-4" />
                                    </button>
                                    <button 
                                      className="text-green-600 hover:text-green-800" 
                                      title="Prendre RDV"
                                      onClick={() => {
                                        setSelectedPatientForAppointment(patient);
                                        setShowAppointmentModal(true);
                                      }}
                                    >
                                      <CalendarPlus className="w-4 h-4" />
                                    </button>
                                                      <button 
                                                        className="text-purple-600 hover:text-purple-800" 
                                                        title="Voir Paiements"
                                                        onClick={() => {
                                                          setSelectedPatientForPayments(patient);
                                                          setShowPaymentsModal(true);
                                                        }}
                                                      >
                                                        <DollarSign className="w-4 h-4" />
                                                      </button>
                                                    </div>
                                                  </div>
                <div className="space-y-2 mb-4">
                  {assignment && (
                    <div className="flex items-start gap-2 rounded-lg border border-primary-100 bg-primary-50 px-3 py-2">
                      <AlertTriangle className="w-4 h-4 text-primary-500 mt-0.5" />
                      <div className="text-sm text-primary-900">
                        <p className="font-semibold">Affectation temporaire ({statusLabel})</p>
                        <p className="text-xs text-primary-800">
                          Remplacement de {replacementLabel} du {formatDateTime(assignment.start)} au {formatDateTime(assignment.end)}
                        </p>
                        {assignment.reason && (
                          <p className="text-xs text-primary-700 mt-1">Motif: {assignment.reason}</p>
                        )}
                      </div>
                    </div>
                  )}
                  {patient.patientNumber && (
                    <div className="flex items-center text-sm font-medium text-secondary-800">
                      <UserCheck className="w-4 h-4 mr-2 text-blue-500" />
                      Patient N° {patient.patientNumber}
                                                      </div>
                                                    )}
                                                    <div className="flex items-center text-sm text-secondary-600">
                                                      <Mail className="w-4 h-4 mr-2" />
                                                      {patient?.email || ''}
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
          );
          })
        )}
      </div>
                                    
                                          {/* Appointment Scheduling Modal */}
                                          {showAppointmentModal && selectedPatientForAppointment && (
                                            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                              <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                                                <h2 className="text-lg font-semibold mb-4">Prendre Rendez-vous pour {selectedPatientForAppointment.firstName} {selectedPatientForAppointment.lastName}</h2>
                                                <form onSubmit={handleScheduleAppointment} className="space-y-4">
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                                                    <input type="date" name="date" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                                                  </div>
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Heure</label>
                                                    <input type="time" name="time" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                                                  </div>
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Service</label>
                                                    <select name="service" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required>
                                                      <option value="">Sélectionner un service</option>
                                                      {services.map(service => (
                                                        <option key={service._id} value={service._id}>{service.name} ({service.duration} min)</option>
                                                      ))}
                                                    </select>
                                                  </div>
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Salle</label>
                                                    <select name="room" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required>
                                                      <option value="">Sélectionner une salle</option>
                                                      {rooms.map(room => (
                                                        <option key={room._id} value={room._id}>{room.name} ({room.number})</option>
                                                      ))}
                                                    </select>
                                                  </div>
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                                                    <select name="status" className="w-full px-3 py-2 border border-gray-300 rounded-lg" defaultValue="pending">
                                                      <option value="pending">En attente</option>
                                                      <option value="confirmed">Confirmé</option>
                                                      <option value="completed">Terminé</option>
                                                      <option value="cancelled">Annulé</option>
                                                    </select>
                                                  </div>
                                                  <div className="flex space-x-3 pt-4">
                                                    <button type="submit" className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600">Planifier</button>
                                                    <button 
                                                      type="button" 
                                                      onClick={() => setShowAppointmentModal(false)}
                                                      className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400"
                                                    >
                                                      Annuler
                                                    </button>
                                                  </div>
                                                </form>
                                              </div>
                                            </div>
                                          )}
                                    
                                          {/* Document Upload Modal */}
                                          {showDocumentModal && selectedPatientForDocument && (
                                            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                              <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
                                                <h2 className="text-lg font-semibold mb-4">Ajouter Document pour {selectedPatientForDocument.firstName} {selectedPatientForDocument.lastName}</h2>
                                                <form onSubmit={handleUploadDocument} className="space-y-4">
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Fichier</label>
                                                    <input type="file" name="document" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                                                  </div>
                                                  <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                                    <textarea name="description" className="w-full px-3 py-2 border border-gray-300 rounded-lg" rows={3}></textarea>
                                                  </div>
                                                  <div className="flex space-x-3 pt-4">
                                                    <button type="submit" className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600">Uploader</button>
                                                    <button 
                                                      type="button" 
                                                      onClick={() => setShowDocumentModal(false)}
                                                      className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400"
                                                    >
                                                      Annuler
                                                    </button>
                                                  </div>
                                                </form>
                                              </div>
                                            </div>
                                          )}
                                    
                                          {/* Patient Payments Modal */}
                                          {showPaymentsModal && selectedPatientForPayments && (
                                            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                              <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                                                <h2 className="text-lg font-semibold mb-4">Paiements de {selectedPatientForPayments.firstName} {selectedPatientForPayments.lastName}</h2>
                                                <PatientPayments patientId={selectedPatientForPayments._id} />
                                                <div className="flex justify-end mt-4">
                                                  <button 
                                                    type="button" 
                                                    onClick={() => setShowPaymentsModal(false)}
                                                    className="bg-gray-300 text-gray-700 py-2 px-4 rounded-lg hover:bg-gray-400"
                                                  >
                                                    Fermer
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    };
