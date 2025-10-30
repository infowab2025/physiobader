import React from 'react';
import { 
  Calendar, 
  Users, 
  TrendingUp, 
  DollarSign,
  Clock,
  CheckCircle,
  FileText,
  Award
} from 'lucide-react';

const stats = [
  {
    title: 'Patients Assignés',
    value: '32',
    change: '+2',
    icon: Users,
    color: 'bg-blue-500'
  },
  {
    title: 'RDV Aujourd\'hui',
    value: '8',
    change: '+1',
    icon: Calendar,
    color: 'bg-green-500'
  },
  {
    title: 'Commission du Mois',
    value: '2 840€',
    change: '+15%',
    icon: DollarSign,
    color: 'bg-accent-500'
  },
  {
    title: 'Taux de Présence',
    value: '94%',
    change: '+2%',
    icon: Award,
    color: 'bg-primary-500'
  }
];

const todayAppointments = [
  { id: 1, patient: 'Marie Martin', time: '09:00', service: 'Rééducation', status: 'pending' },
  { id: 2, patient: 'Pierre Durand', time: '10:30', service: 'Massage', status: 'completed' },
  { id: 3, patient: 'Sophie Bernard', time: '14:00', service: 'Cupping', status: 'pending' },
  { id: 4, patient: 'Paul Leroy', time: '15:30', service: 'Drainage', status: 'pending' },
];

export const KineDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Mon Dashboard</h1>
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
            <div key={stat.title} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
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
              <div key={appointment.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">{appointment.patient}</p>
                  <p className="text-sm text-secondary-600">
                    {appointment.time} - {appointment.service}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  {appointment.status === 'completed' ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <button className="px-3 py-1 bg-primary-500 text-white text-sm rounded-md hover:bg-primary-600 transition-colors">
                      Valider
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions rapides */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-secondary-900 mb-4">Actions Rapides</h2>
          <div className="space-y-3">
            <button className="w-full flex items-center space-x-3 p-3 text-left bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors">
              <FileText className="w-5 h-5 text-primary-500" />
              <span className="text-primary-700 font-medium">Ajouter une Note</span>
            </button>
            
            <button className="w-full flex items-center space-x-3 p-3 text-left bg-accent-50 hover:bg-accent-100 rounded-lg transition-colors">
              <Calendar className="w-5 h-5 text-accent-500" />
              <span className="text-accent-700 font-medium">Voir Planning</span>
            </button>
            
            <button className="w-full flex items-center space-x-3 p-3 text-left bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
              <TrendingUp className="w-5 h-5 text-green-500" />
              <span className="text-green-700 font-medium">Rapport Hebdo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};