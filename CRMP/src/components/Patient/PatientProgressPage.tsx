import { useEffect, useMemo, useState } from 'react';
import { Activity, CalendarDays, CheckCircle2, Loader2, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface SessionProgressItem {
  id: string;
  date: string;
  time: string;
  note: string;
  kineName?: string;
}

const formatDateTime = (date: string, time: string) => {
  const formattedDate = date ? new Date(date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Date indisponible';
  const formattedTime = time ? time.slice(0, 5) : '—';
  return { formattedDate, formattedTime };
};

export const PatientProgressPage: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [entries, setEntries] = useState<SessionProgressItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?._id) return;
    let mounted = true;

    const fetchProgress = async () => {
      try {
        setLoading(true);
        const response = await apiClient.get('/bilans/sessions', {
          params: { patientId: user._id }
        });
        if (!mounted) return;
        const payload = Array.isArray(response.data?.data ?? response.data)
          ? response.data?.data ?? response.data
          : [];
        const mapped: SessionProgressItem[] = payload.map((record: any) => ({
          id: record?.id || record?._id,
          date: record?.date,
          time: record?.time,
          note: record?.note || 'Progression enregistrée par votre kiné.',
          kineName: record?.kineName || (record?.kine ? `${record.kine.firstName || ''} ${record.kine.lastName || ''}`.trim() : undefined)
        }));
        setEntries(mapped);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de charger votre progression.');
        setEntries([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchProgress();
    return () => {
      mounted = false;
    };
  }, [apiClient, user?._id]);

  const summary = useMemo(() => {
    if (!entries.length) {
      return { total: 0, lastDate: null as string | null };
    }
    const lastEntry = [...entries].sort((a, b) => new Date(b.date || '').getTime() - new Date(a.date || '').getTime())[0];
    return { total: entries.length, lastDate: lastEntry?.date || null };
  }, [entries]);

  if (!user) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm text-secondary-600">
        Connectez-vous pour consulter votre progression.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold text-primary-500">Suivi kinésithérapie</p>
          <h1 className="text-2xl font-bold text-secondary-900">Ma progression enregistrée</h1>
          <p className="text-sm text-secondary-500">
            Retrouver les notes laissées par votre kiné après chaque séance.
          </p>
        </div>
        <div className="flex items-center gap-6">
          <div>
            <p className="text-secondary-500 text-sm">Séances consignées</p>
            <div className="flex items-center gap-2 text-secondary-900">
              <Activity className="w-4 h-4 text-primary-500" />
              <span className="text-xl font-semibold">{summary.total}</span>
            </div>
          </div>
          <div>
            <p className="text-secondary-500 text-sm">Dernière mise à jour</p>
            <div className="flex items-center gap-2 text-secondary-900">
              <CalendarDays className="w-4 h-4 text-secondary-500" />
              <span className="text-sm font-medium">
                {summary.lastDate ? formatDateTime(summary.lastDate, '').formattedDate : '—'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-secondary-500">Historique</p>
            <h2 className="text-lg font-semibold text-secondary-900">Notes de progression</h2>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-secondary-500">
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Chargement de votre progression…
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-12 text-secondary-500">
            <MessageSquare className="w-8 h-8 text-secondary-400 mx-auto mb-3" />
            <p>Aucune note de progression n’a encore été partagée.</p>
            <p className="text-sm">Votre kiné les ajoutera prochainement après vos séances.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => {
              const { formattedDate, formattedTime } = formatDateTime(entry.date, entry.time);
              return (
                <div key={entry.id} className="border border-gray-200 rounded-xl p-4 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-secondary-900">{formattedDate}</p>
                      <p className="text-xs text-secondary-500">{formattedTime === '—' ? 'Heure non précisée' : `à ${formattedTime}`}</p>
                    </div>
                    <div className="flex items-center gap-2 text-secondary-500 text-sm">
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                      <span>{entry.kineName || 'Kiné'}</span>
                    </div>
                  </div>
                  <p className="text-secondary-700 text-sm leading-relaxed whitespace-pre-line">
                    {entry.note || 'Progression enregistrée.'}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default PatientProgressPage;
