import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  X, 
  Check, 
  Clock, 
  Calendar,
  User,
  AlertTriangle,
  Info,
  CheckCircle,
  Filter
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface Notification {
  _id: string;
  type: 'appointment' | 'payment' | 'reminder' | 'system' | 'alert';
  title: string;
  message: string;
  isRead: boolean;
  priority: 'low' | 'medium' | 'high';
  createdAt: string;
  data?: any;
}

export const NotificationCenter: React.FC = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  useEffect(() => {
    fetchNotifications();
    // Simuler des notifications en temps réel
    const interval = setInterval(checkForNewNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      // Simuler des notifications basées sur le rôle
      const mockNotifications = generateMockNotifications();
      setNotifications(mockNotifications);
    } catch (error) {
      toast.error('Erreur lors du chargement des notifications');
    } finally {
      setLoading(false);
    }
  };

  const generateMockNotifications = (): Notification[] => {
    const baseNotifications: Notification[] = [
      {
        _id: '1',
        type: 'appointment',
        title: 'Nouveau rendez-vous',
        message: 'Vous avez un nouveau rendez-vous demain à 10h00 avec Dr. Benali',
        isRead: false,
        priority: 'high',
        createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        data: { appointmentId: 'apt1' }
      },
      {
        _id: '2',
        type: 'reminder',
        title: 'Rappel de rendez-vous',
        message: 'N\'oubliez pas votre rendez-vous dans 2 heures',
        isRead: false,
        priority: 'medium',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        data: { appointmentId: 'apt2' }
      },
      {
        _id: '3',
        type: 'payment',
        title: 'Paiement reçu',
        message: 'Paiement de 150 DH reçu pour la séance de rééducation',
        isRead: true,
        priority: 'low',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        data: { paymentId: 'pay1' }
      },
      {
        _id: '4',
        type: 'system',
        title: 'Mise à jour système',
        message: 'Le système a été mis à jour avec de nouvelles fonctionnalités',
        isRead: true,
        priority: 'low',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString()
      }
    ];

    // Ajouter des notifications spécifiques au rôle
    if (user?.role === 'admin') {
      baseNotifications.unshift({
        _id: '5',
        type: 'alert',
        title: 'Alerte système',
        message: 'Taux d\'occupation élevé cette semaine (95%)',
        isRead: false,
        priority: 'high',
        createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString()
      });
    }

    if (user?.role === 'kine') {
      baseNotifications.unshift({
        _id: '6',
        type: 'appointment',
        title: 'Patient en retard',
        message: 'Le patient Marie Martin est en retard de 15 minutes',
        isRead: false,
        priority: 'medium',
        createdAt: new Date(Date.now() - 1000 * 60 * 10).toISOString()
      });
    }

    return baseNotifications;
  };

  const checkForNewNotifications = () => {
    // Simuler l'arrivée de nouvelles notifications
    const randomNotifications = [
      {
        _id: Date.now().toString(),
        type: 'reminder' as const,
        title: 'Rappel automatique',
        message: 'Vous avez un rendez-vous dans 1 heure',
        isRead: false,
        priority: 'medium' as const,
        createdAt: new Date().toISOString()
      }
    ];

    if (Math.random() > 0.8) { // 20% de chance
      setNotifications(prev => [randomNotifications[0], ...prev]);
      toast.success('Nouvelle notification reçue');
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      setNotifications(prev =>
        prev.map(notif =>
          notif._id === notificationId ? { ...notif, isRead: true } : notif
        )
      );
      toast.success('Notification marquée comme lue');
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const markAllAsRead = async () => {
    try {
      setNotifications(prev =>
        prev.map(notif => ({ ...notif, isRead: true }))
      );
      toast.success('Toutes les notifications marquées comme lues');
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      setNotifications(prev =>
        prev.filter(notif => notif._id !== notificationId)
      );
      toast.success('Notification supprimée');
    } catch (error) {
      toast.error('Erreur lors de la suppression');
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'appointment':
        return <Calendar className="w-5 h-5 text-blue-500" />;
      case 'payment':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'reminder':
        return <Clock className="w-5 h-5 text-yellow-500" />;
      case 'system':
        return <Info className="w-5 h-5 text-blue-500" />;
      case 'alert':
        return <AlertTriangle className="w-5 h-5 text-red-500" />;
      default:
        return <Bell className="w-5 h-5 text-gray-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'border-l-red-500';
      case 'medium':
        return 'border-l-yellow-500';
      case 'low':
        return 'border-l-green-500';
      default:
        return 'border-l-gray-300';
    }
  };

  const filteredNotifications = notifications.filter(notif => {
    const matchesReadFilter = 
      filter === 'all' || 
      (filter === 'read' && notif.isRead) || 
      (filter === 'unread' && !notif.isRead);
    
    const matchesTypeFilter = 
      typeFilter === 'all' || notif.type === typeFilter;
    
    return matchesReadFilter && matchesTypeFilter;
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <h1 className="text-2xl font-bold text-secondary-900">Notifications</h1>
          {unreadCount > 0 && (
            <span className="bg-red-500 text-white text-xs px-2 py-1 rounded-full">
              {unreadCount}
            </span>
          )}
        </div>
        
        <button
          onClick={markAllAsRead}
          disabled={unreadCount === 0}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Check className="w-4 h-4" />
          <span>Tout marquer comme lu</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Statut
            </label>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Toutes</option>
              <option value="unread">Non lues</option>
              <option value="read">Lues</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="all">Tous les types</option>
              <option value="appointment">Rendez-vous</option>
              <option value="payment">Paiements</option>
              <option value="reminder">Rappels</option>
              <option value="system">Système</option>
              <option value="alert">Alertes</option>
            </select>
          </div>
          
          <div className="flex items-end">
            <button
              onClick={fetchNotifications}
              className="w-full bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
            >
              Actualiser
            </button>
          </div>
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-8 text-gray-500">
            Chargement des notifications...
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Bell className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>Aucune notification trouvée</p>
          </div>
        ) : (
          filteredNotifications.map((notification) => (
            <div
              key={notification._id}
              className={`bg-white rounded-lg p-4 shadow-sm border-l-4 ${getPriorityColor(notification.priority)} ${
                !notification.isRead ? 'bg-blue-50' : ''
              } hover:shadow-lg transition-shadow`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 flex-1">
                  <div className="mt-1">
                    {getNotificationIcon(notification.type)}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <h3 className={`font-medium ${!notification.isRead ? 'text-secondary-900' : 'text-secondary-700'}`}>
                        {notification.title}
                      </h3>
                      {!notification.isRead && (
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      )}
                    </div>
                    
                    <p className="text-secondary-600 text-sm mb-2">
                      {notification.message}
                    </p>
                    
                    <div className="flex items-center space-x-4 text-xs text-gray-500">
                      <span>
                        {new Date(notification.createdAt).toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                      <span className="capitalize">{notification.type}</span>
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        notification.priority === 'high' ? 'bg-red-100 text-red-800' :
                        notification.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {notification.priority === 'high' ? 'Urgent' :
                         notification.priority === 'medium' ? 'Moyen' : 'Faible'}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2 ml-4">
                  {!notification.isRead && (
                    <button
                      onClick={() => markAsRead(notification._id)}
                      className="p-1 text-blue-500 hover:text-blue-700 transition-colors"
                      title="Marquer comme lu"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  
                  <button
                    onClick={() => deleteNotification(notification._id)}
                    className="p-1 text-red-500 hover:text-red-700 transition-colors"
                    title="Supprimer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Bell className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Total</p>
              <p className="text-2xl font-bold text-secondary-900">{notifications.length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <AlertTriangle className="w-8 h-8 text-red-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Non lues</p>
              <p className="text-2xl font-bold text-secondary-900">{unreadCount}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Calendar className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">RDV</p>
              <p className="text-2xl font-bold text-secondary-900">
                {notifications.filter(n => n.type === 'appointment').length}
              </p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Clock className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Rappels</p>
              <p className="text-2xl font-bold text-secondary-900">
                {notifications.filter(n => n.type === 'reminder').length}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};