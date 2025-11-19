import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { 
  Calendar, 
  Users, 
  TrendingUp, 
  DollarSign,
  Clock,
  CheckCircle,
  FileText,
  Award,
  Plus,
  Package,
  Activity,
  AlertTriangle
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

const KineDashboardHome: React.FC = () => {
  const stats = [
    {
      title: 'Patients Assignés',
      value: '32',
      change: '+2',
      icon: Users,
      color: 'bg-blue-500'
    },
    {
      title: 'Séances Aujourd\'hui',
      value: '8',
      change: '+1',
      icon: Calendar,
      color: 'bg-green-500'
    },
    {
      title: 'Matériel Utilisé',
      value: '15',
      change: '+3',
      icon: Package,
      color: 'bg-purple-500'
    },
    {
      title: 'Taux de Présence',
      value: '94%',
      change: '+2%',
      icon: Award,
      color: 'bg-accent-500'
    }
  ];

  const todayAppointments = [
    { 
      id: 1, 
      patient: 'Marie Dubois', 
      time: '09:00', 
      service: 'Rééducation genou', 
      status: 'pending',
      hasOrdonnance: true,
      equipment: ['Électrostimulation', 'Ultrasons']
    },
    { 
      id: 2, 
      patient: 'Pierre Martin', 
      time: '10:30', 
      service: 'Massage thérapeutique', 
      status: 'completed',
      hasOrdonnance: true,
      equipment: ['Table de massage']
    },
    { 
      id: 3, 
      patient: 'Sophie Laurent', 
      time: '14:00', 
      service: 'Drainage lymphatique', 
      status: 'pending',
      hasOrdonnance: false,
      equipment: ['Pressothérapie']
    },
    { 
      id: 4, 
      patient: 'Paul Leroy', 
      time: '15:30', 
      service: 'Rééducation épaule', 
      status: 'pending',
      hasOrdonnance: true,
      equipment: ['Poulie thérapie', 'Électrodes']
    },
  ];

  const stockAlerts = [
    { item: 'Électrodes', current: 5, minimum: 10, status: 'low' },
    { item: 'Gel conducteur', current: 2, minimum: 5, status: 'critical' },
    { item: 'Bandes élastiques', current: 15, minimum: 10, status: 'ok' }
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
                  <p className="text-sm text-green-600 mt-1">{stat.change} ce mois</p>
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
            {todayAppointments.map((appointment) => (
              <div key={appointment.id} className="p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-3">
                    <span className="font-medium text-secondary-900">{appointment.time}</span>
                    <span className="text-secondary-700">{appointment.patient}</span>
                    {!appointment.hasOrdonnance && (
                      <AlertTriangle className="w-4 h-4 text-yellow-500" title="Pas d'ordonnance" />
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    {appointment.status === 'completed' ? (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    ) : (
                      <button className="px-3 py-1 bg-primary-500 text-white text-sm rounded-md hover:bg-primary-600 transition-colors">
                        Commencer
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-secondary-600 mb-2">{appointment.service}</p>
                <div className="flex items-center space-x-2">
                  <Package className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-secondary-500">
                    {appointment.equipment.join(', ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Stock et alertes */}
        <div className="space-y-6">
          {/* Actions rapides */}
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">Actions Rapides</h2>
            <div className="space-y-3">
              <button className="w-full flex items-center space-x-3 p-3 text-left bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors group">
                <Plus className="w-5 h-5 text-primary-500 group-hover:scale-110 transition-transform" />
                <span className="text-primary-700 font-medium">Nouvelle Séance</span>
              </button>
              
              <button className="w-full flex items-center space-x-3 p-3 text-left bg-green-50 hover:bg-green-100 rounded-lg transition-colors group">
                <FileText className="w-5 h-5 text-green-500 group-hover:scale-110 transition-transform" />
                <span className="text-green-700 font-medium">Bilan Patient</span>
              </button>
              
              <button className="w-full flex items-center space-x-3 p-3 text-left bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors group">
                <Package className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
                <span className="text-purple-700 font-medium">Gérer Stock</span>
              </button>

              <button className="w-full flex items-center space-x-3 p-3 text-left bg-yellow-50 hover:bg-yellow-100 rounded-lg transition-colors group">
                <Clock className="w-5 h-5 text-yellow-500 group-hover:scale-110 transition-transform" />
                <span className="text-yellow-700 font-medium">Indisponibilité</span>
              </button>
            </div>
          </div>

          {/* Alertes stock */}
          <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
            <h2 className="text-lg font-semibold text-secondary-900 mb-4">Alertes Stock</h2>
            <div className="space-y-3">
              {stockAlerts.map((alert, index) => (
                <div key={index} className={`p-3 rounded-lg border-l-4 ${
                  alert.status === 'critical' ? 'bg-red-50 border-red-400' :
                  alert.status === 'low' ? 'bg-yellow-50 border-yellow-400' :
                  'bg-green-50 border-green-400'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-secondary-900">{alert.item}</span>
                    <span className={`text-sm ${
                      alert.status === 'critical' ? 'text-red-600' :
                      alert.status === 'low' ? 'text-yellow-600' :
                      'text-green-600'
                    }`}>
                      {alert.current} / {alert.minimum}
                    </span>
                  </div>
                  {alert.status !== 'ok' && (
                    <p className="text-xs text-secondary-500 mt-1">
                      Stock {alert.status === 'critical' ? 'critique' : 'faible'}
                    </p>
                  )}
                </div>
              ))}
            </div>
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
      <Route path="reports" element={<BilanManagement context="kine" />} />
      <Route path="unavailability" element={<KineUnavailability />} />
      <Route path="messages" element={<MessagingCenter context="kine" />} />
      <Route path="notifications" element={<NotificationCenter context="kine" />} />
      <Route path="progress" element={<KineProgressPage />} />
      <Route path="profile" element={<KineProfile />} />
    </Routes>
  );
};
