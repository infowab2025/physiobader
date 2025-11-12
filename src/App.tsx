import { useState } from 'react';
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import ServicesPage from './pages/ServicesPage';
import InstallationsPage from './pages/InstallationsPage';
import ProgramsPage from './pages/ProgramsPage';
import ContactPage from './pages/ContactPage';
import LogicielPage from './pages/LogicielPage';
import Navigation from './components/Navigation';
import PatientSessionPage from './pages/PatientSessionPage';
import KineSessionPage from './pages/KineSessionPage';
import AdminSessionPage from './pages/AdminSessionPage';

function App() {
  const [currentPage, setCurrentPage] = useState('home');

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage />;
      case 'about':
        return <AboutPage />;
      case 'services':
        return <ServicesPage />;
      case 'installations':
        return <InstallationsPage />;
      case 'programs':
        return <ProgramsPage />;
      case 'contact':
        return <ContactPage />;
      case 'logiciel':
        return <LogicielPage />;
      case 'patient':
        return <PatientSessionPage />;
      case 'kine':
        return <KineSessionPage />;
      case 'admin':
        return <AdminSessionPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <Navigation currentPage={currentPage} onNavigate={setCurrentPage} />
      <main>{renderPage()}</main>
    </div>
  );
}

export default App;
