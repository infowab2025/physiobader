import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'admin' | 'kine' | 'patient' | 'doctor';
  phone?: string;
  specialization?: string;
  commissionRate?: number;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (userData: RegisterData) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: 'admin' | 'kine' | 'patient' | 'doctor';
  phone?: string;
  specialization?: string;
  commissionRate?: number;
  rppsNumber?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Configure axios defaults
const API_URL = import.meta.env.VITE_API_URL || 'http://35.180.66.192:9000/api';
console.log(API_URL);
export let apiClient = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    console.log(`🚀 Sending request to ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    return config;
  },
  (error) => {
    console.error('❌ Request error:', error);
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => {
    console.log(`✅ Received response from ${response.config.method?.toUpperCase()} ${response.config.baseURL}${response.config.url} with status ${response.status}`);
    return response;
  },
  (error) => {
    console.error('❌ Response error:', error.message);
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      console.log('🔄 AuthContext: Checking for existing token...');
      const storedToken = localStorage.getItem('token');
      
      if (storedToken) {
        try {
          const response = await apiClient.get('/auth/me');
          console.log('✅ AuthContext: Token valid for', response.data.user.email);
          setUser(response.data.user);
          setToken(storedToken);
          apiClient.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;
          console.log('AuthContext: Authorization header set in useEffect:', apiClient.defaults.headers.common['Authorization']);
        } catch (error: any) {
          console.error('❌ AuthContext: Token check failed', error);
          localStorage.removeItem('token');
          setToken(null);
          setUser(null);
        }
      } else {
        console.log('🤷 AuthContext: No token found.');
      }
      setIsLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email: string, password: string) => {
    console.log('🔐 AuthContext: Login attempt for', email);
    try {
      setIsLoading(true);
      
      const response = await apiClient.post('/auth/login', { email, password });
      const { token: newToken, user: userData } = response.data;
      
      console.log('✅ AuthContext: Login successful for', userData.email, 'with role', userData.role);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(userData);
      apiClient.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
      console.log('AuthContext: Authorization header set in login:', apiClient.defaults.headers.common['Authorization']);
      
      toast.success(`Bienvenue ${userData.firstName} !`);
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Erreur de connexion';
      
      console.error('❌ AuthContext: Login error for', email, error);
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
      
      toast.error(message);
      throw new Error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData: RegisterData) => {
    console.log('📝 AuthContext: Register attempt for', userData.email, 'with role', userData.role);
    try {
      setIsLoading(true);
      
      const response = await apiClient.post('/auth/register', userData);
      const { token: newToken, user: newUser } = response.data;
      
      console.log('✅ AuthContext: Register successful for', newUser.email, 'with role', newUser.role);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(newUser);
      
      toast.success(`Compte créé avec succès ! Bienvenue ${newUser.firstName} !`);
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Erreur lors de la création du compte';
      
      console.error('❌ AuthContext: Register error for', userData.email, error);
      localStorage.removeItem('token');
      setToken(null);
      setUser(null);
      
      toast.error(message);
      throw new Error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    console.log('👋 AuthContext: Logout for', user?.email);
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    delete apiClient.defaults.headers.common['Authorization'];
    console.log('AuthContext: Authorization header deleted in logout:', apiClient.defaults.headers.common['Authorization']);
    toast.success('Déconnexion réussie');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};