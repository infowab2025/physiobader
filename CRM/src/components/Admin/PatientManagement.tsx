import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Plus,
  Download,
  Edit,
  Trash2,
  UserCheck,
  Phone,
  Mail,
  Calendar,
  MapPin,
  X,
  Eye,
  AlertTriangle,
  Package
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { normalizePhoneForApi } from '../../utils/phone';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { csvFilename, downloadCsv } from '../../utils/csv';

const formatPhoneForDisplay = (raw?: string | null) => {
  if (!raw) return '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';

  let national = digits;
  if (national.startsWith('212')) {
    national = national.slice(3);
  } else if (national.startsWith('00')) {
    national = national.slice(2);
    if (national.startsWith('212')) {
      national = national.slice(3);
    }
  } else if (national.startsWith('0')) {
    national = national.slice(1);
  }

  const parts: string[] = [];
  if (national.length > 0) {
    parts.push(national.slice(0, 1));
    for (let i = 1; i < national.length; i += 2) {
      parts.push(national.slice(i, i + 2));
    }
  }

  return parts.length > 0 ? `+212 ${parts.join(' ')}` : '+212 ';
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
  pathologies?: { name: string; description: string; }[];
  createdAt: string;
}

interface ServiceOption {
  _id: string;
  name: string;
  category: string;
}

export const PatientManagement: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [kines, setKines] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [viewingPatient, setViewingPatient] = useState<Patient | null>(null);
  const [editingPatientPathologies, setEditingPatientPathologies] = useState<{ name: string; description: string; }[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);

  useEffect(() => {
    fetchPatients();
    fetchKines();
    fetchDoctors();
    fetchServices();
  }, []);

  useEffect(() => {
    if (editingPatient) {
      setEditingPatientPathologies(editingPatient.pathologies || []);
      setSelectedServiceIds((editingPatient.preferredServices || []).map((service) => service._id));
    } else {
      setEditingPatientPathologies([]);
      setSelectedServiceIds([]);
    }
  }, [editingPatient]);

  const handlePathologyChange = (index: number, field: 'name' | 'description', value: string) => {
    const updatedPathologies = [...editingPatientPathologies];
    updatedPathologies[index] = { ...updatedPathologies[index], [field]: value };
    setEditingPatientPathologies(updatedPathologies);
  };

  const handleaddPathology = () => {
    setEditingPatientPathologies([...editingPatientPathologies, { name: '', description: '' }]);
  };

  const handleRemovePathology = (index: number) => {
    const updatedPathologies = editingPatientPathologies.filter((_, i) => i !== index);
    setEditingPatientPathologies(updatedPathologies);
  };

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('users?role=patient&limit=1000');
      setPatients(response.data.users || []);
    } catch (error) {
      toast.error('Erreur lors du chargement des patients');
    } finally {
      setLoading(false);
    }
  };

  const fetchKines = async () => {
    try {
      const response = await apiClient.get('users/role/kines');
      const candidates = Array.isArray(response.data)
        ? response.data
        : Array.isArray(response.data?.data)
          ? response.data.data
          : Array.isArray(response.data?.kines)
            ? response.data.kines
            : Array.isArray(response.data?.users)
              ? response.data.users
              : [];
      setKines(candidates);
    } catch (error) {
      toast.error('Erreur lors du chargement des kinés');
      setKines([]);
    }
  };

  const fetchDoctors = async () => {
    // Mock data, replace with API call if available
    setDoctors([{ _id: '1', firstName: 'Dr. Jean', lastName: 'Martin' }]);
  };

  const fetchServices = async () => {
    try {
      const response = await apiClient.get('services', { params: { active: 'true' } });
      const list = Array.isArray(response.data)
        ? response.data.map((service: any) => ({
            _id: service._id,
            name: service.name,
            category: service.category
          }))
        : [];
      setServices(list);
    } catch (error) {
      toast.error('Erreur lors du chargement des services');
      setServices([]);
    }
  };

  const handleServiceToggle = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

      const handleCreatePatient = async (e: React.FormEvent) => {
      e.preventDefault();
      const form = e.target as HTMLFormElement;
      const formData = new FormData(form);
      const data = Object.fromEntries(formData.entries()) as Record<string, string>;
      const assignedKine = data.assignedKine === '' ? null : data.assignedKine;
      const phone = normalizePhoneForApi(data.phone as string | undefined);
      const birthDate = data.birthDate && data.birthDate.trim() !== '' ? data.birthDate : undefined;
      const nombreDeSeance = data.nombreDeSeance ? Number(data.nombreDeSeance) : 0;
      const password = data.password?.toString().trim();
      delete data.nombreDeSeance;
      delete data.assignedKine;
      delete data.birthDate;
      delete data.password;
      if (phone) {
        data.phone = phone;
      } else {
        delete data.phone;
      }
      if (!password || password.length < 8) {
        toast.error('Le mot de passe doit contenir au moins 8 caractères.');
        return;
      }
      try {
        await apiClient.post('auth/register', {
          ...data,
          role: 'patient',
          password,
          pathologies: editingPatientPathologies,
          assignedKine,
          nombreDeSeance,
          ...(birthDate ? { birthDate } : {}),
          preferredServices: selectedServiceIds
        });
        toast.success('Patient créé avec succès');
        form.reset();
        setShowCreateModal(false);
        setSelectedServiceIds([]);
        setEditingPatientPathologies([]);
        fetchPatients();
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Erreur lors de la création du patient');
      }
    };
  
    const handleUpdatePatient = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingPatient) return;
      const form = e.target as HTMLFormElement;
      const formData = new FormData(form);
      const data = Object.fromEntries(formData.entries()) as Record<string, string>;
      const assignedKine = data.assignedKine === '' ? null : data.assignedKine;
      const phone = normalizePhoneForApi(data.phone as string | undefined);
      const birthDate = data.birthDate && data.birthDate.trim() !== '' ? data.birthDate : undefined;
      const nombreDeSeance = data.nombreDeSeance ? Number(data.nombreDeSeance) : undefined;
      const newPassword = data.newPassword?.trim();
      delete data.newPassword;
      delete data.nombreDeSeance;
      delete data.assignedKine;
      delete data.birthDate;
      if (phone) {
        data.phone = phone;
      } else {
        data.phone = '';
      }
      try {
        await apiClient.put(`users/${editingPatient._id}`, {
          ...data,
          pathologies: editingPatientPathologies,
          assignedKine,
          ...(nombreDeSeance !== undefined ? { nombreDeSeance } : {}),
          ...(birthDate ? { birthDate } : { birthDate: null }),
          preferredServices: selectedServiceIds,
          ...(newPassword ? { newPassword } : {}),
        });
        toast.success('Patient mis à jour avec succès');
        setEditingPatient(null);
        setSelectedServiceIds([]);
        fetchPatients();
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
      }
    };
  const handleDeletePatient = async (patientId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce patient ? Cette action est irréversible.')) {
      try {
        await apiClient.delete(`users/${patientId}`);
        toast.success('Patient supprimé avec succès');
        fetchPatients();
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Erreur lors de la suppression du patient');
      }
    }
  };

  const filteredPatients = patients.filter(patient =>
    patient.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient?.email?.toLowerCase().includes(searchTerm?.toLowerCase() || '')
  );

  const patientSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredPatients.slice(0, 8).map((patient) => ({
      id: patient._id,
      label: `${patient.firstName} ${patient.lastName}`,
      description: patient.email,
      meta: patient.patientNumber ? `N° ${patient.patientNumber}` : undefined
    }));
  }, [filteredPatients, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    const patient = patients.find((item) => item._id === suggestion.id);
    if (patient) {
      setViewingPatient(patient);
    }
    focusSearchTarget(suggestion.id);
  };

  const exportPatientsCsv = () => {
    downloadCsv<Patient>(csvFilename('patients'), [
      {
        header: 'Nom complet',
        accessor: (patient) => `${patient.firstName} ${patient.lastName}`
      },
      { header: 'N° patient', accessor: (patient) => patient.patientNumber ?? '' },
      { header: 'Email', accessor: (patient) => patient.email },
      { header: 'Téléphone', accessor: (patient) => patient.phone || '' },
      {
        header: 'Date de naissance',
        accessor: (patient) =>
          patient.birthDate ? new Date(patient.birthDate).toLocaleDateString('fr-FR') : ''
      },
      { header: 'Adresse', accessor: (patient) => patient.address || '' },
      {
        header: 'Kinésithérapeute',
        accessor: (patient) =>
          patient.assignedKine
            ? `${patient.assignedKine.firstName} ${patient.assignedKine.lastName}`
            : ''
      },
      {
        header: 'Séances restantes',
        accessor: (patient) => patient.nombreDeSeance ?? ''
      },
      {
        header: 'Pathologies',
        accessor: (patient) =>
          (patient.pathologies || []).map((pathology) => pathology.name).join(' | ')
      },
      { header: 'Statut', accessor: (patient) => (patient.isActive ? 'Actif' : 'Inactif') },
      {
        header: 'Créé le',
        accessor: (patient) => new Date(patient.createdAt).toLocaleDateString('fr-FR')
      }
    ], filteredPatients);

    toast.success(`${filteredPatients.length} patient(s) exporté(s)`);
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-secondary-900">Gestion des Patients</h1>
          <div className="flex items-center space-x-3">
          <button
            onClick={exportPatientsCsv}
            className="flex items-center space-x-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
          <button
            onClick={() => {
              setEditingPatient(null);
              setEditingPatientPathologies([]);
              setSelectedServiceIds([]);
              setShowCreateModal(true);
            }}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau Patient</span>
          </button>
        </div>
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
            filteredPatients.map((patient) => (
              <div key={patient._id} data-search-id={patient._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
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
                    <button onClick={() => setViewingPatient(patient)} className="text-blue-600 hover:text-blue-800" title="Voir détails">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={() => setEditingPatient(patient)} className="text-primary-600 hover:text-primary-800" title="Modifier">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); handleDeletePatient(patient._id); }} className="text-red-600 hover:text-red-800" title="Supprimer">
                      <Trash2 className="w-4 h-4" />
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
                    {patient?.email}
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
                  {patient.assignedKine && (
                    <div className="flex items-center text-sm text-secondary-600">
                      <UserCheck className="w-4 h-4 mr-2" />
                      Kinésithérapeute: {patient.assignedKine.firstName} {patient.assignedKine.lastName}
                    </div>
                  )}
                  {patient.preferredServices && patient.preferredServices.length > 0 && (
                    <div className="flex items-start text-sm text-secondary-600">
                      <Package className="w-4 h-4 mr-2 mt-1" />
                      <div>
                        <span className="font-medium">Services:</span>
                        <ul className="list-disc list-inside ml-4">
                          {patient.preferredServices.map((service) => (
                            <li key={service._id}>{service.name}</li>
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

      {(showCreateModal || editingPatient) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">{editingPatient ? 'Modifier le patient' : 'Créer un nouveau patient'}</h2>
            <form onSubmit={editingPatient ? handleUpdatePatient : handleCreatePatient} className="space-y-4">
              {editingPatient && editingPatient.patientNumber && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Numéro Patient</label>
                  <input type="text" value={`N° ${editingPatient.patientNumber}`} className="w-full px-3 py-2 border border-gray-200 bg-gray-100 rounded-lg" disabled />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prénom</label>
                  <input type="text" defaultValue={editingPatient?.firstName} name="firstName" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nom</label>
                  <input type="text" defaultValue={editingPatient?.lastName} name="lastName" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="email" defaultValue={editingPatient?.email} name="email" className="w-full px-3 py-2 border border-gray-300 rounded-lg" required />
              </div>
              {!editingPatient && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mot de passe (min. 8 caractères)</label>
                  <input
                    type="password"
                    name="password"
                    minLength={8}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    placeholder="Définir le mot de passe du patient"
                    required
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    defaultValue={editingPatient ? formatPhoneForDisplay(editingPatient.phone) : '+212 '}
                    name="phone"
                    placeholder="+212 6 61 84 88 71"
                    onFocus={(e) => {
                      if (!e.target.value) {
                        e.target.value = '+212 ';
                      }
                    }}
                    onBlur={(e) => {
                      e.target.value = formatPhoneForDisplay(e.target.value);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date de naissance</label>
                  <input type="date" defaultValue={editingPatient?.birthDate ? new Date(editingPatient.birthDate).toISOString().split('T')[0] : ''} name="birthDate" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Adresse</label>
                <input type="text" defaultValue={editingPatient?.address} name="address" className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nouveau mot de passe (optionnel)</label>
                <input
                  type="password"
                  name="newPassword"
                  minLength={8}
                  placeholder="Définir un nouveau mot de passe"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kinésithérapeute assigné</label>
                <select
                  name="assignedKine"
                  defaultValue={editingPatient?.assignedKine?._id || ''}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="">-- Aucun --</option>
                  {kines.map((kine) => (
                    <option key={kine._id} value={kine._id}>
                      {kine.firstName} {kine.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Services associés</label>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                  {services.length === 0 ? (
                    <p className="text-sm text-gray-500">Aucun service disponible</p>
                  ) : (
                    services.map((service) => (
                      <label key={service._id} className="flex items-center space-x-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selectedServiceIds.includes(service._id)}
                          onChange={() => handleServiceToggle(service._id)}
                        />
                        <span>{service.name}</span>
                        <span className="text-xs text-gray-400">({service.category})</span>
                      </label>
                    ))
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de Séances</label>
                <input type="number" defaultValue={editingPatient?.nombreDeSeance} name="nombreDeSeance" className="w-full px-3 py-2 border border-gray-300 rounded-lg" min="0" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Pathologies</label>
                {editingPatientPathologies.map((pathology, index) => (
                  <div key={index} className="flex items-center space-x-2 mb-2">
                    <input
                      type="text"
                      placeholder="Nom de la pathologie"
                      value={pathology.name}
                      onChange={(e) => handlePathologyChange(index, 'name', e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Description de la maladie"
                      value={pathology.description}
                      onChange={(e) => handlePathologyChange(index, 'description', e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePathology(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleaddPathology}
                  className="text-primary-600 hover:text-primary-800 text-sm mt-2"
                >
                  + Ajouter une pathologie
                </button>
              </div>
              <div className="flex space-x-3 pt-4">
                <button type="submit" className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600">{editingPatient ? 'Enregistrer' : 'Créer'}</button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setEditingPatient(null);
                    setSelectedServiceIds([]);
                    setEditingPatientPathologies([]);
                  }}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingPatient && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-secondary-900">{viewingPatient.firstName} {viewingPatient.lastName}</h2>
                {viewingPatient.patientNumber && <p className="text-sm font-medium text-blue-600">Patient N° {viewingPatient.patientNumber}</p>}
              </div>
              <button onClick={() => setViewingPatient(null)} className="text-gray-400 hover:text-gray-600"><X className="w-6 h-6" /></button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Email</label>
                  <p className="font-medium text-secondary-800">{viewingPatient?.email}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Téléphone</label>
                  <p className="font-medium text-secondary-800">{viewingPatient.phone || 'Non renseigné'}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Date de naissance</label>
                  <p className="font-medium text-secondary-800">{viewingPatient.birthDate ? new Date(viewingPatient.birthDate).toLocaleDateString('fr-FR') : 'Non renseigné'}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Adresse</label>
                  <p className="font-medium text-secondary-800">{viewingPatient.address || 'Non renseigné'}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Patient depuis</label>
                  <p className="font-medium text-secondary-800">{new Date(viewingPatient.createdAt).toLocaleDateString('fr-FR')}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Statut</label>
                  <p className={`font-medium ${viewingPatient.isActive ? 'text-green-600' : 'text-red-600'}`}>{viewingPatient.isActive ? 'Actif' : 'Inactif'}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <label className="block text-xs text-gray-500">Nombre de Séances</label>
                  <p className="font-medium text-secondary-800">{viewingPatient.nombreDeSeance !== undefined ? viewingPatient.nombreDeSeance : 'Non renseigné'}</p>
                </div>
                {viewingPatient.assignedKine && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <label className="block text-xs text-gray-500">Kinésithérapeute assigné</label>
                    <p className="font-medium text-secondary-800">{viewingPatient.assignedKine.firstName} {viewingPatient.assignedKine.lastName}</p>
                  </div>
                )}
                {viewingPatient.preferredServices && viewingPatient.preferredServices.length > 0 && (
                  <div className="p-3 bg-gray-50 rounded-lg md:col-span-2">
                    <label className="block text-xs text-gray-500">Services associés</label>
                    <ul className="list-disc list-inside mt-1">
                      {viewingPatient.preferredServices.map((service) => (
                        <li key={service._id} className="text-sm font-medium text-secondary-800">
                          {service.name}{service.category ? ` (${service.category})` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {viewingPatient.pathologies && viewingPatient.pathologies.length > 0 && (
                  <div className="p-3 bg-gray-50 rounded-lg md:col-span-2">
                    <label className="block text-xs text-gray-500">Pathologies</label>
                    <ul className="list-disc list-inside mt-1">
                      {viewingPatient.pathologies.map((p, index) => (
                        <li key={index} className="text-sm font-medium text-secondary-800">
                          <strong>{p.name}:</strong> {p.description}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
