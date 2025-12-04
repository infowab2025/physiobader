import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import logo from '../../public/logo.jpeg';
interface HeaderProps {
  isPublic?: boolean;
  toggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ isPublic = false, toggleSidebar }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getDashboardPath = () => {
    switch (user?.role) {
      case 'admin':
        return '/admin';
      case 'kine':
        return '/kine';
      case 'patient':
        return '/patient';
      default:
        return '/';
    }
  };

  if (isPublic) {
    return (
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/">
              <img src={logo} alt="phsiobader-performance Logo" className="h-12" />
            </Link>
            
            <nav className="hidden md:flex items-center space-x-8">
              <Link to="/" className="text-secondary-700 hover:text-primary-500 transition-colors font-medium">
                Accueil
              </Link>
              <Link to="/services" className="text-secondary-700 hover:text-primary-500 transition-colors font-medium">
                Services
              </Link>
              <Link to="/contact" className="text-secondary-700 hover:text-primary-500 transition-colors font-medium">
                Contact
              </Link>
              <div className="flex items-center space-x-4">
                <Link to="/login" 
                  className="text-primary-500 hover:text-primary-600 transition-colors font-medium">
                  Connexion
                </Link>
                <Link to="/register" 
                  className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors font-medium">
                  S'inscrire
                </Link>
              </div>
            </nav>

            <button 
              className="md:hidden p-2"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {isMenuOpen && (
          <div className="md:hidden bg-white border-t border-gray-200">
            <div className="px-4 py-2 space-y-2">
              <Link to="/" className="block py-2 text-secondary-700 hover:text-primary-500 font-medium">
                Accueil
              </Link>
              <Link to="/services" className="block py-2 text-secondary-700 hover:text-primary-500 font-medium">
                Services
              </Link>
              <Link to="/contact" className="block py-2 text-secondary-700 hover:text-primary-500 font-medium">
                Contact
              </Link>
              <div className="pt-2 border-t border-gray-200">
                <Link to="/login" className="block py-2 text-primary-500 font-medium">
                  Connexion
                </Link>
                <Link to="/register" className="block py-2 text-primary-500 font-medium">
                  S'inscrire
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>
    );
  }

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Hamburger menu for mobile */}
          {toggleSidebar && (
            <button 
              onClick={toggleSidebar}
              className="md:hidden p-2 text-secondary-500 hover:text-secondary-700 hover:bg-gray-100 rounded-lg transition-colors"
              title="Ouvrir le menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          )}

          <Link to={getDashboardPath()} className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
              <img src={logo} alt="phsiobader-performance Logo" className="h-12" />
            </div>
            <span className="text-xl font-bold text-primary-500">Phsiobader Performance</span>
          </Link>
          
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-accent-500 rounded-full flex items-center justify-center">
                <span className="text-white text-sm font-medium">
                  {user?.firstName?.[0]}{user?.lastName?.[0]}
                </span>
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-secondary-900">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-secondary-500 capitalize">{user?.role}</p>
              </div>
            </div>
            
            <button
              onClick={handleLogout}
              className="p-2 text-secondary-500 hover:text-secondary-700 hover:bg-gray-100 rounded-lg transition-colors"
              title="Déconnexion"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
