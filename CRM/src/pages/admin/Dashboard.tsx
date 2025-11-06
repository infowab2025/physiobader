import React from 'react';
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

const AdminDashboardHome: React.FC = () => {
  const stats = [
    {
      title: 'Patients Total',
      value: '247',
      change: '+12%',
      trend: 'up',
      icon: Users,
      color: 'bg-blue-500'
    },
    {
      title: 'Kinés Actifs',
      value: '8',
      change: '0',
      trend: 'stable',
      icon: UserCheck,
      color: 'bg-green-500'
    },
    {
      title: 'Médecins',
      value: '5',
      change: '+1',
      trend: 'up',
      icon: Stethoscope,
      color: 'bg-purple-500'
    },
    {
      title: 'Revenus du Mois',
      value: '45 680 €',
      change: '+8%',
      trend: 'up',
      icon: DollarSign,
      color: 'bg-accent-500'
    }
  ];

  const recentActivities = [
    { id: 1, type: 'patient', message: 'Nouveau patient inscrit: Marie Dubois', time: '2h' },
    { id: 2, type: 'ordonnance', message: 'Demande d\'ordonnance en attente', time: '4h' },
    { id: 3, type: 'equipment', message: 'Maintenance programmée: Appareil ultrason', time: '1j' },
    { id: 4, type: 'billing', message: 'Facture générée automatiquement', time: '2j' },
  ];

  const alerts = [
    { type: 'warning', message: 'Stock faible: Électrodes', time: '1h' },
    { type: 'info', message: '3 demandes d\'ordonnance en attente', time: '2h' },
    { type: 'success', message: 'Objectif mensuel atteint à 105%', time: '1j' }
  ];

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
                  <p className={`text-sm mt-1 ${
                    stat.trend === 'up' ? 'text-green-600' : 
                    stat.trend === 'down' ? 'text-red-600' : 'text-secondary-500'
                  }`}>
                    {stat.change} vs mois dernier
                  </p>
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
            {recentActivities.map((activity) => (
              <div key={activity.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex-1">
                  <p className="text-sm text-secondary-900">{activity.message}</p>
                  <p className="text-xs text-secondary-500">Il y a {activity.time}</p>
                </div>
                <div className="flex items-center">
                  {activity.type === 'patient' && <Users className="w-4 h-4 text-blue-500" />}
                  {activity.type === 'ordonnance' && <FileText className="w-4 h-4 text-green-500" />}
                  {activity.type === 'equipment' && <Wrench className="w-4 h-4 text-yellow-500" />}
                  {activity.type === 'billing' && <CreditCard className="w-4 h-4 text-purple-500" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alertes */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Alertes</h2>
            <Bell className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {alerts.map((alert, index) => (
              <div key={index} className={`p-3 rounded-lg border-l-4 ${
                alert.type === 'warning' ? 'bg-yellow-50 border-yellow-400' :
                alert.type === 'info' ? 'bg-blue-50 border-blue-400' :
                'bg-green-50 border-green-400'
              }`}>
                <p className="text-sm text-secondary-900">{alert.message}</p>
                <p className="text-xs text-secondary-500 mt-1">Il y a {alert.time}</p>
              </div>
            ))}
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
