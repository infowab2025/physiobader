import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Plus,
  Download,
  Edit,
  Trash2,
  Clock,
  User,
  CheckCircle,
  XCircle,
  AlertCircle,
  Phone,
  Mail,
  Eye,
  Bell
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { csvFilename, downloadCsv } from '../../utils/csv';

interface NotificationSummaryEntry {
  status: 'pending' | 'sent' | 'failed' | 'retried';
  sentAt?: string;
  scheduledAt?: string;
  lastAttemptAt?: string;
  messageSid?: string;
  error?: string | null;
  retries?: number;
}

interface NotificationLog {
  _id: string;
  type: string;
  status: 'pending' | 'sent' | 'failed' | 'retried';
  message: string;
  phoneNumber?: string;
  retries: number;
  maxRetries: number;
  error?: string;
  sentAt?: string;
  scheduledAt?: string;
  lastAttemptAt?: string;
  isResolved?: boolean;
  createdAt: string;
}

interface Appointment {
  _id: string;
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  kine: {
    _id: string;
    firstName: string;
    lastName: string;
    specialization: string;
  };
  service: {
    _id: string;
    name: string;
    category: string;
    price: number;
    duration: number;
  };
  date: string;
  time: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  notes?: string;
  amount: number;
  discount: number;
  finalAmount: number;
  isPaid: boolean;
  paymentMethod?: string;
  createdAt: string;
  notificationSummary?: Record<string, NotificationSummaryEntry>;
  notifications?: NotificationLog[];
}

interface CreateAppointmentForm {
  patientId: string;
  kineId: string;
  serviceId: string;
  date: string;
  time: string;
  notes?: string;
  discount?: number;
}

export const AppointmentManagement: React.FC = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  const [filters, setFilters] = useState({
    search: '',
    status: '',
    date: '',
    kineId: '',
    patientId: ''
  });

  const [searchInput, setSearchInput] = useState('');

  const [patients, setPatients] = useState<any[]>([]);
  const [kines, setKines] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);

  const [newAppointment, setNewAppointment] = useState<CreateAppointmentForm>({
    patientId: '',
    kineId: '',
    serviceId: '',
    date: '',
    time: '',
    notes: '',
    discount: 0
  });

  const refreshSelectedAppointment = async (appointmentId: string) => {
    try {
      const response = await apiClient.get(`appointments/${appointmentId}`);
      setSelectedAppointment(response.data);
    } catch (error) {
      console.error('Erreur lors du rafraîchissement du rendez-vous sélectionné');
    }
  };

  useEffect(() => {
    fetchAppointments();
    fetchPatients();
    fetchKines();
    fetchServices();
  }, [currentPage, filters]);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '10'
      });
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await apiClient.get(`appointments?${params}`);
      setAppointments(response.data.appointments);
      setTotalPages(response.data.totalPages);
    } catch (error) {
      toast.error('Erreur lors du chargement des rendez-vous');
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await apiClient.get('users?role=patient&limit=100');
      setPatients(response.data.users);
    } catch (error) {
      console.error('Erreur lors du chargement des patients');
    }
  };

  const fetchKines = async () => {
    try {
      const response = await apiClient.get('users/role/kines');
      setKines(response.data);
    } catch (error) {
      console.error('Erreur lors du chargement des kinés');
    }
  };

  const fetchServices = async () => {
    try {
      const response = await apiClient.get('services?active=true');
      setServices(response.data);
    } catch (error) {
      console.error('Erreur lors du chargement des services');
    }
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!newAppointment.patientId || !newAppointment.kineId || !newAppointment.serviceId || !newAppointment.date || !newAppointment.time) {
        toast.error('Veuillez remplir tous les champs obligatoires');
        return;
      }

      const payload = {
        patient: newAppointment.patientId,
        kine: newAppointment.kineId,
        service: newAppointment.serviceId,
        date: newAppointment.date,
        time: newAppointment.time,
        notes: newAppointment.notes,
        discount: newAppointment.discount ?? 0
      };

      await apiClient.post('appointments', payload);
      toast.success('Rendez-vous créé avec succès');
      setShowCreateModal(false);
      resetNewAppointment();
      fetchAppointments();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création');
    }
  };

  const handleUpdateAppointment = async (appointmentId: string, updates: Partial<Appointment>) => {
    try {
      await apiClient.put(`appointments/${appointmentId}`, updates);
      toast.success('Rendez-vous mis à jour');
      setEditingAppointment(null);
      fetchAppointments();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const handleDeleteAppointment = async (appointmentId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce rendez-vous ?')) return;
    
    try {
      await apiClient.delete(`appointments/${appointmentId}`);
      toast.success('Rendez-vous supprimé');
      fetchAppointments();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const resetNewAppointment = () => {
    setNewAppointment({
      patientId: '',
      kineId: '',
      serviceId: '',
      date: '',
      time: '',
      notes: '',
      discount: 0
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'no_show': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'scheduled': return 'Programmé';
      case 'completed': return 'Terminé';
      case 'cancelled': return 'Annulé';
      case 'no_show': return 'Absent';
      default: return status;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'scheduled': return <Clock className="w-4 h-4 text-blue-500" />;
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'cancelled': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'no_show': return <AlertCircle className="w-4 h-4 text-gray-500" />;
      default: return null;
    }
  };

  const getSummaryMeta = (entry?: NotificationSummaryEntry) => {
    if (!entry) {
      return { label: 'Aucun envoi enregistré', color: 'text-gray-600' };
    }

    switch (entry.status) {
      case 'sent':
        return { label: 'Dernier envoi réussi', color: 'text-green-600' };
      case 'failed':
        return { label: entry.error || 'Dernier envoi échoué', color: 'text-red-600' };
      case 'retried':
        return { label: 'Notification replanifiée', color: 'text-amber-600' };
      case 'pending':
      default:
        return { label: 'Notification en attente', color: 'text-blue-600' };
    }
  };

  const formatDateTime = (value?: string) => {
    if (!value) return '—';
    return new Date(value).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  };

  const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
    confirmation: 'Confirmation',
    reminder: 'Rappel',
    claim: 'Réclamation'
  };

  const selectedService = services.find(s => s._id === newAppointment.serviceId);
  const calculatedAmount = selectedService ? selectedService.price * (1 - (newAppointment.discount || 0) / 100) : 0;

  const appointmentSuggestions = useMemo<SearchSuggestion[]>(() => {
    const term = searchInput.trim().toLowerCase();
    if (!term) return [];
    return appointments
      .filter((appointment) =>
        `${appointment.patient.firstName} ${appointment.patient.lastName} ${
          appointment?.patient?.email || ''
        } ${appointment.kine.firstName} ${appointment.kine.lastName} ${
          appointment.service.name
        }`.toLowerCase().includes(term)
      )
      .slice(0, 8)
      .map((appointment) => ({
        id: appointment._id,
        label: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
        description: `${appointment.service.name} · ${appointment.kine.firstName} ${appointment.kine.lastName}`,
        meta: new Date(`${appointment.date}T${appointment.time}`).toLocaleDateString('fr-FR')
      }));
  }, [appointments, searchInput]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchInput(suggestion.label);
    setFilters((prev) => ({ ...prev, search: suggestion.label }));
    focusSearchTarget(suggestion.id);
  };

  const exportAppointmentsCsv = async () => {
    try {
      const params = new URLSearchParams({ page: '1', limit: '1000' });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      const response = await apiClient.get(`appointments?${params}`);
      const rows: Appointment[] = response.data.appointments || [];

      downloadCsv<Appointment>(csvFilename('rendez-vous'), [
        { header: 'Patient', accessor: (appointment) => `${appointment.patient.firstName} ${appointment.patient.lastName}` },
        { header: 'Email patient', accessor: (appointment) => appointment?.patient?.email || '' },
        { header: 'Kinésithérapeute', accessor: (appointment) => `${appointment.kine.firstName} ${appointment.kine.lastName}` },
        { header: 'Service', accessor: (appointment) => appointment.service.name },
        { header: 'Date', accessor: (appointment) => new Date(appointment.date).toLocaleDateString('fr-FR') },
        { header: 'Heure', accessor: (appointment) => appointment.time },
        { header: 'Statut', accessor: (appointment) => appointment.status },
        { header: 'Montant', accessor: (appointment) => appointment.finalAmount },
        { header: 'Payé', accessor: (appointment) => (appointment.isPaid ? 'Oui' : 'Non') },
        { header: 'Notes', accessor: (appointment) => appointment.notes || '' }
      ], rows);

      toast.success(`${rows.length} rendez-vous exporté(s)`);
    } catch {
      toast.error('Erreur lors de l\'export CSV');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Rendez-vous</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportAppointmentsCsv}
            className="flex items-center space-x-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau RDV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="relative">
            <SearchInput
              value={filters.search}
              onChange={setSearchInput}
              onDebouncedChange={(value) => setFilters((prev) => ({ ...prev, search: value }))}
              suggestions={appointmentSuggestions}
              onSelect={handleSelectSuggestion}
              placeholder="Rechercher..."
              ariaLabel="Rechercher un rendez-vous"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Tous les statuts</option>
            <option value="scheduled">Programmé</option>
            <option value="completed">Terminé</option>
            <option value="cancelled">Annulé</option>
            <option value="no_show">Absent</option>
          </select>

          <input
            type="date"
            value={filters.date}
            onChange={(e) => setFilters({ ...filters, date: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />

          <select
            value={filters.kineId}
            onChange={(e) => setFilters({ ...filters, kineId: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Tous les kinés</option>
            {kines.map(kine => (
              <option key={kine._id} value={kine._id}>
                {kine.firstName} {kine.lastName}
              </option>
            ))}
          </select>

          <button
            onClick={fetchAppointments}
            className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Actualiser
          </button>
        </div>
      </div>

      {/* Appointments Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Kinésithérapeute
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Service
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date & Heure
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Montant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : appointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Aucun rendez-vous trouvé
                  </td>
                </tr>
              ) : (
                appointments.map((appointment) => (
                  <tr key={appointment._id} data-search-id={appointment._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="w-4 h-4 text-gray-400 mr-2" />
                        <div>
                          <div className="text-sm font-medium text-secondary-900">
                            {appointment.patient.firstName} {appointment.patient.lastName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {appointment?.patient?.email || ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">
                        {appointment.kine.firstName} {appointment.kine.lastName}
                      </div>
                      <div className="text-xs text-gray-500">
                        {appointment.kine.specialization}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">
                        {appointment.service.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {appointment.service.duration} min
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                        <div>
                          <div className="text-sm text-secondary-900">
                            {new Date(appointment.date).toLocaleDateString('fr-FR')}
                          </div>
                          <div className="text-xs text-gray-500">
                            {appointment.time}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(appointment.status)}
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(appointment.status)}`}>
                          {getStatusLabel(appointment.status)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">
                        {appointment.finalAmount.toFixed(2)} DH
                      </div>
                      {appointment.discount > 0 && (
                        <div className="text-xs text-green-600">
                          -{appointment.discount}% remise
                        </div>
                      )}
                      <div className={`text-xs ${appointment.isPaid ? 'text-green-600' : 'text-red-600'}`}>
                        {appointment.isPaid ? 'Payé' : 'Non payé'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => setSelectedAppointment(appointment)}
                          className="text-blue-600 hover:text-blue-900"
                          title="Voir détails"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingAppointment(appointment)}
                          className="text-primary-600 hover:text-primary-900"
                          title="Modifier"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteAppointment(appointment._id)}
                          className="text-red-600 hover:text-red-900"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {(() => {
                        const reminderSummary = appointment.notificationSummary?.reminder;
                        if (!reminderSummary) {
                          return null;
                        }
                        const meta = getSummaryMeta(reminderSummary);
                        return (
                          <div className={`mt-2 flex items-center space-x-1 text-xs ${meta.color}`}>
                            <Bell className="w-3 h-3" />
                            <span>{meta.label}</span>
                            {reminderSummary.status === 'retried' && reminderSummary.scheduledAt && (
                              <span className="text-gray-500">
                                • {formatDateTime(reminderSummary.scheduledAt)}
                              </span>
                            )}
                            {reminderSummary.status === 'sent' && reminderSummary.sentAt && (
                              <span className="text-gray-500">
                                • {formatDateTime(reminderSummary.sentAt)}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Précédent
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Suivant
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Page <span className="font-medium">{currentPage}</span> sur{' '}
                  <span className="font-medium">{totalPages}</span>
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const page = i + Math.max(1, currentPage - 2);
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                          page === currentPage
                            ? 'z-10 bg-primary-50 border-primary-500 text-primary-600'
                            : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Appointment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Créer un nouveau rendez-vous</h2>
            <form onSubmit={handleCreateAppointment} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Patient</label>
                  <select
                    value={newAppointment.patientId}
                    onChange={(e) => setNewAppointment({ ...newAppointment, patientId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  >
                    <option value="">Sélectionner un patient</option>
                    {patients.map(patient => (
                      <option key={patient._id} value={patient._id}>
                        {patient.firstName} {patient.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kinésithérapeute</label>
                  <select
                    value={newAppointment.kineId}
                    onChange={(e) => setNewAppointment({ ...newAppointment, kineId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  >
                    <option value="">Sélectionner un kiné</option>
                    {kines.map(kine => (
                      <option key={kine._id} value={kine._id}>
                        {kine.firstName} {kine.lastName} - {kine.specialization}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Service</label>
                <select
                  value={newAppointment.serviceId}
                  onChange={(e) => setNewAppointment({ ...newAppointment, serviceId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="">Sélectionner un service</option>
                  {services.map(service => (
                    <option key={service._id} value={service._id}>
                      {service.name} - {service.price} DH ({service.duration} min)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={newAppointment.date}
                    onChange={(e) => setNewAppointment({ ...newAppointment, date: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Heure</label>
                  <input
                    type="time"
                    value={newAppointment.time}
                    onChange={(e) => setNewAppointment({ ...newAppointment, time: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remise (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={newAppointment.discount || 0}
                  onChange={(e) => setNewAppointment({ ...newAppointment, discount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optionnel)</label>
                <textarea
                  value={newAppointment.notes || ''}
                  onChange={(e) => setNewAppointment({ ...newAppointment, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  rows={3}
                />
              </div>

              {selectedService && (
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-secondary-900 mb-2">Résumé</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Prix du service:</span>
                      <span>{selectedService.price} DH</span>
                    </div>
                    {newAppointment.discount && newAppointment.discount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Remise ({newAppointment.discount}%):</span>
                        <span>-{(selectedService.price * newAppointment.discount / 100).toFixed(2)} DH</span>
                      </div>
                    )}
                    <div className="flex justify-between font-medium border-t pt-1">
                      <span>Total:</span>
                      <span>{calculatedAmount.toFixed(2)} DH</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer le rendez-vous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetNewAppointment();
                  }}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Appointment Modal */}
      {selectedAppointment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Détails du rendez-vous</h2>
              <button
                onClick={() => setSelectedAppointment(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-secondary-900 mb-2">Patient</h3>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="font-medium">{selectedAppointment.patient.firstName} {selectedAppointment.patient.lastName}</p>
                    <div className="flex items-center text-sm text-gray-600 mt-1">
                      <Mail className="w-4 h-4 mr-1" />
                      {selectedAppointment?.patient?.email || ''}
                    </div>
                    {selectedAppointment.patient.phone && (
                      <div className="flex items-center text-sm text-gray-600 mt-1">
                        <Phone className="w-4 h-4 mr-1" />
                        {selectedAppointment.patient.phone}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-medium text-secondary-900 mb-2">Kinésithérapeute</h3>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="font-medium">{selectedAppointment.kine.firstName} {selectedAppointment.kine.lastName}</p>
                    <p className="text-sm text-gray-600">{selectedAppointment.kine.specialization}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="font-medium text-secondary-900 mb-2">Service</h3>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="font-medium">{selectedAppointment.service.name}</p>
                    <p className="text-sm text-gray-600">{selectedAppointment.service.duration} minutes</p>
                    <p className="text-sm text-gray-600">{selectedAppointment.service.price} DH</p>
                  </div>
                </div>

                <div>
                  <h3 className="font-medium text-secondary-900 mb-2">Rendez-vous</h3>
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <div className="flex items-center mb-2">
                      <Calendar className="w-4 h-4 mr-2 text-gray-500" />
                      <span>{new Date(selectedAppointment.date).toLocaleDateString('fr-FR')}</span>
                    </div>
                    <div className="flex items-center mb-2">
                      <Clock className="w-4 h-4 mr-2 text-gray-500" />
                      <span>{selectedAppointment.time}</span>
                    </div>
                    <div className="flex items-center">
                      {getStatusIcon(selectedAppointment.status)}
                      <span className={`ml-2 px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(selectedAppointment.status)}`}>
                        {getStatusLabel(selectedAppointment.status)}
                      </span>
                    </div>
                  </div>
                </div>

              <div>
                <h3 className="font-medium text-secondary-900 mb-2">Paiement</h3>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <div className="flex justify-between mb-1">
                    <span>Prix:</span>
                      <span>{selectedAppointment.amount} DH</span>
                    </div>
                    {selectedAppointment.discount > 0 && (
                      <div className="flex justify-between mb-1 text-green-600">
                        <span>Remise:</span>
                        <span>-{selectedAppointment.discount}%</span>
                      </div>
                    )}
                    <div className="flex justify-between font-medium border-t pt-1">
                      <span>Total:</span>
                      <span>{selectedAppointment.finalAmount} DH</span>
                    </div>
                    <div className={`text-sm mt-2 ${selectedAppointment.isPaid ? 'text-green-600' : 'text-red-600'}`}>
                      {selectedAppointment.isPaid ? '✓ Payé' : '✗ Non payé'}
                </div>
              </div>

              <div>
                <h3 className="font-medium text-secondary-900 mb-2">Notification de confirmation</h3>
                {(() => {
                  const confirmationSummary = selectedAppointment.notificationSummary?.confirmation;
                  const meta = getSummaryMeta(confirmationSummary);
                  return (
                    <div className="bg-gray-50 p-3 rounded-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <span>Statut:</span>
                        <span className={`text-sm font-medium ${meta.color}`}>{meta.label}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Dernier envoi:</span>
                        <span>{formatDateTime(confirmationSummary?.sentAt || confirmationSummary?.lastAttemptAt)}</span>
                      </div>
                      {confirmationSummary?.messageSid && (
                        <div className="text-xs text-gray-500 break-all">
                          SID: {confirmationSummary.messageSid}
                        </div>
                      )}
                      {confirmationSummary?.error && (
                        <div className="text-xs text-red-600">
                          Erreur: {confirmationSummary.error}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              <div>
                <h3 className="font-medium text-secondary-900 mb-2">Rappel WhatsApp</h3>
                {(() => {
                  const reminderSummary = selectedAppointment.notificationSummary?.reminder;
                  const meta = getSummaryMeta(reminderSummary);
                  return (
                    <div className="bg-gray-50 p-3 rounded-lg space-y-2">
                      <div className="flex items-center justify-between">
                        <span>Statut:</span>
                        <span className={`text-sm font-medium ${meta.color}`}>{meta.label}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Planifié pour:</span>
                        <span>{formatDateTime(reminderSummary?.scheduledAt)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Dernier essai:</span>
                        <span>{formatDateTime(reminderSummary?.lastAttemptAt)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span>Envoi:</span>
                        <span>{formatDateTime(reminderSummary?.sentAt)}</span>
                      </div>
                      {reminderSummary?.error && (
                        <div className="text-xs text-red-600">
                          Erreur: {reminderSummary.error}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
            </div>
          </div>
            {selectedAppointment.notifications && selectedAppointment.notifications.length > 0 && (
              <div className="mt-6">
                <h3 className="font-medium text-secondary-900 mb-2">Historique des envois WhatsApp</h3>
                <div className="bg-gray-50 rounded-lg border border-gray-200">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Statut</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Téléphone</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Erreur</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {selectedAppointment.notifications.map((log) => {
                          const meta = getSummaryMeta({ status: log.status, error: log.error });
                          return (
                            <tr key={log._id}>
                              <td className="px-4 py-2 whitespace-nowrap text-gray-700">
                                {formatDateTime(log.sentAt || log.lastAttemptAt || log.createdAt)}
                              </td>
                              <td className="px-4 py-2 whitespace-nowrap text-gray-700">
                                {NOTIFICATION_TYPE_LABELS[log.type] || log.type}
                              </td>
                              <td className={`px-4 py-2 whitespace-nowrap ${meta.color}`}>
                                {meta.label}
                              </td>
                              <td className="px-4 py-2 whitespace-nowrap text-gray-700">
                                {log.phoneNumber || '—'}
                              </td>
                              <td className="px-4 py-2 text-red-600 text-xs max-w-xs">
                                <div className="truncate" title={log.error || ''}>
                                  {log.error || '—'}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {selectedAppointment.notes && (
              <div className="mt-6">
                <h3 className="font-medium text-secondary-900 mb-2">Notes</h3>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-700">{selectedAppointment.notes}</p>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <div className="flex space-x-3">
                <button
                  onClick={() => setSelectedAppointment(null)}
                  className="bg-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
