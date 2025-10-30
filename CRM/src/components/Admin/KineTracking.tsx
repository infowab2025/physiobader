import React, { useState } from 'react';
import { 
  Users, 
  MapPin, 
  Clock, 
  Calendar,
  Activity,
  CheckCircle,
  AlertCircle,
  Search,
  Filter,
  Eye,
  Phone,
  Mail
} from 'lucide-react';

interface KineData {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'active' | 'busy' | 'offline';
  currentLocation: string;
  currentPatient?: string;
  appointmentsToday: number;
  completedToday: number;
  nextAppointment?: {
    time: string;
    patient: string;
    location: string;
  };
}

const mockKineData: KineData[] = [
  {
    id: '1',
    name: 'Dr. Marie Dubois',
    email: 'marie.dubois@kincare.fr',
    phone: '06 12 34 56 78',
    status: 'active',
    currentLocation: 'Salle 2',
    currentPatient: 'Jean Martin',
    appointmentsToday: 8,
    completedToday: 3,
    nextAppointment: {
      time: '14:30',
      patient: 'Sophie Leroy',
      location: 'Salle 1'
    }
  },
  {
    id: '2',
    name: 'Dr. Pierre Moreau',
    email: 'pierre.moreau@kincare.fr',
    phone: '06 98 76 54 32',
    status: 'busy',
    currentLocation: 'Salle 3',
    currentPatient: 'Claire Petit',
    appointmentsToday: 6,
    completedToday: 2,
    nextAppointment: {
      time: '15:00',
      patient: 'Marc Durand',
      location: 'Salle 3'
    }
  },
  {
    id: '3',
    name: 'Dr. Anne Rousseau',
    email: 'anne.rousseau@kincare.fr',
    phone: '06 11 22 33 44',
    status: 'offline',
    currentLocation: 'Pause déjeuner',
    appointmentsToday: 7,
    completedToday: 4,
    nextAppointment: {
      time: '14:00',
      patient: 'Lucie Bernard',
      location: 'Salle 4'
    }
  }
];

export const KineTracking: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'busy' | 'offline'>('all');

  const filteredKines = mockKineData.filter(kine => {
    const matchesSearch = kine.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         kine.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || kine.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'busy':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'offline':
        return 'bg-gray-100 text-gray-800 border-gray-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="w-4 h-4" />;
      case 'busy':
        return <Activity className="w-4 h-4" />;
      case 'offline':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <AlertCircle className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Suivi des Kinésithérapeutes</h1>
          <p className="text-secondary-600">Surveillance en temps réel de l'activité des kinés</p>
        </div>
        <div className="text-sm text-secondary-500">
          Mise à jour: {new Date().toLocaleTimeString('fr-FR')}
        </div>
      </div>

      {/* Statistiques globales */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Kinés Actifs</p>
              <p className="text-2xl font-bold text-green-600">
                {mockKineData.filter(k => k.status === 'active').length}
              </p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">En Consultation</p>
              <p className="text-2xl font-bold text-yellow-600">
                {mockKineData.filter(k => k.status === 'busy').length}
              </p>
            </div>
            <Activity className="w-8 h-8 text-yellow-500" />
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Hors Service</p>
              <p className="text-2xl font-bold text-gray-600">
                {mockKineData.filter(k => k.status === 'offline').length}
              </p>
            </div>
            <AlertCircle className="w-8 h-8 text-gray-500" />
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Consultations Aujourd'hui</p>
              <p className="text-2xl font-bold text-blue-600">
                {mockKineData.reduce((sum, k) => sum + k.completedToday, 0)}
              </p>
            </div>
            <Calendar className="w-8 h-8 text-blue-500" />
          </div>
        </div>
      </div>

      {/* Filtres et recherche */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Rechercher un kinésithérapeute..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">Tous les statuts</option>
              <option value="active">Actifs</option>
              <option value="busy">Occupés</option>
              <option value="offline">Hors service</option>
            </select>
          </div>
        </div>
      </div>

      {/* Liste des kinés */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredKines.map((kine) => (
          <div key={kine.id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-secondary-900">{kine.name}</h3>
                  <div className="flex items-center space-x-2 text-sm text-secondary-600">
                    <Mail className="w-4 h-4" />
                    <span>{kine.email}</span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm text-secondary-600">
                    <Phone className="w-4 h-4" />
                    <span>{kine.phone}</span>
                  </div>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full border text-sm font-medium flex items-center space-x-1 ${getStatusColor(kine.status)}`}>
                {getStatusIcon(kine.status)}
                <span className="capitalize">{kine.status === 'active' ? 'Actif' : kine.status === 'busy' ? 'Occupé' : 'Hors service'}</span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-sm text-secondary-600">
                  <MapPin className="w-4 h-4" />
                  <span>Localisation: {kine.currentLocation}</span>
                </div>
                {kine.currentPatient && (
                  <div className="text-sm text-secondary-600">
                    Patient actuel: <span className="font-medium">{kine.currentPatient}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <p className="text-2xl font-bold text-blue-600">{kine.appointmentsToday}</p>
                  <p className="text-sm text-blue-600">RDV aujourd'hui</p>
                </div>
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <p className="text-2xl font-bold text-green-600">{kine.completedToday}</p>
                  <p className="text-sm text-green-600">Terminés</p>
                </div>
              </div>

              {kine.nextAppointment && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-secondary-500" />
                      <span className="text-sm font-medium text-secondary-900">Prochain RDV</span>
                    </div>
                    <span className="text-sm font-bold text-primary-600">{kine.nextAppointment.time}</span>
                  </div>
                  <div className="mt-1 text-sm text-secondary-600">
                    {kine.nextAppointment.patient} - {kine.nextAppointment.location}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-200">
              <button className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-primary-50 hover:bg-primary-100 text-primary-700 rounded-lg transition-colors">
                <Eye className="w-4 h-4" />
                <span>Voir le planning détaillé</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredKines.length === 0 && (
        <div className="text-center py-12">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Aucun kinésithérapeute trouvé</h3>
          <p className="text-gray-500">Essayez de modifier vos critères de recherche.</p>
        </div>
      )}
    </div>
  );
};