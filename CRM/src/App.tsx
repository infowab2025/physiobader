import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Header } from './components/Layout/Header';
import { Sidebar } from './components/Layout/Sidebar';

// Public pages
import { PublicHome } from './pages/PublicHome';
import { Services } from './pages/Services';
import { Contact } from './pages/Contact';
import { Login } from './pages/Login';
import { Register } from './pages/Register';

// Dashboard pages
import { AdminDashboard } from './pages/admin/Dashboard';
import { KineDashboard } from './pages/kine/Dashboard';
import { PatientDashboard } from './pages/patient/Dashboard';
import { DoctorDashboard } from './pages/doctor/Dashboard';

import { AppointmentProvider } from './contexts/AppointmentContext';

const ProtectedRoute: React.FC<{ 
  children: React.ReactNode;
  allowedRoles: string[];
  isSidebarOpen: boolean;
  toggleSidebar: () => void;
}> = ({ children, allowedRoles, isSidebarOpen, toggleSidebar }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-lg text-secondary-600">Chargement...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar isOpen={isSidebarOpen} onClose={toggleSidebar} />
      <div className="flex-1 flex flex-col">
        <Header toggleSidebar={toggleSidebar} />
        <main className="flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  if (user) {
    // Redirect to appropriate dashboard based on role
    const dashboardPath = user.role === 'admin' ? '/admin' : 
                         user.role === 'kine' ? '/kine' : 
                         user.role === 'doctor' ? '/doctor' : '/patient';
    return <Navigate to={dashboardPath} replace />;
  }

  return (
    <div className="min-h-screen bg-white">
      <Header isPublic />
      <main>
        {children}
      </main>
    </div>
  );
};

const DashboardRedirect: React.FC = () => {
  const { user } = useAuth();
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const dashboardPath = user.role === 'admin' ? '/admin' : 
                       user.role === 'kine' ? '/kine' : 
                       user.role === 'doctor' ? '/doctor' : '/patient';
  return <Navigate to={dashboardPath} replace />;
};

function App() {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);
  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <AuthProvider>
      <AppointmentProvider>
        <Router>
          <div className="App">
            <Toaster 
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: '#363636',
                  color: '#fff',
                },
              }}
            />
            
            <Routes>
              {/* Public routes */}
              <Route path="/" element={
                <PublicRoute>
                  <PublicHome />
                </PublicRoute>
              } />
              <Route path="/services" element={
                <PublicRoute>
                  <Services />
                </PublicRoute>
              } />
              <Route path="/contact" element={
                <PublicRoute>
                  <Contact />
                </PublicRoute>
              } />
              <Route path="/login" element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              } />
              <Route path="/register" element={
                <PublicRoute>
                  <Register />
                </PublicRoute>
              } />

              {/* Dashboard redirect */}
              <Route path="/dashboard" element={<DashboardRedirect />} />

              {/* Admin routes */}
              <Route path="/admin/*" element={
                <ProtectedRoute allowedRoles={['admin']} isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar}>
                  <AdminDashboard />
                </ProtectedRoute>
              } />

              {/* Kine routes */}
              <Route path="/kine/*" element={
                <ProtectedRoute allowedRoles={['kine']} isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar}>
                  <KineDashboard />
                </ProtectedRoute>
              } />

              {/* Patient routes */}
              <Route path="/patient/*" element={
                <ProtectedRoute allowedRoles={['patient']} isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar}>
                  <PatientDashboard />
                </ProtectedRoute>
              } />

              {/* Doctor routes */}
              <Route path="/doctor/*" element={
                <ProtectedRoute allowedRoles={['doctor']} isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar}>
                  <DoctorDashboard />
                </ProtectedRoute>
              } />

              {/* Unauthorized page */}
              <Route path="/unauthorized" element={
                <div className="min-h-screen flex items-center justify-center">
                  <div className="text-center">
                    <h1 className="text-2xl font-bold text-red-600 mb-4">Accès non autorisé</h1>
                    <p className="text-secondary-600 mb-4">Vous n'avez pas les permissions nécessaires pour accéder à cette page.</p>
                    <button 
                      onClick={() => window.history.back()}
                      className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
                    >
                      Retour
                    </button>
                  </div>
                </div>
              } />

              {/* 404 page */}
              <Route path="*" element={
                <div className="min-h-screen flex items-center justify-center">
                  <div className="text-center">
                    <h1 className="text-2xl font-bold text-secondary-900 mb-4">Page non trouvée</h1>
                    <p className="text-secondary-600 mb-4">La page que vous recherchez n'existe pas.</p>
                    <a 
                      href="/"
                      className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
                    >
                      Retour à l'accueil
                    </a>
                  </div>
                </div>
              } />
            </Routes>
          </div>
        </Router>
      </AppointmentProvider>
    </AuthProvider>
  );
}

export default App;