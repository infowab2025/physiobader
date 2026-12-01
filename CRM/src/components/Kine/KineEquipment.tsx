import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  Package,
  ShieldAlert,
  CheckCircle,
  Lock,
  Unlock,
  RefreshCcw,
  Users,
  Clock,
  Timer,
  CalendarClock,
  PlusCircle,
  X,
  XCircle,
  Home,
  MapPin,
} from 'lucide-react';
import { useResourceReservations, ResourceReservation } from '../../hooks/useResourceReservations';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';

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

interface RoomItem {
  _id: string;
  name: string;
  number?: string;
  capacity?: number;
  equipment?: string[];
  specializations?: string[];
}

type ReservationMode = 'now' | 'schedule';

interface ReservationFormState {
  resourceId: string;
  resourceType: 'equipment' | 'room';
  resourceName: string;
  mode: ReservationMode;
  durationMinutes: number;
  startTime: string;
  notes: string;
}

const statusStyles: Record<string, { bg: string; text: string; label: string }> = {
  disponible: {
    bg: 'bg-green-100 text-green-800',
    text: 'text-green-600',
    label: 'Disponible',
  },
  'en utilisation': {
    bg: 'bg-orange-100 text-orange-800',
    text: 'text-orange-600',
    label: 'En utilisation',
  },
  'en maintenance': {
    bg: 'bg-gray-200 text-gray-700',
    text: 'text-gray-500',
    label: 'Maintenance',
  },
};

const formatDateTimeLocal = (date: Date) => {
  const pad = (value: number) => value.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const formatReservationWindow = (reservation: ResourceReservation) => {
  const start = new Date(reservation.startTime);
  const end = reservation.expectedEndTime
    ? new Date(reservation.expectedEndTime)
    : new Date(start.getTime() + reservation.durationMinutes * 60_000);
  const startLabel = start.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const endLabel = end.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${startLabel} → ${endLabel}`;
};

const formatTimeLeft = (reservation: ResourceReservation, now: number) => {
  const start = new Date(reservation.startTime).getTime();
  const end = reservation.expectedEndTime
    ? new Date(reservation.expectedEndTime).getTime()
    : start + reservation.durationMinutes * 60_000;
  const remaining = Math.max(0, end - now);
  const minutes = Math.floor(remaining / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${minutes.toString().padStart(2, '0')}m${seconds.toString().padStart(2, '0')}s`;
};

const formatCountdownToStart = (reservation: ResourceReservation, now: number) => {
  const start = new Date(reservation.startTime).getTime();
  const diff = start - now;
  if (diff <= 0) {
    return '00m00s';
  }
  const minutes = Math.floor(diff / 60_000);
  const seconds = Math.floor((diff % 60_000) / 1000);
  return `${minutes.toString().padStart(2, '0')}m${seconds.toString().padStart(2, '0')}s`;
};

const roomDisplayName = (room: RoomItem) => `${room.name}${room.number ? ` (Salle ${room.number})` : ''}`;

export const KineEquipment: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'equipment' | 'rooms'>('equipment');
  const [reservationForm, setReservationForm] = useState<ReservationFormState | null>(null);
  const [submittingReservation, setSubmittingReservation] = useState(false);
  const completionToastIds = useRef<Set<string>>(new Set());
  const autoCompletionInProgress = useRef<Set<string>>(new Set());

  const {
    reservations,
    stats: reservationStats,
    createReservation,
    completeReservation,
    cancelReservation,
    getActiveReservationForResource,
    getReservationsForResource,
    refreshReservations,
    clearActiveReservationsForResource,
    now,
  } = useResourceReservations(apiClient, user);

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
      toast.error('Erreur lors du chargement du matériel');
    } finally {
      setLoading(false);
    }
  };

  const fetchRooms = async () => {
    try {
      setRoomsLoading(true);
      const response = await apiClient.get('rooms');
      const list = Array.isArray(response.data) ? response.data : response.data?.rooms || [];
      setRooms(list);
    } catch (error) {
      toast.error('Erreur lors du chargement des salles');
    } finally {
      setRoomsLoading(false);
    }
  };

  useEffect(() => {
    fetchEquipment();
  }, []);

  useEffect(() => {
    fetchRooms();
  }, []);

  const filteredEquipment = useMemo(() => {
    return equipment
      .filter((item) =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        (item.description || '').toLowerCase().includes(search.toLowerCase())
      )
      .sort((a, b) => {
        if (a.status === b.status) return a.name.localeCompare(b.name);
        if (a.status === 'disponible') return -1;
        if (b.status === 'disponible') return 1;
        return a.name.localeCompare(b.name);
      });
  }, [equipment, search]);

  const filteredRooms = useMemo(() => {
    return rooms
      .filter((room) => {
        const query = search.toLowerCase();
        return (
          room.name.toLowerCase().includes(query) ||
          (room.number?.toLowerCase().includes(query) ?? false) ||
          (room.equipment || []).some((item) => item.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => (a.number || '').localeCompare(b.number || ''));
  }, [rooms, search]);

  const handleRelease = async (equipmentId: string) => {
    let activeReservation = getActiveReservationForResource('equipment', equipmentId, user?._id);
    if (!activeReservation) {
      activeReservation = reservations.find((reservation) =>
        reservation.resourceType === 'equipment' &&
        reservation.resourceId === equipmentId &&
        reservation.status === 'active' &&
        reservation.kineId === (user?._id || '')
      );
    }
    try {
      setRefreshing(true);
      await apiClient.post(`/equipment/${equipmentId}/release`);
      clearActiveReservationsForResource('equipment', equipmentId, user?._id);
      if (activeReservation) {
        if (!activeReservation.id) {
          toast.error('Réservation invalide, veuillez rafraîchir les données.');
        } else {
          await completeReservation(activeReservation.id, { notify: false, reason: 'manual_release' });
          await refreshReservations();
        }
      }
      setEquipment((prev) => prev.map((equip) => (
        equip._id === equipmentId
          ? { ...equip, status: 'disponible', currentKine: null }
          : equip
      )));
      toast.success('Matériel libéré');
      await fetchEquipment();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de libérer ce matériel');
    } finally {
      setRefreshing(false);
    }
  };

  const handleRoomRelease = async (roomId: string) => {
    let activeReservation = getActiveReservationForResource('room', roomId, user?._id);
    if (!activeReservation) {
      activeReservation = reservations.find((reservation) =>
        reservation.resourceType === 'room' &&
        reservation.resourceId === roomId &&
        reservation.status === 'active' &&
        reservation.kineId === (user?._id || '')
      );
    }
    if (!activeReservation) {
      toast.error('Aucune réservation active pour cette salle');
      return;
    }

    try {
      setRefreshing(true);
      clearActiveReservationsForResource('room', roomId, user?._id);
      if (!activeReservation.id) {
        toast.error('Réservation invalide, veuillez rafraîchir les données.');
      } else {
        await completeReservation(activeReservation.id, { notify: false, reason: 'manual_release' });
        await refreshReservations();
      }
      setRooms((prev) => prev.map((room) => (
        room._id === roomId
          ? { ...room }
          : room
      )));
      toast.success('Salle libérée');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de libérer cette salle');
    } finally {
      setRefreshing(false);
    }
  };

  const openReservationForm = (
    resourceType: 'equipment' | 'room',
    resource: EquipmentItem | RoomItem,
    mode: ReservationMode
  ) => {
    if (!user?._id) {
      toast.error('Connectez-vous pour réserver une ressource');
      return;
    }

    const resourceName = resourceType === 'equipment'
      ? (resource as EquipmentItem).name
      : roomDisplayName(resource as RoomItem);

    const defaultStart = mode === 'now' ? new Date() : new Date(Date.now() + 15 * 60_000);
    setReservationForm({
      resourceId: resource._id,
      resourceType,
      resourceName,
      mode,
      durationMinutes: 30,
      startTime: formatDateTimeLocal(defaultStart),
      notes: '',
    });
  };

  const closeReservationForm = () => setReservationForm(null);

  const handleReservationSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reservationForm) return;

    const startDate = reservationForm.mode === 'now'
      ? new Date()
      : new Date(reservationForm.startTime);

    if (reservationForm.mode === 'schedule' && startDate.getTime() <= Date.now()) {
      toast.error('Choisissez un horaire dans le futur');
      return;
    }

    if (reservationForm.durationMinutes < 5) {
      toast.error('La durée minimale est de 5 minutes');
      return;
    }

    try {
      setSubmittingReservation(true);
      if (reservationForm.resourceType === 'equipment' && reservationForm.mode === 'now') {
        try {
          setRefreshing(true);
          await apiClient.post(`/equipment/${reservationForm.resourceId}/use`);
          await fetchEquipment();
        } finally {
          setRefreshing(false);
        }
      }

      const reservation = await createReservation({
        resourceId: reservationForm.resourceId,
        resourceType: reservationForm.resourceType,
        durationMinutes: reservationForm.durationMinutes,
        startTime: startDate.toISOString(),
        notes: reservationForm.notes,
      });
      await refreshReservations();

      if (reservationForm.resourceType === 'equipment' && reservationForm.mode === 'now') {
        setEquipment((prev) => prev.map((equip) => (
          equip._id === reservation.resourceId
            ? {
                ...equip,
                status: 'en utilisation',
                currentKine: {
                  _id: user?._id || '',
                  firstName: user?.firstName || '',
                  lastName: user?.lastName || ''
                }
              }
            : equip
        )));
      }

      toast.success(
        reservationForm.mode === 'now'
          ? 'Chronomètre lancé pour cette ressource'
          : 'Demande planifiée'
      );
      closeReservationForm();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de créer la réservation');
    } finally {
      setSubmittingReservation(false);
    }
  };

  const kineStats = reservationStats;

  const upcomingReservations = useMemo(
    () => reservations
      .filter((reservation) => reservation.kineId === user?._id && reservation.status === 'scheduled')
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
      .slice(0, 4),
    [reservations, user?._id]
  );

  useEffect(() => {
    const nowTimestamp = Date.now();
    reservations.forEach((reservation) => {
      if (reservation.kineId !== (user?._id || '')) {
        return;
      }

      if (reservation.status === 'completed' && reservation.completedAt) {
        const completedAt = new Date(reservation.completedAt).getTime();
        const isRecent = nowTimestamp - completedAt <= 60_000;
        if (isRecent && !completionToastIds.current.has(reservation.id)) {
          completionToastIds.current.add(reservation.id);
          toast.success(`Chrono terminé pour ${reservation.resourceName}`);
        }
      } else {
        completionToastIds.current.delete(reservation.id);
      }
    });
  }, [reservations, user?._id]);

  const finalizeExpiredReservation = useCallback(async (reservation: ResourceReservation) => {
    if (!reservation?.id || autoCompletionInProgress.current.has(reservation.id)) {
      return;
    }

    autoCompletionInProgress.current.add(reservation.id);
    try {
      if (reservation.resourceType === 'equipment') {
        try {
          await apiClient.post(`/equipment/${reservation.resourceId}/release`);
        } catch (error) {
          console.warn('Auto release equipment error:', error);
        }
        setEquipment((prev) => prev.map((equip) => (
          equip._id === reservation.resourceId
            ? { ...equip, status: 'disponible', currentKine: null }
            : equip
        )));
      }

      await completeReservation(reservation.id, { notify: false, reason: 'auto_timeout' });
      clearActiveReservationsForResource(reservation.resourceType, reservation.resourceId, user?._id);
      await refreshReservations();
    } catch (error) {
      console.error('Auto completion error:', error);
    } finally {
      autoCompletionInProgress.current.delete(reservation.id);
    }
  }, [apiClient, clearActiveReservationsForResource, completeReservation, refreshReservations, setEquipment, user?._id]);

  useEffect(() => {
    if (!user?._id) {
      return;
    }

    reservations.forEach((reservation) => {
      if (reservation.status !== 'active' || reservation.kineId !== user._id) {
        return;
      }
      if (!reservation.expectedEndTime) {
        return;
      }
      const endTime = new Date(reservation.expectedEndTime).getTime();
      if (!endTime || endTime > now) {
        return;
      }
      finalizeExpiredReservation(reservation);
    });
  }, [reservations, user?._id, finalizeExpiredReservation, now]);

  const searchPlaceholder = activeTab === 'equipment'
    ? 'Rechercher un matériel...'
    : 'Rechercher une salle...';

  const resourceSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!search.trim()) return [];
    if (activeTab === 'equipment') {
      return filteredEquipment.slice(0, 8).map((item) => ({
        id: item._id,
        label: item.name,
        description: item.description || undefined,
        meta: item.status
      }));
    }
    return filteredRooms.slice(0, 8).map((room) => ({
      id: room._id,
      label: room.name,
      description: room.number ? `Salle ${room.number}` : undefined,
      meta: `${(room.equipment || []).length} équipement(s)`
    }));
  }, [activeTab, filteredEquipment, filteredRooms, search]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearch(suggestion.label);
    focusSearchTarget(suggestion.id);
  };

  const isLoading = activeTab === 'equipment' ? loading : roomsLoading;
  const hasResults = activeTab === 'equipment' ? filteredEquipment.length > 0 : filteredRooms.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Matériel & Salles</h1>
          <p className="text-secondary-600 text-sm">
            Réservez vos ressources minute par minute et suivez vos chronos en direct.
          </p>
        </div>
        <button
          onClick={() => {
            fetchEquipment();
            fetchRooms();
          }}
          className="flex items-center space-x-2 px-4 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
        >
          <RefreshCcw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Rafraîchir</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-lg flex items-center space-x-3">
          <Clock className="w-10 h-10 text-primary-500" />
          <div>
            <p className="text-sm text-secondary-500">Minutes réservées aujourd'hui</p>
            <p className="text-2xl font-semibold text-secondary-900">{kineStats.todayMinutes} min</p>
          </div>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg flex items-center space-x-3">
          <Timer className="w-10 h-10 text-green-500" />
          <div>
            <p className="text-sm text-secondary-500">Chronos actifs</p>
            <p className="text-2xl font-semibold text-secondary-900">{kineStats.activeCount}</p>
          </div>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg flex items-center space-x-3">
          <CalendarClock className="w-10 h-10 text-purple-500" />
          <div>
            <p className="text-sm text-secondary-500">Demandes planifiées</p>
            <p className="text-2xl font-semibold text-secondary-900">{kineStats.scheduledCount}</p>
          </div>
        </div>
      </div>

      {upcomingReservations.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <CalendarClock className="w-5 h-5 text-primary-500" />
              <h3 className="text-lg font-semibold text-secondary-900">Mes prochaines demandes</h3>
            </div>
            <span className="text-sm text-secondary-500">{upcomingReservations.length} réservation(s)</span>
          </div>
          <div className="space-y-2">
            {upcomingReservations.map((reservation) => (
              <div key={reservation.id} className="flex items-center justify-between text-sm bg-gray-50 rounded-lg px-3 py-2">
                <div>
                  <p className="font-medium text-secondary-900">{reservation.resourceName}</p>
                  <p className="text-secondary-500 text-xs">{formatReservationWindow(reservation)}</p>
                </div>
                <button
                  onClick={async () => {
                    await cancelReservation(reservation.id, 'plan_cancelled');
                    await refreshReservations();
                    toast.success('Demande annulée');
                  }}
                  className="text-xs text-red-600 hover:text-red-800 flex items-center space-x-1"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Annuler</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setActiveTab('equipment')}
              className={`px-4 py-2 text-sm font-medium rounded-md ${
                activeTab === 'equipment' ? 'bg-white shadow text-secondary-900' : 'text-secondary-500'
              }`}
            >
              Matériel
            </button>
            <button
              onClick={() => setActiveTab('rooms')}
              className={`px-4 py-2 text-sm font-medium rounded-md ${
                activeTab === 'rooms' ? 'bg-white shadow text-secondary-900' : 'text-secondary-500'
              }`}
            >
              Salles
            </button>
          </div>
          <div className="relative flex-1 min-w-[240px]">
            <SearchInput
              value={search}
              onChange={setSearch}
              suggestions={resourceSuggestions}
              onSelect={handleSelectSuggestion}
              placeholder={searchPlaceholder}
              ariaLabel="Rechercher une ressource"
            />
          </div>
          {activeTab === 'rooms' && (
            <button
              onClick={() => {
                if (rooms[0]) {
                  openReservationForm('room', rooms[0], 'schedule');
                } else {
                  toast.error('Aucune salle disponible pour le moment');
                }
              }}
              disabled={rooms.length === 0}
              className="inline-flex items-center space-x-2 px-3 py-2 rounded-lg border border-primary-200 text-primary-700 hover:bg-primary-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Nouvelle demande salle</span>
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-secondary-500 py-16">Chargement des ressources...</div>
      ) : !hasResults ? (
        <div className="text-center text-secondary-500 py-16">
          {activeTab === 'equipment' ? 'Aucun matériel correspondant à la recherche.' : 'Aucune salle trouvée.'}
        </div>
      ) : activeTab === 'equipment' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEquipment.map((item) => {
            const statusStyle = statusStyles[item.status];
            const resourceReservations = getReservationsForResource('equipment', item._id);
            const activeReservation = resourceReservations.find((reservation) => reservation.status === 'active');
            const activeByYou = Boolean(activeReservation && activeReservation.kineId === user?._id);
            const usedByYou = Boolean(
              activeByYou ||
              (item.currentKine && (item.currentKine._id === user?._id || item.currentKine.id === user?._id))
            );
            const occupiedByOther = Boolean(
              (activeReservation && !activeByYou) ||
              (!usedByYou && item.status === 'en utilisation' && item.currentKine && item.currentKine._id !== user?._id)
            );
            const reservedByYou = usedByYou;
            const scheduledByYou = resourceReservations.filter((reservation) => reservation.kineId === user?._id && reservation.status === 'scheduled');
            const scheduledByOthers = resourceReservations.filter((reservation) => reservation.kineId !== user?._id && reservation.status === 'scheduled');

            return (
              <div key={item._id} data-search-id={item._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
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

                <div className="space-y-2 text-sm text-secondary-600">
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

                {activeReservation && (
                  <div className={`mt-4 p-3 rounded-lg border ${activeByYou ? 'bg-primary-50 border-primary-100' : 'bg-yellow-50 border-yellow-200'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-secondary-900">
                        {activeByYou ? 'Votre chrono en cours' : `Utilisé par ${activeReservation.kineName || 'un kiné'}`}
                      </span>
                      <span className="text-sm font-semibold text-secondary-900">{formatTimeLeft(activeReservation, now)}</span>
                    </div>
                    <p className="text-xs text-secondary-500 mt-1">
                      Fin prévue à {(activeReservation.expectedEndTime
                        ? new Date(activeReservation.expectedEndTime)
                        : new Date(new Date(activeReservation.startTime).getTime() + activeReservation.durationMinutes * 60_000)
                      ).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    {activeByYou && (
                      <button
                        onClick={() => handleRelease(item._id)}
                        className="mt-2 inline-flex items-center text-xs text-primary-700 hover:text-primary-900"
                      >
                        <Unlock className="w-3 h-3 mr-1" />
                        Libérer maintenant
                      </button>
                    )}
                  </div>
                )}

                {scheduledByYou.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-secondary-500 mb-1">Vos créneaux planifiés</p>
                    <div className="space-y-1">
                      {scheduledByYou.slice(0, 3).map((reservation) => (
                        <div key={reservation.id} className="flex items-center justify-between text-xs bg-gray-50 rounded px-2 py-1">
                          <div>
                            <span className="font-medium text-secondary-900">{formatReservationWindow(reservation)}</span>
                            <span className="ml-2 text-secondary-500">Débute dans {formatCountdownToStart(reservation, now)}</span>
                          </div>
                          <button
                            onClick={async () => {
                              await cancelReservation(reservation.id, 'plan_cancelled');
                              await refreshReservations();
                              toast.success('Demande annulée');
                            }}
                            className="text-red-500 hover:text-red-700"
                            title="Annuler la demande"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {scheduledByOthers.length > 0 && (
                  <div className="mt-4 bg-gray-50 border border-gray-100 rounded-lg p-2 text-xs">
                    <p className="font-semibold text-secondary-600 mb-1">Réservations à venir (autres kinés)</p>
                    <div className="space-y-1">
                      {scheduledByOthers.slice(0, 2).map((reservation) => (
                        <div key={reservation.id} className="flex items-center justify-between text-secondary-600">
                          <span>{reservation.kineName || 'Un kiné'} • {new Date(reservation.startTime).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                          <span className="text-secondary-500">Dans {formatCountdownToStart(reservation, now)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 mt-5">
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
                      onClick={() => openReservationForm('equipment', item, 'now')}
                      disabled={occupiedByOther || item.status === 'en maintenance'}
                      className={`flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border ${
                        occupiedByOther || item.status === 'en maintenance'
                          ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                          : 'border-primary-200 text-primary-700 hover:bg-primary-50'
                      }`}
                    >
                      <Lock className="w-4 h-4 mr-2" />
                      Réserver
                    </button>
                  )}
                  <button
                    onClick={() => openReservationForm('equipment', item, 'schedule')}
                    className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
                  >
                    <CalendarClock className="w-4 h-4 mr-2" />
                    Planifier
                  </button>
                </div>
                {occupiedByOther && (
                  <p className="text-xs text-red-500 mt-2">Matériel occupé par {activeReservation?.kineName || 'un kiné'}.</p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredRooms.map((room) => {
            const roomReservations = getReservationsForResource('room', room._id);
            const activeReservation = roomReservations.find((reservation) => reservation.status === 'active');
            const activeByYou = activeReservation?.kineId === user?._id;
            const scheduledByYou = roomReservations.filter((reservation) => reservation.kineId === user?._id && reservation.status === 'scheduled');
            const scheduledByOthers = roomReservations.filter((reservation) => reservation.kineId !== user?._id && reservation.status === 'scheduled');
            const occupiedByOther = Boolean(activeReservation && !activeByYou);

            return (
              <div key={room._id} data-search-id={room._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center space-x-2">
                      <Home className="w-5 h-5 text-primary-600" />
                      <h3 className="text-lg font-semibold text-secondary-900">{roomDisplayName(room)}</h3>
                    </div>
                    <p className="text-sm text-secondary-500">Capacité {room.capacity || 1} personne(s)</p>
                  </div>
                </div>

                {room.specializations && room.specializations.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs uppercase text-secondary-500">Spécialités</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {room.specializations.map((spec) => (
                        <span key={spec} className="text-xs px-2 py-1 bg-primary-50 text-primary-700 rounded-full">
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {room.equipment && room.equipment.length > 0 && (
                  <div className="mt-3 text-sm text-secondary-600">
                    <p className="text-xs uppercase text-secondary-500">Équipements</p>
                    <p>{room.equipment.join(', ')}</p>
                  </div>
                )}

                {activeReservation && (
                  <div className={`mt-4 p-3 rounded-lg border ${activeByYou ? 'bg-green-50 border-green-100' : 'bg-yellow-50 border-yellow-200'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-secondary-900">
                        {activeByYou ? 'Votre chrono salle' : `Réservée par ${activeReservation.kineName || 'un kiné'}`}
                      </span>
                      <span className="text-sm font-semibold text-secondary-900">{formatTimeLeft(activeReservation, now)}</span>
                    </div>
                    <p className="text-xs text-secondary-500 mt-1">Fin prévue {formatReservationWindow(activeReservation)}</p>
                    {activeByYou && (
                      <button
                        onClick={() => handleRoomRelease(room._id)}
                        className="mt-2 inline-flex items-center text-xs text-primary-700 hover:text-primary-900"
                      >
                        <Unlock className="w-3 h-3 mr-1" />
                        Libérer maintenant
                      </button>
                    )}
                  </div>
                )}

                {scheduledByYou.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-secondary-500 mb-1">Vos créneaux à venir</p>
                    <div className="space-y-1">
                      {scheduledByYou.slice(0, 3).map((reservation) => (
                        <div key={reservation.id} className="flex items-center justify-between text-xs bg-gray-50 rounded px-2 py-1">
                          <div>
                            <span className="font-medium text-secondary-900">{formatReservationWindow(reservation)}</span>
                            <span className="ml-2 text-secondary-500">Débute dans {formatCountdownToStart(reservation, now)}</span>
                          </div>
                          <button
                            onClick={async () => {
                              await cancelReservation(reservation.id, 'plan_cancelled');
                              await refreshReservations();
                              toast.success('Créneau annulé');
                            }}
                            className="text-red-500 hover:text-red-700"
                            title="Annuler le créneau"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {scheduledByOthers.length > 0 && (
                  <div className="mt-4 bg-gray-50 border border-gray-100 rounded-lg p-2 text-xs">
                    <p className="font-semibold text-secondary-600 mb-1">Réservations d'autres kinés</p>
                    <div className="space-y-1">
                      {scheduledByOthers.slice(0, 2).map((reservation) => (
                        <div key={reservation.id} className="flex items-center justify-between text-secondary-600">
                          <span>{reservation.kineName || 'Un kiné'} • {new Date(reservation.startTime).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                          <span className="text-secondary-500">Dans {formatCountdownToStart(reservation, now)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 mt-5">
                  {activeByYou ? (
                    <button
                      onClick={() => handleRoomRelease(room._id)}
                      className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border border-green-200 text-green-700 hover:bg-green-50"
                    >
                      <Unlock className="w-4 h-4 mr-2" />
                      Libérer
                    </button>
                  ) : (
                    <button
                      onClick={() => openReservationForm('room', room, 'now')}
                      disabled={occupiedByOther}
                      className={`flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border ${occupiedByOther
                        ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                        : 'border-primary-200 text-primary-700 hover:bg-primary-50'
                      }`}
                    >
                      <MapPin className="w-4 h-4 mr-2" />
                      Réserver maintenant
                    </button>
                  )}
                  <button
                    onClick={() => openReservationForm('room', room, 'schedule')}
                    className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
                  >
                    <CalendarClock className="w-4 h-4 mr-2" />
                    Demander un créneau
                  </button>
                </div>
                {occupiedByOther && (
                  <p className="text-xs text-red-500 mt-2">Salle occupée par {activeReservation?.kineName || 'un kiné'}.</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {reservationForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase text-secondary-500">Réservation</p>
                <h3 className="text-xl font-semibold text-secondary-900">{reservationForm.resourceName}</h3>
              </div>
              <button onClick={closeReservationForm} className="text-secondary-400 hover:text-secondary-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleReservationSubmit}>
              <div className="flex items-center gap-3">
                {(['now', 'schedule'] as ReservationMode[]).map((modeOption) => (
                  <button
                    key={modeOption}
                    type="button"
                    onClick={() => setReservationForm((prev) => prev && { ...prev, mode: modeOption })}
                    className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium ${
                      reservationForm.mode === modeOption
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-200 text-secondary-600'
                    }`}
                  >
                    {modeOption === 'now' ? 'Maintenant' : 'Planifier'}
                  </button>
                ))}
              </div>

              {reservationForm.mode === 'schedule' && (
                <div>
                  <label className="block text-sm font-medium text-secondary-700 mb-1">Début souhaité</label>
                  <input
                    type="datetime-local"
                    value={reservationForm.startTime}
                    onChange={(e) => setReservationForm((prev) => prev && { ...prev, startTime: e.target.value })}
                    min={formatDateTimeLocal(new Date())}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Durée (minutes)</label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  step={5}
                  value={reservationForm.durationMinutes}
                  onChange={(e) => setReservationForm((prev) => prev && { ...prev, durationMinutes: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={reservationForm.notes}
                  onChange={(e) => setReservationForm((prev) => prev && { ...prev, notes: e.target.value })}
                  placeholder="Précisez l'objectif ou la séance concernée"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeReservationForm}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-secondary-600 hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submittingReservation}
                  className="px-4 py-2 rounded-lg bg-primary-600 text-white font-medium hover:bg-primary-700 disabled:opacity-50"
                >
                  {submittingReservation ? 'Enregistrement...' : 'Lancer la réservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
