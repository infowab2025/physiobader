import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle,
  Clock,
  MessageSquare,
  Mail,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface NotificationItem {
  _id: string;
  type: string;
  message: string;
  link?: string;
  isRead?: boolean;
  createdAt: string;
}

interface AppointmentItem {
  _id: string;
  date: string;
  time: string;
  status: string;
  service?: { name: string };
  kine?: { firstName: string; lastName: string };
}

interface ConversationItem {
  _id: string;
  participants?: Array<{ user: { firstName?: string; lastName?: string; role: string } }>;
  lastMessage?: string;
  lastMessageAt?: string;
  updatedAt?: string;
  createdAt?: string;
}

const formatDateLabel = (value: string) => {
  if (!value) return '';
  return new Date(value).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
};

const formatTimeLabel = (value: string) => (value ? value.slice(0, 5) : '—');

export const PatientNotificationsPage: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [messages, setMessages] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState({ notifications: true, appointments: true, messages: true });

  useEffect(() => {
    if (!user?._id) return;

    const fetchNotifications = async () => {
      try {
        setLoading((prev) => ({ ...prev, notifications: true }));
        const response = await apiClient.get('/notifications', { params: { channel: 'app' } });
        setNotifications(response.data || []);
      } catch (error) {
        toast.error('Impossible de charger vos notifications.');
      } finally {
        setLoading((prev) => ({ ...prev, notifications: false }));
      }
    };

    const fetchAppointments = async () => {
      try {
        setLoading((prev) => ({ ...prev, appointments: true }));
        const response = await apiClient.get('/appointments', {
          params: { patientId: user._id, limit: 50 }
        });
        setAppointments(response.data?.appointments || []);
      } catch (error) {
        toast.error('Impossible de charger vos rendez-vous.');
      } finally {
        setLoading((prev) => ({ ...prev, appointments: false }));
      }
    };

    const fetchMessages = async () => {
      try {
        setLoading((prev) => ({ ...prev, messages: true }));
        const response = await apiClient.get('/messages/conversations');
        setMessages(response.data?.data || []);
      } catch (error) {
        toast.error('Impossible de charger vos messages.');
      } finally {
        setLoading((prev) => ({ ...prev, messages: false }));
      }
    };

    fetchNotifications();
    fetchAppointments();
    fetchMessages();
  }, [apiClient, user?._id]);

  const nextAppointments = useMemo(() => {
    const now = new Date();
    return appointments
      .map((appt) => ({
        ...appt,
        start: new Date(`${appt.date?.split('T')[0]}T${appt.time}`)
      }))
      .filter((appt) => appt.start >= now)
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .slice(0, 5);
  }, [appointments]);

  const lastMessages = useMemo(() => {
    return messages
      .map((conversation) => ({
        ...conversation,
        sortDate: conversation.lastMessageAt || conversation.updatedAt || conversation.createdAt
      }))
      .filter((conversation) => conversation.sortDate)
      .sort((a, b) => new Date(b.sortDate || '').getTime() - new Date(a.sortDate || '').getTime())
      .slice(0, 5);
  }, [messages]);

  const recentNotifications = notifications.slice(0, 6);
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold text-primary-500">Notifications patient</p>
          <h1 className="text-2xl font-bold text-secondary-900">Votre activité récente</h1>
          <p className="text-sm text-secondary-500">
            Consultez vos notifications, prochains rendez-vous et échanges avec votre kiné.
          </p>
        </div>
        {unreadCount > 0 && (
          <div className="bg-red-50 text-red-700 text-sm px-4 py-2 rounded-full">
            {unreadCount} notification{unreadCount > 1 ? 's' : ''} non lue{unreadCount > 1 ? 's' : ''}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-secondary-900">Mes notifications</h2>
              <p className="text-sm text-secondary-500">Rendez-vous, messages, paiements ou informations importantes.</p>
            </div>
            {loading.notifications && <Clock className="w-4 h-4 text-secondary-400 animate-spin" />}
          </div>

          {loading.notifications ? (
            <div className="text-center text-secondary-500 py-8">Chargement des notifications…</div>
          ) : recentNotifications.length === 0 ? (
            <div className="text-center text-secondary-500 py-8">
              <Bell className="w-6 h-6 mx-auto mb-2 text-secondary-400" />
              Aucune notification pour le moment.
            </div>
          ) : (
            <ul className="space-y-3">
              {recentNotifications.map((notification) => (
                <li
                  key={notification._id}
                  className="flex items-start space-x-3 p-3 border border-gray-100 rounded-xl hover:bg-gray-50"
                >
                  <div className="flex items-center justify-center w-10 h-10 bg-primary-50 rounded-full">
                    {notification.type === 'appointment' && <Calendar className="w-5 h-5 text-primary-600" />}
                    {notification.type === 'message' && <MessageSquare className="w-5 h-5 text-purple-600" />}
                    {notification.type === 'payment' && <CheckCircle className="w-5 h-5 text-green-600" />}
                    {!['appointment', 'message', 'payment'].includes(notification.type) && (
                      <Bell className="w-5 h-5 text-secondary-500" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-secondary-900">{notification.message}</p>
                    <p className="text-xs text-secondary-500 mt-1">
                      {new Date(notification.createdAt).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: 'long',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">Prochains rendez-vous</h2>
            <p className="text-sm text-secondary-500">Vos séances planifiées avec l'équipe.</p>
          </div>
          {loading.appointments ? (
            <div className="text-center text-secondary-500 py-6">Chargement…</div>
          ) : nextAppointments.length === 0 ? (
            <div className="text-center text-secondary-500 py-6">
              <Calendar className="w-6 h-6 mx-auto mb-2 text-secondary-400" />
              Aucun rendez-vous à venir.
            </div>
          ) : (
            <ul className="space-y-3">
              {nextAppointments.map((appointment) => (
                <li key={appointment._id} className="p-3 border border-gray-100 rounded-xl">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-secondary-900">{formatDateLabel(appointment.date)}</p>
                    <span className="text-sm text-primary-600 font-medium">{formatTimeLabel(appointment.time)}</span>
                  </div>
                  <p className="text-xs text-secondary-500">{appointment.service?.name || 'Séance'}</p>
                  <p className="text-xs text-secondary-500 mt-1">
                    Kiné :{' '}
                    {appointment.kine ? `${appointment.kine.firstName || ''} ${appointment.kine.lastName || ''}`.trim() : '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-secondary-900">Messages avec mon kiné</h2>
            <p className="text-sm text-secondary-500">Derniers échanges envoyés depuis la messagerie.</p>
          </div>
        </div>
        {loading.messages ? (
          <div className="text-center text-secondary-500 py-8">Chargement…</div>
        ) : lastMessages.length === 0 ? (
          <div className="text-center text-secondary-500 py-8">
            <MessageSquare className="w-6 h-6 mx-auto mb-2 text-secondary-400" />
            Aucune conversation récente.
          </div>
        ) : (
          <ul className="space-y-3">
            {lastMessages.map((conversation) => (
              <li key={conversation._id} className="p-3 border border-gray-100 rounded-xl">
                <p className="text-sm font-semibold text-secondary-900">
                  {conversation.participants
                    ?.find((participant) => participant.user.role !== 'patient')
                    ?.user.firstName || 'Kiné'}
                </p>
                <p className="text-secondary-600 text-sm line-clamp-2">
                  {conversation.lastMessage || 'Nouveau message'}
                </p>
                <p className="text-xs text-secondary-500 mt-1">
                  {new Date(
                    conversation.lastMessageAt || conversation.updatedAt || conversation.createdAt || new Date().toISOString()
                  ).toLocaleString('fr-FR')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default PatientNotificationsPage;
