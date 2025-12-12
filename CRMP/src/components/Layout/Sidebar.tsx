import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Calendar,
  CreditCard,
  BarChart3,
  Package,
  Settings,
  UserCheck,
  ClipboardList,
  FileText,
  History,
  DollarSign,
  Home,
  Bell,
  CalendarDays,
  Globe,
  MessageSquare,
  Clock,
  Wrench,
  UserPlus,
  Activity,
  Download,
  Shield,
  User,
  Upload,
  X,
  AlertTriangle,
  Trophy,
  ArrowLeftRight
} from 'lucide-react';import logo from '../../public/imagephysio.png';
import { useAuth } from '../../contexts/AuthContext';

const adminMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/admin' },
  { icon: Shield, label: 'Guide d\'utilisation', path: '/admin/guide' },
  { icon: Users, label: 'Gestion Patients', path: '/admin/patients' },
  { icon: UserCheck, label: 'Gestion Kinés', path: '/admin/kines' },
  { icon: Wrench, label: 'Matériel', path: '/admin/equipment' },
  { icon: Globe, label: 'Gestion Contenu Site', path: '/admin/site-content' },
  { icon: Package, label: 'Gestion Services', path: '/admin/services' },
  { icon: Home, label: 'Gestion Salles', path: '/admin/rooms' },
  { icon: Calendar, label: 'Planning Global', path: '/admin/planning' },
  { icon: ArrowLeftRight, label: 'Affectations temporaires', path: '/admin/temporary-assignments' },
  { icon: FileText, label: 'Documents Patients', path: '/admin/ordonnance-requests' },
  { icon: ClipboardList, label: 'Bilans Consultation', path: '/admin/consultations' },
  { icon: CreditCard, label: 'Facturation', path: '/admin/billing' },
  { icon: BarChart3, label: 'Suivi Kinés', path: '/admin/kine-tracking' },
  { icon: MessageSquare, label: 'Communication', path: '/admin/communication' },
  { icon: Bell, label: 'Notifications', path: '/admin/notifications' },
  { icon: AlertTriangle, label: 'Notifications WhatsApp', path: '/admin/whatsapp-notifications' },
  { icon: Settings, label: 'Paramètres', path: '/admin/settings' },
];

const kineMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/kine' },
  { icon: Users, label: 'Mes Patients', path: '/kine/patients' },
  { icon: Calendar, label: 'Mon Planning', path: '/kine/planning' },
  { icon: ClipboardList, label: 'Séances', path: '/kine/sessions' },
  { icon: Package, label: 'Matériel & Stock', path: '/kine/equipment' },
  { icon: Upload, label: 'Documents patients', path: '/kine/documents' },
  { icon: FileText, label: 'Bilans', path: '/kine/reports' },
  { icon: Clock, label: 'Indisponibilités', path: '/kine/unavailability' },
  { icon: MessageSquare, label: 'Messages', path: '/kine/messages' },
  { icon: Trophy, label: 'Progressions', path: '/kine/progress' },
  { icon: Bell, label: 'Notifications', path: '/kine/notifications' },
  { icon: Settings, label: 'Profil', path: '/kine/profile' },
];

const patientMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/patient' },
  { icon: User, label: 'Ma Fiche', path: '/patient/profile' },
  { icon: Calendar, label: 'Mes RDV', path: '/patient/appointments' },
  { icon: Activity, label: 'Progression', path: '/patient/progress' },
  { icon: FileText, label: 'Mes Documents', path: '/patient/documents' },
  { icon: Clock, label: 'File d\'Attente', path: '/patient/queue' },
  { icon: Download, label: 'Mes Paiements', path: '/patient/billing' },
  { icon: MessageSquare, label: 'Messages', path: '/patient/messages' },
  { icon: Bell, label: 'Notifications', path: '/patient/notifications' },
  { icon: Settings, label: 'Paramètres', path: '/patient/settings' },
];

const doctorMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/doctor' },
  { icon: Users, label: 'Mes Patients', path: '/doctor/patients' },
  { icon: FileText, label: 'Ordonnances', path: '/doctor/prescriptions' },
  { icon: Bell, label: 'Demandes Reçues', path: '/doctor/requests' },
  { icon: Upload, label: 'Documents', path: '/doctor/documents' },
  { icon: MessageSquare, label: 'Communication', path: '/doctor/messages' },
  { icon: Settings, label: 'Profil', path: '/doctor/profile' },
];

export const Sidebar: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const location = useLocation();

  const getMenuItems = () => {
    switch (user?.role) {
      case 'admin':
        return adminMenuItems;
      case 'kine':
        return kineMenuItems;
      case 'patient':
        return patientMenuItems;
      case 'doctor':
        return doctorMenuItems;
      default:
        return [];
    }
  };

  const getRoleLabel = () => {
    switch (user?.role) {
      case 'admin':
        return 'Administrateur';
      case 'kine':
        return 'Kinésithérapeute';
      case 'patient':
        return 'Patient';
      case 'doctor':
        return 'Médecin';
      default:
        return '';
    }
  };

  const menuItems = getMenuItems();

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={onClose}
        ></div>
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          md:relative md:translate-x-0 md:shadow-sm md:border-r md:border-gray-200 md:min-h-screen`}
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                <img src={logo} alt="phsiobader-performance Logo" className="h-12" />
              </div>
              <div>
                <h2 className="font-semibold text-secondary-900">Phsiobader Performance CRM</h2>
                <p className="text-xs text-secondary-500">{getRoleLabel()}</p>
              </div>
            </div>
            {/* Close button for mobile */}
            <button onClick={onClose} className="md:hidden text-gray-400 hover:text-gray-600">
              <X className="w-6 h-6" />
            </button>
          </div>

          <nav>
            <ul className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                
                return (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                        isActive
                          ? 'bg-primary-50 text-primary-700 border-r-2 border-primary-500 font-medium'
                          : 'text-secondary-600 hover:bg-gray-50 hover:text-secondary-900'
                      }`}
                      onClick={onClose} // Close sidebar on navigation
                    >
                      <Icon className="w-5 h-5" />
                      <span className="font-medium">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </aside>
    </>
  );
};
