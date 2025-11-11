import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  Package,
  ShieldAlert,
  CheckCircle,
  Lock,
  Unlock,
  RefreshCcw,
  Search,
  Users
} from 'lucide-react';

interface EquipmentItem {
  _id: string;
  name: string;
  description?: string;
  quantity: number;
  status: 'disponible' | 'en utilisation' | 'en maintenance';
  currentKine?: {
    _id: string;
    firstName: string;
    lastName: string;
  } | null;
  notes?: string;
}

const statusStyles: Record<string, { bg: string; text: string; label: string }> = {
  disponible: {
    bg: 'bg-green-100 text-green-800',
    text: 'text-green-600',
    label: 'Disponible'
  },
  'en utilisation': {
    bg: 'bg-orange-100 text-orange-800',
    text: 'text-orange-600',
    label: 'En utilisation'
  },
  'en maintenance': {
    bg: 'bg-gray-200 text-gray-700',
    text: 'text-gray-500',
    label: 'Maintenance'
  }
};

export const KineEquipment: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchEquipment = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('equipment');
      const list = Array.isArray(response.data?.data)
        ? response.data.data
        : Array.isArray(response.data)
          ? response.data
          : [];
      setEquipment(list);
    } catch (error) {
      toast.error("Erreur lors du chargement du matériel");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEquipment();
  }, []);

  const filteredEquipment = useMemo(() => {
    return equipment.filter(item =>
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(search.toLowerCase())
    ).sort((a, b) => {
      if (a.status === b.status) return a.name.localeCompare(b.name);
      if (a.status === 'disponible') return -1;
      if (b.status === 'disponible') return 1;
      return a.name.localeCompare(b.name);
    });
  }, [equipment, search]);

  const isReservedByOther = (item: EquipmentItem) => {
    if (item.status !== 'en utilisation') return false;
    if (!item.currentKine) return false;
    return item.currentKine._id !== user?._id;
  };

  const handleUse = async (equipmentId: string) => {
    try {
      setRefreshing(true);
      await apiClient.post(`/equipment/${equipmentId}/use`);
      toast.success('Matériel réservé');
      await fetchEquipment();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de réserver ce matériel');
    } finally {
      setRefreshing(false);
    }
  };

  const handleRelease = async (equipmentId: string) => {
    try {
      setRefreshing(true);
      await apiClient.post(`/equipment/${equipmentId}/release`);
      toast.success('Matériel libéré');
      await fetchEquipment();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de libérer ce matériel');
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Matériel disponible</h1>
          <p className="text-secondary-600 text-sm">Réservez uniquement les équipements non utilisés par d'autres kinés.</p>
        </div>
        <button
          onClick={fetchEquipment}
          className="flex items-center space-x-2 px-4 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
        >
          <RefreshCcw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Rafraîchir</span>
        </button>
      </div>

      <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Rechercher un matériel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center text-secondary-500 py-16">Chargement du stock...</div>
      ) : filteredEquipment.length === 0 ? (
        <div className="text-center text-secondary-500 py-16">Aucun matériel correspondant à la recherche.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEquipment.map(item => {
            const statusStyle = statusStyles[item.status];
            const reservedByOther = isReservedByOther(item);
            const reservedByYou = item.status === 'en utilisation' && item.currentKine?._id === user?._id;

            return (
              <div key={item._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <Package className="w-5 h-5 text-primary-600" />
                      <h3 className="text-lg font-semibold text-secondary-900">{item.name}</h3>
                    </div>
                    {item.description && (
                      <p className="text-sm text-secondary-500 mt-1">{item.description}</p>
                    )}
                  </div>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${statusStyle.bg}`}>
                    {statusStyle.label}
                  </span>
                </div>

                <div className="space-y-2 text-sm text-secondary-600 mb-4">
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span>Quantité: {item.quantity}</span>
                  </div>
                  {item.currentKine && (
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-secondary-500" />
                      <span>
                        Utilisé par {item.currentKine._id === user?._id ? 'vous' : `${item.currentKine.firstName} ${item.currentKine.lastName}`}
                      </span>
                    </div>
                  )}
                  {item.notes && (
                    <div className="flex items-center space-x-2">
                      <ShieldAlert className="w-4 h-4 text-yellow-500" />
                      <span>{item.notes}</span>
                    </div>
                  )}
                </div>

                <div className="flex space-x-3">
                  {reservedByYou ? (
                    <button
                      onClick={() => handleRelease(item._id)}
                      className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <Unlock className="w-4 h-4 mr-2" />
                      Libérer
                    </button>
                  ) : (
                    <button
                      onClick={() => handleUse(item._id)}
                      disabled={reservedByOther || item.status === 'en maintenance'}
                      className={`flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border ${reservedByOther || item.status === 'en maintenance'
                        ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'border-primary-200 text-primary-700 hover:bg-primary-50'
                      }`}
                    >
                      <Lock className="w-4 h-4 mr-2" />
                      Utiliser
                    </button>
                  )}
                </div>
                {reservedByOther && (
                  <p className="text-xs text-red-500 mt-2">Déjà utilisé par un autre kiné.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
