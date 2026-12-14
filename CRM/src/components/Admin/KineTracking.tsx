import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  MapPin,
  Clock,
  Calendar,
  Activity,
  CheckCircle,
  AlertCircle,
  Filter,
  Eye,
  Phone,
  Mail
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';

interface KineTrackingRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: 'active' | 'busy' | 'offline';
  location?: string | null;
  currentPatient?: string | null;
  appointmentsToday: number;
  completedToday: number;
  nextAppointment?: {
    time: string;
    patient: string;
    location?: string | null;
  } | null;
}

interface TrackingSummary {
  active: number;
  busy: number;
  offline: number;
  completed: number;
}

interface TrackingResponse {
  success: boolean;
  data: KineTrackingRow[];
  summary: TrackingSummary;
  date: string;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'busy':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'offline':
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'active':
      return <CheckCircle className="w-4 h-4" />;
    case 'busy':
      return <Activity className="w-4 h-4" />;
    default:
      return <AlertCircle className="w-4 h-4" />;
  }
};

export const KineTracking: React.FC = () => {
  const { apiClient } = useAuth();
  const [rows, setRows] = useState<KineTrackingRow[]>([]);
  const [summary, setSummary] = useState<TrackingSummary>({ active: 0, busy: 0, offline: 0, completed: 0 });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'busy' | 'offline'>('all');

  useEffect(() => {
    let mounted = true;

    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await apiClient.get<TrackingResponse>('kine-tracking');
        if (!mounted) return;
        const payload = response.data;
        setRows(payload?.data || []);
        setSummary(payload?.summary || { active: 0, busy: 0, offline: 0, completed: 0 });
      } catch (error) {
        console.error(error);
        toast.error('Impossible de charger le suivi des kinés.');
        setRows([]);
        setSummary({ active: 0, busy: 0, offline: 0, completed: 0 });
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchData();
    return () => {
      mounted = false;
    };
  }, [apiClient]);

  const filteredKines = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return rows.filter((kine) => {
      const matchesSearch = !term || kine.name.toLowerCase().includes(term) || kine?.email?.toLowerCase().includes(term || '');
      const matchesStatus = statusFilter === 'all' || kine.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [rows, searchTerm, statusFilter]);

  const kineSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!searchTerm.trim()) return [];
    return filteredKines.slice(0, 8).map((kine) => ({
      id: kine.id,
      label: kine.name,
      description: kine.email || undefined,
      meta:
        kine.status === 'active'
          ? 'Actif'
          : kine.status === 'busy'
            ? 'Occupé'
            : 'Hors service'
    }));
  }, [filteredKines, searchTerm]);

  const handleSelectSuggestion = (suggestion: SearchSuggestion) => {
    setSearchTerm(suggestion.label);
    focusSearchTarget(suggestion.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Suivi des Kinésithérapeutes</h1>
          <p className="text-secondary-600">Suivi opérationnel des séances du jour</p>
        </div>
        <div className="text-sm text-secondary-500">Mise à jour: {new Date().toLocaleTimeString('fr-FR')}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Kinés actifs</p>
              <p className="text-2xl font-bold text-green-600">{summary.active}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">En séance</p>
              <p className="text-2xl font-bold text-yellow-600">{summary.busy}</p>
            </div>
            <Activity className="w-8 h-8 text-yellow-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Hors service</p>
              <p className="text-2xl font-bold text-gray-600">{summary.offline}</p>
            </div>
            <AlertCircle className="w-8 h-8 text-gray-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Séances complétées</p>
              <p className="text-2xl font-bold text-blue-600">{summary.completed}</p>
            </div>
            <Calendar className="w-8 h-8 text-blue-500" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <SearchInput
                value={searchTerm}
                onChange={setSearchTerm}
                suggestions={kineSuggestions}
                onSelect={handleSelectSuggestion}
                placeholder="Rechercher un kinésithérapeute..."
                ariaLabel="Rechercher un kinésithérapeute"
              />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-gray-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">Tous les statuts</option>
              <option value="active">Actifs</option>
              <option value="busy">Occupés</option>
              <option value="offline">Hors service</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-12 text-secondary-500">Chargement…</div>
        ) : filteredKines.length === 0 ? (
          <div className="col-span-full text-center py-12 text-secondary-500">Aucun kiné trouvé.</div>
        ) : (
          filteredKines.map((kine) => (
            <div key={kine.id} data-search-id={kine.id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-full flex items-center justify-center">
                    <Users className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-secondary-900">{kine.name}</h3>
                    <div className="flex items-center space-x-2 text-sm text-secondary-600">
                      <Mail className="w-4 h-4" />
                      <span>{kine.email}</span>
                    </div>
                    <div className="flex items-center space-x-2 text-sm text-secondary-600">
                      <Phone className="w-4 h-4" />
                      <span>{kine.phone}</span>
                    </div>
                  </div>
                </div>
                <div className={`px-3 py-1 rounded-full border text-sm font-medium flex items-center space-x-1 ${getStatusColor(kine.status)}`}>
                  {getStatusIcon(kine.status)}
                  <span className="capitalize">{kine.status === 'active' ? 'Actif' : kine.status === 'busy' ? 'Occupé' : 'Hors service'}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm text-secondary-600">
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4" />
                    <span>{kine.location || 'Emplacement non renseigné'}</span>
                  </div>
                  {kine.currentPatient && (
                    <div className="text-secondary-600">
                      Patient actuel: <span className="font-medium">{kine.currentPatient}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-blue-50 rounded-lg">
                    <p className="text-2xl font-bold text-blue-600">{kine.appointmentsToday}</p>
                    <p className="text-sm text-blue-600">RDV aujourd'hui</p>
                  </div>
                  <div className="text-center p-3 bg-green-50 rounded-lg">
                    <p className="text-2xl font-bold text-green-600">{kine.completedToday}</p>
                    <p className="text-sm text-green-600">Terminés</p>
                  </div>
                </div>

                {kine.nextAppointment && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4 text-secondary-500" />
                        <span className="text-sm font-medium text-secondary-900">Prochain RDV</span>
                      </div>
                      <span className="text-sm font-bold text-primary-600">{kine.nextAppointment.time}</span>
                    </div>
                    <div className="mt-1 text-sm text-secondary-600">
                      {kine.nextAppointment.patient}
                      {kine.nextAppointment.location ? ` · ${kine.nextAppointment.location}` : ''}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200">
                <button className="w-full flex items-center justify-center space-x-2 px-4 py-2 bg-primary-50 hover:bg-primary-100 text-primary-700 rounded-lg transition-colors">
                  <Eye className="w-4 h-4" />
                  <span>Voir le planning détaillé</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
