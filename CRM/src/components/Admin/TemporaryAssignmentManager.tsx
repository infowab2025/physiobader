import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, RefreshCcw, ShieldCheck, UserPlus, AlertTriangle, ArrowLeftRight, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface BasicUser {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  specialization?: string;
}

interface Patient extends BasicUser {
  assignedKine?: BasicUser | string | null;
}

interface TemporaryAssignment {
  _id: string;
  patient: Patient;
  fromKine: BasicUser;
  toKine: BasicUser;
  start: string;
  end: string;
  status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  reason?: string;
  notes?: string;
  createdAt: string;
}

type StatusFilter = 'all' | 'scheduled' | 'active' | 'completed' | 'cancelled';

type FormState = {
  patientId: string;
  fromKineId: string;
  toKineId: string;
  start: string;
  end: string;
  reason: string;
  notes: string;
};

const statusLabels: Record<TemporaryAssignment['status'], string> = {
  scheduled: 'Planifiée',
  active: 'En cours',
  completed: 'Terminée',
  cancelled: 'Annulée'
};

const statusClasses: Record<TemporaryAssignment['status'], string> = {
  scheduled: 'bg-blue-50 text-blue-700 border border-blue-100',
  active: 'bg-green-50 text-green-700 border border-green-100',
  completed: 'bg-gray-100 text-gray-600 border border-gray-200',
  cancelled: 'bg-red-50 text-red-700 border border-red-100'
};

const initialFormState: FormState = {
  patientId: '',
  fromKineId: '',
  toKineId: '',
  start: '',
  end: '',
  reason: '',
  notes: ''
};

const formatDate = (value: string) => {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(new Date(value));
  } catch (error) {
    return value;
  }
};

export const TemporaryAssignmentManager: React.FC = () => {
  const { apiClient } = useAuth();
  const [assignments, setAssignments] = useState<TemporaryAssignment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [kines, setKines] = useState<BasicUser[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [formState, setFormState] = useState<FormState>(initialFormState);
  const [submitting, setSubmitting] = useState(false);
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('active');

  useEffect(() => {
    fetchAssignments();
    fetchReferenceData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAssignments = async () => {
    try {
      setLoadingAssignments(true);
      const response = await apiClient.get('/temporary-assignments');
      const list = Array.isArray(response.data?.data)
        ? response.data.data
        : Array.isArray(response.data)
          ? response.data
          : [];
      setAssignments(list);
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'Impossible de charger les affectations temporaires');
    } finally {
      setLoadingAssignments(false);
    }
  };

  const fetchReferenceData = async () => {
    try {
      setLoadingOptions(true);
      const [patientsResponse, kinesResponse] = await Promise.all([
        apiClient.get('/users?role=patient&limit=1000'),
        apiClient.get('/users/role/kines')
      ]);

      const patientList = Array.isArray(patientsResponse.data?.users)
        ? patientsResponse.data.users
        : Array.isArray(patientsResponse.data?.data)
          ? patientsResponse.data.data
          : Array.isArray(patientsResponse.data)
            ? patientsResponse.data
            : [];

      const kineList = Array.isArray(kinesResponse.data)
        ? kinesResponse.data
        : Array.isArray(kinesResponse.data?.data)
          ? kinesResponse.data.data
          : Array.isArray(kinesResponse.data?.kines)
            ? kinesResponse.data.kines
            : Array.isArray(kinesResponse.data?.users)
              ? kinesResponse.data.users
              : [];

      setPatients(patientList);
      setKines(kineList);
    } catch (error: any) {
      console.error(error);
      toast.error('Erreur lors du chargement des patients ou kinés');
    } finally {
      setLoadingOptions(false);
    }
  };

  const handleFormChange = (field: keyof FormState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handlePatientChange = (patientId: string) => {
    const patient = patients.find((item) => item._id === patientId);
    setFormState((prev) => ({
      ...prev,
      patientId,
      fromKineId: typeof patient?.assignedKine === 'object' && patient.assignedKine?._id
        ? patient.assignedKine._id
        : typeof patient?.assignedKine === 'string'
          ? patient.assignedKine
          : prev.fromKineId
    }));
  };

  const resetForm = () => setFormState(initialFormState);

  const handleCreateAssignment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formState.patientId || !formState.toKineId || !formState.start || !formState.end) {
      toast.error('Merci de renseigner le patient, le kiné remplaçant et les dates.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        patientId: formState.patientId,
        fromKineId: formState.fromKineId || undefined,
        toKineId: formState.toKineId,
        start: formState.start,
        end: formState.end,
        reason: formState.reason,
        notes: formState.notes
      };

      const response = await apiClient.post('/temporary-assignments', payload);
      const created = response.data?.data;
      if (created) {
        setAssignments((prev) => [created, ...prev]);
      } else {
        await fetchAssignments();
      }
      toast.success('Affectation temporaire créée avec succès');
      resetForm();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'Erreur lors de la création de l\'affectation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (assignmentId: string, status: TemporaryAssignment['status']) => {
    try {
      const response = await apiClient.patch(`/temporary-assignments/${assignmentId}/status`, { status });
      const updated = response.data?.data;
      setAssignments((prev) => prev.map((item) => (item._id === assignmentId ? updated || item : item)));
      toast.success('Statut mis à jour');
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'Impossible de mettre à jour le statut');
    }
  };

  const handleDelete = async (assignmentId: string) => {
    if (!window.confirm('Supprimer cette affectation temporaire ?')) {
      return;
    }
    try {
      await apiClient.delete(`/temporary-assignments/${assignmentId}`);
      setAssignments((prev) => prev.filter((item) => item._id !== assignmentId));
      toast.success('Affectation supprimée');
    } catch (error: any) {
      console.error(error);
      toast.error(error?.response?.data?.message || 'Impossible de supprimer cette affectation');
    }
  };

  const filteredAssignments = useMemo(() => {
    if (filterStatus === 'all') {
      return assignments;
    }
    return assignments.filter((item) => item.status === filterStatus);
  }, [assignments, filterStatus]);

  const statusCounts = useMemo(() => assignments.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {}), [assignments]);

  const getKineLabel = (kine?: BasicUser | string | null) => {
    if (!kine) return 'Non attribué';
    if (typeof kine === 'string') {
      const match = kines.find((item) => item._id === kine);
      return match ? `${match.firstName} ${match.lastName}` : 'Kinésithérapeute';
    }
    return `${kine.firstName} ${kine.lastName}`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-sm uppercase tracking-wide text-primary-600 font-semibold">Continuité des soins</p>
            <h1 className="text-2xl font-bold text-secondary-900 mt-1">Affectations temporaires des patients</h1>
            <p className="text-secondary-600 mt-2 max-w-2xl">
              Assignez rapidement un patient à un kinésithérapeute remplaçant lorsque le kiné principal est en congé afin de garantir une prise en charge continue.
            </p>
          </div>
          <button
            onClick={fetchAssignments}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
          >
            <RefreshCcw className="w-4 h-4" /> Rafraîchir
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 text-primary-500" />
            <div>
              <h2 className="text-lg font-semibold text-secondary-900">Créer une affectation</h2>
              <p className="text-sm text-secondary-500">Sélectionnez le patient concerné, la période de remplacement et le kinésithérapeute remplaçant.</p>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleCreateAssignment}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Patient</label>
                <select
                  className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  value={formState.patientId}
                  onChange={(event) => handlePatientChange(event.target.value)}
                  disabled={loadingOptions}
                  required
                >
                  <option value="">{loadingOptions ? 'Chargement...' : 'Sélectionner un patient'}</option>
                  {patients.map((patient) => (
                    <option key={patient._id} value={patient._id}>
                      {patient.firstName} {patient.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Kiné remplaçant</label>
                <select
                  className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  value={formState.toKineId}
                  onChange={(event) => handleFormChange('toKineId', event.target.value)}
                  disabled={loadingOptions}
                  required
                >
                  <option value="">{loadingOptions ? 'Chargement...' : 'Sélectionner un kiné disponible'}</option>
                  {kines.map((kine) => (
                    <option key={kine._id} value={kine._id}>
                      {kine.firstName} {kine.lastName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Début de la prise en charge</label>
                <input
                  type="datetime-local"
                  className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  value={formState.start}
                  onChange={(event) => handleFormChange('start', event.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Fin prévue</label>
                <input
                  type="datetime-local"
                  className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  value={formState.end}
                  onChange={(event) => handleFormChange('end', event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Kiné titulaire (optionnel)</label>
                <select
                  className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  value={formState.fromKineId}
                  onChange={(event) => handleFormChange('fromKineId', event.target.value)}
                  disabled={loadingOptions}
                >
                  <option value="">Sélectionner le kiné titulaire</option>
                  {kines.map((kine) => (
                    <option key={kine._id} value={kine._id}>
                      {kine.firstName} {kine.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-1">Motif</label>
                <input
                  type="text"
                  className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Congés, arrêt maladie, formation..."
                  value={formState.reason}
                  onChange={(event) => handleFormChange('reason', event.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-1">Notes pour le kiné remplaçant</label>
              <textarea
                className="w-full border-gray-200 rounded-lg focus:ring-primary-500 focus:border-primary-500"
                rows={3}
                placeholder="Informations importantes, objectifs de soins, contraintes spécifiques..."
                value={formState.notes}
                onChange={(event) => handleFormChange('notes', event.target.value)}
              />
            </div>

            {formState.patientId && !formState.fromKineId && (
              <div className="flex items-center text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 mr-2" />
                Ce patient n'a pas de kiné titulaire renseigné. Sélectionnez-le manuellement si nécessaire.
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 bg-primary-600 text-white px-5 py-2.5 rounded-lg hover:bg-primary-700 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                {submitting ? 'Création en cours...' : 'Créer l\'affectation'}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <ArrowLeftRight className="w-5 h-5 text-secondary-500" />
            <div>
              <h3 className="text-lg font-semibold text-secondary-900">Suivi en temps réel</h3>
              <p className="text-sm text-secondary-500">Statut des affectations en fonction de la période et du kiné remplaçant.</p>
            </div>
          </div>

          <div className="space-y-3">
            {(['active', 'scheduled', 'completed'] as Array<TemporaryAssignment['status']>).map((status) => (
              <div key={status} className="flex items-center justify-between rounded-xl border border-gray-100 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-secondary-900">{statusLabels[status]}</p>
                  <p className="text-xs text-secondary-500">{status === 'active' ? 'Patients en cours de prise en charge' : status === 'scheduled' ? 'Affectations à venir' : 'Clôturées récemment'}</p>
                </div>
                <span className="text-2xl font-semibold text-secondary-900">{statusCounts[status] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">Historique des affectations</h2>
            <p className="text-sm text-secondary-500">Visualisez et gérez chaque transfert de patient.</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              className="border-gray-200 rounded-lg text-sm focus:ring-primary-500 focus:border-primary-500"
              value={filterStatus}
              onChange={(event) => setFilterStatus(event.target.value as StatusFilter)}
            >
              <option value="all">Tous les statuts</option>
              <option value="active">En cours</option>
              <option value="scheduled">Planifiés</option>
              <option value="completed">Terminés</option>
              <option value="cancelled">Annulés</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          {loadingAssignments ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin text-secondary-500" />
              <span className="ml-2 text-secondary-500 text-sm">Chargement des affectations...</span>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-10 h-10 text-secondary-400 mx-auto mb-3" />
              <p className="text-secondary-600">Aucune affectation {filterStatus === 'all' ? '' : statusLabels[filterStatus as TemporaryAssignment['status']].toLowerCase()} pour le moment.</p>
            </div>
          ) : (
            filteredAssignments.map((assignment) => (
              <div key={assignment._id} className="px-6 py-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusClasses[assignment.status]}`}>
                      {statusLabels[assignment.status]}
                    </span>
                    <span className="text-sm font-medium text-secondary-900">
                      {assignment.patient.firstName} {assignment.patient.lastName}
                    </span>
                  </div>
                  <div className="text-sm text-secondary-600">
                    <p className="flex items-center gap-2">
                      <ArrowLeftRight className="w-4 h-4 text-secondary-400" />
                      {getKineLabel(assignment.fromKine)} ➜ {getKineLabel(assignment.toKine)}
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-secondary-400" />
                      {formatDate(assignment.start)} — {formatDate(assignment.end)}
                    </p>
                    {assignment.reason && (
                      <p className="text-xs text-secondary-500">Motif: {assignment.reason}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {(assignment.status === 'active' || assignment.status === 'scheduled') && (
                    <button
                      className="inline-flex items-center gap-1 text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-lg text-sm"
                      onClick={() => handleStatusUpdate(assignment._id, 'completed')}
                    >
                      <CheckCircle2 className="w-4 h-4" /> Clôturer
                    </button>
                  )}
                  {assignment.status !== 'cancelled' && assignment.status !== 'completed' && (
                    <button
                      className="inline-flex items-center gap-1 text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg text-sm"
                      onClick={() => handleStatusUpdate(assignment._id, 'cancelled')}
                    >
                      <XCircle className="w-4 h-4" /> Annuler
                    </button>
                  )}
                  <button
                    className="inline-flex items-center gap-1 text-secondary-500 hover:text-secondary-700 text-sm"
                    onClick={() => handleDelete(assignment._id)}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
