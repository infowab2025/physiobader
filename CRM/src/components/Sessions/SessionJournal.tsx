import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileText, 
  Calendar, 
  User, 
  Clock,
  DollarSign,
  Download,
  Filter,
  Star,
  CheckCircle,
  XCircle,
  AlertCircle,
  Plus
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

import { useAppointment } from '../../contexts/AppointmentContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { SortableTh } from '../Common/TableControls';
import { csvFilename, downloadCsv } from '../../utils/csv';
import { SortState, sortRows, toggleSort } from '../../utils/table';

interface SessionEntry {
  _id: string;
  appointment: {
    _id: string;
    date: string;
    time: string;
    amount: number;
    finalAmount: number;
    isPaid: boolean;
    paymentMethod: string;
  };
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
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
  };
  date: string;
  startTime: string;
  endTime?: string;
  attendance: 'present' | 'absent' | 'late';
  notes?: string;
  treatmentNotes?: string;
  patientSatisfaction?: number;
  kineCommission: number;
  createdAt: string;
}

interface NewAppointmentData {
  patient: string;
  kine: string;
  service: string;
  date: string;
  time: string;
}

export const SessionJournal: React.FC = () => {
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAppointment, setNewAppointment] = useState<NewAppointmentData>({
    patient: '',
    kine: '',
    service: '',
    date: '',
    time: ''
  });
  
  const [filters, setFilters] = useState({
    search: '',
    attendance: '',
    startDate: '',
    endDate: '',
    kineId: '',
    patientId: ''
  });

  const [viewFilters, setViewFilters] = useState({
    search: '',
    status: 'completed',
    date: ''
  });

  const [sessionSort, setSessionSort] = useState<SortState>({ key: 'date', direction: 'desc' });

  const [kines, setKines] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);

  const { triggerRefetch } = useAppointment();

  useEffect(() => {
    fetchSessions();
    fetchKines();
    fetchPatients();
    fetchServices();
  }, [currentPage, filters]);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: '20'
      });
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await apiClient.get(`sessions?${params}`);
      setSessions(response.data.sessions || []);
      setTotalPages(response.data.totalPages || 1);
    } catch (error) {
      toast.error('Erreur lors du chargement des séances');
    } finally {
      setLoading(false);
    }
  };

  const visibleSessions = useMemo(() => {
    return sessions.filter((session) => {
      const appointmentStatus = session.appointment?.status || 'scheduled';
      const sessionDate = session.date ? new Date(session.date).toISOString().split('T')[0] : '';

      const matchesStatus = viewFilters.status === 'all'
        ? true
        : appointmentStatus === viewFilters.status;

      const matchesDate = viewFilters.date
        ? sessionDate === viewFilters.date
        : true;

      const matchesSearch = viewFilters.search
        ? (`${session.patient.firstName} ${session.patient.lastName}`.toLowerCase().includes(viewFilters.search.toLowerCase()) ||
           `${session.kine.firstName} ${session.kine.lastName}`.toLowerCase().includes(viewFilters.search.toLowerCase()))
        : true;

      return matchesStatus && matchesDate && matchesSearch;
    });
  }, [sessions, viewFilters]);

  const sortedSessions = useMemo(() => {
    const attendanceLabels: Record<string, string> = {
      present: 'Présent',
      absent: 'Absent',
      late: 'En retard'
    };
    return sortRows(visibleSessions, sessionSort, {
      date: (session: SessionEntry) => `${session.date} ${session.startTime}`,
      patient: (session: SessionEntry) =>
        `${session.patient.firstName} ${session.patient.lastName}`,
      kine: (session: SessionEntry) => `${session.kine.firstName} ${session.kine.lastName}`,
      service: (session: SessionEntry) => session.service.name,
      attendance: (session: SessionEntry) =>
        attendanceLabels[session.attendance] || session.attendance,
      payment: (session: SessionEntry) => session.appointment.finalAmount,
      satisfaction: (session: SessionEntry) => session.patientSatisfaction || 0,
      notes: (session: SessionEntry) => session.notes || ''
    });
  }, [visibleSessions, sessionSort]);

  const handleSessionSort = (key: string) => {
    setSessionSort((current) => toggleSort(current, key));
  };

  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!viewFilters.search.trim()) return [];
    return visibleSessions.slice(0, 8).map((session) => ({
      id: session._id,
      label: `${session.patient.firstName} ${session.patient.lastName}`.trim(),
      description: session.service.name,
      meta: new Date(session.date).toLocaleDateString('fr-FR')
    }));
  }, [visibleSessions, viewFilters.search]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setViewFilters((prev) => ({ ...prev, search: suggestion.label }));
    focusSearchTarget(suggestion.id);
  };

  const fetchKines = async () => {
    try {
      const response = await apiClient.get('users/role/kines');
      setKines(response.data);
    } catch (error) {
      console.error('Erreur lors du chargement des kinés');
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await apiClient.get('users?role=patient&limit=100');
      setPatients(response.data.users || []);
    } catch (error) {
      console.error('Erreur lors du chargement des patients');
    }
  };

  const fetchServices = async () => {
    try {
      const response = await apiClient.get('services');
      setServices(response.data);
    } catch (error) {
      console.error('Erreur lors du chargement des services');
    }
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('appointments', newAppointment);
      toast.success('Rendez-vous créé avec succès');
      setShowCreateModal(false);
      setNewAppointment({
        patient: '',
        kine: '',
        service: '',
        date: '',
        time: ''
      });
      fetchSessions();
      triggerRefetch();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création du rendez-vous');
    }
  };

  const exportJournal = () => {
    downloadCsv<SessionEntry>(csvFilename('journal-seances'), [
      {
        header: 'Date',
        accessor: (session) => new Date(session.date).toLocaleDateString('fr-FR')
      },
      { header: 'Heure début', accessor: (session) => session.startTime },
      { header: 'Heure fin', accessor: (session) => session.endTime || '' },
      {
        header: 'Patient',
        accessor: (session) => `${session.patient.firstName} ${session.patient.lastName}`
      },
      {
        header: 'Kinésithérapeute',
        accessor: (session) => `${session.kine.firstName} ${session.kine.lastName}`
      },
      { header: 'Service', accessor: (session) => session.service.name },
      { header: 'Présence', accessor: (session) => getAttendanceLabel(session.attendance) },
      { header: 'Prix', accessor: (session) => session.service.price },
      { header: 'Montant final', accessor: (session) => session.appointment.finalAmount },
      { header: 'Payé', accessor: (session) => (session.appointment.isPaid ? 'Oui' : 'Non') },
      { header: 'Méthode paiement', accessor: (session) => session.appointment.paymentMethod || '' },
      { header: 'Commission kiné', accessor: (session) => session.kineCommission },
      { header: 'Satisfaction', accessor: (session) => session.patientSatisfaction || '' },
      { header: 'Notes traitement', accessor: (session) => session.treatmentNotes || '' },
      { header: 'Notes générales', accessor: (session) => session.notes || '' }
    ], sortedSessions);
  };

  const getAttendanceLabel = (attendance: string) => {
    const labels = {
      present: 'Présent',
      absent: 'Absent',
      late: 'En retard'
    };
    return labels[attendance as keyof typeof labels] || attendance;
  };

  const getAttendanceColor = (attendance: string) => {
    const colors = {
      present: 'bg-green-100 text-green-800',
      absent: 'bg-red-100 text-red-800',
      late: 'bg-yellow-100 text-yellow-800'
    };
    return colors[attendance as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const getAttendanceIcon = (attendance: string) => {
    switch (attendance) {
      case 'present':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'absent':
        return <XCircle className="w-4 h-4 text-red-500" />;
      case 'late':
        return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      default:
        return null;
    }
  };

  const renderStars = (rating?: number) => {
    if (!rating) return <span className="text-gray-400">N/A</span>;
    
    return (
      <div className="flex items-center">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            className={`w-4 h-4 ${
              i < rating ? 'text-yellow-400 fill-current' : 'text-gray-300'
            }`}
          />
        ))}
        <span className="ml-1 text-sm text-gray-600">({rating}/5)</span>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Journal des Séances</h1>
        <div className="flex space-x-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle Séance</span>
          </button>
          <button
            onClick={exportJournal}
            className="flex items-center space-x-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-secondary-500">Recherche patient / kiné</label>
            <div className="mt-1">
              <SearchInput
                value={viewFilters.search}
                onChange={(value) => setViewFilters({ ...viewFilters, search: value })}
                suggestions={searchSuggestions}
                onSelect={handleSelectSuggestion}
                placeholder="Nom ou prénom"
                ariaLabel="Rechercher une séance"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-secondary-500">Date</label>
            <input
              type="date"
              value={viewFilters.date}
              onChange={(e) => setViewFilters({ ...viewFilters, date: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-secondary-500">Statut du rendez-vous</label>
            <select
              value={viewFilters.status}
              onChange={(e) => setViewFilters({ ...viewFilters, status: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="completed">Terminé</option>
              <option value="scheduled">Planifié</option>
              <option value="cancelled">Annulé</option>
              <option value="no_show">Absent</option>
              <option value="all">Tous les statuts</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <select
            value={filters.attendance}
            onChange={(e) => setFilters({ ...filters, attendance: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Toutes les présences</option>
            <option value="present">Présent</option>
            <option value="absent">Absent</option>
            <option value="late">En retard</option>
          </select>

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

          <select
            value={filters.patientId}
            onChange={(e) => setFilters({ ...filters, patientId: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Tous les patients</option>
            {patients.map(patient => (
              <option key={patient._id} value={patient._id}>
                {patient.firstName} {patient.lastName}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />

          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          />

          <div className="flex items-center">
            <button
              onClick={() => setViewFilters({ search: '', status: 'completed', date: '' })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-secondary-600 hover:border-secondary-300"
            >
              Réinitialiser filtres
            </button>
          </div>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <SortableTh label="Date & Heure" sortKey="date" active={sessionSort.key === 'date'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Patient" sortKey="patient" active={sessionSort.key === 'patient'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Kinésithérapeute" sortKey="kine" active={sessionSort.key === 'kine'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Service" sortKey="service" active={sessionSort.key === 'service'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Présence" sortKey="attendance" active={sessionSort.key === 'attendance'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Paiement" sortKey="payment" active={sessionSort.key === 'payment'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Satisfaction" sortKey="satisfaction" active={sessionSort.key === 'satisfaction'} direction={sessionSort.direction} onSort={handleSessionSort} />
                <SortableTh label="Notes" sortKey="notes" active={sessionSort.key === 'notes'} direction={sessionSort.direction} onSort={handleSessionSort} />
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : sortedSessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-gray-500">
                    {sessions.length === 0 ? 'Aucune séance trouvée' : 'Aucune séance ne correspond à votre recherche'}
                  </td>
                </tr>
              ) : (
                sortedSessions.map((session) => (
                  <tr key={session._id} data-search-id={session._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                        <div>
                          <div className="text-sm font-medium text-secondary-900">
                            {new Date(session.date).toLocaleDateString('fr-FR')}
                          </div>
                          <div className="text-xs text-gray-500">
                            {session.startTime} - {session.endTime || 'En cours'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="w-4 h-4 text-gray-400 mr-2" />
                        <div>
                          <div className="text-sm font-medium text-secondary-900">
                            {session.patient.firstName} {session.patient.lastName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {session?.patient?.email || ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">
                        {session.kine.firstName} {session.kine.lastName}
                      </div>
                      <div className="text-xs text-gray-500">
                        {session.kine.specialization}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">
                        {session.service.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {session.service.category}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        {getAttendanceIcon(session.attendance)}
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getAttendanceColor(session.attendance)}`}>
                          {getAttendanceLabel(session.attendance)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">
                        {session.appointment.finalAmount.toFixed(2)}€
                      </div>
                      <div className="flex items-center text-xs">
                        <span className={`inline-flex px-2 py-1 rounded-full ${
                          session.appointment.isPaid 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {session.appointment.isPaid ? 'Payé' : 'Non payé'}
                        </span>
                      </div>
                      {session.appointment.paymentMethod && (
                        <div className="text-xs text-gray-500 mt-1">
                          {session.appointment.paymentMethod}
                        </div>
                      )}
                      <div className="text-xs text-accent-600 mt-1">
                        Commission: {session.kineCommission.toFixed(2)}€
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {renderStars(session.patientSatisfaction)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="max-w-xs">
                        {session.treatmentNotes && (
                          <div className="text-xs text-secondary-900 mb-1">
                            <strong>Traitement:</strong> {session.treatmentNotes}
                          </div>
                        )}
                        {session.notes && (
                          <div className="text-xs text-gray-500">
                            <strong>Notes:</strong> {session.notes}
                          </div>
                        )}
                      </div>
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
          <div className="bg-white rounded-lg p-6 w-full max-w-lg">
            <h2 className="text-lg font-semibold mb-4">Nouvelle Séance</h2>
            <form onSubmit={handleCreateAppointment} className="space-y-4">
              <select
                value={newAppointment.patient}
                onChange={(e) => setNewAppointment({ ...newAppointment, patient: e.target.value })}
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

              <select
                value={newAppointment.kine}
                onChange={(e) => setNewAppointment({ ...newAppointment, kine: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              >
                <option value="">Sélectionner un kiné</option>
                {kines.map(kine => (
                  <option key={kine._id} value={kine._id}>
                    {kine.firstName} {kine.lastName}
                  </option>
                ))}
              </select>

              <select
                value={newAppointment.service}
                onChange={(e) => setNewAppointment({ ...newAppointment, service: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              >
                <option value="">Sélectionner un service</option>
                {services.map(service => (
                  <option key={service._id} value={service._id}>
                    {service.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={newAppointment.date}
                onChange={(e) => setNewAppointment({ ...newAppointment, date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />

              <input
                type="time"
                value={newAppointment.time}
                onChange={(e) => setNewAppointment({ ...newAppointment, time: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />

              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer Rendez-vous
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

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <FileText className="w-8 h-8 text-primary-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Total Séances</p>
              <p className="text-2xl font-bold text-secondary-900">{visibleSessions.length}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <DollarSign className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Revenus Total</p>
              <p className="text-2xl font-bold text-secondary-900">
                {visibleSessions.reduce((sum, s) => sum + s.appointment.finalAmount, 0).toFixed(2)}€
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <CheckCircle className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Taux de Présence</p>
              <p className="text-2xl font-bold text-secondary-900">
                {visibleSessions.length > 0 
                  ? ((visibleSessions.filter(s => s.attendance === 'present').length / visibleSessions.length) * 100).toFixed(1)
                  : 0}%
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Star className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Satisfaction Moyenne</p>
              <p className="text-2xl font-bold text-secondary-900">
                {visibleSessions.filter(s => s.patientSatisfaction).length > 0
                  ? (visibleSessions.reduce((sum, s) => sum + (s.patientSatisfaction || 0), 0) / 
                     visibleSessions.filter(s => s.patientSatisfaction).length).toFixed(1)
                  : 'N/A'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
