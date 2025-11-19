import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { AdminDashboard } from '../components/Dashboard/AdminDashboard';
import { KineDashboard } from '../components/Dashboard/KineDashboard';
import { PatientDashboard } from '../components/Dashboard/PatientDashboard';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();

  const renderDashboard = () => {
    switch (user?.role) {
      case 'admin':
        return <AdminDashboard />;
      case 'kine':
        return <KineDashboard />;
      case 'patient':
        return <PatientDashboard />;
      default:
        return (
          <div className="text-center py-12">
            <p className="text-lg text-secondary-600">
              Rôle utilisateur non reconnu. Veuillez contacter l'administrateur.
            </p>
          </div>
        );
    }
  };

  return (
    <div className="p-6">
      {renderDashboard()}
    </div>
  );
};