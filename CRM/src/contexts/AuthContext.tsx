import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { normalizePhoneForApi } from '../utils/phone';
import { offlineUsers } from '../data/offlineUsers';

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
  isOfflineMode: boolean;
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
const OFFLINE_MODE_ENABLED = import.meta.env.VITE_ENABLE_OFFLINE_MODE === 'true';
const OFFLINE_USER_STORAGE_KEY = 'offline-user';

const resolveDefaultApiUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:9000/api';
    }
  }

  // Fallback to the public instance used in production deployments
  return 'http://54.160.237.169:9000/api';
};

const API_URL = resolveDefaultApiUrl();

const parseApiUrl = () => {
  try {
    return new URL(API_URL);
  } catch (error) {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return new URL(API_URL, window.location.origin);
    }
    return new URL(API_URL, 'http://localhost:5173');
  }
};

const parsedApiUrl = parseApiUrl();
const API_BASE_URL = `${parsedApiUrl.protocol}//${parsedApiUrl.host}`;
const API_PATH_PREFIX = parsedApiUrl.pathname.replace(/\/$/, '');

console.log('🔗 API URL:', API_URL);
console.log('🔗 API base:', API_BASE_URL, '| prefix:', API_PATH_PREFIX || '/');
const getApiClient = () => {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  instance.interceptors.request.use(
    (config) => {
      if (config.url && !config.url.startsWith('http')) {
        const normalizedPath = config.url.startsWith('/') ? config.url : `/${config.url}`;
        if (API_PATH_PREFIX) {
          config.url = normalizedPath.startsWith(API_PATH_PREFIX)
            ? normalizedPath
            : `${API_PATH_PREFIX}${normalizedPath}`;
        } else {
          config.url = normalizedPath;
        }
      }

      console.log(`🚀 Sending request to ${config.method?.toUpperCase()} ${config.baseURL || ''}${config.url}`);
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => {
      console.error('❌ Request error:', error);
      return Promise.reject(error);
    }
  );

  instance.interceptors.response.use(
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

  return instance;
};

export const apiClient = getApiClient();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return { ...context, apiClient };
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [isLoading, setIsLoading] = useState(true);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  const persistOfflineSession = (sessionUser: User) => {
    const offlineToken = sessionUser.id.startsWith('offline') ? sessionUser.id : `offline-${sessionUser.role}`;
    localStorage.setItem('token', offlineToken);
    localStorage.setItem(OFFLINE_USER_STORAGE_KEY, JSON.stringify(sessionUser));
    setToken(offlineToken);
    setUser(sessionUser);
    setIsOfflineMode(true);
  };

  const clearOfflineSession = () => {
    localStorage.removeItem(OFFLINE_USER_STORAGE_KEY);
    setIsOfflineMode(false);
  };

  const restoreOfflineUserFromStorage = (): User | null => {
    if (!OFFLINE_MODE_ENABLED) return null;
    try {
      const raw = localStorage.getItem(OFFLINE_USER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch (error) {
      console.error('❌ Failed to parse offline user from storage', error);
      return null;
    }
  };

  const attemptOfflineLogin = (email: string, password: string) => {
    if (!OFFLINE_MODE_ENABLED) {
      return false;
    }

    const match = offlineUsers.find(
      (offlineUser) => offlineUser.email.toLowerCase() === email.toLowerCase() && offlineUser.password === password
    );

    if (!match) {
      return false;
    }

    const { password: _password, ...rest } = match;
    const offlineUser: User = { ...rest };
    persistOfflineSession(offlineUser);
    toast.success(`Mode hors-ligne activé – bonjour ${offlineUser.firstName} !`);
    return true;
  };

  useEffect(() => {
    const checkAuth = async () => {
      console.log('🔄 AuthContext: Checking for existing token...');
      const storedToken = localStorage.getItem('token');
      
      if (storedToken) {
        try {
          if (storedToken.startsWith('offline-')) {
            const offlineUser = restoreOfflineUserFromStorage();
            if (offlineUser) {
              console.log('📴 AuthContext: Offline token detected, restoring user', offlineUser.email);
              persistOfflineSession(offlineUser);
              setIsLoading(false);
              return;
            }
          }

          const response = await apiClient.get('/auth/me');
          console.log('✅ AuthContext: Token valid for', response.data.user.email);
          setUser(response.data.user);
          setToken(storedToken);
          setIsOfflineMode(false);
        } catch (error: any) {
          console.error('❌ AuthContext: Token check failed', error);
          const offlineUser = restoreOfflineUserFromStorage();
          if (offlineUser) {
            console.log('📴 AuthContext: Offline session restored for', offlineUser.email);
            persistOfflineSession(offlineUser);
          } else {
            localStorage.removeItem('token');
            clearOfflineSession();
            setToken(null);
            setUser(null);
          }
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
      setIsOfflineMode(false);
      
      toast.success(`Bienvenue ${userData.firstName} !`);
    } catch (error: any) {
      let message = error.response?.data?.message || error.message || 'Erreur de connexion';

      if (message === 'Network Error') {
        message = 'API injoignable. Lancez le backend (npm run server) ou vérifiez VITE_API_URL.';
        const offlineLoggedIn = attemptOfflineLogin(email, password);
        if (offlineLoggedIn) {
          setIsLoading(false);
          return;
        }
      }

      console.error('❌ AuthContext: Login error for', email, error);
      localStorage.removeItem('token');
      clearOfflineSession();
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
      const payload: RegisterData = { ...userData };
      payload.phone = normalizePhoneForApi(userData.phone) || undefined;

      const response = await apiClient.post('/auth/register', payload);
      const { token: newToken, user: newUser } = response.data;
      
      console.log('✅ AuthContext: Register successful for', newUser.email, 'with role', newUser.role);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      setUser(newUser);
      setIsOfflineMode(false);
      
      toast.success(`Compte créé avec succès ! Bienvenue ${newUser.firstName} !`);
    } catch (error: any) {
      let message = error.response?.data?.message || error.message || 'Erreur lors de la création du compte';

      if (message === 'Network Error') {
        message = 'API injoignable. Lancez le backend (npm run server) ou vérifiez VITE_API_URL.';
        if (OFFLINE_MODE_ENABLED) {
          const offlineUser: User = {
            id: `offline-${Date.now()}`,
            firstName: userData.firstName,
            lastName: userData.lastName,
            email: userData.email,
            role: userData.role,
            phone: userData.phone,
            specialization: userData.specialization,
            commissionRate: userData.commissionRate
          };
          persistOfflineSession(offlineUser);
          toast.success(`Compte hors-ligne créé pour ${offlineUser.firstName}`);
          setIsLoading(false);
          return;
        }
      }

      console.error('❌ AuthContext: Register error for', userData.email, error);
      localStorage.removeItem('token');
      clearOfflineSession();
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
    clearOfflineSession();
    setToken(null);
    setUser(null);
    toast.success('Déconnexion réussie');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isLoading, isOfflineMode }}>
      {children}
    </AuthContext.Provider>
  );
};
