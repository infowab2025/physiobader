import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { normalizePhoneForApi } from '../utils/phone';

interface User {
  id: string;
  _id?: string;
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

const normalizeUser = (rawUser: Partial<User> & Record<string, any>): User => {
  if (!rawUser) {
    throw new Error('Invalid user payload received');
  }

  const normalizedId = rawUser._id || rawUser.id;

  return {
    ...rawUser,
    _id: normalizedId,
    id: normalizedId || rawUser.email || ''
  } as User;
};

const resolveDefaultApiUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();

  if (configuredUrl) {
    const isAbsolute = /^https?:\/\//i.test(configuredUrl);
    if (isAbsolute) {
      return configuredUrl;
    }

    if (configuredUrl.startsWith('/')) {
      const isBrowser = typeof window !== 'undefined';
      const port = isBrowser ? window.location.port : '';
      const hostname = isBrowser ? window.location.hostname : '';
      const isLocalHost = ['localhost', '127.0.0.1', '0.0.0.0'].includes(hostname) || hostname.endsWith('.local');
      const isDevPort = port && !['80', '443'].includes(port);

      // Keep relative URLs only for local/dev servers where the Vite proxy can handle /api
      if (isBrowser && (isLocalHost || isDevPort)) {
        return `${window.location.origin}${configuredUrl}`;
      }

      // Production builds served from nginx/preview don't have the Vite proxy, so point to the public API instead
      return `http://15.237.107.242:9000${configuredUrl}`;
    }

    return configuredUrl;
  }

  if (typeof window !== 'undefined') {
    const { hostname, protocol } = window.location;
    if (hostname === '15.237.107.242' || hostname === '127.0.0.1') {
      return 'http://15.237.107.242:9000/api';
    }

    if (hostname) {
      const scheme = protocol === 'https:' ? 'https' : 'http';
      return `${scheme}://${hostname}:9000/api`;
    }
  }

  // Fallback to the public instance used in production deployments
  return 'http://15.237.107.242:9000/api';
};

const API_URL = resolveDefaultApiUrl();

const parseApiUrl = () => {
  try {
    return new URL(API_URL);
  } catch (error) {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return new URL(API_URL, window.location.origin);
    }
    return new URL(API_URL, 'http://15.237.107.242:5173');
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

  useEffect(() => {
    const checkAuth = async () => {
      console.log('🔄 AuthContext: Checking for existing token...');
      const storedToken = localStorage.getItem('token');
      
      if (storedToken) {
        try {
          const response = await apiClient.get('/auth/me');
          console.log('✅ AuthContext: Token valid for', response.data.user.email);
          const normalizedUser = normalizeUser(response.data.user);
          setUser(normalizedUser);
          setToken(storedToken);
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
      const normalizedUser = normalizeUser(userData);
      setUser(normalizedUser);
      
      toast.success(`Bienvenue ${userData.firstName} !`);
    } catch (error: any) {
      let message = error.response?.data?.message || error.message || 'Erreur de connexion';

      if (message === 'Network Error') {
        message = 'API injoignable. Lancez le backend (npm run server) ou vérifiez VITE_API_URL.';
      }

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
      const payload: RegisterData = { ...userData };
      payload.phone = normalizePhoneForApi(userData.phone) || undefined;

      const response = await apiClient.post('/auth/register', payload);
      const { token: newToken, user: newUser } = response.data;
      
      console.log('✅ AuthContext: Register successful for', newUser.email, 'with role', newUser.role);
      localStorage.setItem('token', newToken);
      setToken(newToken);
      const normalizedUser = normalizeUser(newUser);
      setUser(normalizedUser);
      
      toast.success(`Compte créé avec succès ! Bienvenue ${newUser.firstName} !`);
    } catch (error: any) {
      let message = error.response?.data?.message || error.message || 'Erreur lors de la création du compte';

      if (message === 'Network Error') {
        message = 'API injoignable. Lancez le backend (npm run server) ou vérifiez VITE_API_URL.';
      }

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
    toast.success('Déconnexion réussie');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
