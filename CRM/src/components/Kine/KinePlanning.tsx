import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Tag,
  Home,
  CheckCircle,
  XCircle,
  Edit,
  Trash2,
  Search
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface Appointment {
  _id: string;
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  kine: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  service: {
    _id: string;
    name: string;
    duration: number;
  };
  room: {
    _id: string;
    name: string;
    number: string;
  };
  date: string;
  time: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  createdAt: string;
}

export const KinePlanning: React.FC = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [services, setServices] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);

  useEffect(() => {
    if (user?._id) {
      fetchAppointments();
      fetchServices();
      fetchRooms();
    }
  }, [user, filterDate]);

  const fetchServices = async () => {
    try {
      const response = await apiClient.get('/services');
      setServices(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des services');
    }
  };

  const fetchRooms = async () => {
    try {
      const response = await apiClient.get('/rooms');
      setRooms(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des salles');
    }
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filterDate) params.append('date', filterDate);

      const response = await apiClient.get(`/appointments?${params}`);
      setAppointments(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement du planning');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAppointment) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const updatedData = {
        date: data.date,
        time: data.time,
        service: data.service,
        room: data.room,
        status: data.status,
      };
      await apiClient.put(`/appointments/${editingAppointment._id}`, updatedData);
      toast.success('Rendez-vous mis à jour avec succès');
      setShowEditModal(false);
      setEditingAppointment(null);
      fetchAppointments(); // Refresh the list
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour du rendez-vous');
    }
  };

  const filteredAppointments = appointments.filter(appointment =>
    appointment.patient.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    appointment.patient.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    appointment.service.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Mon Planning</h1>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Rechercher un rendez-vous..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>
          <div>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-8 text-gray-500">Chargement...</div>
        ) : filteredAppointments.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">Aucun rendez-vous trouvé</div>
        ) : (
          filteredAppointments.map((appointment) => (
            <div key={appointment._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <CalendarIcon className="w-6 h-6 text-primary-600" />
                  <div>
                    <h3 className="text-lg font-semibold text-secondary-900">{appointment.service.name}</h3>
                    <p className="text-sm text-secondary-500">{new Date(appointment.date).toLocaleDateString('fr-FR')} à {appointment.time}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    appointment.status === 'completed' ? 'bg-green-100 text-green-800' :
                    appointment.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                    'bg-blue-100 text-blue-800'
                  }`}>
                    {appointment.status === 'scheduled' && 'Planifié'}
                    {appointment.status === 'confirmed' && 'Confirmé'}
                    {appointment.status === 'completed' && 'Terminé'}
                    {appointment.status === 'cancelled' && 'Annulé'}
                    {appointment.status === 'no_show' && 'Non Présent'}
                  </span>
                  <button 
                    className="text-primary-600 hover:text-primary-800" 
                    title="Modifier"
                    onClick={() => {
                      setEditingAppointment(appointment);
                      setShowEditModal(true);
                    }}
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button className="text-red-600 hover:text-red-800" title="Supprimer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="space-y-2 mb-4">
                <div className="flex items-center text-sm text-secondary-600">
                  <User className="w-4 h-4 mr-2" />
                  Patient: {appointment.patient.firstName} {appointment.patient.lastName}
                </div>
                <div className="flex items-center text-sm text-secondary-600">
                  <Home className="w-4 h-4 mr-2" />
                  Salle: {appointment.room.name} ({appointment.room.number})
                </div>
                <div className="flex items-center text-sm text-secondary-600">
                  <Clock className="w-4 h-4 mr-2" />
                  Durée: {appointment.service.duration} min
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit Appointment Modal */}
      {showEditModal && editingAppointment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Modifier Rendez-vous</h2>
            <form onSubmit={handleUpdateAppointment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Patient</label>
                <input 
                  type="text" 
                  value={`${editingAppointment.patient.firstName} ${editingAppointment.patient.lastName}`}
                  className="w-full px-3 py-2 border border-gray-200 bg-gray-100 rounded-lg" 
                  disabled 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                <input 
                  type="date" 
                  name="date" 
                  defaultValue={new Date(editingAppointment.date).toISOString().split('T')[0]}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" 
                  required 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Heure</label>
                <input 
                  type="time" 
                  name="time" 
                  defaultValue={editingAppointment.time}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" 
                  required 
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Service</label>
                <select 
                  name="service" 
                  defaultValue={editingAppointment.service._id}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" 
                  required
                >
                  {services.map(service => (
                    <option key={service._id} value={service._id}>{service.name} ({service.duration} min)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Salle</label>
                <select 
                  name="room" 
                  defaultValue={editingAppointment.room._id}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" 
                  required
                >
                  {rooms.map(room => (
                    <option key={room._id} value={room._id}>{room.name} ({room.number})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
                <select 
                  name="status" 
                  defaultValue={editingAppointment.status}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg" 
                >
                  <option value="scheduled">Planifié</option>
                  <option value="confirmed">Confirmé</option>
                  <option value="completed">Terminé</option>
                  <option value="cancelled">Annulé</option>
                  <option value="no_show">Non Présent</option>
                </select>
              </div>
              <div className="flex space-x-3 pt-4">
                <button type="submit" className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600">Enregistrer</button>
                <button 
                  type="button" 
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};