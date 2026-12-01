import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Phone,
  RefreshCcw,
  Repeat,
  Clock,
  MessageCircle,
  Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient } from '../../contexts/AuthContext';

type NotificationStatus = 'pending' | 'sent' | 'failed' | 'retried';

interface WhatsAppNotification {
  _id: string;
  type: string;
  status: NotificationStatus;
  message: string;
  phoneNumber?: string;
  retries: number;
  maxRetries: number;
  error?: string;
  sentAt?: string;
  scheduledAt?: string;
  lastAttemptAt?: string;
  isResolved?: boolean;
  resolvedAt?: string;
  patient?: {
    _id: string;
    firstName: string;
    lastName: string;
    phone?: string;
  };
  appointment?: {
    _id: string;
    date: string;
    time: string;
    service?: {
      name: string;
    };
  };
  createdAt: string;
}

const STATUS_LABELS: Record<NotificationStatus, string> = {
  pending: 'En attente',
  sent: 'Envoyé',
  failed: 'Échec',
  retried: 'Replanifié'
};

const STATUS_STYLES: Record<NotificationStatus, string> = {
  pending: 'bg-blue-50 text-blue-700 border border-blue-100',
  sent: 'bg-green-50 text-green-700 border border-green-100',
  failed: 'bg-red-50 text-red-700 border border-red-100',
  retried: 'bg-amber-50 text-amber-700 border border-amber-100'
};

const TYPE_LABELS: Record<string, string> = {
  confirmation: 'Confirmation',
  reminder: 'Rappel',
  morning_reminder: 'Rappel 07:00',
  cancellation: 'Annulation',
  modification: 'Modification',
  claim: 'Réclamation'
};

const formatDate = (value?: string) => {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short'
    });
  } catch (error) {
    return value;
  }
};

const getStatusBadge = (status: NotificationStatus) => STATUS_LABELS[status] || status;

export const WhatsAppNotifications: React.FC = () => {
  const [notifications, setNotifications] = useState<WhatsAppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | NotificationStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | string>('all');
  const [search, setSearch] = useState('');
  const [showResolved, setShowResolved] = useState(false);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('notifications', {
        params: {
          channel: 'whatsapp',
          status: statusFilter === 'all' ? undefined : statusFilter,
          type: typeFilter === 'all' ? undefined : typeFilter,
          phone: search || undefined,
          limit: 100
        }
      });

      setNotifications(response.data.notifications || []);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors du chargement des notifications WhatsApp');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, typeFilter]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notification) => {
      if (!showResolved && notification.isResolved) {
        return false;
      }

      if (statusFilter !== 'all' && notification.status !== statusFilter) {
        return false;
      }

      if (typeFilter !== 'all' && notification.type !== typeFilter) {
        return false;
      }

      if (search) {
        const normalizedSearch = search.replace(/[^0-9+]/g, '');
        const haystack = `${notification.phoneNumber || ''} ${notification.patient?.phone || ''}`.replace(/[^0-9+]/g, '');
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }

      return true;
    });
  }, [notifications, search, showResolved, statusFilter, typeFilter]);

  const handleRetry = async (notificationId: string) => {
    try {
      const response = await apiClient.post(`notifications/${notificationId}/retry`);
      toast.success('Notification relancée');
      const updated = response.data.notification as WhatsAppNotification;
      setNotifications((prev) =>
        prev.map((notif) => (notif._id === updated._id ? { ...notif, ...updated } : notif))
      );
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de relancer la notification');
    }
  };

  const handleResolve = async (notificationId: string) => {
    try {
      const response = await apiClient.patch(`notifications/${notificationId}/resolve`, {
        note: 'Notification marquée comme traitée depuis l\'interface admin'
      });

      toast.success('Notification résolue');
      const updated = response.data.notification as WhatsAppNotification;
      setNotifications((prev) =>
        prev.map((notif) => (notif._id === updated._id ? { ...notif, ...updated } : notif))
      );
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de résoudre la notification');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Notifications WhatsApp</h1>
          <p className="text-secondary-600">
            Suivi en temps réel des confirmations, rappels et réclamations envoyés par WhatsApp
          </p>
        </div>
        <button
          onClick={fetchNotifications}
          className="inline-flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <RefreshCcw className="w-4 h-4" />
          <span>Actualiser</span>
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="retried">Replanifié</option>
              <option value="failed">Échec</option>
              <option value="sent">Envoyé</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Tous les types</option>
              <option value="confirmation">Confirmations</option>
              <option value="reminder">Rappels</option>
              <option value="morning_reminder">Rappels 07:00</option>
              <option value="cancellation">Annulations</option>
              <option value="modification">Modifications</option>
              <option value="claim">Réclamations</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher par numéro"
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          <div className="flex items-end space-x-3">
            <label className="inline-flex items-center text-sm text-gray-700">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(event) => setShowResolved(event.target.checked)}
                className="mr-2"
              />
              Afficher les notifications résolues
            </label>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Patient</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Téléphone</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Statut</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Dernier essai</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prochain envoi</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Relances</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Erreur</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-gray-500">
                    <div className="flex flex-col items-center space-y-3">
                      <Clock className="w-6 h-6 animate-spin text-primary-500" />
                      <span>Chargement des notifications WhatsApp...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredNotifications.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-10 text-center text-gray-500">
                    <div className="flex flex-col items-center space-y-3">
                      <AlertCircle className="w-6 h-6 text-gray-400" />
                      <span>Aucune notification correspondant aux filtres</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredNotifications.map((notification) => (
                  <tr key={notification._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-secondary-900">
                        {TYPE_LABELS[notification.type] || notification.type}
                      </span>
                      <div className="text-xs text-secondary-500 mt-1">
                        {new Date(notification.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-secondary-900">
                        {notification.patient ? `${notification.patient.firstName} ${notification.patient.lastName}` : '—'}
                      </div>
                      <div className="text-xs text-secondary-500">
                        {notification.appointment?.service?.name || ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                      {notification.phoneNumber || notification.patient?.phone || '—'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[notification.status] || 'bg-gray-100 text-secondary-700'}`}>
                        <span>{getStatusBadge(notification.status)}</span>
                        {notification.isResolved && (
                          <Check className="w-3 h-3" />
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                      {formatDate(notification.lastAttemptAt || notification.sentAt)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                      {notification.status === 'sent' ? '—' : formatDate(notification.scheduledAt)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                      {notification.retries}/{notification.maxRetries}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 max-w-xs">
                      <div className="truncate" title={notification.error || ''}>
                        {notification.error || '—'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                      <button
                        onClick={() => handleRetry(notification._id)}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-primary-200 text-primary-600 hover:bg-primary-50 disabled:opacity-50"
                        disabled={notification.status === 'sent'}
                        title="Relancer l'envoi"
                      >
                        <Repeat className="w-4 h-4" />
                        <span>Relancer</span>
                      </button>
                      <button
                        onClick={() => handleResolve(notification._id)}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-gray-200 text-secondary-600 hover:bg-gray-50 disabled:opacity-50"
                        disabled={notification.isResolved}
                        title="Marquer comme traité"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Résoudre</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-start space-x-3 text-sm text-blue-700">
        <MessageCircle className="w-5 h-5 mt-0.5" />
        <div>
          <p className="font-semibold">Bonnes pratiques</p>
          <ul className="list-disc list-inside mt-1 space-y-1">
            <li>Les notifications en échec avec plus de 3 relances créent automatiquement une réclamation.</li>
            <li>Pensez à mettre à jour le numéro du patient avant de relancer.</li>
            <li>Marquez les notifications comme résolues après traitement pour garder une vue claire.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
