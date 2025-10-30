import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Plus, 
  Edit, 
  Trash2, 
  Search,
  AlertTriangle,
  CheckCircle,
  Image,
  Calendar,
  Wrench
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

interface Equipment {
  _id: string;
  name: string;
  category: string;
  description: string;
  serialNumber: string;
  purchaseDate: string;
  warrantyExpiry?: string;
  status: 'available' | 'in_use' | 'maintenance' | 'out_of_order';
  location: string;
  maintenanceSchedule?: string;
  image?: string;
  usageCount: number;
  lastUsed?: string;
  assignedTo?: string;
  notes?: string;
  createdAt: string;
}

export const EquipmentManagement: React.FC = () => {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);

  const [newEquipment, setNewEquipment] = useState({
    name: '',
    category: '',
    description: '',
    serialNumber: '',
    purchaseDate: '',
    warrantyExpiry: '',
    status: 'available' as Equipment['status'],
    location: '',
    maintenanceSchedule: '',
    image: '',
    notes: ''
  });

  useEffect(() => {
    fetchEquipment();
  }, [searchTerm, statusFilter]);

  const fetchEquipment = async () => {
    try {
      setLoading(true);
      // Simuler des données d'équipement
      const mockEquipment: Equipment[] = [
        {
          _id: '1',
          name: 'Tapis de marche électrique',
          category: 'Rééducation',
          description: 'Tapis de marche pour rééducation avec inclinaison variable',
          serialNumber: 'TM-2024-001',
          purchaseDate: '2024-01-15',
          warrantyExpiry: '2026-01-15',
          status: 'available',
          location: 'Salle de rééducation 1',
          maintenanceSchedule: 'Mensuelle',
          usageCount: 145,
          lastUsed: '2024-03-10',
          createdAt: '2024-01-15'
        },
        {
          _id: '2',
          name: 'Appareil d\'électrostimulation',
          category: 'Électrothérapie',
          description: 'Appareil d\'électrostimulation multi-canaux',
          serialNumber: 'ES-2024-002',
          purchaseDate: '2024-02-01',
          warrantyExpiry: '2027-02-01',
          status: 'in_use',
          location: 'Salle de soins 2',
          maintenanceSchedule: 'Trimestrielle',
          usageCount: 89,
          lastUsed: '2024-03-12',
          assignedTo: 'Ahmed Benali',
          createdAt: '2024-02-01'
        },
        {
          _id: '3',
          name: 'Table de massage hydraulique',
          category: 'Mobilier',
          description: 'Table de massage avec réglage hydraulique',
          serialNumber: 'TM-2023-015',
          purchaseDate: '2023-06-10',
          warrantyExpiry: '2025-06-10',
          status: 'maintenance',
          location: 'Salle de massage',
          maintenanceSchedule: 'Semestrielle',
          usageCount: 567,
          lastUsed: '2024-03-08',
          notes: 'Réparation du système hydraulique en cours',
          createdAt: '2023-06-10'
        }
      ];

      let filteredEquipment = mockEquipment;
      
      if (searchTerm) {
        filteredEquipment = filteredEquipment.filter(eq =>
          eq.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          eq.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
          eq.serialNumber.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }
      
      if (statusFilter) {
        filteredEquipment = filteredEquipment.filter(eq => eq.status === statusFilter);
      }
      
      setEquipment(filteredEquipment);
    } catch (error) {
      toast.error('Erreur lors du chargement des équipements');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEquipment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Simuler la création
      toast.success('Équipement créé avec succès');
      setShowCreateModal(false);
      setNewEquipment({
        name: '',
        category: '',
        description: '',
        serialNumber: '',
        purchaseDate: '',
        warrantyExpiry: '',
        status: 'available',
        location: '',
        maintenanceSchedule: '',
        image: '',
        notes: ''
      });
      fetchEquipment();
    } catch (error) {
      toast.error('Erreur lors de la création');
    }
  };

  const handleUpdateEquipment = async (equipmentId: string, updates: Partial<Equipment>) => {
    try {
      // Simuler la mise à jour
      toast.success('Équipement mis à jour');
      setEditingEquipment(null);
      fetchEquipment();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const handleDeleteEquipment = async (equipmentId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet équipement ?')) return;
    
    try {
      // Simuler la suppression
      toast.success('Équipement supprimé');
      fetchEquipment();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return 'bg-green-100 text-green-800';
      case 'in_use': return 'bg-blue-100 text-blue-800';
      case 'maintenance': return 'bg-yellow-100 text-yellow-800';
      case 'out_of_order': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'available': return 'Disponible';
      case 'in_use': return 'En utilisation';
      case 'maintenance': return 'Maintenance';
      case 'out_of_order': return 'Hors service';
      default: return status;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'available': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'in_use': return <Package className="w-4 h-4 text-blue-500" />;
      case 'maintenance': return <Wrench className="w-4 h-4 text-yellow-500" />;
      case 'out_of_order': return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Équipements</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvel équipement</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher un équipement..."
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
            <option value="available">Disponible</option>
            <option value="in_use">En utilisation</option>
            <option value="maintenance">Maintenance</option>
            <option value="out_of_order">Hors service</option>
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
        ) : equipment.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Aucun équipement trouvé
          </div>
        ) : (
          equipment.map((item) => (
            <div key={item._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                    <Package className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-secondary-900">
                      {item.name}
                    </h3>
                    <p className="text-sm text-secondary-500">{item.category}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  {getStatusIcon(item.status)}
                </div>
              </div>
              
              <p className="text-secondary-600 text-sm mb-4 line-clamp-2">
                {item.description}
              </p>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">N° série:</span>
                  <span className="font-medium">{item.serialNumber}</span>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Localisation:</span>
                  <span className="font-medium">{item.location}</span>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Utilisations:</span>
                  <span className="font-medium">{item.usageCount}</span>
                </div>
                
                {item.lastUsed && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Dernière utilisation:</span>
                    <span className="font-medium">
                      {new Date(item.lastUsed).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                )}
                
                {item.assignedTo && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Assigné à:</span>
                    <span className="font-medium">{item.assignedTo}</span>
                  </div>
                )}
              </div>
              
              <div className="flex items-center justify-between mb-4">
                <span className={`inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(item.status)}`}>
                  {getStatusLabel(item.status)}
                </span>
                
                {item.warrantyExpiry && (
                  <div className="text-xs text-gray-500">
                    <Calendar className="w-3 h-3 inline mr-1" />
                    Garantie: {new Date(item.warrantyExpiry).toLocaleDateString('fr-FR')}
                  </div>
                )}
              </div>
              
              {item.notes && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
                  <p className="text-xs text-yellow-800">{item.notes}</p>
                </div>
              )}
              
              <div className="flex items-center space-x-2">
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

      {/* Create Equipment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Ajouter un nouvel équipement</h2>
            <form onSubmit={handleCreateEquipment} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nom de l'équipement
                  </label>
                  <input
                    type="text"
                    value={newEquipment.name}
                    onChange={(e) => setNewEquipment({ ...newEquipment, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={newEquipment.category}
                    onChange={(e) => setNewEquipment({ ...newEquipment, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  >
                    <option value="">Sélectionner une catégorie</option>
                    <option value="Rééducation">Rééducation</option>
                    <option value="Électrothérapie">Électrothérapie</option>
                    <option value="Mobilier">Mobilier</option>
                    <option value="Diagnostic">Diagnostic</option>
                    <option value="Hygiène">Hygiène</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={newEquipment.description}
                  onChange={(e) => setNewEquipment({ ...newEquipment, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  rows={3}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Numéro de série
                  </label>
                  <input
                    type="text"
                    value={newEquipment.serialNumber}
                    onChange={(e) => setNewEquipment({ ...newEquipment, serialNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Localisation
                  </label>
                  <input
                    type="text"
                    value={newEquipment.location}
                    onChange={(e) => setNewEquipment({ ...newEquipment, location: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date d'achat
                  </label>
                  <input
                    type="date"
                    value={newEquipment.purchaseDate}
                    onChange={(e) => setNewEquipment({ ...newEquipment, purchaseDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Fin de garantie
                  </label>
                  <input
                    type="date"
                    value={newEquipment.warrantyExpiry}
                    onChange={(e) => setNewEquipment({ ...newEquipment, warrantyExpiry: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Statut
                </label>
                <select
                  value={newEquipment.status}
                  onChange={(e) => setNewEquipment({ ...newEquipment, status: e.target.value as Equipment['status'] })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="available">Disponible</option>
                  <option value="in_use">En utilisation</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="out_of_order">Hors service</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (optionnel)
                </label>
                <textarea
                  value={newEquipment.notes}
                  onChange={(e) => setNewEquipment({ ...newEquipment, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  rows={2}
                />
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
    </div>
  );
};