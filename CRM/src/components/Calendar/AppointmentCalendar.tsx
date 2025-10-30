import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight,
  Plus,
  Clock,
  User,
  MapPin,
  Filter,
  Download
} from 'lucide-react';
import { apiClient } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { useAppointment } from '../../contexts/AppointmentContext';

interface CalendarEvent {
  _id: string;
  title: string;
  start: Date;
  end: Date;
  patient: {
    firstName: string;
    lastName: string;
  };
  kine: {
    firstName: string;
    lastName: string;
  };
  service: {
    name: string;
    duration: number;
  };
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  room?: string;
}

interface NewAppointmentData {
  patient: string;
  kine: string;
  service: string;
  date: string;
  time: string;
}

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

export const AppointmentCalendar: React.FC = () => {
  const { user } = useAuth();
  const { refetchAppointments, triggerRefetch } = useAppointment();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAppointment, setNewAppointment] = useState<NewAppointmentData>({
    patient: '',
    kine: '',
    service: '',
    date: '',
    time: ''
  });
  const [patients, setPatients] = useState<any[]>([]);
  const [kines, setKines] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);

  useEffect(() => {
    fetchAppointments();
  }, [currentDate, view, refetchAppointments]);

  useEffect(() => {
    if (showCreateModal) {
      fetchModalData();
    }
  }, [showCreateModal]);

  const fetchModalData = async () => {
    try {
      const [patientsRes, kinesRes, servicesRes] = await Promise.all([
        apiClient.get('/users?role=patient&limit=1000'),
        apiClient.get('/users/role/kines'),
        apiClient.get('/services')
      ]);
      setPatients(patientsRes.data.users || []);
      setKines(kinesRes.data || []);
      setServices(servicesRes.data || []);
    } catch (error) {
      toast.error("Erreur lors du chargement des données du formulaire.");
    }
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/appointments', newAppointment);
      toast.success('Rendez-vous créé avec succès');
      setShowCreateModal(false);
      setNewAppointment({
        patient: '',
        kine: '',
        service: '',
        date: '',
        time: ''
      });
      triggerRefetch();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création du rendez-vous');
    }
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const startDate = getViewStartDate();
      const endDate = getViewEndDate();
      
      const response = await apiClient.get('/appointments', {
        params: {
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          limit: 1000
        }
      });

      const calendarEvents = (response.data.appointments || []).map((apt: any) => ({
        _id: apt._id,
        title: `${apt.patient.firstName} ${apt.patient.lastName}`,
        start: new Date(`${apt.date.split('T')[0]}T${apt.time}`),
        end: new Date(`${apt.date.split('T')[0]}T${apt.time}`),
        patient: apt.patient,
        kine: apt.kine,
        service: apt.service,
        status: apt.status,
        room: apt.room
      }));

      setEvents(calendarEvents);
    } catch (error) {
      toast.error('Erreur lors du chargement du calendrier');
    } finally {
      setLoading(false);
    }
  };

  const getViewStartDate = () => {
    const date = new Date(currentDate);
    switch (view) {
      case 'month':
        date.setDate(1);
        date.setDate(date.getDate() - date.getDay());
        return date;
      case 'week':
        date.setDate(date.getDate() - date.getDay());
        return date;
      case 'day':
        return date;
      default:
        return date;
    }
  };

  const getViewEndDate = () => {
    const date = new Date(currentDate);
    switch (view) {
      case 'month':
        date.setMonth(date.getMonth() + 1);
        date.setDate(0);
        date.setDate(date.getDate() + (6 - date.getDay()));
        return date;
      case 'week':
        date.setDate(date.getDate() - date.getDay() + 6);
        return date;
      case 'day':
        return date;
      default:
        return date;
    }
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    switch (view) {
      case 'month':
        newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
        break;
      case 'week':
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
        break;
      case 'day':
        newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
        break;
    }
    setCurrentDate(newDate);
  };

  const getEventsForDate = (date: Date) => {
    return events.filter(event => {
      const eventDate = new Date(event.start);
      return eventDate.toDateString() === date.toDateString();
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-500';
      case 'completed': return 'bg-green-500';
      case 'cancelled': return 'bg-red-500';
      case 'no_show': return 'bg-gray-500';
      default: return 'bg-blue-500';
    }
  };

  const renderMonthView = () => {
    const startDate = getViewStartDate();
    const days = [];
    
    for (let i = 0; i < 42; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);
      const dayEvents = getEventsForDate(date);
      const isCurrentMonth = date.getMonth() === currentDate.getMonth();
      const isToday = date.toDateString() === new Date().toDateString();
      
      days.push(
        <div
          key={i}
          className={`min-h-[120px] border border-gray-200 p-2 cursor-pointer hover:bg-gray-50 ${
            !isCurrentMonth ? 'bg-gray-100 text-gray-400' : ''
          } ${isToday ? 'bg-blue-50 border-blue-300' : ''}`}
          onClick={() => {
            setSelectedDate(date);
            setShowCreateModal(true);
          }}
        >
          <div className={`text-sm font-medium mb-1 ${isToday ? 'text-blue-600' : ''}`}>
            {date.getDate()}
          </div>
          <div className="space-y-1">
            {dayEvents.slice(0, 3).map((event, idx) => (
              <div
                key={idx}
                className={`text-xs p-1 rounded text-white truncate ${getStatusColor(event.status)}`}
                title={`${event.title} - ${event.service.name}`}
              >
                {event.start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} {event.title}
              </div>
            ))}
            {dayEvents.length > 3 && (
              <div className="text-xs text-gray-500">
                +{dayEvents.length - 3} autres
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-7 gap-0 border border-gray-200 rounded-lg overflow-hidden">
        {DAYS.map(day => (
          <div key={day} className="bg-gray-50 p-3 text-center font-medium text-gray-700 border-b border-gray-200">
            {day}
          </div>
        ))}
        {days}
      </div>
    );
  };

  const renderWeekView = () => {
    const startDate = getViewStartDate();
    const hours = Array.from({ length: 14 }, (_, i) => i + 7); // 7h à 20h
    
    return (
      <div className="grid grid-cols-8 gap-0 border border-gray-200 rounded-lg overflow-hidden">
        <div className="bg-gray-50 border-b border-gray-200"></div>
        {Array.from({ length: 7 }, (_, i) => {
          const date = new Date(startDate);
          date.setDate(startDate.getDate() + i);
          const isToday = date.toDateString() === new Date().toDateString();
          
          return (
            <div key={i} className={`bg-gray-50 p-3 text-center border-b border-gray-200 ${isToday ? 'bg-blue-50' : ''}`}>
              <div className="font-medium">{DAYS[i]}</div>
              <div className={`text-lg ${isToday ? 'text-blue-600 font-bold' : ''}`}>
                {date.getDate()}
              </div>
            </div>
          );
        })}
        
        {hours.map(hour => (
          <React.Fragment key={hour}>
            <div className="p-2 text-sm text-gray-500 border-b border-gray-100 text-right">
              {hour}:00
            </div>
            {Array.from({ length: 7 }, (_, i) => {
              const date = new Date(startDate);
              date.setDate(startDate.getDate() + i);
              const hourEvents = events.filter(event => {
                const eventDate = new Date(event.start);
                return eventDate.toDateString() === date.toDateString() &&
                       eventDate.getHours() === hour;
              });
              
              return (
                <div key={i} className="min-h-[60px] border-b border-gray-100 p-1 relative">
                  {hourEvents.map((event, idx) => (
                    <div
                      key={idx}
                      className={`text-xs p-1 rounded text-white mb-1 ${getStatusColor(event.status)}`}
                      title={`${event.title} - ${event.service.name}`}
                    >
                      {event.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderDayView = () => {
    const hours = Array.from({ length: 14 }, (_, i) => i + 7);
    const dayEvents = getEventsForDate(currentDate);
    
    return (
      <div className="border border-gray-200 rounded-lg overflow-hidden">
        <div className="bg-gray-50 p-4 border-b border-gray-200">
          <h3 className="font-semibold text-lg">
            {currentDate.toLocaleDateString('fr-FR', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </h3>
        </div>
        
        <div className="grid grid-cols-2 gap-0">
          <div className="border-r border-gray-200">
            {hours.map(hour => (
              <div key={hour} className="flex border-b border-gray-100">
                <div className="w-16 p-2 text-sm text-gray-500 text-right">
                  {hour}:00
                </div>
                <div className="flex-1 min-h-[60px] p-1">
                  {dayEvents
                    .filter(event => new Date(event.start).getHours() === hour)
                    .map((event, idx) => (
                      <div
                        key={idx}
                        className={`text-sm p-2 rounded text-white mb-1 ${getStatusColor(event.status)}`}
                      >
                        <div className="font-medium">{event.title}</div>
                        <div className="text-xs opacity-90">{event.service.name}</div>
                        <div className="text-xs opacity-75">
                          {event.kine.firstName} {event.kine.lastName}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
          
          <div className="p-4">
            <h4 className="font-medium mb-3">Résumé du jour</h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Total RDV:</span>
                <span className="font-medium">{dayEvents.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Programmés:</span>
                <span className="font-medium text-blue-600">
                  {dayEvents.filter(e => e.status === 'scheduled').length}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Terminés:</span>
                <span className="font-medium text-green-600">
                  {dayEvents.filter(e => e.status === 'completed').length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const exportCalendar = () => {
    const csvContent = [
      ['Date', 'Heure', 'Patient', 'Kinésithérapeute', 'Service', 'Statut'],
      ...events.map(event => [
        event.start.toLocaleDateString('fr-FR'),
        event.start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        `${event.patient.firstName} ${event.patient.lastName}`,
        `${event.kine.firstName} ${event.kine.lastName}`,
        event.service.name,
        event.status
      ])
    ].map(row => row.join(',')).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `planning-${currentDate.toISOString().split('T')[0]}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-2xl font-bold text-secondary-900">Planning</h1>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigateDate('prev')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-medium text-secondary-700 min-w-[200px] text-center">
              {view === 'month' && `${MONTHS[currentDate.getMonth()]} ${currentDate.getFullYear()}`}
              {view === 'week' && `Semaine du ${getViewStartDate().getDate()} ${MONTHS[getViewStartDate().getMonth()]}`}
              {view === 'day' && currentDate.toLocaleDateString('fr-FR', { 
                weekday: 'long', 
                day: 'numeric', 
                month: 'long' 
              })}
            </h2>
            <button
              onClick={() => navigateDate('next')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex bg-gray-100 rounded-lg p-1">
            {(['month', 'week', 'day'] as const).map((viewType) => (
              <button
                key={viewType}
                onClick={() => setView(viewType)}
                className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                  view === viewType
                    ? 'bg-white text-primary-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {viewType === 'month' && 'Mois'}
                {viewType === 'week' && 'Semaine'}
                {viewType === 'day' && 'Jour'}
              </button>
            ))}
          </div>

          <button
            onClick={exportCalendar}
            className="flex items-center space-x-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exporter</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau RDV</span>
          </button>
        </div>
      </div>

      {/* Calendar View */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
          </div>
        ) : (
          <>
            {view === 'month' && renderMonthView()}
            {view === 'week' && renderWeekView()}
            {view === 'day' && renderDayView()}
          </>
        )}
      </div>

      {/* Legend */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <h3 className="font-medium text-secondary-900 mb-3">Légende</h3>
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-blue-500 rounded"></div>
            <span className="text-sm text-secondary-600">Programmé</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-green-500 rounded"></div>
            <span className="text-sm text-secondary-600">Terminé</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-red-500 rounded"></div>
            <span className="text-sm text-secondary-600">Annulé</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-gray-500 rounded"></div>
            <span className="text-sm text-secondary-600">Absent</span>
          </div>
        </div>
      </div>

      {/* Create Appointment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg">
            <h2 className="text-lg font-semibold mb-4">Nouveau Rendez-vous</h2>
            <form onSubmit={handleCreateAppointment} className="space-y-4">
              <select
                value={newAppointment.patient}
                onChange={(e) => setNewAppointment({ ...newAppointment, patient: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              >
                <option value="">Sélectionner un patient</option>
                {patients.map(patient => (
                  <option key={patient._id} value={patient._id}>
                    {patient.firstName} {patient.lastName}
                  </option>
                ))}
              </select>

              <select
                value={newAppointment.kine}
                onChange={(e) => setNewAppointment({ ...newAppointment, kine: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              >
                <option value="">Sélectionner un kiné</option>
                {kines.map(kine => (
                  <option key={kine._id} value={kine._id}>
                    {kine.firstName} {kine.lastName}
                  </option>
                ))}
              </select>

              <select
                value={newAppointment.service}
                onChange={(e) => setNewAppointment({ ...newAppointment, service: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              >
                <option value="">Sélectionner un service</option>
                {services.map(service => (
                  <option key={service._id} value={service._id}>
                    {service.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={newAppointment.date}
                onChange={(e) => setNewAppointment({ ...newAppointment, date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />

              <input
                type="time"
                value={newAppointment.time}
                onChange={(e) => setNewAppointment({ ...newAppointment, time: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />

              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer Rendez-vous
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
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