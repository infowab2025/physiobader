import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle,
  ChevronRight,
  Clock,
  Filter,
  Info,
  Loader2,
  MessageSquare,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface NotificationItem {
  _id: string;
  recipient: string;
  message: string;
  type: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

interface AppointmentSummary {
  _id: string;
  date: string;
  time: string;
  status: string;
  service?: { name: string };
  patient?: { firstName: string; lastName: string; phone?: string };
}

interface AppointmentGroup {
  dayLabel: string;
  date: string;
  items: AppointmentSummary[];
}

interface ConversationPreview {
  _id: string;
  patientName: string;
  lastMessage: string;
  lastMessageAt: string;
}

interface NotificationCenterProps {
  context?: 'admin' | 'kine';
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ context = 'admin' }) => {
  const { user, apiClient } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsByDay, setAppointmentsByDay] = useState<AppointmentGroup[]>([]);

  const [messagesLoading, setMessagesLoading] = useState(false);
  const [patientMessages, setPatientMessages] = useState<ConversationPreview[]>([]);

  useEffect(() => {
    fetchNotifications();
    if (context === 'kine') {
      fetchUpcomingAppointments();
      fetchPatientMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context]);

  const fetchNotifications = async () => {
    try {
      setLoadingNotifications(true);
      const response = await apiClient.get('/notifications', { params: { channel: 'app' } });
      setNotifications(response.data || []);
    } catch (error) {
      toast.error('Erreur lors du chargement des notifications.');
    } finally {
      setLoadingNotifications(false);
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      await apiClient.put(`/notifications/${notificationId}/read`);
      setNotifications((prev) =>
        prev.map((notif) => (notif._id === notificationId ? { ...notif, isRead: true } : notif))
      );
      toast.success('Notification marquée comme lue');
    } catch (error) {
      toast.error('Erreur lors de la mise à jour.');
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      await apiClient.delete(`/notifications/${notificationId}`);
      setNotifications((prev) => prev.filter((notif) => notif._id !== notificationId));
      toast.success('Notification supprimée');
    } catch (error) {
      toast.error('Erreur lors de la suppression.');
    }
  };

  const fetchUpcomingAppointments = async () => {
    try {
      setAppointmentsLoading(true);
      const today = new Date();
      const end = new Date();
      end.setDate(today.getDate() + 2);
      const format = (date: Date) => date.toISOString().split('T')[0];

      const response = await apiClient.get('/appointments', {
        params: {
          startDate: format(today),
          endDate: format(end),
          limit: 300,
        },
      });

      const appointments: AppointmentSummary[] = response.data?.appointments || [];
      const groups = new Map<string, AppointmentSummary[]>();

      appointments.forEach((appointment) => {
        if (!appointment.date) return;
        const key = appointment.date.split('T')[0];
        groups.set(key, [...(groups.get(key) || []), appointment]);
      });

      const formattedGroups: AppointmentGroup[] = Array.from(groups.entries())
        .sort(([a], [b]) => (a > b ? 1 : -1))
        .map(([dateKey, items]) => ({
          date: dateKey,
          dayLabel: new Date(dateKey).toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          items,
        }));

      setAppointmentsByDay(formattedGroups);
    } catch (error) {
      toast.error('Impossible de charger vos rendez-vous.');
    } finally {
      setAppointmentsLoading(false);
    }
  };

  const fetchPatientMessages = async () => {
    try {
      setMessagesLoading(true);
      const response = await apiClient.get('/messages/conversations');
      const conversations = response.data?.data || [];
      const previews: ConversationPreview[] = conversations
        .filter((conversation: any) =>
          conversation.participants?.some((participant: any) => participant.user?.role === 'patient')
        )
        .map((conversation: any) => {
          const patient = conversation.participants?.find((participant: any) => participant.user?.role === 'patient');
          return {
            _id: conversation._id,
            patientName: patient ? `${patient.user.firstName} ${patient.user.lastName}`.trim() : 'Patient',
            lastMessage: conversation.lastMessage || conversation.subject || 'Nouveau message',
            lastMessageAt: conversation.lastMessageAt || conversation.updatedAt || conversation.createdAt,
          };
        })
        .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime())
        .slice(0, 6);

      setPatientMessages(previews);
    } catch (error) {
      toast.error('Impossible de charger les messages patients.');
    } finally {
      setMessagesLoading(false);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'appointment':
        return <Calendar className="w-5 h-5 text-blue-500" />;
      case 'payment':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'system':
        return <Info className="w-5 h-5 text-blue-500" />;
      case 'message':
        return <MessageSquare className="w-5 h-5 text-purple-500" />;
      default:
        return <Bell className="w-5 h-5 text-gray-500" />;
    }
  };

  const filteredNotifications = notifications.filter((notification) => {
    const matchesReadFilter =
      filter === 'all' ||
      (filter === 'read' && notification.isRead) ||
      (filter === 'unread' && !notification.isRead);
    const matchesTypeFilter = typeFilter === 'all' || notification.type === typeFilter;
    return matchesReadFilter && matchesTypeFilter;
  });

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;
  const appointmentCount = useMemo(
    () => appointmentsByDay.reduce((acc, group) => acc + group.items.length, 0),
    [appointmentsByDay]
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <h1 className="text-2xl font-bold text-secondary-900">Notifications</h1>
          {unreadCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">{unreadCount}</span>
          )}
        </div>
        <button
          type="button"
          onClick={fetchNotifications}
          className="text-sm text-gray-500 hover:text-primary-500"
        >
          Rafraîchir
        </button>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Statut</label>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as 'all' | 'read' | 'unread')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Toutes</option>
              <option value="unread">Non lues</option>
              <option value="read">Lues</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Tous les types</option>
              <option value="appointment">Rendez-vous</option>
              <option value="payment">Paiements</option>
              <option value="system">Système</option>
              <option value="message">Message</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={fetchNotifications}
              className="w-full bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Filter className="w-4 h-4 inline mr-2" />
              Actualiser
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {loadingNotifications ? (
          <div className="text-center py-8 text-gray-500">Chargement des notifications…</div>
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Bell className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>Aucune notification trouvée</p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div
              key={notification._id}
              className={`bg-white rounded-lg p-4 shadow-sm border-l-4 ${
                notification.type === 'appointment'
                  ? 'border-blue-500'
                  : notification.type === 'payment'
                    ? 'border-green-500'
                    : 'border-gray-200'
              } ${!notification.isRead ? 'bg-blue-50' : ''}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 flex-1">
                  <div className="mt-1">{getNotificationIcon(notification.type)}</div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <h3
                        className={`font-medium ${
                          !notification.isRead ? 'text-secondary-900' : 'text-secondary-700'
                        }`}
                      >
                        {notification.message}
                      </h3>
                      {!notification.isRead && <div className="w-2 h-2 bg-blue-500 rounded-full" />}
                    </div>
                    <div className="flex items-center space-x-4 text-xs text-gray-500">
                      <span>
                        {new Date(notification.createdAt).toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span className="capitalize">{notification.type}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 ml-4">
                  {!notification.isRead && (
                    <button
                      type="button"
                      onClick={() => markAsRead(notification._id)}
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteNotification(notification._id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {context === 'kine' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary-500">Rendez-vous à venir</p>
                <h2 className="text-xl font-semibold text-secondary-900 mt-1">
                  {appointmentCount} créneau(x) sur 3 jours
                </h2>
              </div>
              {appointmentsLoading && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
            </div>
            {appointmentsByDay.length === 0 && !appointmentsLoading ? (
              <div className="text-sm text-secondary-500">Aucune séance planifiée.</div>
            ) : (
              <div className="space-y-4">
                {appointmentsByDay.map((group) => (
                  <div key={group.date} className="border border-gray-100 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-secondary-500">{group.dayLabel}</p>
                        <p className="text-xs text-secondary-400">{group.items.length} rendez-vous</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {group.items.map((appointment) => (
                        <div key={appointment._id} className="p-3 bg-gray-50 rounded-lg flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-secondary-900">
                              {appointment.time || '--:--'} ·{' '}
                              {appointment.patient
                                ? `${appointment.patient.firstName} ${appointment.patient.lastName}`
                                : 'Patient'}
                            </p>
                            <p className="text-xs text-secondary-500">
                              {appointment.service?.name || 'Service'} • {appointment.status || 'Planifié'}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-secondary-400" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary-500">Messages patients</p>
                <h2 className="text-xl font-semibold text-secondary-900 mt-1">Dernières conversations</h2>
              </div>
              {messagesLoading && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
            </div>
            {patientMessages.length === 0 && !messagesLoading ? (
              <div className="text-sm text-secondary-500">Aucun nouveau message patient.</div>
            ) : (
              <div className="space-y-3">
                {patientMessages.map((message) => (
                  <div key={message._id} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-primary-100">
                        <Users className="w-4 h-4 text-primary-600" />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-secondary-900">{message.patientName}</p>
                        <p className="text-sm text-secondary-600 line-clamp-2">{message.lastMessage}</p>
                        <p className="text-xs text-secondary-400 mt-1">
                          {new Date(message.lastMessageAt).toLocaleString('fr-FR')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
