import React, { useState, useEffect, useMemo } from 'react';
import { 
  Package, 
  Plus, 
  Edit, 
  Trash2, 
  Download,
  CheckCircle,
  Wrench
} from 'lucide-react';
import { ApiResponse, useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { csvFilename, downloadCsv } from '../../utils/csv';

interface Equipment {
  _id: string;
  name: string;
  description?: string;
  quantity: number;
  status: 'disponible' | 'en utilisation' | 'en maintenance';
  purchaseDate?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const EquipmentManagement: React.FC = () => {
  const { apiClient } = useAuth();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);

  const [newEquipment, setNewEquipment] = useState({
    name: '',
    description: '',
    quantity: 1,
    status: 'disponible' as Equipment['status'],
    purchaseDate: '',
    notes: ''
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'disponible': return 'bg-green-100 text-green-800';
      case 'en utilisation': return 'bg-blue-100 text-blue-800';
      case 'en maintenance': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'disponible': return 'Disponible';
      case 'en utilisation': return 'En utilisation';
      case 'en maintenance': return 'En maintenance';
      default: return status;
    }
  };

  useEffect(() => {
    fetchEquipment();
  }, [statusFilter]);

  const fetchEquipment = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get<ApiResponse<Equipment[]>>('equipment', {
        params: {
          status: statusFilter || undefined
        }
      });
      if (response.data.success) {
        setEquipment(response.data.data);
      } else {
        toast.error(response.data.error || 'Erreur lors du chargement des équipements');
      }
    } catch (error) {
      toast.error('Erreur lors du chargement des équipements');
    } finally {
      setLoading(false);
    }
  };

  const filteredEquipment = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return equipment;
    return equipment.filter((item) =>
      `${item.name} ${item.description || ''} ${item.notes || ''}`.toLowerCase().includes(term)
    );
  }, [equipment, searchTerm]);

  const equipmentSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredEquipment.slice(0, 8).map((item) => ({
      id: item._id,
      label: item.name,
      description: item.description || undefined,
      meta: getStatusLabel(item.status)
    }));
  }, [filteredEquipment, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    const item = equipment.find((entry) => entry._id === suggestion.id);
    if (item) {
      setEditingEquipment(item);
    }
    focusSearchTarget(suggestion.id);
  };

  const exportEquipmentCsv = () => {
    downloadCsv<Equipment>(csvFilename('equipements'), [
      { header: 'Nom', accessor: (item) => item.name },
      { header: 'Description', accessor: (item) => item.description || '' },
      { header: 'Quantité', accessor: (item) => item.quantity },
      { header: 'Statut', accessor: (item) => getStatusLabel(item.status) },
      {
        header: "Date d'achat",
        accessor: (item) =>
          item.purchaseDate ? new Date(item.purchaseDate).toLocaleDateString('fr-FR') : ''
      },
      { header: 'Notes', accessor: (item) => item.notes || '' },
      {
        header: 'Créé le',
        accessor: (item) =>
          item.createdAt ? new Date(item.createdAt).toLocaleDateString('fr-FR') : ''
      }
    ], filteredEquipment);

    toast.success(`${filteredEquipment.length} équipement(s) exporté(s)`);
  };

  const handleCreateEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await apiClient.post<ApiResponse<Equipment>>('equipment', newEquipment);
      if (response.data.success) {
        toast.success('Équipement créé avec succès');
        setShowCreateModal(false);
        setNewEquipment({ name: '', quantity: 1, status: 'disponible', description: '', purchaseDate: '', notes: '' });
        fetchEquipment();
      } else {
        toast.error(response.data.error || 'Erreur lors de la création');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Erreur lors de la création');
    }
  };

  const handleUpdateEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEquipment) return;

    try {
      const response = await apiClient.put<ApiResponse<Equipment>>(`equipment/${editingEquipment._id}`, editingEquipment);
      if (response.data.success) {
        toast.success('Équipement mis à jour avec succès');
        setEditingEquipment(null);
        fetchEquipment();
      } else {
        toast.error(response.data.error || 'Erreur lors de la mise à jour');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Erreur lors de la mise à jour');
    }
  };

  const handleDeleteEquipment = async (equipmentId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cet équipement ?')) {
      try {
        const response = await apiClient.delete<ApiResponse<any>>(`equipment/${equipmentId}`);
        if (response.data.success) {
          toast.success('Équipement supprimé avec succès');
          fetchEquipment();
        } else {
          toast.error(response.data.error || 'Erreur lors de la suppression');
        }
      } catch (error: any) {
        toast.error(error.response?.data?.error || 'Erreur lors de la suppression');
      }
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'disponible': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'en utilisation': return <Package className="w-4 h-4 text-blue-500" />;
      case 'en maintenance': return <Wrench className="w-4 h-4 text-yellow-500" />;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Équipements</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportEquipmentCsv}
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
            <span>Nouvel équipement</span>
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
              suggestions={equipmentSuggestions}
              onSelect={handleSelectSuggestion}
              placeholder="Rechercher un équipement..."
              ariaLabel="Rechercher un équipement"
            />
          </div>
          
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Tous les statuts</option>
            <option value="disponible">Disponible</option>
            <option value="en utilisation">En utilisation</option>
            <option value="en maintenance">En maintenance</option>
          </select>
          
          <button
            onClick={fetchEquipment}
            className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Actualiser
          </button>
        </div>
      </div>

      {/* Equipment Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Chargement...
          </div>
        ) : filteredEquipment.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Aucun équipement trouvé
          </div>
        ) : (
          filteredEquipment.map((item) => (
            <div key={item._id} data-search-id={item._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow flex flex-col">
              <div className="flex-grow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                      <Package className="w-6 h-6 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-secondary-900">
                        {item.name}
                      </h3>
                      <span className={`inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(item.status)}`}>
                        {getStatusLabel(item.status)}
                      </span>
                    </div>
                  </div>
                </div>
                
                <p className="text-secondary-600 text-sm mb-4 line-clamp-2">
                  {item.description || 'Pas de description'}
                </p>
                
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Quantité:</span>
                    <span className="font-medium">{item.quantity}</span>
                  </div>
                  {item.purchaseDate && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Date d'achat:</span>
                      <span className="font-medium">
                        {new Date(item.purchaseDate).toLocaleDateString('fr-FR')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2 mt-auto">
                <button
                  onClick={() => setEditingEquipment(item)}
                  className="flex-1 flex items-center justify-center space-x-1 bg-primary-50 text-primary-600 py-2 rounded-lg hover:bg-primary-100 transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  <span>Modifier</span>
                </button>
                <button
                  onClick={() => handleDeleteEquipment(item._id)}
                  className="flex items-center justify-center bg-red-50 text-red-600 p-2 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create/Edit Modals */}
      {(showCreateModal || editingEquipment) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">
              {editingEquipment ? 'Modifier l\'équipement' : 'Ajouter un nouvel équipement'}
            </h2>
            <form onSubmit={editingEquipment ? handleUpdateEquipment : handleCreateEquipment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom</label>
                <input
                  type="text"
                  value={editingEquipment ? editingEquipment.name : newEquipment.name}
                  onChange={(e) => editingEquipment 
                    ? setEditingEquipment({ ...editingEquipment, name: e.target.value })
                    : setNewEquipment({ ...newEquipment, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={editingEquipment ? editingEquipment.description : newEquipment.description}
                  onChange={(e) => editingEquipment
                    ? setEditingEquipment({ ...editingEquipment, description: e.target.value })
                    : setNewEquipment({ ...newEquipment, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantité</label>
                  <input
                    type="number"
                    value={editingEquipment ? editingEquipment.quantity : newEquipment.quantity}
                    onChange={(e) => editingEquipment
                      ? setEditingEquipment({ ...editingEquipment, quantity: parseInt(e.target.value) })
                      : setNewEquipment({ ...newEquipment, quantity: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                    min="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                  <select
                    value={editingEquipment ? editingEquipment.status : newEquipment.status}
                    onChange={(e) => editingEquipment
                      ? setEditingEquipment({ ...editingEquipment, status: e.target.value as Equipment['status'] })
                      : setNewEquipment({ ...newEquipment, status: e.target.value as Equipment['status'] })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="disponible">Disponible</option>
                    <option value="en utilisation">En utilisation</option>
                    <option value="en maintenance">En maintenance</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date d'achat</label>
                <input
                  type="date"
                  value={editingEquipment && editingEquipment.purchaseDate ? editingEquipment.purchaseDate.split('T')[0] : newEquipment.purchaseDate}
                  onChange={(e) => editingEquipment
                    ? setEditingEquipment({ ...editingEquipment, purchaseDate: e.target.value })
                    : setNewEquipment({ ...newEquipment, purchaseDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={editingEquipment ? editingEquipment.notes : newEquipment.notes}
                  onChange={(e) => editingEquipment
                    ? setEditingEquipment({ ...editingEquipment, notes: e.target.value })
                    : setNewEquipment({ ...newEquipment, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  rows={2}
                />
              </div>
              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600"
                >
                  {editingEquipment ? 'Enregistrer' : 'Créer'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowCreateModal(false); setEditingEquipment(null); }}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400"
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