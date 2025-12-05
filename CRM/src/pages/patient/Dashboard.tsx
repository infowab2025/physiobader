import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { 
  Calendar, 
  Clock, 
  FileText,
  CheckCircle,
  AlertCircle,
  Plus,
  Download,
  Star,
  Activity,
  Users,
  MessageSquare,
  Bell
} from 'lucide-react';
import { PatientProfilePage } from '../../components/Patient/PatientProfilePage';
import { MessagingCenter } from '../../components/Messaging/MessagingCenter';
import { PatientAppointments } from '../../components/Patient/PatientAppointments';
import { PatientProgressPage } from '../../components/Patient/PatientProgressPage';
import PatientNotificationsPage from '../../components/Patient/PatientNotificationsPage';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { PatientDocumentsPage } from './PatientDocumentsPage';
import { PatientBillingPage } from './PatientBillingPage';

interface PatientDocumentSummary {
  _id: string;
  title?: string;
  category?: string;
  fileName: string;
  filePath: string;
  uploadDate?: string;
}

interface PatientInvoiceSummary {
  _id: string;
  invoiceNumber: string;
  total: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
  appointment?: {
    service?: string;
    date?: string;
  };
}

const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  ordonnance: 'Ordonnance',
  analyse: 'Analyse',
  imagerie: 'Imagerie',
  bilan: 'Bilan',
  facture: 'Facture',
  autre: 'Autre document'
};

const getCategoryLabel = (value?: string) => DOCUMENT_CATEGORY_LABELS[value || ''] || 'Document';

const buildDownloadUrl = (baseUrl: string, path: string) => {
  if (!path) return '#';
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl.replace(/\/$/, '')}${normalized}`;
};

const PatientDashboardHome: React.FC = () => {
  const { apiClient, user } = useAuth();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<PatientDocumentSummary[]>([]);
  const [invoices, setInvoices] = useState<PatientInvoiceSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  useEffect(() => {
    if (!user?._id) return;

    const fetchDocuments = async () => {
      try {
        setLoadingDocs(true);
        const response = await apiClient.get(`documents/patient/${user._id}`);
        setDocuments(response.data || []);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de récupérer vos documents');
      } finally {
        setLoadingDocs(false);
      }
    };

    const fetchInvoices = async () => {
      try {
        const response = await apiClient.get('invoices');
        setInvoices(response.data?.invoices || []);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de récupérer vos factures');
      }
    };

    fetchDocuments();
    fetchInvoices();
  }, [apiClient, user?._id]);

  const stats = useMemo(() => ([
    {
      title: 'Prochains RDV',
      value: '3',
      description: 'Cette semaine',
      icon: Calendar,
      color: 'bg-blue-500'
    },
    {
      title: 'Séances Complétées',
      value: '12',
      description: 'Ce mois',
      icon: CheckCircle,
      color: 'bg-green-500'
    },
    {
      title: 'Documents',
      value: String(documents.length),
      description: 'Disponibles',
      icon: FileText,
      color: 'bg-purple-500'
    },
    {
      title: 'Factures',
      value: String(invoices.length),
      description: 'Historique',
      icon: Activity,
      color: 'bg-accent-500'
    }
  ]), [documents.length, invoices.length]);

  const upcomingAppointments = [
    { 
      id: 1, 
      date: '2024-01-18', 
      time: '10:00', 
      kine: 'Ahmed Benali', 
      service: 'Rééducation genou', 
      status: 'confirmed',
      room: 'Salle 1'
    },
    { 
      id: 2, 
      date: '2024-01-20', 
      time: '14:30', 
      kine: 'Sara Alami', 
      service: 'Massage thérapeutique', 
      status: 'pending',
      room: 'Salle 2'
    },
    { 
      id: 3, 
      date: '2024-01-22', 
      time: '09:00', 
      kine: 'Ahmed Benali', 
      service: 'Électrothérapie', 
      status: 'confirmed',
      room: 'Salle 1'
    },
  ];

  const recentSessions = [
    { 
      id: 1, 
      date: '2024-01-15', 
      service: 'Rééducation genou', 
      kine: 'Ahmed Benali', 
      notes: 'Bonne progression, mobilité améliorée', 
      rating: 5,
      equipment: ['Électrostimulation', 'Ultrasons']
    },
    { 
      id: 2, 
      date: '2024-01-13', 
      service: 'Massage thérapeutique', 
      kine: 'Sara Alami', 
      notes: 'Tensions réduites, douleur diminuée', 
      rating: 4,
      equipment: ['Table de massage']
    },
    { 
      id: 3, 
      date: '2024-01-10', 
      service: 'Drainage lymphatique', 
      kine: 'Karim Tazi', 
      notes: 'Œdème considérablement réduit', 
      rating: 5,
      equipment: ['Pressothérapie']
    },
  ];

  const displayedDocuments = documents.slice(0, 3);
  const displayedInvoices = invoices.slice(0, 2);
  const apiBaseUrl = apiClient.defaults.baseURL || '';

  const waitingInfo = {
    isInQueue: false,
    position: 0,
    estimatedWait: 0,
    currentKine: 'Ahmed Benali'
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Mon Espace Patient</h1>
          <p className="text-secondary-600">Suivi de mes soins et rendez-vous</p>
        </div>
        <button className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors">
          <Plus className="w-4 h-4" />
          <span>Demander RDV</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-600">{stat.title}</p>
                  <p className="text-2xl font-bold text-secondary-900 mt-1">{stat.value}</p>
                  <p className="text-sm text-secondary-500 mt-1">{stat.description}</p>
                </div>
                <div className={`${stat.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* File d'attente */}
      {waitingInfo.isInQueue && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <div className="flex items-center space-x-4">
            <Clock className="w-8 h-8 text-blue-600" />
            <div>
              <h3 className="font-semibold text-blue-900">Vous êtes en file d'attente</h3>
              <p className="text-blue-700">
                Position: {waitingInfo.position} • Temps d'attente estimé: {waitingInfo.estimatedWait} min
              </p>
              <p className="text-sm text-blue-600">
                Kinésithérapeute: {waitingInfo.currentKine}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Prochains RDV */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Prochains Rendez-vous</h2>
            <Calendar className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {upcomingAppointments.map((appointment) => (
              <div key={appointment.id} className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-medium text-secondary-900">
                      {new Date(appointment.date).toLocaleDateString('fr-FR')} à {appointment.time}
                    </p>
                    <p className="text-sm text-secondary-600">{appointment.service}</p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {appointment.status === 'confirmed' ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <Clock className="w-5 h-5 text-yellow-500" />
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm text-secondary-500">
                  <span>Avec {appointment.kine}</span>
                  <span>{appointment.room}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dernières séances */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Dernières Séances</h2>
            <Activity className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {recentSessions.map((session) => (
              <div key={session.id} className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-secondary-900">
                    {new Date(session.date).toLocaleDateString('fr-FR')}
                  </p>
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < session.rating ? 'text-yellow-400 fill-current' : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-secondary-600 mb-1">{session.service}</p>
                <p className="text-xs text-secondary-500 mb-2">
                  {session.notes} - {session.kine}
                </p>
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-secondary-400">Matériel:</span>
                  <span className="text-xs text-secondary-500">
                    {session.equipment.join(', ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Documents et Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Documents */}
        <div className="lg:col-span-2 bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Mes Documents</h2>
            <FileText className="w-5 h-5 text-secondary-500" />
          </div>
          {loadingDocs ? (
            <p className="text-secondary-500 text-sm">Chargement de vos documents...</p>
          ) : displayedDocuments.length === 0 ? (
            <p className="text-secondary-500 text-sm">Aucun document disponible pour le moment.</p>
          ) : (
            <div className="space-y-3">
              {displayedDocuments.map((document) => (
                <div key={document._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <FileText className="w-5 h-5 text-gray-400" />
                    <div>
                      <p className="font-medium text-secondary-900">{document.title || document.fileName}</p>
                      <p className="text-sm text-secondary-500">
                        {getCategoryLabel(document.category)} • {document.uploadDate ? new Date(document.uploadDate).toLocaleDateString('fr-FR') : ''}
                      </p>
                    </div>
                  </div>
                  <a
                    href={buildDownloadUrl(apiBaseUrl, document.filePath)}
                    target="_blank"
                    rel="noopener"
                    className="text-blue-600 hover:text-blue-800"
                    title="Télécharger"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions rapides */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-secondary-900 mb-4">Actions Rapides</h2>
          <div className="space-y-3">
            <button className="w-full flex items-center space-x-3 p-3 text-left bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors group">
              <Plus className="w-5 h-5 text-primary-500 group-hover:scale-110 transition-transform" />
              <span className="text-primary-700 font-medium">Demander RDV</span>
            </button>
            
            <button className="w-full flex items-center space-x-3 p-3 text-left bg-green-50 hover:bg-green-100 rounded-lg transition-colors group">
              <MessageSquare className="w-5 h-5 text-green-500 group-hover:scale-110 transition-transform" />
              <span className="text-green-700 font-medium">Contacter Kiné</span>
            </button>
            
            <button
              onClick={() => navigate('/patient/billing')}
              className="w-full flex items-center space-x-3 p-3 text-left bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors group"
            >
              <Download className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
              <span className="text-purple-700 font-medium">Mes Factures</span>
            </button>

            <button className="w-full flex items-center space-x-3 p-3 text-left bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors group">
              <Clock className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
              <span className="text-blue-700 font-medium">File d'Attente</span>
            </button>
          </div>

          {displayedInvoices.length > 0 && (
            <div className="mt-6 border-t border-gray-100 pt-4">
              <p className="text-sm font-semibold text-secondary-700 mb-2">Dernières factures</p>
              <div className="space-y-2">
                {displayedInvoices.map((invoice) => (
                  <div key={invoice._id} className="flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium text-secondary-900">{invoice.invoiceNumber}</p>
                      <p className="text-xs text-secondary-500">{invoice.appointment?.service || 'Séance'} • {new Date(invoice.createdAt).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <p className="text-secondary-900 font-semibold">{invoice.total.toFixed(2)}€</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PatientDashboard: React.FC = () => {
  return (
    <Routes>
      <Route index element={<PatientDashboardHome />} />
      <Route path="profile" element={<PatientProfilePage />} />
      <Route path="appointments" element={<PatientAppointments />} />
      <Route path="progress" element={<PatientProgressPage />} />
      <Route path="documents" element={<PatientDocumentsPage />} />
      <Route path="billing" element={<PatientBillingPage />} />
      <Route path="queue" element={<div>File d'attente</div>} />
      <Route path="messages" element={<MessagingCenter context="patient" />} />
      <Route path="notifications" element={<PatientNotificationsPage />} />
      <Route path="settings" element={<div>Paramètres</div>} />
    </Routes>
  );
};
