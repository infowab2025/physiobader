import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { 
  Users, 
  FileText, 
  Bell, 
  Upload,
  MessageSquare,
  Settings,
  Stethoscope,
  Calendar,
  CheckCircle,
  Clock,
  AlertTriangle
} from 'lucide-react';

const DoctorDashboardHome: React.FC = () => {
  const stats = [
    {
      title: 'Patients Suivis',
      value: '45',
      change: '+3',
      icon: Users,
      color: 'bg-blue-500'
    },
    {
      title: 'Ordonnances Émises',
      value: '28',
      change: '+5',
      icon: FileText,
      color: 'bg-green-500'
    },
    {
      title: 'Demandes en Attente',
      value: '7',
      change: '+2',
      icon: Bell,
      color: 'bg-yellow-500'
    },
    {
      title: 'Documents Signés',
      value: '156',
      change: '+12',
      icon: Upload,
      color: 'bg-purple-500'
    }
  ];

  const pendingRequests = [
    { 
      id: 1, 
      patient: 'Marie Dubois', 
      kine: 'Ahmed Benali',
      reason: 'Renouvellement ordonnance kinésithérapie',
      urgency: 'normal',
      time: '2h'
    },
    { 
      id: 2, 
      patient: 'Pierre Martin', 
      kine: 'Sara Alami',
      reason: 'Prescription séances supplémentaires',
      urgency: 'urgent',
      time: '4h'
    },
    { 
      id: 3, 
      patient: 'Sophie Laurent', 
      kine: 'Karim Tazi',
      reason: 'Ordonnance post-opératoire',
      urgency: 'normal',
      time: '1j'
    }
  ];

  const recentDocuments = [
    { id: 1, name: 'Ordonnance - Marie Dubois', type: 'ordonnance', date: '2024-01-15', status: 'signed' },
    { id: 2, name: 'Rapport médical - Pierre Martin', type: 'rapport', date: '2024-01-14', status: 'pending' },
    { id: 3, name: 'Prescription - Sophie Laurent', type: 'prescription', date: '2024-01-13', status: 'signed' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Dashboard Médecin</h1>
          <p className="text-secondary-600">Gestion des prescriptions et suivi des patients</p>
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
        {/* Demandes en attente */}
        <div className="lg:col-span-2 bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Demandes d'Ordonnance</h2>
            <Bell className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {pendingRequests.map((request) => (
              <div key={request.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <p className="font-medium text-secondary-900">{request.patient}</p>
                    {request.urgency === 'urgent' && (
                      <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
                        Urgent
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-secondary-600">{request.reason}</p>
                  <p className="text-xs text-secondary-500">
                    Demandé par {request.kine} • Il y a {request.time}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <button className="px-3 py-1 bg-green-500 text-white text-sm rounded-md hover:bg-green-600 transition-colors">
                    Approuver
                  </button>
                  <button className="px-3 py-1 bg-red-500 text-white text-sm rounded-md hover:bg-red-600 transition-colors">
                    Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Documents récents */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-secondary-900">Documents Récents</h2>
            <FileText className="w-5 h-5 text-secondary-500" />
          </div>
          <div className="space-y-3">
            {recentDocuments.map((document) => (
              <div key={document.id} className="p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-secondary-900 text-sm">{document.name}</p>
                  {document.status === 'signed' ? (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  ) : (
                    <Clock className="w-4 h-4 text-yellow-500" />
                  )}
                </div>
                <p className="text-xs text-secondary-500">
                  {document.type} • {new Date(document.date).toLocaleDateString('fr-FR')}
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
          <button className="flex items-center justify-center space-x-2 p-4 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors group">
            <FileText className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
            <span className="text-blue-700 font-medium">Nouvelle Ordonnance</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-green-50 hover:bg-green-100 rounded-lg transition-colors group">
            <Users className="w-5 h-5 text-green-500 group-hover:scale-110 transition-transform" />
            <span className="text-green-700 font-medium">Mes Patients</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors group">
            <Upload className="w-5 h-5 text-purple-500 group-hover:scale-110 transition-transform" />
            <span className="text-purple-700 font-medium">Signer Document</span>
          </button>
          
          <button className="flex items-center justify-center space-x-2 p-4 bg-yellow-50 hover:bg-yellow-100 rounded-lg transition-colors group">
            <MessageSquare className="w-5 h-5 text-yellow-500 group-hover:scale-110 transition-transform" />
            <span className="text-yellow-700 font-medium">Messages</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const DoctorDashboard: React.FC = () => {
  return (
    <Routes>
      <Route index element={<DoctorDashboardHome />} />
      <Route path="patients" element={<div>Mes patients</div>} />
      <Route path="prescriptions" element={<div>Ordonnances</div>} />
      <Route path="requests" element={<div>Demandes reçues</div>} />
      <Route path="documents" element={<div>Documents</div>} />
      <Route path="messages" element={<div>Messages</div>} />
      <Route path="profile" element={<div>Mon profil</div>} />
    </Routes>
  );
};