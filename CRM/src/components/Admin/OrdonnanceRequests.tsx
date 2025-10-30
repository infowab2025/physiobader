import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  User,
  Calendar,
  Download,
  Eye,
  Send
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

interface OrdonnanceRequest {
  _id: string;
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  kine: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  doctor?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  requestType: 'renewal' | 'new' | 'modification';
  description: string;
  urgency: 'low' | 'medium' | 'high';
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  requestDate: string;
  responseDate?: string;
  doctorNotes?: string;
  attachments?: string[];
  createdAt: string;
}

export const OrdonnanceRequests: React.FC = () => {
  const [requests, setRequests] = useState<OrdonnanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, [searchTerm, statusFilter, urgencyFilter]);

  const fetchRequests = async () => {
    try {
      setLoading(true);
      // Simuler des données de demandes d'ordonnance
      const mockRequests: OrdonnanceRequest[] = [
        {
          _id: '1',
          patient: {
            _id: 'p1',
            firstName: 'Marie',
            lastName: 'Martin',
            email: 'marie.martin@email.com'
          },
          kine: {
            _id: 'k1',
            firstName: 'Ahmed',
            lastName: 'Benali'
          },
          doctor: {
            _id: 'd1',
            firstName: 'Dr. Pierre',
            lastName: 'Dubois',
            email: 'dr.dubois@email.com'
          },
          requestType: 'renewal',
          description: 'Renouvellement ordonnance kinésithérapie pour lombalgie chronique',
          urgency: 'medium',
          status: 'pending',
          requestDate: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString()
        },
        {
          _id: '2',
          patient: {
            _id: 'p2',
            firstName: 'Pierre',
            lastName: 'Durand',
            email: 'pierre.durand@email.com'
          },
          kine: {
            _id: 'k2',
            firstName: 'Sara',
            lastName: 'Alami'
          },
          requestType: 'new',
          description: 'Nouvelle ordonnance pour rééducation post-opératoire genou',
          urgency: 'high',
          status: 'approved',
          requestDate: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
          responseDate: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
          doctorNotes: 'Ordonnance approuvée. 20 séances de kinésithérapie.',
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString()
        },
        {
          _id: '3',
          patient: {
            _id: 'p3',
            firstName: 'Sophie',
            lastName: 'Bernard',
            email: 'sophie.bernard@email.com'
          },
          kine: {
            _id: 'k1',
            firstName: 'Ahmed',
            lastName: 'Benali'
          },
          requestType: 'modification',
          description: 'Modification ordonnance - augmentation fréquence séances',
          urgency: 'low',
          status: 'rejected',
          requestDate: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
          responseDate: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString(),
          doctorNotes: 'Modification non justifiée médicalement.',
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString()
        }
      ];

      // Filtrer les données
      let filteredRequests = mockRequests;
      
      if (searchTerm) {
        filteredRequests = filteredRequests.filter(request =>
          request.patient.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          request.patient.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          request.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }
      
      if (statusFilter) {
        filteredRequests = filteredRequests.filter(request => request.status === statusFilter);
      }
      
      if (urgencyFilter) {
        filteredRequests = filteredRequests.filter(request => request.urgency === urgencyFilter);
      }

      setRequests(filteredRequests);
    } catch (error) {
      toast.error('Erreur lors du chargement des demandes');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'approved': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'pending': return 'En attente';
      case 'approved': return 'Approuvée';
      case 'rejected': return 'Rejetée';
      case 'completed': return 'Complétée';
      default: return status;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'approved': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'rejected': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'completed': return <CheckCircle className="w-4 h-4 text-blue-500" />;
      default: return <AlertCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getUrgencyLabel = (urgency: string) => {
    switch (urgency) {
      case 'high': return 'Urgent';
      case 'medium': return 'Moyen';
      case 'low': return 'Faible';
      default: return urgency;
    }
  };

  const getRequestTypeLabel = (type: string) => {
    switch (type) {
      case 'renewal': return 'Renouvellement';
      case 'new': return 'Nouvelle';
      case 'modification': return 'Modification';
      default: return type;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Demandes d'Ordonnance</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvelle demande</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Tous les statuts</option>
            <option value="pending">En attente</option>
            <option value="approved">Approuvée</option>
            <option value="rejected">Rejetée</option>
            <option value="completed">Complétée</option>
          </select>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Toutes les urgences</option>
            <option value="high">Urgent</option>
            <option value="medium">Moyen</option>
            <option value="low">Faible</option>
          </select>

          <button
            onClick={fetchRequests}
            className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Actualiser
          </button>
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Kinésithérapeute
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Description
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Urgence
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-4 text-center text-gray-500">
                    Aucune demande trouvée
                  </td>
                </tr>
              ) : (
                requests.map((request) => (
                  <tr key={request._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="w-4 h-4 text-gray-400 mr-2" />
                        <div>
                          <div className="text-sm font-medium text-secondary-900">
                            {request.patient.firstName} {request.patient.lastName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {request.patient.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">
                        {request.kine.firstName} {request.kine.lastName}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                        {getRequestTypeLabel(request.requestType)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-secondary-900 max-w-xs truncate">
                        {request.description}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getUrgencyColor(request.urgency)}`}>
                        {getUrgencyLabel(request.urgency)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(request.status)}
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(request.status)}`}>
                          {getStatusLabel(request.status)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Calendar className="w-4 h-4 text-gray-400 mr-2" />
                        <div className="text-sm text-secondary-900">
                          {new Date(request.requestDate).toLocaleDateString('fr-FR')}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          className="text-blue-600 hover:text-blue-900"
                          title="Voir détails"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {request.status === 'pending' && (
                          <button
                            className="text-green-600 hover:text-green-900"
                            title="Envoyer au médecin"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        )}
                        {request.status === 'approved' && (
                          <button
                            className="text-purple-600 hover:text-purple-900"
                            title="Télécharger ordonnance"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Clock className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">En attente</p>
              <p className="text-2xl font-bold text-secondary-900">
                {requests.filter(r => r.status === 'pending').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <CheckCircle className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Approuvées</p>
              <p className="text-2xl font-bold text-secondary-900">
                {requests.filter(r => r.status === 'approved').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <XCircle className="w-8 h-8 text-red-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Rejetées</p>
              <p className="text-2xl font-bold text-secondary-900">
                {requests.filter(r => r.status === 'rejected').length}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <AlertCircle className="w-8 h-8 text-orange-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Urgentes</p>
              <p className="text-2xl font-bold text-secondary-900">
                {requests.filter(r => r.urgency === 'high').length}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};