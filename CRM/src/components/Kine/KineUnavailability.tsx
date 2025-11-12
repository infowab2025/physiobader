import { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, FileText, Loader2, Trash2 } from 'lucide-react';
import { addDays, addMonths, format, isBefore, isSameDay, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface UnavailabilityItem {
  _id: string;
  start: string;
  end: string;
  reason: string;
  details?: string;
}

const reasonPresets = [
  'Congés',
  'Formation',
  'Réunion',
  'Maladie',
  'Intervention externe',
  'Autre'
];

const buildCalendarMatrix = (referenceDate: Date) => {
  const monthStart = startOfMonth(referenceDate);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const days: Date[][] = [];
  let current = gridStart;

  for (let week = 0; week < 6; week += 1) {
    const weekDays: Date[] = [];
    for (let day = 0; day < 7; day += 1) {
      weekDays.push(current);
      current = addDays(current, 1);
    }
    days.push(weekDays);
  }
  return days;
};

export const KineUnavailability: React.FC = () => {
  const { apiClient } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [unavailabilities, setUnavailabilities] = useState<UnavailabilityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    startDate: format(new Date(), 'yyyy-MM-dd'),
    startTime: '09:00',
    endDate: format(new Date(), 'yyyy-MM-dd'),
    endTime: '12:00',
    reason: 'Congés',
    customReason: '',
    details: ''
  });

  const calendarDays = useMemo(() => buildCalendarMatrix(currentMonth), [currentMonth]);

  const fetchUnavailabilities = async () => {
    try {
      setLoading(true);
      const monthStart = startOfMonth(currentMonth);
      const queryParams = {
        start: monthStart.toISOString(),
        end: addMonths(monthStart, 1).toISOString()
      };
      const response = await apiClient.get('/kines/unavailability', { params: queryParams });
      const data = response.data?.data || response.data?.slots || [];
      setUnavailabilities(data);
    } catch (error: any) {
      const message = error.response?.data?.message || 'Impossible de charger vos indisponibilités.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnavailabilities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMonth]);

  const createPayloadDates = () => {
    const start = new Date(`${form.startDate}T${form.startTime}`);
    const end = new Date(`${form.endDate}T${form.endTime}`);
    return { start, end };
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { start, end } = createPayloadDates();

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      toast.error('Merci de sélectionner des dates et heures valides.');
      return;
    }

    if (!isBefore(start, end)) {
      toast.error('La fin doit être postérieure au début.');
      return;
    }

    const reason = form.reason === 'Autre' ? form.customReason.trim() : form.reason;
    if (!reason) {
      toast.error('Veuillez indiquer un motif.');
      return;
    }

    try {
      setSubmitting(true);
      await apiClient.post('/kines/unavailability', {
        start,
        end,
        reason,
        details: form.details.trim() || undefined
      });
      toast.success('Indisponibilité enregistrée');
      setForm((prev) => ({
        ...prev,
        customReason: prev.reason === 'Autre' ? prev.customReason : '',
        details: ''
      }));
      fetchUnavailabilities();
    } catch (error: any) {
      const message = error.response?.data?.message || 'Impossible d\'enregistrer cette indisponibilité.';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (slotId: string) => {
    try {
      await apiClient.delete(`/kines/unavailability/${slotId}`);
      toast.success('Indisponibilité supprimée');
      fetchUnavailabilities();
    } catch (error: any) {
      const message = error.response?.data?.message || 'Suppression impossible.';
      toast.error(message);
    }
  };

  const slotsByDate = useMemo(() => {
    const map: Record<string, UnavailabilityItem[]> = {};
    unavailabilities.forEach((slot) => {
      const slotStart = parseISO(slot.start);
      const slotEnd = parseISO(slot.end);
      let cursor = slotStart;
      while (cursor <= slotEnd) {
        const key = format(cursor, 'yyyy-MM-dd');
        map[key] = map[key] ? [...map[key], slot] : [slot];
        cursor = addDays(cursor, 1);
      }
    });
    return map;
  }, [unavailabilities]);

  const upcomingSlots = useMemo(() => {
    const now = new Date();
    return [...unavailabilities]
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime())
      .filter((slot) => new Date(slot.end) >= now)
      .slice(0, 10);
  }, [unavailabilities]);

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-primary-500">Gestion des indisponibilités</p>
            <h1 className="text-2xl font-bold text-secondary-900">Mon calendrier</h1>
            <p className="text-secondary-600 text-sm">Bloquez vos créneaux pour que l\'administration et les patients soient informés.</p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              className="px-3 py-2 rounded-lg border border-gray-200 text-secondary-600 hover:bg-gray-50"
              onClick={() => setCurrentMonth((prev) => addMonths(prev, -1))}
            >
              Mois précédent
            </button>
            <button
              type="button"
              className="px-3 py-2 rounded-lg border border-gray-200 text-secondary-600 hover:bg-gray-50"
              onClick={() => setCurrentMonth((prev) => addMonths(prev, 1))}
            >
              Mois suivant
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-secondary-900">{format(currentMonth, 'MMMM yyyy', { locale: fr })}</h2>
              <p className="text-sm text-secondary-500">Jours colorés = créneaux bloqués</p>
            </div>
            {loading && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
          </div>

          <div className="grid grid-cols-7 text-center text-xs uppercase tracking-wide text-secondary-500 mb-2">
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((day) => (
              <div key={day} className="py-2">{day}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((week, weekIndex) => (
              week.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const daySlots = slotsByDate[key] || [];
                const isCurrentMonthDay = isSameMonth(day, currentMonth);
                const isToday = isSameDay(day, new Date());

                return (
                  <div
                    key={`${weekIndex}-${key}`}
                    className={`min-h-[86px] rounded-xl border p-2 text-left flex flex-col justify-between ${
                      isCurrentMonthDay ? 'border-gray-200 bg-white' : 'border-dashed border-gray-200 bg-gray-50 text-secondary-400'
                    } ${isToday ? 'ring-2 ring-primary-200' : ''}`}
                  >
                    <span className={`text-sm font-medium ${isCurrentMonthDay ? 'text-secondary-900' : 'text-secondary-400'}`}>
                      {format(day, 'd', { locale: fr })}
                    </span>
                    {daySlots.length > 0 && (
                      <div className="space-y-1 mt-1">
                        {daySlots.slice(0, 2).map((slot) => (
                          <span
                            key={slot._id}
                            className="block text-xs bg-primary-50 text-primary-600 px-2 py-1 rounded-lg"
                          >
                            {format(parseISO(slot.start), 'HH:mm')} • {slot.reason}
                          </span>
                        ))}
                        {daySlots.length > 2 && (
                          <span className="text-[10px] text-secondary-500">+{daySlots.length - 2} autres</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ))}
          </div>
        </section>

        <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex items-center space-x-2">
            <CalendarIcon className="w-5 h-5 text-primary-500" />
            <h2 className="text-lg font-semibold text-secondary-900">Déclarer une indisponibilité</h2>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col text-sm text-secondary-700">
                Début
                <input
                  type="date"
                  className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: form.endDate < e.target.value ? e.target.value : form.endDate })}
                  required
                />
              </label>
              <label className="flex flex-col text-sm text-secondary-700">
                Heure de début
                <input
                  type="time"
                  className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col text-sm text-secondary-700">
                Fin
                <input
                  type="date"
                  className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                  value={form.endDate}
                  min={form.startDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  required
                />
              </label>
              <label className="flex flex-col text-sm text-secondary-700">
                Heure de fin
                <input
                  type="time"
                  className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  required
                />
              </label>
            </div>

            <label className="flex flex-col text-sm text-secondary-700">
              Motif
              <select
                className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              >
                {reasonPresets.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            {form.reason === 'Autre' && (
              <label className="flex flex-col text-sm text-secondary-700">
                Précisez le motif
                <input
                  type="text"
                  className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                  value={form.customReason}
                  onChange={(e) => setForm({ ...form, customReason: e.target.value })}
                  required
                />
              </label>
            )}

            <label className="flex flex-col text-sm text-secondary-700">
              Notes (optionnel)
              <textarea
                className="mt-1 border border-gray-200 rounded-lg px-3 py-2"
                rows={3}
                placeholder="Informations complémentaires visibles par l'équipe"
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
              />
            </label>

            <button
              type="submit"
              className="w-full bg-primary-500 text-white py-2.5 rounded-lg font-semibold hover:bg-primary-600 transition-colors flex items-center justify-center"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enregistrement...
                </>
              ) : (
                'Enregistrer cette période'
              )}
            </button>
          </form>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <FileText className="w-5 h-5 text-secondary-500" />
              <h3 className="text-sm font-semibold text-secondary-900">Indisponibilités à venir</h3>
            </div>
            {upcomingSlots.length === 0 && <p className="text-sm text-secondary-500">Aucune période bloquée.</p>}
            <div className="space-y-3">
              {upcomingSlots.map((slot) => (
                <div key={slot._id} className="border border-gray-100 rounded-xl p-3 bg-gray-50 flex flex-col">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-secondary-900">{slot.reason}</p>
                      <p className="text-sm text-secondary-600">
                        {format(parseISO(slot.start), "EEEE d MMMM 'à' HH:mm", { locale: fr })}
                        {' '}→ {format(parseISO(slot.end), "EEEE d MMMM 'à' HH:mm", { locale: fr })}
                      </p>
                      {slot.details && <p className="text-xs text-secondary-500 mt-1">{slot.details}</p>}
                    </div>
                    <button
                      className="text-secondary-400 hover:text-red-600"
                      type="button"
                      title="Supprimer"
                      onClick={() => handleDelete(slot._id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default KineUnavailability;
