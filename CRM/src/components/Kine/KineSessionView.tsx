import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  Calendar as CalendarIcon,
  DollarSign,
  User,
  Clock,
  Info,
  FileText,
  Download
} from 'lucide-react';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';

interface Appointment {
  _id: string;
  date: string;
  time: string;
  service: {
    name: string;
  };
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  kine: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  amount: number;
  discount: number;
  finalAmount: number;
}

interface Payment {
  _id: string;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
  receiptNumber: string;
}

interface PatientDocument {
  _id: string;
  title?: string;
  category?: string;
  description?: string;
  fileName: string;
  filePath: string;
  uploadDate?: string;
}

const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  ordonnance: 'Ordonnance',
  analyse: 'Analyse / Test',
  imagerie: 'Imagerie',
  bilan: 'Bilan',
  facture: 'Facture',
  autre: 'Autre'
};

const getCategoryLabel = (value?: string) => {
  if (!value) return 'Document';
  return DOCUMENT_CATEGORY_LABELS[value] || 'Document';
};

const buildDownloadUrl = (baseUrl: string, path: string) => {
  if (!path) return '#';
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedBase = baseUrl.replace(/\/$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
};

export const KineSessionView: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [completedAppointments, setCompletedAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    date: '',
    status: 'completed'
  });
  const [documentsModal, setDocumentsModal] = useState({
    isOpen: false,
    patientId: '',
    patientName: ''
  });
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [patientDocuments, setPatientDocuments] = useState<PatientDocument[]>([]);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const apiBaseUrl = apiClient.defaults.baseURL || '';

  useEffect(() => {
    if (user?._id) {
      fetchCompletedAppointments();
    }
  }, [user?._id, filters.date, filters.status]);

  const fetchCompletedAppointments = async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {
        kine: user?._id || '',
        limit: '1000'
      };

      if (filters.status && filters.status !== 'all') {
        params.status = filters.status;
      }

      if (filters.date) {
        params.startDate = filters.date;
        params.endDate = filters.date;
      }

      const response = await apiClient.get('appointments', { params });
      const appointmentsData = response.data.appointments || [];

      // For each completed appointment, fetch its payments
      const appointmentsWithPayments = await Promise.all(appointmentsData.map(async (appt: Appointment) => {
        try {
          const paymentsResponse = await apiClient.get(`payments/patient/${appt.patient._id}`);
          return { ...appt, payments: paymentsResponse.data };
        } catch (paymentError) {
          console.error(`Error fetching payments for patient ${appt.patient._id}:`, paymentError);
          return { ...appt, payments: [] };
        }
      }));

      setCompletedAppointments(appointmentsWithPayments);
    } catch (error) {
      console.error('Error fetching completed appointments:', error);
      toast.error('Erreur lors du chargement des séances terminées');
    } finally {
      setLoading(false);
    }
  };

  const fetchPatientDocuments = async (patientId: string) => {
    try {
      setDocumentsLoading(true);
      setDocumentsError(null);
      const response = await apiClient.get(`documents/patient/${patientId}`);
      setPatientDocuments(Array.isArray(response.data) ? response.data : []);
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Impossible de charger les documents du patient';
      setDocumentsError(message);
      toast.error(message);
    } finally {
      setDocumentsLoading(false);
    }
  };

  const openDocumentsModal = (patient: Appointment['patient']) => {
    if (!patient?._id) return;
    const patientName = `${patient.firstName || ''} ${patient.lastName || ''}`.trim() || 'Patient';
    setDocumentsModal({ isOpen: true, patientId: patient._id, patientName });
    setPatientDocuments([]);
    fetchPatientDocuments(patient._id);
  };

  const closeDocumentsModal = () => {
    setDocumentsModal({ isOpen: false, patientId: '', patientName: '' });
    setPatientDocuments([]);
    setDocumentsError(null);
  };

  const filteredAppointments = useMemo(() => {
    return completedAppointments.filter((appt) => {
      const matchesSearch = filters.search
        ? (`${appt.patient.firstName} ${appt.patient.lastName}`.toLowerCase().includes(filters.search.toLowerCase()) ||
           appt.service.name.toLowerCase().includes(filters.search.toLowerCase()))
        : true;
      return matchesSearch;
    });
  }, [completedAppointments, filters.search]);

  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!filters.search.trim()) return [];
    return filteredAppointments.slice(0, 8).map((appt) => ({
      id: appt._id,
      label: `${appt.patient.firstName} ${appt.patient.lastName}`.trim(),
      description: appt.service.name,
      meta: new Date(`${appt.date}T${appt.time}`).toLocaleDateString('fr-FR')
    }));
  }, [filteredAppointments, filters.search]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setFilters((prev) => ({ ...prev, search: suggestion.label }));
    focusSearchTarget(suggestion.id);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-secondary-900">Mes Séances</h1>
        <p className="text-sm text-secondary-600">Filtrez vos rendez-vous par date, patient ou statut.</p>
      </div>

      <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-secondary-500">Recherche</label>
            <div className="mt-1">
              <SearchInput
                value={filters.search}
                onChange={(value) => setFilters(prev => ({ ...prev, search: value }))}
                suggestions={searchSuggestions}
                onSelect={handleSelectSuggestion}
                placeholder="Patient, service..."
                ariaLabel="Rechercher une séance"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-secondary-500">Date</label>
            <input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-secondary-500">Statut</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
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
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-500">Chargement des séances...</div>
      ) : filteredAppointments.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          {completedAppointments.length === 0
            ? 'Aucune séance terminée trouvée.'
            : 'Aucune séance ne correspond à votre recherche.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAppointments.map((appt) => (
            <div key={appt._id} data-search-id={appt._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-secondary-900">
                  <User className="inline-block w-5 h-5 mr-2 text-primary-600" />
                  {appt.patient.firstName} {appt.patient.lastName}
                </h2>
                <span className="px-3 py-1 text-sm font-medium bg-green-100 text-green-800 rounded-full">
                  Terminé
                </span>
              </div>
              
              <div className="space-y-2 text-sm text-secondary-600 mb-4">
                <div className="flex items-center space-x-2">
                  <CalendarIcon className="w-4 h-4" />
                  <span>{new Date(appt.date).toLocaleDateString('fr-FR')} à {appt.time}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4" />
                  <span>Service: {appt.service.name}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <DollarSign className="w-4 h-4" />
                  <span>Montant: {appt.finalAmount}€</span>
                </div>
              </div>

              <h3 className="font-semibold text-secondary-800 mb-2">Paiements Associés:</h3>
              {appt.payments && appt.payments.length > 0 ? (
                <div className="space-y-2">
                  {appt.payments.map((payment: Payment) => (
                    <div key={payment._id} className="flex items-center justify-between text-xs bg-gray-50 p-2 rounded-lg">
                      <div className="flex items-center space-x-1">
                        <DollarSign className="w-3 h-3 text-green-600" />
                        <span>{payment.amount}€ ({payment.method})</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        payment.status === 'completed' ? 'bg-green-100 text-green-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {payment.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">Aucun paiement enregistré pour cette séance.</p>
              )}

              <button
                type="button"
                onClick={() => openDocumentsModal(appt.patient)}
                className="mt-4 inline-flex items-center justify-center w-full px-3 py-2 text-sm font-medium text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-lg border border-primary-100"
              >
                <FileText className="w-4 h-4 mr-2" /> Voir les documents du patient
              </button>
            </div>
          ))}
        </div>
      )}

      {documentsModal.isOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl shadow-xl border border-gray-200 max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-semibold text-secondary-900">Documents de {documentsModal.patientName}</h2>
                <p className="text-sm text-secondary-500">Accédez aux fichiers partagés par l'équipe administrative</p>
              </div>
              <button
                type="button"
                onClick={closeDocumentsModal}
                className="text-secondary-500 hover:text-secondary-900"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {documentsLoading ? (
                <p className="text-center text-secondary-500">Chargement des documents...</p>
              ) : documentsError ? (
                <p className="text-center text-red-500">{documentsError}</p>
              ) : patientDocuments.length === 0 ? (
                <p className="text-center text-secondary-500">Aucun document disponible pour ce patient.</p>
              ) : (
                patientDocuments.map((document) => (
                  <div
                    key={document._id}
                    className="border border-gray-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-secondary-900">{document.title || document.fileName}</p>
                      <p className="text-sm text-secondary-500">
                        {getCategoryLabel(document.category)} •{' '}
                        {document.uploadDate ? new Date(document.uploadDate).toLocaleDateString('fr-FR') : 'Date inconnue'}
                      </p>
                      {document.description && (
                        <p className="mt-1 text-xs text-secondary-500 flex items-start gap-1">
                          <Info className="w-3 h-3 text-secondary-400 mt-0.5" />
                          <span>{document.description}</span>
                        </p>
                      )}
                    </div>
                    <a
                      href={buildDownloadUrl(apiBaseUrl, document.filePath)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-3 py-2 text-sm font-medium text-secondary-700 border border-gray-200 rounded-lg hover:bg-gray-50"
                    >
                      <Download className="w-4 h-4 mr-2" /> Télécharger
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
