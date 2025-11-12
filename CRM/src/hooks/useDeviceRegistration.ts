import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface DeviceSubscription {
  _id: string;
  platform: string;
  deviceName?: string;
  token: string;
  createdAt: string;
  lastActiveAt?: string;
}

export const useDeviceRegistration = () => {
  const { apiClient } = useAuth();
  const [devices, setDevices] = useState<DeviceSubscription[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchDevices = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/devices');
      setDevices(response.data?.data || []);
    } catch (error) {
      console.error('fetchDevices error', error);
    } finally {
      setLoading(false);
    }
  };

  const registerDevice = async (payload: { token: string; platform: string; deviceName?: string }) => {
    await apiClient.post('/devices', payload);
    fetchDevices();
  };

  const deleteDevice = async (id: string) => {
    await apiClient.delete(`/devices/${id}`);
    fetchDevices();
  };

  useEffect(() => {
    fetchDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    devices,
    loading,
    registerDevice,
    deleteDevice,
    refresh: fetchDevices
  };
};
