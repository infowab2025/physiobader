import React, { useState, useEffect, useCallback, ChangeEvent } from 'react';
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
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { useAppointment } from '../../contexts/AppointmentContext';
import { normalizePhoneForApi } from '../../utils/phone';

interface CalendarRoom {
  _id: string;
  name: string;
  number: string;
}

interface CalendarEquipment {
  _id: string;
  name: string;
  status?: string;
}

interface CalendarEvent {
  _id: string;
  title: string;
  start: Date;
  end: Date;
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
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  room?: CalendarRoom;
  equipment?: CalendarEquipment[];
}

interface NewAppointmentData {
  patient: string;
  kine: string;
  service: string;
  date: string;
  time: string;
  room: string;
  equipment: string[];
}

interface NewPatientData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

const DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];

export const AppointmentCalendar: React.FC = () => {
  const { user, apiClient } = useAuth();
  const isKine = user?.role === 'kine';
  const { refetchAppointments, triggerRefetch } = useAppointment();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  // Lorsque la modale s'ouvre, pré-remplir la date si un jour a été cliqué
  const [dateForNewAppointment, setDateForNewAppointment] = useState< string | null >(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [newAppointment, setNewAppointment] = useState<NewAppointmentData>({
    patient: '',
    kine: isKine && user?._id ? user._id : '',
    service: '',
    date: '',
    time: '',
    room: '',
    equipment: []
  });
  const [patients, setPatients] = useState<any[]>([]);
  const [kines, setKines] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [equipmentOptions, setEquipmentOptions] = useState<any[]>([]);
  const [showCreatePatientModal, setShowCreatePatientModal] = useState(false);
  const [newPatient, setNewPatient] = useState<NewPatientData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: ''
  });
  const [modalDataLoading, setModalDataLoading] = useState(false);
  const [modalDataLoaded, setModalDataLoaded] = useState(false);
  const [modalDataError, setModalDataError] = useState('');

  const resetNewAppointment = useCallback(() => {
    setNewAppointment({
      patient: '',
      kine: isKine && user?._id ? user._id : '',
      service: '',
      date: '',
      time: '',
      room: '',
      equipment: []
    });
  }, [isKine, user?._id]);

  useEffect(() => {
    fetchAppointments();
  }, [currentDate, view, refetchAppointments]);

  const selectedEventId = selectedEvent?._id || '';

  useEffect(() => {
    if (!showCreateModal && !showEditModal) {
      return;
    }
    if (showEditModal && !selectedEventId) {
      return;
    }
    fetchModalData();
  }, [showCreateModal, showEditModal, selectedEventId, isKine, user?._id]);

  useEffect(() => {
    if (isKine && user?._id) {
      setNewAppointment(prev => ({ ...prev, kine: user._id }));
    }
  }, [isKine, user?._id]);

  const fetchModalData = async () => {
    try {
      setModalDataLoading(true);
      setModalDataError('');
      setModalDataLoaded(false);
      const [patientsRes, servicesRes, roomsRes, equipmentRes, kinesRes] = await Promise.all([
        isKine ? apiClient.get('users/my-patients') : apiClient.get('users?role=patient&limit=1000'),
        apiClient.get('services'),
        apiClient.get('rooms'),
        apiClient.get('equipment'),
        isKine ? Promise.resolve(null) : apiClient.get('users/role/kines')
      ]);

      const patientDataRaw = isKine
        ? (Array.isArray(patientsRes?.data) ? patientsRes.data : [])
        : (patientsRes?.data?.users || []);

      const enhancedPatients = [...patientDataRaw];
      if (selectedEvent?.patient && !enhancedPatients.some((p) => p._id === selectedEvent.patient._id)) {
        enhancedPatients.push(selectedEvent.patient);
      }
      setPatients(enhancedPatients);

      const kineData = isKine
        ? (user ? [{ _id: user._id, firstName: user.firstName, lastName: user.lastName }] : [])
        : (kinesRes?.data?.data || []);
      setKines(kineData);

      const serviceList = servicesRes.data || [];
      setServices(serviceList);

      const roomsList = Array.isArray(roomsRes.data) ? roomsRes.data : (roomsRes.data?.rooms || []);
      if (selectedEvent?.room && !roomsList.some((room: any) => room._id === selectedEvent.room?._id)) {
        roomsList.push(selectedEvent.room);
      }
      setRooms(roomsList);

      const equipmentList = equipmentRes.data?.data || equipmentRes.data || [];
      const mergedEquipment = [...equipmentList];
      selectedEvent?.equipment?.forEach((item) => {
        if (!mergedEquipment.some((eq: any) => eq._id === item._id)) {
          mergedEquipment.push(item);
        }
      });
      setEquipmentOptions(mergedEquipment);
      setModalDataLoaded(true);
    } catch (error) {
      console.error('Modal data load error', error);
      setModalDataError("Erreur lors du chargement des données du formulaire.");
      toast.error("Erreur lors du chargement des données du formulaire.");
    } finally {
      setModalDataLoading(false);
    }
  };

  const fetchAppointmentDetails = async (appointmentId: string) => {
    try {
      const response = await apiClient.get(`appointments/${appointmentId}`);
      const details = response.data?.appointment || response.data?.data || response.data;
      if (!details) return;
      setSelectedEvent((prev) => {
        if (!prev || prev._id !== appointmentId) return prev;
        return {
          ...prev,
          patient: details.patient || prev.patient,
          kine: details.kine || prev.kine,
          service: details.service || prev.service,
          room: details.room || prev.room,
          equipment: details.equipment || prev.equipment,
          status: details.status || prev.status,
          notes: details.notes || prev.notes
        };
      });
    } catch (error) {
      console.error('Appointment detail load error:', error);
    }
  };

  const handleEventClick = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setShowEditModal(true);
    fetchAppointmentDetails(event._id);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...newAppointment,
        kine: isKine && user?._id ? user._id : newAppointment.kine,
        equipment: newAppointment.equipment
      };
      await apiClient.post('appointments', payload);
      toast.success('Rendez-vous créé avec succès');
      setShowCreateModal(false);
      resetNewAppointment();
      triggerRefetch();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création du rendez-vous');
    }
  };

  const handleUpdateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const form = e.target as HTMLFormElement;
    const formData = new FormData(form);
    const getValue = (key: string) => {
      const value = formData.get(key);
      return typeof value === 'string' ? value : '';
    };

    const equipmentSelection = formData.getAll('equipment').map(value => value.toString());
    const updatedData: Record<string, any> = {
      patient: getValue('patient'),
      service: getValue('service'),
      date: getValue('date'),
      time: getValue('time'),
      status: getValue('status'),
      room: getValue('room'),
      equipment: equipmentSelection
    };

    if (isKine) {
      updatedData.kine = user?._id || selectedEvent.kine._id;
    } else {
      updatedData.kine = getValue('kine');
    }

    if (!updatedData.room) {
      delete updatedData.room;
    }

    try {
      await apiClient.put(`appointments/${selectedEvent._id}`, updatedData);
      toast.success('Rendez-vous mis à jour avec succès');
      setShowEditModal(false);
      setSelectedEvent(null);
      triggerRefetch();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour');
    }
  };

  const handleDeleteAppointment = async () => {
    if (!selectedEvent) return;

    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce rendez-vous ?')) {
      try {
        await apiClient.delete(`appointments/${selectedEvent._id}`);
        toast.success('Rendez-vous supprimé avec succès');
        setShowEditModal(false);
        setSelectedEvent(null);
        triggerRefetch();
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Erreur lors de la suppression');
      }
    }
  };

  const handleEquipmentSelection = (e: ChangeEvent<HTMLSelectElement>) => {
    const selectedValues = Array.from(e.target.selectedOptions).map(option => option.value);
    setNewAppointment(prev => ({ ...prev, equipment: selectedValues }));
  };

  const resetNewPatient = () => {
    setNewPatient({ firstName: '', lastName: '', email: '', phone: '' });
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?._id) return;

    try {
      const payload: Record<string, any> = {
        ...newPatient,
        role: 'patient',
        password: 'patient123',
        assignedKine: user._id
      };

      const normalizedPhone = normalizePhoneForApi(newPatient.phone);
      if (normalizedPhone) {
        payload.phone = normalizedPhone;
      } else {
        delete payload.phone;
      }

      const response = await apiClient.post('auth/register', payload);
      const createdId = response.data?.user?.id;

      toast.success('Patient créé et assigné automatiquement');
      setShowCreatePatientModal(false);
      resetNewPatient();
      await fetchModalData();
      if (createdId) {
        setNewAppointment(prev => ({ ...prev, patient: createdId }));
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors de la création du patient");
    }
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const startDate = getViewStartDate();
      const endDate = getViewEndDate();
      
      const response = await apiClient.get('appointments', {
        params: {
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          limit: 1000
        }
      });

      const validAppointments = (response.data.appointments || []).filter((apt: any) => 
        apt.patient && apt.kine && apt.service && apt.date && apt.time
      );

      const calendarEvents = validAppointments.map((apt: any) => {
        const startTime = new Date(`${apt.date.split('T')[0]}T${apt.time}`);
        const endTime = new Date(startTime.getTime() + apt.service.duration * 60000);

        return {
          _id: apt._id,
          title: `${apt.patient.firstName} ${apt.patient.lastName}`,
          start: startTime,
          end: endTime,
          patient: apt.patient,
          kine: apt.kine,
          service: apt.service,
          status: apt.status,
          room: apt.room,
          equipment: apt.equipment || []
        }
      });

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
            setDateForNewAppointment(date ? date.toISOString().split('T')[0] : null);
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
                onClick={(e) => {
                  e.stopPropagation();
                  handleEventClick(event);
                }}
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
        {DAYS.map((day, index) => (
          <div key={day} className="bg-gray-50 p-3 text-center font-medium text-gray-700 border-b border-gray-200">
            <span className="hidden sm:inline">{day}</span>
            <span className="inline sm:hidden">{day.substring(0, 1)}</span>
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
      <div className="overflow-x-auto">
        <div className="grid grid-cols-8 gap-0 border border-gray-200 rounded-lg overflow-hidden min-w-[700px]">
          <div className="bg-gray-50 border-b border-gray-200"></div>
          {Array.from({ length: 7 }, (_, i) => {
            const date = new Date(startDate);
            date.setDate(startDate.getDate() + i);
            const isToday = date.toDateString() === new Date().toDateString();
            
            return (
              <div key={i} className={`bg-gray-50 p-3 text-center border-b border-gray-200 ${isToday ? 'bg-blue-50' : ''}`}>
                <div className="font-medium hidden sm:block">{DAYS[i]}</div>
                <div className="font-medium sm:hidden">{DAYS[i].substring(0, 1)}</div>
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
                        className={`text-xs p-1 rounded text-white mb-1 cursor-pointer ${getStatusColor(event.status)}`}
                        title={`${event.title} - ${event.service.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEventClick(event);
                        }}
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
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
          <div className="border-r border-gray-200 md:border-b-0">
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
                        className={`text-sm p-2 rounded text-white mb-1 cursor-pointer ${getStatusColor(event.status)}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEventClick(event);
                        }}
                      >
                        <div className="font-medium">{event.title}</div>
                        <div className="text-xs opacity-90">{event.service.name}</div>
                        <div className="text-xs opacity-75">
                          {event.kine.firstName} {event.kine.lastName}
                        </div>
                        {event.room && (
                          <div className="text-xs opacity-75 flex items-center space-x-1">
                            <MapPin className="w-3 h-3" />
                            <span>Salle {event.room.number}</span>
                          </div>
                        )}
                        {event.equipment && event.equipment.length > 0 && (
                          <div className="text-[10px] opacity-75 mt-1">
                            Matériel: {event.equipment.map(eq => eq.name).join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
          
          <div className="p-4 border-t md:border-t-0">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-4 sm:space-y-0">
        <div className="flex flex-col sm:flex-row items-center space-y-2 sm:space-y-0 sm:space-x-4">
          <h1 className="text-2xl font-bold text-secondary-900">Planning</h1>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigateDate('prev')}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-medium text-secondary-700 min-w-[150px] text-center sm:min-w-[200px]">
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

        <div className="flex flex-wrap items-center justify-center sm:justify-end space-x-3">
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
            {modalDataLoading && !modalDataLoaded ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
              </div>
            ) : modalDataError ? (
              <div className="text-center text-red-600 py-10">{modalDataError}</div>
            ) : (
              <form onSubmit={handleCreateAppointment} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium text-gray-700">Patient</label>
                  {isKine && (
                    <button
                      type="button"
                      onClick={() => setShowCreatePatientModal(true)}
                      className="text-primary-600 text-sm hover:text-primary-800"
                    >
                      + Ajouter un patient
                    </button>
                  )}
                </div>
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
              </div>

              {isKine ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kinésithérapeute</label>
                  <input
                    type="text"
                    value={`${user?.firstName || ''} ${user?.lastName || ''}`.trim()}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                    disabled
                  />
                </div>
              ) : (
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
              )}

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

              <select
                value={newAppointment.room}
                onChange={(e) => setNewAppointment({ ...newAppointment, room: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              >
                <option value="">Sélectionner une salle</option>
                {rooms.map(room => (
                  <option key={room._id} value={room._id}>
                    {room.name} ({room.number})
                  </option>
                ))}
              </select>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Matériel nécessaire</label>
                <select
                  multiple
                  name="equipment"
                  value={newAppointment.equipment}
                  onChange={handleEquipmentSelection}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 min-h-[100px]"
                >
                  {equipmentOptions.map((item: any) => (
                    <option key={item._id} value={item._id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Maintenir Ctrl/Cmd pour sélectionner plusieurs éléments</p>
              </div>

              <input
                type="date"
                value={dateForNewAppointment || newAppointment.date}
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
                  onClick={() => {
                    setShowCreateModal(false);
                    resetNewAppointment();
                  }}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {isKine && showCreatePatientModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Ajouter un patient</h2>
            <form onSubmit={handleCreatePatient} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={newPatient.firstName}
                  onChange={(e) => setNewPatient(prev => ({ ...prev, firstName: e.target.value }))}
                  placeholder="Prénom"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
                <input
                  type="text"
                  value={newPatient.lastName}
                  onChange={(e) => setNewPatient(prev => ({ ...prev, lastName: e.target.value }))}
                  placeholder="Nom"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>

              <input
                type="email"
                value={newPatient?.email || ''}
                onChange={(e) => setNewPatient(prev => ({ ...prev, email: e.target.value }))}
                placeholder="Email"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                required
              />

              <input
                type="tel"
                value={newPatient.phone}
                onChange={(e) => setNewPatient(prev => ({ ...prev, phone: e.target.value }))}
                placeholder="Téléphone (facultatif)"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              />

              <p className="text-xs text-gray-500">
                Un mot de passe temporaire est créé automatiquement et pourra être mis à jour plus tard.
              </p>

              <div className="flex space-x-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Créer &amp; associer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreatePatientModal(false);
                    resetNewPatient();
                  }}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Appointment Modal */}
      {showEditModal && selectedEvent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-lg">
            <h2 className="text-lg font-semibold mb-4">Modifier le Rendez-vous</h2>
            {modalDataLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
              </div>
            ) : modalDataError ? (
              <div className="text-center text-red-600 py-10">{modalDataError}</div>
            ) : (
              <form onSubmit={handleUpdateAppointment} className="space-y-4">
                {/* Form fields similar to create modal, but pre-filled */}
                <select
                  defaultValue={selectedEvent.patient._id}
                  name="patient"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="">Sélectionner un patient</option>
                  {patients.map(p => (
                    <option key={p._id} value={p._id}>
                      {p.firstName} {p.lastName}
                    </option>
                  ))}
                </select>

                {isKine ? (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Kinésithérapeute</label>
                    <input
                      type="text"
                      value={`${selectedEvent.kine.firstName} ${selectedEvent.kine.lastName}`}
                      className="w-full px-3 py-2 border border-gray-200 bg-gray-100 rounded-lg"
                      disabled
                    />
                  </div>
                ) : (
                  <select
                    defaultValue={selectedEvent.kine._id}
                    name="kine"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  >
                    <option value="">Sélectionner un kiné</option>
                    {kines.map(k => (
                      <option key={k._id} value={k._id}>
                        {k.firstName} {k.lastName}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  defaultValue={selectedEvent.service._id}
                  name="service"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="">Sélectionner un service</option>
                  {services.map(s => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <select
                  defaultValue={selectedEvent.room?._id || ''}
                  name="room"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="">Sélectionner une salle</option>
                  {rooms.map((room: any) => (
                    <option key={room._id} value={room._id}>
                      {room.name} {room.number ? `(${room.number})` : ''}
                    </option>
                  ))}
                </select>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Matériel nécessaire</label>
                  <select
                    name="equipment"
                    multiple
                    defaultValue={selectedEvent.equipment?.map(eq => eq._id) || []}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 min-h-[100px]"
                  >
                    {equipmentOptions.map((item: any) => (
                      <option key={item._id} value={item._id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">Laisser vide si aucun matériel n'est requis</p>
                </div>

                <input
                  type="date"
                  name="date"
                  defaultValue={selectedEvent.start.toISOString().split('T')[0]}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />

                <input
                  type="time"
                  name="time"
                  defaultValue={selectedEvent.start.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />

                <select
                  defaultValue={selectedEvent.status}
                  name="status"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="scheduled">Programmé</option>
                  <option value="completed">Terminé</option>
                  <option value="cancelled">Annulé</option>
                  <option value="no_show">Absent</option>
                </select>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="submit"
                    className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                  >
                    Enregistrer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      setSelectedEvent(null);
                    }}
                    className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                  >
                    Annuler
                  </button>
                </div>
                <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleDeleteAppointment}
                      className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Supprimer le rendez-vous
                    </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
