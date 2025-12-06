import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Users,
  Clock,
  CheckCircle,
  FileText,
  Award,
  Plus,
  Package
} from 'lucide-react';

import { NotificationCenter } from '../../components/Notifications/NotificationCenter';
import { KinePatientList } from '../../components/Kine/KinePatientList';
import { KinePlanning } from '../../components/Kine/KinePlanning';
import { KineSessionView } from '../../components/Kine/KineSessionView';
import { KineEquipment } from '../../components/Kine/KineEquipment';
import { BilanManagement } from '../../components/Bilans/BilanManagement';
import { KineUnavailability } from '../../components/Kine/KineUnavailability';
import { MessagingCenter } from '../../components/Messaging/MessagingCenter';
import { KineProfile } from '../../components/Kine/KineProfile';
import { KineProgressPage } from '../../components/Kine/KineProgressPage';
import { OrdonnanceRequests } from '../../components/Admin/OrdonnanceRequests';
import { useAuth } from '../../contexts/AuthContext';

type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

interface DashboardStatsResponse {
  assignedPatients?: number;
  totalSessions?: number;
  completedSessions?: number;
  totalCommissions?: number;
  todayAppointments?: number;
  attendanceRate?: number;
}

interface AppointmentListItem {
  id: string;
  patientName: string;
  time: string;
  serviceName: string;
  status: AppointmentStatus;
  equipment: string;
}

interface EquipmentItem {
  _id: string;
  name: string;
  quantity: number;
  status: 'disponible' | 'en utilisation' | 'en maintenance';
}

interface EquipmentAlert {
  name: string;
  quantity: number;
  status: 'low' | 'critical';
}

const equipmentAlertStyles: Record<EquipmentAlert['status'], { wrapper: string; text: string; label: string }> = {
  low: {
    wrapper: 'bg-yellow-50 border-yellow-400',
    text: 'text-yellow-600',
    label: 'Stock faible'
  },
  critical: {
    wrapper: 'bg-red-50 border-red-400',
    text: 'text-red-600',
    label: 'Stock critique'
  }
};

const buildDayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start: start.toISOString(), end: end.toISOString() };
};

const formatTimeLabel = (time: string) => {
  if (!time) return '';
  return time.length > 5 ? time.slice(0, 5) : time;
};

const statusLabelMap: Record<AppointmentStatus, string> = {
  scheduled: 'Prévu',
  completed: 'Terminé',
  cancelled: 'Annulé',
  no_show: 'Absent'
};

const KineDashboardHome: React.FC = () => {
  const { apiClient, user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [appointments, setAppointments] = useState<AppointmentListItem[]>([]);
  const [equipmentAlerts, setEquipmentAlerts] = useState<EquipmentAlert[]>([]);
  const [equipmentInUse, setEquipmentInUse] = useState({ inUse: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?._id) {
      return;
    }

    let isMounted = true;

    const fetchData = async () => {
      setLoading(true);
      try {
        const { start, end } = buildDayRange();
        const [statsRes, appointmentsRes, equipmentRes] = await Promise.all([
          apiClient.get('reports/dashboard'),
          apiClient.get('appointments', {
            params: {
              startDate: start,
              endDate: end,
              limit: 200
            }
          }),
          apiClient.get('equipment')
        ]);

        if (!isMounted) return;

        setStats(statsRes.data || {});

        const appointmentItems: AppointmentListItem[] = (appointmentsRes.data?.appointments || []).map((appointment: any) => ({
          id: appointment._id,
          patientName: `${appointment.patient?.firstName || ''} ${appointment.patient?.lastName || ''}`.trim() || 'Patient',
          time: formatTimeLabel(appointment.time),
          serviceName: appointment.service?.name || 'Séance',
          status: appointment.status || 'scheduled',
          equipment: (appointment.equipment || [])
            .map((item: any) => item?.name)
            .filter(Boolean)
            .join(', ')
        }));
        setAppointments(appointmentItems);

        const equipmentList: EquipmentItem[] = Array.isArray(equipmentRes.data?.data)
          ? equipmentRes.data.data
          : Array.isArray(equipmentRes.data)
            ? equipmentRes.data
            : [];

        const summary = { inUse: 0, total: equipmentList.length };
        const alerts: EquipmentAlert[] = [];

        equipmentList.forEach((item) => {
          if (item.status === 'en utilisation') {
            summary.inUse += 1;
          }

          const critical = item.quantity <= 2 || item.status === 'en maintenance';
          const low = item.quantity <= 5 || item.status === 'en utilisation';

          if (critical) {
            alerts.push({ name: item.name, quantity: item.quantity, status: 'critical' });
          } else if (low) {
            alerts.push({ name: item.name, quantity: item.quantity, status: 'low' });
          }
        });

        setEquipmentAlerts(alerts.slice(0, 5));
        setEquipmentInUse(summary);
        setError(null);
      } catch (err: any) {
        if (!isMounted) return;
        setError(err?.response?.data?.message || 'Impossible de charger le dashboard kiné');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [apiClient, user?._id]);

  const statCards = useMemo(() => {
    const attendanceRate = stats?.attendanceRate ?? 0;
    const completedSessions = stats?.completedSessions ?? 0;
    const totalSessions = stats?.totalSessions ?? 0;

    return [
      {
        title: 'Patients assignés',
        value: stats?.assignedPatients ?? 0,
        icon: Users,
        description: 'Total suivis actifs',
        color: 'bg-blue-500'
      },
      {
        title: 'Séances aujourd\'hui',
        value: stats?.todayAppointments ?? 0,
        icon: Calendar,
        description: 'Rendez-vous planifiés',
        color: 'bg-green-500'
      },
      {
        title: 'Matériel utilisé',
        value: equipmentInUse.inUse,
        icon: Package,
        description: `${equipmentInUse.total} équipements suivis`,
        color: 'bg-purple-500'
      },
      {
        title: 'Taux de présence',
        value: `${attendanceRate}%`,
        icon: Award,
        description: `${completedSessions}/${totalSessions} séances terminées`,
        color: 'bg-accent-500'
      }
    ];
  }, [stats, equipmentInUse]);

  const quickActions = [
    {
      label: 'Nouvelle séance',
      description: 'Planifier un rendez-vous',
      icon: Plus,
      color: 'text-primary-700',
      bg: 'bg-primary-50 hover:bg-primary-100',
      to: '/kine/planning'
    },
    {
      label: 'Bilan patient',
      description: 'Créer un rapport',
      icon: FileText,
      color: 'text-green-700',
      bg: 'bg-green-50 hover:bg-green-100',
      to: '/kine/reports'
    },
    {
      label: 'Gérer stock',
      description: 'Disponibilité matériels',
      icon: Package,
      color: 'text-purple-700',
      bg: 'bg-purple-50 hover:bg-purple-100',
      to: '/kine/equipment'
    },
    {
      label: 'Indisponibilité',
      description: 'Bloquer un créneau',
      icon: Clock,
      color: 'text-yellow-700',
      bg: 'bg-yellow-50 hover:bg-yellow-100',
      to: '/kine/unavailability'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Mon Dashboard</h1>
          <p className="text-secondary-600">Gestion de mes patients et séances</p>
        </div>
        <div className="text-sm text-secondary-500">
          {new Date().toLocaleDateString('fr-FR', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-secondary-600">{stat.title}</p>
                  <p className="text-2xl font-bold text-secondary-900 mt-1">{stat.value}</p>
                  <p className="text-xs text-secondary-500 mt-1">{stat.description}</p>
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
        {/* Planning du jour */}
        <div className="lg:col-span-2 bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Planning du Jour</h2>
            <Clock className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {appointments.length === 0 ? (
              <div className="text-center text-secondary-500 py-10">
                {loading ? 'Chargement des rendez-vous...' : 'Aucun rendez-vous prévu aujourd\'hui.'}
              </div>
            ) : (
              appointments.map((appointment) => (
                <div key={appointment.id} className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-3">
                      <span className="font-medium text-secondary-900">{appointment.time || '--:--'}</span>
                      <span className="text-secondary-700">{appointment.patientName}</span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white border border-gray-200 text-secondary-600">
                        {statusLabelMap[appointment.status]}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      {appointment.status === 'completed' ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <button
                          onClick={() => navigate('/kine/sessions', { state: { appointmentId: appointment.id } })}
                          className="px-3 py-1 bg-primary-500 text-white text-sm rounded-md hover:bg-primary-600 transition-colors"
                        >
                          Commencer
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-secondary-600 mb-2">{appointment.serviceName}</p>
                  {appointment.equipment && (
                    <div className="flex items-center space-x-2 text-xs text-secondary-500">
                      <Package className="w-4 h-4 text-gray-400" />
                      <span>{appointment.equipment || 'Aucun matériel réservé'}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Stock et alertes */}
        <div className="space-y-6">
          {/* Actions rapides */}
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">Actions Rapides</h2>
            <div className="space-y-3">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    onClick={() => navigate(action.to)}
                    className={`w-full flex items-center justify-between p-3 text-left rounded-lg transition-colors ${action.bg}`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-5 h-5 ${action.color}`} />
                      <div>
                        <p className={`${action.color} font-medium`}>{action.label}</p>
                        <p className="text-xs text-secondary-500">{action.description}</p>
                      </div>
                    </div>
                    <span className="text-xs text-secondary-400">↗</span>
                  </button>
                );
              })}
            </div>
            {typeof stats?.totalCommissions === 'number' && (
              <div className="mt-4 rounded-lg border border-dashed border-gray-300 p-3">
                <p className="text-xs uppercase text-secondary-500">Commissions cumulées</p>
                <p className="text-xl font-semibold text-secondary-900">
                  {(stats.totalCommissions ?? 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                </p>
              </div>
            )}
          </div>

          {/* Alertes stock */}
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">Alertes Stock</h2>
            {equipmentAlerts.length === 0 ? (
              <p className="text-sm text-secondary-500">
                {loading ? 'Vérification du stock en cours...' : 'Aucune alerte, le stock est suffisant.'}
              </p>
            ) : (
              <div className="space-y-3">
                {equipmentAlerts.map((alert) => {
                  const styles = equipmentAlertStyles[alert.status];
                  return (
                    <div key={alert.name} className={`p-3 rounded-lg border-l-4 ${styles.wrapper}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-secondary-900">{alert.name}</span>
                        <span className={`text-sm ${styles.text}`}>{alert.quantity} en stock</span>
                      </div>
                      <p className="text-xs text-secondary-500 mt-1">{styles.label}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const KineDashboard: React.FC = () => {
  return (
    <Routes>
      <Route index element={<KineDashboardHome />} />
      <Route path="patients" element={<KinePatientList />} />
      <Route path="planning" element={<KinePlanning />} />
      <Route path="sessions" element={<KineSessionView />} />
      <Route path="equipment" element={<KineEquipment />} />
      <Route path="documents" element={<OrdonnanceRequests />} />
      <Route path="reports" element={<BilanManagement context="kine" />} />
      <Route path="unavailability" element={<KineUnavailability />} />
      <Route path="messages" element={<MessagingCenter context="kine" />} />
      <Route path="notifications" element={<NotificationCenter context="kine" />} />
      <Route path="progress" element={<KineProgressPage />} />
      <Route path="profile" element={<KineProfile />} />
    </Routes>
  );
};
