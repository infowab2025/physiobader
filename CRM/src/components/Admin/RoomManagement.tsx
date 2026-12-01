import React, { useState, useEffect, useMemo } from 'react';
import { 
  Home, 
  Plus, 
  Edit, 
  Trash2, 
  Download,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { csvFilename, downloadCsv } from '../../utils/csv';

interface Room {
  _id: string;
  name: string;
  number: string;
  capacity: number;
  equipment: string[];
  specializations: string[];
  assignedKines: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    specialization: string;
  }>;
  isActive: boolean;
  schedule: {
    [key: string]: {
      start: string;
      end: string;
      isOpen: boolean;
    };
  };
  createdAt: string;
}

interface Kine {
  _id: string;
  firstName: string;
  lastName: string;
  specialization: string;
}

interface RoomFormState {
  name: string;
  number: string;
  capacity: number;
  equipment: string[];
  specializations: string[];
  assignedKines: string[];
  schedule: Room['schedule'];
  isActive: boolean;
}

interface EquipmentOption {
  _id: string;
  name: string;
}

const specializationLabels = {
  reeducation: 'Rééducation',
  amincissement: 'Amincissement',
  cupping: 'Cupping Therapy',
  cryotherapie: 'Cryothérapie',
  soins_visage: 'Soins Visage',
  laser: 'Laser',
  drainage: 'Drainage Lymphatique'
};

const defaultScheduleTemplate: Room['schedule'] = {
  monday: { start: '08:00', end: '18:00', isOpen: true },
  tuesday: { start: '08:00', end: '18:00', isOpen: true },
  wednesday: { start: '08:00', end: '18:00', isOpen: true },
  thursday: { start: '08:00', end: '18:00', isOpen: true },
  friday: { start: '08:00', end: '18:00', isOpen: true },
  saturday: { start: '09:00', end: '17:00', isOpen: true },
  sunday: { start: '10:00', end: '16:00', isOpen: false }
};

const cloneSchedule = (source?: Room['schedule']): Room['schedule'] => {
  const base = source || defaultScheduleTemplate;
  return Object.keys(defaultScheduleTemplate).reduce((acc, day) => {
    const defaults = defaultScheduleTemplate[day as keyof Room['schedule']];
    const value = base?.[day as keyof Room['schedule']];
    acc[day as keyof Room['schedule']] = {
      start: value?.start || defaults.start,
      end: value?.end || defaults.end,
      isOpen: value?.isOpen ?? defaults.isOpen
    };
    return acc;
  }, {} as Room['schedule']);
};

const createEmptyRoomForm = (): RoomFormState => ({
  name: '',
  number: '',
  capacity: 1,
  equipment: [''],
  specializations: [],
  assignedKines: [],
  schedule: cloneSchedule(),
  isActive: true
});

const mapRoomToForm = (room: Room): RoomFormState => ({
  name: room.name || '',
  number: room.number || '',
  capacity: room.capacity || 1,
  equipment: room.equipment?.length ? [...room.equipment] : [''],
  specializations: room.specializations || [],
  assignedKines: room.assignedKines?.map((kine) => kine._id) || [],
  schedule: cloneSchedule(room.schedule),
  isActive: room.isActive ?? true
});

const buildRoomPayload = (form: RoomFormState) => ({
  name: form.name.trim(),
  number: form.number.trim(),
  capacity: form.capacity,
  equipment: form.equipment.map((eq) => eq.trim()).filter(Boolean),
  specializations: form.specializations,
  assignedKines: form.assignedKines,
  schedule: form.schedule,
  isActive: form.isActive
});

export const RoomManagement: React.FC = () => {
  const { apiClient } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [kines, setKines] = useState<Kine[]>([]);
  const [equipmentOptions, setEquipmentOptions] = useState<EquipmentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [newRoom, setNewRoom] = useState<RoomFormState>(createEmptyRoomForm());
  const [editRoomForm, setEditRoomForm] = useState<RoomFormState>(createEmptyRoomForm());

  useEffect(() => {
    fetchRooms();
    fetchKines();
    fetchEquipmentOptions();
  }, []);

  const fetchRooms = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('rooms');
      const payload = Array.isArray(response.data) ? response.data : response.data?.rooms || [];
      setRooms(payload);
    } catch (error) {
      toast.error('Erreur lors du chargement des salles');
    } finally {
      setLoading(false);
    }
  };

  const fetchKines = async () => {
    try {
      const response = await apiClient.get('users/role/kines');
      const payload = response.data?.data || response.data?.kines || response.data || [];
      setKines(Array.isArray(payload) ? payload : []);
    } catch (error) {
      console.error('Erreur lors du chargement des kinés');
    }
  };

  const fetchEquipmentOptions = async () => {
    try {
      const response = await apiClient.get('equipment');
      const payload = Array.isArray(response.data?.data)
        ? response.data.data
        : Array.isArray(response.data)
          ? response.data
          : [];
      const normalized = payload
        .map((item: any) => ({
          _id: item._id || item.id,
          name: item.name || 'Équipement'
        }))
        .filter((item: EquipmentOption) => item._id && item.name);
      setEquipmentOptions(normalized);
    } catch (error) {
      console.error('Erreur lors du chargement des équipements');
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const roomData = buildRoomPayload(newRoom);
      await apiClient.post('rooms', roomData);
      toast.success('Salle créée avec succès');
      setShowCreateModal(false);
      resetNewRoom();
      fetchRooms();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création');
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette salle ?')) return;
    
    try {
      await apiClient.delete(`rooms/${roomId}`);
      toast.success('Salle supprimée');
      fetchRooms();
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const resetNewRoom = () => {
    setNewRoom(createEmptyRoomForm());
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setEditRoomForm(mapRoomToForm(room));
  };

  const closeEditModal = () => {
    setEditingRoom(null);
    setEditRoomForm(createEmptyRoomForm());
  };

  const handleEditRoomSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingRoom) return;
    try {
      const payload = buildRoomPayload(editRoomForm);
      await apiClient.put(`rooms/${editingRoom._id}`, payload);
      toast.success('Salle mise à jour');
      closeEditModal();
      fetchRooms();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
    }
  };

  const filteredRooms = useMemo(() => {
    if (!searchTerm.trim()) return rooms;
    const term = searchTerm.toLowerCase();
    return rooms.filter((room) =>
      room.name.toLowerCase().includes(term) || room.number.toLowerCase().includes(term)
    );
  }, [rooms, searchTerm]);

  const roomSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredRooms.slice(0, 8).map((room) => ({
      id: room._id,
      label: room.name,
      description: `Salle ${room.number}`,
      meta: `${room.capacity} place(s)`
    }));
  }, [filteredRooms, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    const room = rooms.find((item) => item._id === suggestion.id);
    if (room) {
      openEditModal(room);
    }
    focusSearchTarget(suggestion.id);
  };

  const exportRoomsCsv = () => {
    downloadCsv<Room>(csvFilename('salles'), [
      { header: 'Nom', accessor: (room) => room.name },
      { header: 'Numéro', accessor: (room) => room.number },
      { header: 'Capacité', accessor: (room) => room.capacity },
      { header: 'Équipements', accessor: (room) => (room.equipment || []).join(' | ') },
      { header: 'Spécialisations', accessor: (room) => (room.specializations || []).join(' | ') },
      {
        header: 'Kinés assignés',
        accessor: (room) =>
          (room.assignedKines || [])
            .map((kine) => `${kine.firstName} ${kine.lastName}`)
            .join(' | ')
      },
      { header: 'Statut', accessor: (room) => (room.isActive ? 'Active' : 'Inactive') },
      {
        header: 'Créée le',
        accessor: (room) => new Date(room.createdAt).toLocaleDateString('fr-FR')
      }
    ], filteredRooms);

    toast.success(`${filteredRooms.length} salle(s) exportée(s)`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Gestion des Salles</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportRoomsCsv}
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
            <span>Nouvelle salle</span>
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="relative">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            suggestions={roomSuggestions}
            onSelect={handleSelectSuggestion}
            placeholder="Rechercher une salle..."
            ariaLabel="Rechercher une salle"
          />
        </div>
      </div>

      {/* Rooms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Chargement...
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            Aucune salle trouvée
          </div>
        ) : (
          filteredRooms.map((room) => (
            <div key={room._id} data-search-id={room._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                    <Home className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-secondary-900">
                      {room.name}
                    </h3>
                    {room.number && room.number.toLowerCase() !== room.name.toLowerCase() && (
                      <p className="text-sm text-secondary-500">Salle {room.number}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-1">
                  {room.isActive ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </div>
              </div>
              
              <div className="space-y-3 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Capacité</span>
                  <span className="font-medium">{room.capacity} personne(s)</span>
                </div>
                
                <div className="text-sm">
                  <span className="text-gray-500">Spécialisations:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {room.specializations.map((spec, index) => (
                      <span key={index} className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
                        {specializationLabels[spec as keyof typeof specializationLabels]}
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="text-sm">
                  <span className="text-gray-500">Kinés assignés:</span>
                  <div className="mt-1">
                    {room.assignedKines.length > 0 ? (
                      room.assignedKines.map((kine, index) => (
                        <div key={index} className="text-xs text-secondary-700">
                          {kine.firstName} {kine.lastName}
                        </div>
                      ))
                    ) : (
                      <span className="text-xs text-gray-400">Aucun kiné assigné</span>
                    )}
                  </div>
                </div>

                {room.equipment.length > 0 && (
                  <div className="text-sm">
                    <span className="text-gray-500">Équipements:</span>
                    <div className="text-xs text-secondary-600 mt-1 whitespace-pre-line">
                      {room.equipment.join(', ')}
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => openEditModal(room)}
                  className="flex-1 flex items-center justify-center space-x-1 bg-primary-50 text-primary-600 py-2 rounded-lg hover:bg-primary-100 transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  <span>Modifier</span>
                </button>
                <button
                  onClick={() => handleDeleteRoom(room._id)}
                  className="flex items-center justify-center bg-red-50 text-red-600 p-2 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Créer une nouvelle salle</h2>
            <RoomForm
              formState={newRoom}
              setFormState={setNewRoom}
              kines={kines}
              equipmentOptions={equipmentOptions}
              onSubmit={handleCreateRoom}
              submitLabel="Créer"
              onCancel={() => {
                setShowCreateModal(false);
                resetNewRoom();
              }}
            />
          </div>
        </div>
      )}

      {editingRoom && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Modifier {editingRoom.name}</h2>
            <RoomForm
              formState={editRoomForm}
              setFormState={setEditRoomForm}
              kines={kines}
              equipmentOptions={equipmentOptions}
              onSubmit={handleEditRoomSubmit}
              submitLabel="Enregistrer"
              onCancel={closeEditModal}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface RoomFormProps {
  formState: RoomFormState;
  setFormState: React.Dispatch<React.SetStateAction<RoomFormState>>;
  kines: Kine[];
  equipmentOptions: EquipmentOption[];
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  onCancel: () => void;
}

const RoomForm: React.FC<RoomFormProps> = ({ formState, setFormState, kines, equipmentOptions, onSubmit, submitLabel, onCancel }) => {
  const equipmentText = useMemo(() => formState.equipment.join('\n'), [formState.equipment]);
  const normalizedEquipment = useMemo(() => formState.equipment.filter(Boolean), [formState.equipment]);

  const handleEquipmentChange = (value: string) => {
    const entries = value
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);
    setFormState((prev) => ({ ...prev, equipment: entries.length ? entries : [''] }));
  };

  const toggleEquipmentOption = (name: string, checked: boolean) => {
    setFormState((prev) => {
      const current = prev.equipment.filter(Boolean);
      const updated = checked
        ? Array.from(new Set([...current, name]))
        : current.filter((item) => item !== name);
      return {
        ...prev,
        equipment: updated.length ? updated : ['']
      };
    });
  };

  const toggleSpecialization = (key: string, checked: boolean) => {
    setFormState((prev) => ({
      ...prev,
      specializations: checked
        ? [...prev.specializations, key]
        : prev.specializations.filter((spec) => spec !== key)
    }));
  };

  const toggleKine = (kineId: string, checked: boolean) => {
    setFormState((prev) => ({
      ...prev,
      assignedKines: checked
        ? [...prev.assignedKines, kineId]
        : prev.assignedKines.filter((id) => id !== kineId)
    }));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Nom de la salle</label>
          <input
            type="text"
            value={formState.name}
            onChange={(e) => setFormState((prev) => ({ ...prev, name: e.target.value }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Numéro</label>
          <input
            type="text"
            value={formState.number}
            onChange={(e) => setFormState((prev) => ({ ...prev, number: e.target.value }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Capacité</label>
          <input
            type="number"
            min="1"
            value={formState.capacity}
            onChange={(e) => setFormState((prev) => ({ ...prev, capacity: Number(e.target.value) }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            required
          />
        </div>
        <div className="flex items-center space-x-3">
          <label className="text-sm font-medium text-gray-700">Statut</label>
          <label className="flex items-center space-x-2 text-sm text-secondary-700">
            <input
              type="checkbox"
              checked={formState.isActive}
              onChange={(e) => setFormState((prev) => ({ ...prev, isActive: e.target.checked }))}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <span>{formState.isActive ? 'Active' : 'Inactive'}</span>
          </label>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Spécialisations proposées</label>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(specializationLabels).map(([key, label]) => (
            <label key={key} className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={formState.specializations.includes(key)}
                onChange={(e) => toggleSpecialization(key, e.target.checked)}
                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <span className="text-sm">{label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Kinés assignés</label>
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {kines.length === 0 ? (
            <p className="text-xs text-gray-400">Aucun kiné disponible</p>
          ) : (
            kines.map((kine) => (
              <label key={kine._id} className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={formState.assignedKines.includes(kine._id)}
                  onChange={(e) => toggleKine(kine._id, e.target.checked)}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <span className="text-sm">
                  {kine.firstName} {kine.lastName} - {kine.specialization || 'Spécialité'}
                </span>
              </label>
            ))
          )}
        </div>
      </div>

      {equipmentOptions.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Équipements disponibles</label>
          <p className="text-xs text-gray-500 mb-2">Sélectionnez rapidement les équipements déjà recensés dans votre stock.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto border border-gray-200 rounded-lg p-3">
            {equipmentOptions.map((option) => (
              <label key={option._id} className="flex items-center space-x-2 text-sm">
                <input
                  type="checkbox"
                  checked={normalizedEquipment.includes(option.name)}
                  onChange={(e) => toggleEquipmentOption(option.name, e.target.checked)}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                />
                <span>{option.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Équipements (une ligne par élément)</label>
        <textarea
          value={equipmentText}
          onChange={(e) => handleEquipmentChange(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500"
          rows={4}
          placeholder="Table de massage\nPressothérapie"
        />
      </div>

      <div className="flex space-x-3 pt-2">
        <button
          type="submit"
          className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          {submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
        >
          Annuler
        </button>
      </div>
    </form>
  );
};
