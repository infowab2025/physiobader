import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { 
  Users, 
  Calendar, 
  TrendingUp, 
  DollarSign,
  UserCheck,
  Clock,
  AlertCircle,
  CheckCircle,
  Package,
  BarChart3,
  CreditCard,
  FileText,
  Home,
  Bell,
  Globe,
  Wrench,
  MessageSquare,
  Shield,
  Stethoscope
} from 'lucide-react';

// Import components (to be created)
import { UserGuide } from '../../components/Admin/UserGuide';
import { PatientManagement } from '../../components/Admin/PatientManagement';
import { KineManagement } from '../../components/Admin/KineManagement';
import { DoctorManagement } from '../../components/Admin/DoctorManagement';
import { EquipmentManagement } from '../../components/Admin/EquipmentManagement';
import { AppointmentCalendar } from '../../components/Calendar/AppointmentCalendar';
import { OrdonnanceRequests } from '../../components/Admin/OrdonnanceRequests';
import { PaymentSystem } from '../../components/Billing/PaymentSystem';
import { KineTracking } from '../../components/Admin/KineTracking';
import { NotificationCenter } from '../../components/Notifications/NotificationCenter';
import { WhatsAppNotifications } from '../../components/Admin/WhatsAppNotifications';
import { SiteContentManager } from '../../components/Admin/SiteContentManager';
import { ServiceManagement } from '../../components/Admin/ServiceManagement';
import { RoomManagement } from '../../components/Admin/RoomManagement';
import { useAuth } from '../../contexts/AuthContext';
import { BilanManagement } from '../../components/Bilans/BilanManagement';

interface DashboardStats {
  totalPatients: number;
  activeKines: number;
  totalDoctors: number;
  monthlyRevenue: number;
  todayAppointments: number;
  recentActivities: Array<{
    id: string;
    patient: string;
    kine: string;
    service?: string;
    status: string;
    createdAt: string;
  }>;
  alerts: Array<{
    id: string;
    item: string;
    quantity: number;
    status: string;
  }>;
}

const offlineDashboardData: DashboardStats = {
  totalPatients: 128,
  activeKines: 6,
  totalDoctors: 9,
  monthlyRevenue: 48250,
  todayAppointments: 18,
  recentActivities: [
    {
      id: 'offline-activity-1',
      patient: 'Sophie Laurent',
      kine: 'Ahmed Benali',
      service: 'Rééducation genou',
      status: 'completed',
      createdAt: new Date().toISOString()
    },
    {
      id: 'offline-activity-2',
      patient: 'Paul Leroy',
      kine: 'Sara Alami',
      service: 'Drainage lymphatique',
      status: 'scheduled',
      createdAt: new Date().toISOString()
    }
  ],
  alerts: [
    { id: 'offline-alert-1', item: 'Gel conducteur', quantity: 2, status: 'critical' },
    { id: 'offline-alert-2', item: 'Électrodes', quantity: 6, status: 'warning' }
  ]
};

const AdminDashboardHome: React.FC = () => {
  const { apiClient, isOfflineMode } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        if (isOfflineMode) {
          setStats(offlineDashboardData);
          setError(null);
          return;
        }

        const response = await apiClient.get('/admin/dashboard');
        setStats(response.data);
      } catch (err: any) {
        if (isOfflineMode) {
          setStats(offlineDashboardData);
          setError(null);
        } else {
          setError(err.response?.data?.message || 'Impossible de charger les statistiques');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [apiClient, isOfflineMode]);

  const statCards = useMemo(() => {
    if (!stats) return [];
    return [
      {
        title: 'Patients total',
        value: stats.totalPatients.toString(),
        icon: Users,
        color: 'bg-blue-500',
        subtitle: 'Patients enregistrés'
      },
      {
        title: 'Kinés actifs',
        value: stats.activeKines.toString(),
        icon: UserCheck,
        color: 'bg-green-500',
        subtitle: 'Kinés opérationnels'
      },
      {
        title: 'Médecins',
        value: stats.totalDoctors.toString(),
        icon: Stethoscope,
        color: 'bg-purple-500',
        subtitle: 'Médecins partenaires'
      },
      {
        title: 'Revenus mensuels',
        value: `${stats.monthlyRevenue.toLocaleString('fr-FR')} €`,
        icon: DollarSign,
        color: 'bg-accent-500',
        subtitle: 'Paiements depuis le 1er'
      }
    ];
  }, [stats]);

  const activities = stats?.recentActivities || [];
  const alerts = stats?.alerts || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Dashboard Administrateur</h1>
          <p className="text-secondary-600">Centre PhysioBader - Gestion complète du CRM</p>
        </div>
        <div className="text-sm text-secondary-500">
          Dernière mise à jour: {new Date().toLocaleDateString('fr-FR')}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {loading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-lg p-6 border border-gray-200 animate-pulse h-32" />
            ))
          : statCards.map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.title} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-secondary-600">{stat.title}</p>
                      <p className="text-2xl font-bold text-secondary-900 mt-1">{stat.value}</p>
                      <p className="text-xs text-secondary-500 mt-1">{stat.subtitle}</p>
                    </div>
                    <div className={`${stat.color} p-3 rounded-lg`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                </div>
              );
            })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activités récentes */}
        <div className="lg:col-span-2 bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Activités Récentes</h2>
            <Clock className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="p-4 bg-gray-50 rounded-lg animate-pulse" />
            ) : activities.length === 0 ? (
              <div className="text-sm text-secondary-500">Aucune activité récente</div>
            ) : (
              activities.map((activity) => (
                <div key={activity.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className="flex-1">
                    <p className="text-sm text-secondary-900">
                      {activity.patient} • {activity.kine}
                    </p>
                    <p className="text-xs text-secondary-500">
                      {activity.service || 'Consultation'} — {new Date(activity.createdAt).toLocaleString('fr-FR')}
                    </p>
                  </div>
                  <div className="flex items-center">
                    {activity.status === 'completed' && <CheckCircle className="w-4 h-4 text-green-500" />}
                    {activity.status === 'scheduled' && <Calendar className="w-4 h-4 text-blue-500" />}
                    {activity.status === 'cancelled' && <AlertCircle className="w-4 h-4 text-red-500" />}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Alertes */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Alertes</h2>
            <Bell className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {loading ? (
              <div className="p-4 bg-gray-50 rounded-lg animate-pulse" />
            ) : alerts.length === 0 ? (
              <div className="text-sm text-secondary-500">Aucune alerte critique</div>
            ) : (
              alerts.map((alert) => (
                <div key={alert.id} className="p-3 rounded-lg border-l-4 bg-yellow-50 border-yellow-400">
                  <p className="text-sm text-secondary-900">Stock faible: {alert.item}</p>
                  <p className="text-xs text-secondary-500 mt-1">
                    Quantité restante: {alert.quantity}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Actions Rapides</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button className="flex items-center justify-center space-x-2 p-4 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors group">
            <Users className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
            <span className="text-blue-700 font-medium">Nouveau Patient</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-green-50 hover:bg-green-100 rounded-lg transition-colors group">
            <UserCheck className="w-5 h-5 text-green-500 group-hover:scale-110 transition-transform" />
            <span className="text-green-700 font-medium">Assigner Kiné</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors group">
            <Wrench className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
            <span className="text-purple-700 font-medium">Gérer Matériel</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-accent-50 hover:bg-accent-100 rounded-lg transition-colors group">
            <BarChart3 className="w-5 h-5 text-accent-500 group-hover:scale-110 transition-transform" />
            <span className="text-accent-700 font-medium">Voir Rapports</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  return (
    <Routes>
      <Route index element={<AdminDashboardHome />} />
      <Route path="guide" element={<UserGuide />} />
      <Route path="patients" element={<PatientManagement />} />
      <Route path="kines" element={<KineManagement />} />
      <Route path="doctors" element={<DoctorManagement />} />
      <Route path="equipment" element={<EquipmentManagement />} />
      <Route path="planning" element={<AppointmentCalendar />} />
      <Route path="consultations" element={<BilanManagement context="admin" />} />
      <Route path="ordonnance-requests" element={<OrdonnanceRequests />} />
      <Route path="billing" element={<PaymentSystem />} />
      <Route path="kine-tracking" element={<KineTracking />} />
      <Route path="notifications" element={<NotificationCenter />} />
      <Route path="whatsapp-notifications" element={<WhatsAppNotifications />} />
      <Route path="site-content" element={<SiteContentManager />} />
      <Route path="services" element={<ServiceManagement />} />
      <Route path="rooms" element={<RoomManagement />} />
      <Route path="settings" element={<div>Paramètres</div>} />
    </Routes>
  );
};
