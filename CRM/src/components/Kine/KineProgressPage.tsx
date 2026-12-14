import { useEffect, useMemo, useState } from 'react';
import { Loader2, Trophy, TrendingUp, Users, Activity, Plus, Trash2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface PatientProgressItem {
  id: string;
  patientName: string;
  targetPercentage: number;
  currentPercentage: number;
  lastSession: string;
  nextSession?: string;
  notes?: string;
}

const sampleData: PatientProgressItem[] = [
  {
    id: 'p1',
    patientName: 'Bader Mahfoud',
    targetPercentage: 75,
    currentPercentage: 62,
    lastSession: '10 Octobre 2024',
    nextSession: '12 Octobre 2024',
    notes: 'Grosse progression en mobilité externe. Maintenir la cadence.'
  },
  {
    id: 'p2',
    patientName: 'Nadia Oualid',
    targetPercentage: 80,
    currentPercentage: 68,
    lastSession: '09 Octobre 2024',
    notes: 'Renforcement scapulaire à poursuivre. Prévoir tests force dans 2 semaines.'
  },
];

const generateId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 10));

export const KineProgressPage: React.FC = () => {
  const { apiClient } = useAuth();
  const [rows, setRows] = useState<PatientProgressItem[]>(sampleData);
  const [newRow, setNewRow] = useState({ patientId: '', targetPercentage: '', currentPercentage: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [patients, setPatients] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingPatients, setLoadingPatients] = useState(true);

  const summary = useMemo(() => {
    if (!rows.length) {
      return { avgProgress: 0, targetGap: 0 };
    }
    const avgCurrent = rows.reduce((acc, item) => acc + item.currentPercentage, 0) / rows.length;
    const avgTarget = rows.reduce((acc, item) => acc + item.targetPercentage, 0) / rows.length;
    return {
      avgProgress: Math.round(avgCurrent),
      targetGap: Math.max(0, Math.round(avgTarget - avgCurrent)),
    };
  }, [rows]);

  useEffect(() => {
    let mounted = true;
    const fetchPatients = async () => {
      try {
        setLoadingPatients(true);
        const response = await apiClient.get('/users/my-patients');
        const list = Array.isArray(response.data) ? response.data : response.data?.patients || [];
        if (!mounted) return;
        const mapped = list.map((patient: any) => ({
          id: patient._id || patient.id,
          name: `${patient.firstName || ''} ${patient.lastName || ''}`.trim() || patient?.email || 'Patient',
        }));
        setPatients(mapped);
      } catch (error) {
        toast.error('Impossible de charger vos patients.');
        setPatients([]);
      } finally {
        if (mounted) setLoadingPatients(false);
      }
    };
    fetchPatients();
    return () => {
      mounted = false;
    };
  }, [apiClient]);

  const handleAddRow = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newRow.patientId) {
      toast.error('Sélectionnez un patient.');
      return;
    }
    const current = Number(newRow.currentPercentage);
    const target = Number(newRow.targetPercentage || 100);
    if (Number.isNaN(current) || current < 0 || current > 100) {
      toast.error('Progression actuelle entre 0 et 100%');
      return;
    }
    if (target < 1 || target > 100) {
      toast.error('Cible entre 1 et 100%');
      return;
    }
    try {
      setSaving(true);
      const note = newRow.notes.trim() || undefined;
      const entry: PatientProgressItem = {
        id: generateId(),
        patientName: patients.find((patient) => patient.id === newRow.patientId)?.name || 'Patient',
        currentPercentage: current,
        targetPercentage: target,
        lastSession: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }),
        notes: note,
      };
      setRows((prev) => [entry, ...prev]);
      setNewRow({ patientId: '', targetPercentage: '', currentPercentage: '', notes: '' });
      toast.success('Progression ajoutée');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRow = (id: string) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  };

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-primary-500">Progression patients</p>
            <h1 className="text-2xl font-bold text-secondary-900">Suivi personnalisé des séances</h1>
            <p className="text-sm text-secondary-500">Visualisez les pourcentages atteints séance par séance et vos objectifs.</p>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <p className="text-secondary-500">Progression moyenne</p>
              <div className="flex items-baseline gap-1">
                <Trophy className="w-4 h-4 text-primary-500" />
                <span className="text-2xl font-semibold text-secondary-900">{summary.avgProgress}%</span>
              </div>
            </div>
            <div>
              <p className="text-secondary-500">Écart cible</p>
              <div className="flex items-baseline gap-1">
                <TrendingUp className="w-4 h-4 text-secondary-500" />
                <span className="text-xl font-semibold text-secondary-900">{summary.targetGap}%</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-secondary-500">Ajouter un suivi</p>
            <h2 className="text-lg font-semibold text-secondary-900">Nouveau patient / séance</h2>
          </div>
          {saving && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
        </div>
        <form onSubmit={handleAddRow} className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-2">
            <label className="text-sm font-medium text-secondary-700">Patient</label>
            <select
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500"
              value={newRow.patientId}
              onChange={(event) => setNewRow((prev) => ({ ...prev, patientId: event.target.value }))}
              disabled={loadingPatients || patients.length === 0}
              required
            >
              <option value="">
                {loadingPatients ? 'Chargement…' : patients.length === 0 ? 'Aucun patient assigné' : 'Sélectionner un patient'}
              </option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Progression actuelle (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500"
              value={newRow.currentPercentage}
              onChange={(event) => setNewRow((prev) => ({ ...prev, currentPercentage: event.target.value }))}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Objectif (%)</label>
            <input
              type="number"
              min={1}
              max={100}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500"
              value={newRow.targetPercentage}
              onChange={(event) => setNewRow((prev) => ({ ...prev, targetPercentage: event.target.value }))}
              placeholder="100"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Notes</label>
            <input
              type="text"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500"
              value={newRow.notes}
              onChange={(event) => setNewRow((prev) => ({ ...prev, notes: event.target.value }))}
              placeholder="Observations de séance"
            />
          </div>
          <div className="md:col-span-5 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Enregistrer
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-secondary-500">Patients assignés</p>
            <h2 className="text-lg font-semibold text-secondary-900">
              {loadingPatients ? 'Chargement…' : `${patients.length} patient(s)`}
            </h2>
          </div>
        </div>
        {loadingPatients ? (
          <div className="flex items-center gap-2 text-secondary-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" /> Chargement des patients…
          </div>
        ) : patients.length === 0 ? (
          <p className="text-sm text-secondary-500">Aucun patient ne vous est assigné pour le moment.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {patients.map((patient) => (
              <div key={patient.id} className="flex items-center gap-3 border border-gray-100 rounded-xl p-3 bg-gray-50">
                <div className="p-2 rounded-full bg-primary-100">
                  <Users className="w-4 h-4 text-primary-600" />
                </div>
                <div>
                  <p className="font-semibold text-secondary-900">{patient.name}</p>
                  <p className="text-xs text-secondary-500">ID : {patient.id.slice(-6)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
        {rows.length === 0 ? (
          <div className="text-sm text-secondary-500">Aucun suivi enregistré pour le moment.</div>
        ) : (
          rows.map((row) => (
            <div key={row.id} className="p-4 border border-gray-100 rounded-xl flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between hover:border-primary-100">
              <div>
                <p className="font-semibold text-secondary-900">{row.patientName}</p>
                <p className="text-xs text-secondary-500">Dernière séance : {row.lastSession}</p>
                {row.notes && <p className="text-sm text-secondary-600 mt-1">{row.notes}</p>}
              </div>
              <div className="flex flex-wrap gap-4 text-sm font-semibold text-secondary-900">
                <div className="flex items-center gap-2 text-primary-600">
                  <Activity className="w-4 h-4" />
                  {row.currentPercentage}%
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-secondary-500" />
                  Cible : {row.targetPercentage}%
                </div>
                {row.nextSession && (
                  <div className="flex items-center gap-2 text-secondary-500">
                    <Clock className="w-4 h-4" />
                    {row.nextSession}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                onClick={() => handleDeleteRow(row.id)}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
};
