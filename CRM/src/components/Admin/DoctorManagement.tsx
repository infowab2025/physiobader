import React from 'react';
import { UserManagement } from './UserManagement';

export const DoctorManagement: React.FC = () => {
  return <UserManagement initialRoleFilter="doctor" />;
};