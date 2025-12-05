import { AxiosInstance } from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type ResourceType = 'equipment' | 'room';
type ReservationStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';

export interface ResourceReservation {
  id: string;
  _id?: string;
  resourceId: string;
  resourceType: ResourceType;
  resourceName: string;
  resourceNumber?: string;
  startTime: string;
  expectedEndTime: string;
  durationMinutes: number;
  status: ReservationStatus;
  notes?: string;
  kineId: string;
  kineName?: string;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReservationStats {
  todayMinutes: number;
  activeCount: number;
  scheduledCount: number;
}

interface KineUserShape {
  _id?: string;
}

interface CreateReservationPayload {
  resourceType: ResourceType;
  resourceId: string;
  startTime: string;
  durationMinutes: number;
  notes?: string;
}

interface CompleteReservationOptions {
  notify?: boolean;
  reason?: string;
}

const DEFAULT_STATS: ReservationStats = {
  todayMinutes: 0,
  activeCount: 0,
  scheduledCount: 0
};

const ensureIsoString = (value?: string | Date) => {
  if (!value) {
    return '';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toISOString();
};

const normalizeReservation = (raw: any): ResourceReservation => {
  const id = raw?._id || raw?.id;
  const startTime = ensureIsoString(raw?.startTime);
  const defaultEnd = startTime
    ? new Date(new Date(startTime).getTime() + (raw?.durationMinutes || 0) * 60000).toISOString()
    : '';

  return {
    id,
    _id: raw?._id,
    resourceId: raw?.resourceId || raw?.resource?.toString?.() || raw?.resource || '',
    resourceType: raw?.resourceType,
    resourceName: raw?.resourceName || 'Ressource',
    resourceNumber: raw?.resourceNumber,
    startTime,
    expectedEndTime: ensureIsoString(raw?.expectedEndTime) || defaultEnd,
    durationMinutes: raw?.durationMinutes || 0,
    status: raw?.status,
    notes: raw?.notes,
    kineId: raw?.kineId || raw?.kine?._id || raw?.kine || '',
    kineName: raw?.kineName || (raw?.kine?.firstName ? `${raw.kine.firstName} ${raw.kine.lastName || ''}`.trim() : undefined),
    completedAt: ensureIsoString(raw?.completedAt) || undefined,
    createdAt: ensureIsoString(raw?.createdAt) || undefined,
    updatedAt: ensureIsoString(raw?.updatedAt) || undefined
  } as ResourceReservation;
};

export const useResourceReservations = (apiClient: AxiosInstance, kine?: KineUserShape | null) => {
  const kineId = kine?._id;
  const [reservations, setReservations] = useState<ResourceReservation[]>([]);
  const [stats, setStats] = useState<ReservationStats>(DEFAULT_STATS);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const initialLoadRef = useRef(true);

  const fetchReservations = useCallback(async ({ silent } = { silent: false }) => {
    if (!kineId) {
      setReservations([]);
      setStats(DEFAULT_STATS);
      setLoading(false);
      setIsSyncing(false);
      return;
    }

    if (!silent || initialLoadRef.current) {
      setLoading(true);
    } else {
      setIsSyncing(true);
    }

    try {
      const response = await apiClient.get('reservations', {
        params: { scope: 'my', includeStats: true }
      });
      const payload = Array.isArray(response.data?.reservations)
        ? response.data.reservations
        : Array.isArray(response.data?.data)
          ? response.data.data
          : [];
      setReservations(payload.map(normalizeReservation));
      setStats({ ...DEFAULT_STATS, ...(response.data?.stats || {}) });
      setError(null);
    } catch (err: any) {
      console.error('Reservation sync error:', err);
      setError(err?.response?.data?.message || 'Impossible de synchroniser les réservations');
    } finally {
      setLoading(false);
      setIsSyncing(false);
      initialLoadRef.current = false;
    }
  }, [apiClient, kineId]);

  const refreshReservations = useCallback(async () => {
    await fetchReservations();
  }, [fetchReservations]);

  useEffect(() => {
    if (!kineId) {
      return;
    }

    fetchReservations();

    if (typeof window === 'undefined') {
      return;
    }

    const interval = window.setInterval(() => {
      fetchReservations({ silent: true }).catch(() => {});
    }, 45000);

    return () => window.clearInterval(interval);
  }, [fetchReservations, kineId]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const createReservation = useCallback(async (payload: CreateReservationPayload) => {
    const response = await apiClient.post('reservations', payload);
    const normalized = normalizeReservation(response.data?.reservation || response.data?.data);
    setReservations((prev) => [normalized, ...prev.filter((reservation) => reservation.id !== normalized.id)]);
    await fetchReservations({ silent: true });
    return normalized;
  }, [apiClient, fetchReservations]);

  const completeReservation = useCallback(async (reservationId: string, options?: CompleteReservationOptions) => {
    const response = await apiClient.post(`reservations/${reservationId}/complete`, options || {});
    const normalized = normalizeReservation(response.data?.reservation || response.data?.data);
    setReservations((prev) => prev.map((reservation) => reservation.id === normalized.id ? normalized : reservation));
    await fetchReservations({ silent: true });
    return normalized;
  }, [apiClient, fetchReservations]);

  const cancelReservation = useCallback(async (reservationId: string, reason?: string) => {
    const response = await apiClient.post(`reservations/${reservationId}/cancel`, { reason });
    const normalized = normalizeReservation(response.data?.reservation || response.data?.data);
    setReservations((prev) => prev.map((reservation) => reservation.id === normalized.id ? normalized : reservation));
    await fetchReservations({ silent: true });
    return normalized;
  }, [apiClient, fetchReservations]);

  const getActiveReservationForResource = useCallback((resourceType: ResourceType, resourceId: string, targetKineId?: string) => {
    return reservations.find((reservation) =>
      reservation.resourceType === resourceType &&
      reservation.resourceId === resourceId &&
      reservation.status === 'active' &&
      (!targetKineId || reservation.kineId === targetKineId)
    );
  }, [reservations]);

  const getReservationsForResource = useCallback((resourceType: ResourceType, resourceId: string) => {
    return reservations
      .filter((reservation) =>
        reservation.resourceType === resourceType &&
        reservation.resourceId === resourceId &&
        reservation.status !== 'cancelled' &&
        reservation.status !== 'completed'
      )
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [reservations]);

  const clearActiveReservationsForResource = useCallback((resourceType: ResourceType, resourceId: string, targetKineId?: string) => {
    const nowIso = new Date().toISOString();

    setReservations((prev) => {
      let clearedCount = 0;
      const updatedReservations = prev.map((reservation) => {
        const shouldClear =
          reservation.resourceType === resourceType &&
          reservation.resourceId === resourceId &&
          reservation.status === 'active' &&
          (!targetKineId || reservation.kineId === targetKineId);

        if (shouldClear) {
          clearedCount += 1;
          return {
            ...reservation,
            status: 'completed',
            completedAt: nowIso
          };
        }

        return reservation;
      });

      if (clearedCount > 0) {
        setStats((prevStats) => ({
          ...prevStats,
          activeCount: Math.max(0, prevStats.activeCount - clearedCount)
        }));
      }

      return updatedReservations;
    });
  }, [setStats]);

  return {
    reservations,
    stats,
    loading,
    isSyncing,
    error,
    now,
    createReservation,
    completeReservation,
    cancelReservation,
    getActiveReservationForResource,
    getReservationsForResource,
    refreshReservations,
    clearActiveReservationsForResource
  };
};
