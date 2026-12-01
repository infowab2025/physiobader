import React, { useState, useEffect, useMemo } from 'react';
import { 
  Package, 
  Plus, 
  Edit, 
  Trash2, 
  Download,
  Euro,
  Clock,
  Tag,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { csvFilename, downloadCsv } from '../../utils/csv';

interface Service {
  _id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  duration: number;
  icon: string;
  isActive: boolean;
  commissionRate: number;
  createdAt: string;
}

const categoryLabels = {
  reeducation: 'Rééducation',
  amincissement: 'Amincissement',
  cupping: 'Cupping Therapy',
  cryotherapie: 'Cryothérapie',
  soins_visage: 'Soins Visage',
  laser: 'Laser',
  drainage: 'Drainage Lymphatique'
};

const categoryColors = {
  reeducation: 'bg-blue-100 text-blue-800',
  amincissement: 'bg-accent-100 text-accent-800',
  cupping: 'bg-green-100 text-green-800',
  cryotherapie: 'bg-cyan-100 text-cyan-800',
  soins_visage: 'bg-pink-100 text-pink-800',
  laser: 'bg-purple-100 text-purple-800',
  drainage: 'bg-indigo-100 text-indigo-800'
};

export const ServiceManagement: React.FC = () => {
  const { apiClient } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);

  const [newService, setNewService] = useState({
    name: '',
    category: 'reeducation',
    description: '',
    price: 0,
    duration: 30,
    commissionRate: 10,
    isActive: true
  });

  const fetchServices = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (categoryFilter) params.append('category', categoryFilter);
      
      const response = await apiClient.get(`services?${params}`);
      const payload = Array.isArray(response.data) ? response.data : [];
      setServices(payload);
    } catch (error) {
      toast.error('Erreur lors du chargement des services');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, [categoryFilter]);

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('services', newService);
      toast.success('Service créé avec succès');
      setShowCreateModal(false);
      setNewService({
        name: '',
        category: 'reeducation',
        description: '',
        price: 0,
        duration: 30,
        commissionRate: 10,
        isActive: true
      });
      fetchServices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création');
    }
  };

  const handleUpdateService = async (serviceId: string, updates: Partial<Service>) => {
    try {
      await apiClient.put(`services/${serviceId}`, updates);
      toast.success('Service mis à jour');
      setEditingService(null);
      fetchServices();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce service ?')) return;
    
    try {
      await apiClient.delete(`services/${serviceId}`);
      toast.success('Service supprimé');
      fetchServices();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const toggleServiceStatus = async (service: Service) => {
    await handleUpdateService(service._id, { isActive: !service.isActive });
  };

  const filteredServices = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return services;
    return services.filter(
      (service) =>
        service.name.toLowerCase().includes(term) ||
        (service.description || '').toLowerCase().includes(term) ||
        (categoryLabels[service.category as keyof typeof categoryLabels] || '')
          .toLowerCase()
          .includes(term)
    );
  }, [services, searchTerm]);

  const serviceSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredServices.slice(0, 8).map((service) => ({
      id: service._id,
      label: service.name,
      description: (service.description || '').slice(0, 60) || undefined,
      meta: categoryLabels[service.category as keyof typeof categoryLabels]
    }));
  }, [filteredServices, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    const service = services.find((entry) => entry._id === suggestion.id);
    if (service) {
      setEditingService(service);
    }
    focusSearchTarget(suggestion.id);
  };

  const exportServicesCsv = () => {
    downloadCsv<Service>(csvFilename('services'), [
      { header: 'Nom', accessor: (service) => service.name },
      {
        header: 'Catégorie',
        accessor: (service) =>
          categoryLabels[service.category as keyof typeof categoryLabels] || service.category
      },
      { header: 'Description', accessor: (service) => service.description || '' },
      { header: 'Prix (€)', accessor: (service) => service.price },
      { header: 'Durée (min)', accessor: (service) => service.duration },
      { header: 'Commission (%)', accessor: (service) => service.commissionRate },
      { header: 'Statut', accessor: (service) => (service.isActive ? 'Actif' : 'Inactif') },
      {
        header: 'Créé le',
        accessor: (service) => new Date(service.createdAt).toLocaleDateString('fr-FR')
      }
    ], filteredServices);

    toast.success(`${filteredServices.length} service(s) exporté(s)`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Services</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportServicesCsv}
            className="flex items-center space-x-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau service</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              suggestions={serviceSuggestions}
              onSelect={handleSelectSuggestion}
              placeholder="Rechercher un service..."
              ariaLabel="Rechercher un service"
            />
          </div>
          
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          >
            <option value="">Toutes les catégories</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          
          <button
            onClick={fetchServices}
            className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Actualiser
          </button>
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Chargement...
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Aucun service trouvé
          </div>
        ) : (
          filteredServices.map((service) => (
            <div key={service._id} data-search-id={service._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-secondary-900 mb-2">
                    {service.name}
                  </h3>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    categoryColors[service.category as keyof typeof categoryColors]
                  }`}>
                    {categoryLabels[service.category as keyof typeof categoryLabels]}
                  </span>
                </div>
                <button
                  onClick={() => toggleServiceStatus(service)}
                  className="ml-2"
                >
                  {service.isActive ? (
                    <ToggleRight className="w-6 h-6 text-green-500" />
                  ) : (
                    <ToggleLeft className="w-6 h-6 text-gray-400" />
                  )}
                </button>
              </div>
              
              <p className="text-secondary-600 text-sm mb-4 line-clamp-2">
                {service.description}
              </p>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center text-gray-500">
                    <Euro className="w-4 h-4 mr-1" />
                    <span>Prix</span>
                  </div>
                  <span className="font-semibold text-secondary-900">{service.price}€</span>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center text-gray-500">
                    <Clock className="w-4 h-4 mr-1" />
                    <span>Durée</span>
                  </div>
                  <span className="font-semibold text-secondary-900">{service.duration} min</span>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center text-gray-500">
                    <Tag className="w-4 h-4 mr-1" />
                    <span>Commission</span>
                  </div>
                  <span className="font-semibold text-secondary-900">{service.commissionRate}%</span>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setEditingService(service)}
                  className="flex-1 flex items-center justify-center space-x-1 bg-primary-50 text-primary-600 py-2 rounded-lg hover:bg-primary-100 transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  <span>Modifier</span>
                </button>
                <button
                  onClick={() => handleDeleteService(service._id)}
                  className="flex items-center justify-center bg-red-50 text-red-600 p-2 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Service Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Créer un nouveau service</h2>
            <form onSubmit={handleCreateService} className="space-y-4">
              <input
                type="text"
                placeholder="Nom du service"
                value={newService.name}
                onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />
              
              <select
                value={newService.category}
                onChange={(e) => setNewService({ ...newService, category: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              
              <textarea
                placeholder="Description du service"
                value={newService.description}
                onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                rows={3}
                required
              />
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prix (€)</label>
                  <input
                    type="number"
                    value={newService.price}
                    onChange={(e) => setNewService({ ...newService, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Durée (min)</label>
                  <input
                    type="number"
                    value={newService.duration}
                    onChange={(e) => setNewService({ ...newService, duration: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    min="15"
                    step="15"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Taux de commission (%)</label>
                <input
                  type="number"
                  value={newService.commissionRate}
                  onChange={(e) => setNewService({ ...newService, commissionRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  min="0"
                  max="100"
                  required
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={newService.isActive}
                  onChange={(e) => setNewService({ ...newService, isActive: e.target.checked })}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <label className="text-sm text-gray-700">Service actif</label>
              </div>
              
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Service Modal */}
      {editingService && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Modifier le service</h2>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleUpdateService(editingService._id, editingService);
            }} className="space-y-4">
              <input
                type="text"
                value={editingService.name}
                onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />
              
              <select
                value={editingService.category}
                onChange={(e) => setEditingService({ ...editingService, category: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
              
              <textarea
                value={editingService.description}
                onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                rows={3}
                required
              />
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Prix (€)</label>
                  <input
                    type="number"
                    value={editingService.price}
                    onChange={(e) => setEditingService({ ...editingService, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Durée (min)</label>
                  <input
                    type="number"
                    value={editingService.duration}
                    onChange={(e) => setEditingService({ ...editingService, duration: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    min="15"
                    step="15"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Taux de commission (%)</label>
                <input
                  type="number"
                  value={editingService.commissionRate}
                  onChange={(e) => setEditingService({ ...editingService, commissionRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  min="0"
                  max="100"
                  required
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={editingService.isActive}
                  onChange={(e) => setEditingService({ ...editingService, isActive: e.target.checked })}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <label className="text-sm text-gray-700">Service actif</label>
              </div>
              
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Sauvegarder
                </button>
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
