import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  UserRound,
  MapPin,
  ClipboardList,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Stethoscope
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';

interface AppointmentService {
  name: string;
  category?: string;
}

interface AppointmentKine {
  firstName: string;
  lastName: string;
  specialization?: string;
}

interface AppointmentRoom {
  name?: string;
  number?: string;
}

type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show';

interface Appointment {
  _id: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  service?: AppointmentService;
  kine?: AppointmentKine;
  room?: AppointmentRoom;
  notes?: string;
  amount: number;
  finalAmount?: number;
  isPaid?: boolean;
}

type AppointmentStatusFilter = AppointmentStatus | 'all';

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'Planifié',
  completed: 'Terminé',
  cancelled: 'Annulé',
  no_show: 'Absent'
};

const STATUS_COLORS: Record<AppointmentStatus, string> = {
  scheduled: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
  no_show: 'bg-yellow-100 text-yellow-800'
};

const statusFilterOptions: { value: AppointmentStatusFilter; label: string }[] = [
  { value: 'all', label: 'Tous les statuts' },
  { value: 'scheduled', label: 'Planifié' },
  { value: 'completed', label: 'Terminé' },
  { value: 'cancelled', label: 'Annulé' },
  { value: 'no_show', label: 'Absent' }
];

const formatDateLabel = (value: string) => {
  if (!value) return '';
  return new Date(value).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  });
};

export const PatientAppointments: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<{ search: string; date: string; status: AppointmentStatusFilter }>({
    search: '',
    date: '',
    status: 'all'
  });

  useEffect(() => {
    if (!user?._id) return;

    const fetchAppointments = async () => {
      try {
        setLoading(true);
        const params: Record<string, string> = { limit: '500' };

        if (filters.status !== 'all') {
          params.status = filters.status;
        }

        if (filters.date) {
          params.startDate = filters.date;
          params.endDate = filters.date;
        }

        const response = await apiClient.get('appointments', { params });
        setAppointments(response.data.appointments || []);
      } catch (error) {
        console.error('Erreur lors du chargement des rendez-vous patient:', error);
        toast.error('Impossible de charger vos rendez-vous pour le moment.');
      } finally {
        setLoading(false);
      }
    };

    fetchAppointments();
  }, [apiClient, user?._id, filters.status, filters.date]);

  const searchSuggestions = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    const matching = appointments.filter((appointment) => {
      if (!term) return true;
      const haystack = [
        appointment.service?.name,
        appointment.service?.category,
        appointment.kine ? `${appointment.kine.firstName} ${appointment.kine.lastName}` : '',
        appointment.room?.name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });

    return matching.slice(0, 8).map((appointment) => ({
      id: appointment._id,
      label: appointment.service?.name || 'Séance de kinésithérapie',
      description: appointment.kine
        ? `${appointment.kine.firstName} ${appointment.kine.lastName}`
        : appointment.service?.category || undefined,
      meta: new Date(`${appointment.date}T${appointment.time}`).toLocaleDateString('fr-FR')
    }));
  }, [appointments, filters.search]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setFilters((prev) => ({ ...prev, search: suggestion.label }));
    focusSearchTarget(suggestion.id);
  };

  const filteredAppointments = useMemo(() => {
    const search = filters.search.trim().toLowerCase();

    const filtered = appointments.filter((appointment) => {
      if (!search) return true;

      const haystack = [
        appointment.service?.name,
        appointment.service?.category,
        appointment.kine ? `${appointment.kine.firstName} ${appointment.kine.lastName}` : '',
        appointment.room?.name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(search);
    });

    return filtered.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time}`);
      const dateB = new Date(`${b.date}T${b.time}`);
      return dateA.getTime() - dateB.getTime();
    });
  }, [appointments, filters.search]);

  const appointmentStats = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcoming = appointments.filter((appointment) => {
      const appointmentDate = new Date(appointment.date);
      appointmentDate.setHours(0, 0, 0, 0);
      return appointment.status === 'scheduled' && appointmentDate >= today;
    }).length;

    const completed = appointments.filter((appointment) => appointment.status === 'completed').length;
    const cancelled = appointments.filter((appointment) => appointment.status === 'cancelled').length;

    return [
      {
        label: 'À venir',
        value: upcoming,
        description: 'Rendez-vous confirmés',
        icon: CalendarDays,
        badgeClass: 'bg-blue-50 text-blue-700'
      },
      {
        label: 'Terminé',
        value: completed,
        description: 'Séances réalisées',
        icon: CheckCircle2,
        badgeClass: 'bg-green-50 text-green-700'
      },
      {
        label: 'Annulé',
        value: cancelled,
        description: 'Rendez-vous annulés',
        icon: AlertCircle,
        badgeClass: 'bg-red-50 text-red-700'
      }
    ];
  }, [appointments]);

  if (user && user.role !== 'patient') {
    return (
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <p className="text-secondary-700">Cette section est réservée aux patients.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Mes rendez-vous</h1>
          <p className="text-secondary-600">Consultez vos rendez-vous passés et à venir.</p>
        </div>
        <button className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors">
          <Stethoscope className="w-4 h-4 mr-2" />
          Demander un rendez-vous
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {appointmentStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-lg p-4 shadow-sm border border-gray-200 flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary-500">{stat.label}</p>
                <p className="text-2xl font-semibold text-secondary-900">{stat.value}</p>
                <p className="text-xs text-secondary-400">{stat.description}</p>
              </div>
              <div className={`p-3 rounded-full ${stat.badgeClass}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-secondary-500">Recherche</label>
            <div className="mt-1">
              <SearchInput
                value={filters.search}
                onChange={(value) => setFilters((prev) => ({ ...prev, search: value }))}
                suggestions={searchSuggestions}
                onSelect={handleSelectSuggestion}
                placeholder="Service, kiné..."
                ariaLabel="Rechercher un rendez-vous"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-secondary-500">Statut</label>
            <select
              value={filters.status}
              onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value as AppointmentStatusFilter }))}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              {statusFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-secondary-500">Date spécifique</label>
            <input
              type="date"
              value={filters.date}
              onChange={(event) => setFilters((prev) => ({ ...prev, date: event.target.value }))}
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center bg-white rounded-lg border border-gray-200 py-12 text-secondary-500">
          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
          Chargement de vos rendez-vous...
        </div>
      ) : filteredAppointments.length === 0 ? (
        <div className="bg-white rounded-lg border border-dashed border-gray-300 p-10 text-center">
          <CalendarDays className="w-10 h-10 mx-auto text-secondary-400 mb-3" />
          <p className="text-secondary-700 font-medium">
            {appointments.length === 0 ? 'Aucun rendez-vous trouvé' : 'Aucun rendez-vous ne correspond à votre recherche'}
          </p>
          <p className="text-sm text-secondary-500">Ajustez vos filtres ou planifiez une nouvelle séance.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredAppointments.map((appointment) => (
            <div key={appointment._id} data-search-id={appointment._id} className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-secondary-500">{formatDateLabel(appointment.date)}</p>
                  <p className="text-xl font-semibold text-secondary-900">
                    {appointment.service?.name || 'Séance de kinésithérapie'}
                  </p>
                  {appointment.service?.category && (
                    <p className="text-sm text-secondary-500">{appointment.service.category}</p>
                  )}
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[appointment.status]}`}>
                  {STATUS_LABELS[appointment.status]}
                </span>
              </div>

              <div className="mt-4 space-y-3 text-sm text-secondary-600">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-secondary-400" />
                  <span>{appointment.time}</span>
                </div>
                {appointment.kine && (
                  <div className="flex items-center space-x-2">
                    <UserRound className="w-4 h-4 text-secondary-400" />
                    <span>
                      {appointment.kine.firstName} {appointment.kine.lastName}
                      {appointment.kine.specialization ? ` • ${appointment.kine.specialization}` : ''}
                    </span>
                  </div>
                )}
                {appointment.room && (appointment.room.name || appointment.room.number) && (
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4 text-secondary-400" />
                    <span>{appointment.room.name || `Salle ${appointment.room.number}`}</span>
                  </div>
                )}
                <div className="flex items-center space-x-2">
                  <ClipboardList className="w-4 h-4 text-secondary-400" />
                  <span>
                    Montant: {(appointment.finalAmount ?? appointment.amount).toFixed(2)}€ • {appointment.isPaid ? 'Réglé' : 'À régler'}
                  </span>
                </div>
              </div>

              {appointment.notes && (
                <p className="mt-4 text-sm text-secondary-500 bg-gray-50 rounded-lg p-3">
                  {appointment.notes}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
