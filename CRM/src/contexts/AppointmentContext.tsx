import React, { createContext, useContext, useState, ReactNode } from 'react';

interface AppointmentContextType {
  refetchAppointments: boolean;
  triggerRefetch: () => void;
}

const AppointmentContext = createContext<AppointmentContextType | undefined>(undefined);

export const AppointmentProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [refetchAppointments, setRefetchAppointments] = useState(false);

  const triggerRefetch = () => {
    setRefetchAppointments(prev => !prev);
  };

  return (
    <AppointmentContext.Provider value={{ refetchAppointments, triggerRefetch }}>
      {children}
    </AppointmentContext.Provider>
  );
};

export const useAppointment = () => {
  const context = useContext(AppointmentContext);
  if (!context) {
    throw new Error('useAppointment must be used within an AppointmentProvider');
  }
  return context;
};