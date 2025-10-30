import React from 'react';
import { 
  Calendar, 
  Clock, 
  CreditCard, 
  FileText,
  CheckCircle,
  AlertCircle,
  Plus,
  Download
} from 'lucide-react';

const stats = [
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
    title: 'Solde Compte',
    value: '150€',
    description: 'Crédit disponible',
    icon: CreditCard,
    color: 'bg-accent-500'
  },
  {
    title: 'Suivi Santé',
    value: '8/10',
    description: 'Score bien-être',
    icon: FileText,
    color: 'bg-primary-500'
  }
];

const upcomingAppointments = [
  { id: 1, date: '2024-03-15', time: '10:00', kine: 'Dr. Dubois', service: 'Rééducation', status: 'confirmed' },
  { id: 2, date: '2024-03-18', time: '14:30', kine: 'Dr. Laurent', service: 'Massage', status: 'pending' },
  { id: 3, date: '2024-03-22', time: '09:00', kine: 'Dr. Dubois', service: 'Cupping', status: 'confirmed' },
];

const recentSessions = [
  { id: 1, date: '2024-03-10', service: 'Rééducation', kine: 'Dr. Dubois', notes: 'Bonne progression', rating: 5 },
  { id: 2, date: '2024-03-08', service: 'Massage', kine: 'Dr. Laurent', notes: 'Tensions réduites', rating: 4 },
  { id: 3, date: '2024-03-05', service: 'Drainage', kine: 'Dr. Martin', notes: 'Œdème diminué', rating: 5 },
];

export const PatientDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Mon Espace Patient</h1>
        <button className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors">
          <Plus className="w-4 h-4" />
          <span>Nouveau RDV</span>
        </button>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Prochains RDV */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Prochains Rendez-vous</h2>
            <Calendar className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {upcomingAppointments.map((appointment) => (
              <div key={appointment.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">
                    {new Date(appointment.date).toLocaleDateString('fr-FR')}
                  </p>
                  <p className="text-sm text-secondary-600">
                    {appointment.time} - {appointment.service}
                  </p>
                  <p className="text-xs text-secondary-500">avec {appointment.kine}</p>
                </div>
                <div className="flex items-center space-x-2">
                  {appointment.status === 'confirmed' ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <Clock className="w-5 h-5 text-yellow-500" />
                  )}
                  <button className="text-primary-500 hover:text-primary-700 text-sm">
                    Modifier
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dernières séances */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Dernières Séances</h2>
            <FileText className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {recentSessions.map((session) => (
              <div key={session.id} className="p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-secondary-900">
                    {new Date(session.date).toLocaleDateString('fr-FR')}
                  </p>
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <span
                        key={i}
                        className={`text-sm ${
                          i < session.rating ? 'text-yellow-400' : 'text-gray-300'
                        }`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-secondary-600">{session.service}</p>
                <p className="text-xs text-secondary-500 mt-1">
                  {session.notes} - {session.kine}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actions rapides */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Actions Rapides</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <button className="flex items-center justify-center space-x-2 p-4 bg-primary-50 hover:bg-primary-100 rounded-lg transition-colors">
            <Plus className="w-5 h-5 text-primary-500" />
            <span className="text-primary-700 font-medium">Nouveau RDV</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-accent-50 hover:bg-accent-100 rounded-lg transition-colors">
            <CreditCard className="w-5 h-5 text-accent-500" />
            <span className="text-accent-700 font-medium">Paiement</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-green-50 hover:bg-green-100 rounded-lg transition-colors">
            <Download className="w-5 h-5 text-green-500" />
            <span className="text-green-700 font-medium">Factures</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
            <FileText className="w-5 h-5 text-blue-500" />
            <span className="text-blue-700 font-medium">Mon Dossier</span>
          </button>
        </div>
      </div>
    </div>
  );
};