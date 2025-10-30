import React from 'react';
import { 
  Users, 
  Calendar, 
  TrendingUp, 
  DollarSign,
  UserCheck,
  Clock,
  AlertCircle,
  CheckCircle
} from 'lucide-react';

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
    title: 'RDV Aujourd\'hui',
    value: '18',
    change: '+3',
    trend: 'up',
    icon: Calendar,
    color: 'bg-green-500'
  },
  {
    title: 'Revenus du Mois',
    value: '15 420€',
    change: '+8%',
    trend: 'up',
    icon: DollarSign,
    color: 'bg-accent-500'
  },
  {
    title: 'Kinés Actifs',
    value: '8',
    change: '0',
    trend: 'stable',
    icon: UserCheck,
    color: 'bg-primary-500'
  }
];

const recentAppointments = [
  { id: 1, patient: 'Marie Martin', kine: 'Dr. Dubois', time: '09:00', service: 'Rééducation', status: 'confirmed' },
  { id: 2, patient: 'Pierre Durand', kine: 'Dr. Laurent', time: '10:30', service: 'Drainage', status: 'pending' },
  { id: 3, patient: 'Sophie Bernard', kine: 'Dr. Dubois', time: '14:00', service: 'Cupping', status: 'confirmed' },
  { id: 4, patient: 'Paul Leroy', kine: 'Dr. Martin', time: '15:30', service: 'Amincissement', status: 'cancelled' },
];

export const AdminDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Dashboard Administrateur</h1>
        <div className="text-sm text-secondary-500">
          Dernière mise à jour: {new Date().toLocaleDateString('fr-FR')}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.title} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Planning du jour */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Planning du Jour</h2>
            <Clock className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {recentAppointments.map((appointment) => (
              <div key={appointment.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">{appointment.patient}</p>
                  <p className="text-sm text-secondary-600">
                    {appointment.time} - {appointment.service}
                  </p>
                  <p className="text-xs text-secondary-500">avec {appointment.kine}</p>
                </div>
                <div className="flex items-center">
                  {appointment.status === 'confirmed' && (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  )}
                  {appointment.status === 'pending' && (
                    <Clock className="w-5 h-5 text-yellow-500" />
                  )}
                  {appointment.status === 'cancelled' && (
                    <AlertCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Graphique des revenus */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Revenus Mensuels</h2>
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-secondary-600">Janvier</span>
              <span className="font-semibold text-secondary-900">12 450€</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-primary-500 h-2 rounded-full" style={{ width: '80%' }}></div>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-secondary-600">Février</span>
              <span className="font-semibold text-secondary-900">14 320€</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-accent-500 h-2 rounded-full" style={{ width: '95%' }}></div>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-secondary-600">Mars</span>
              <span className="font-semibold text-secondary-900">15 420€</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-green-500 h-2 rounded-full" style={{ width: '100%' }}></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};