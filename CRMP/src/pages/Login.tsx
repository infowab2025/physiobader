import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth, apiClient } from '../contexts/AuthContext';
import { User, Lock, AlertCircle, Eye, EyeOff } from 'lucide-react';
import logo from '../public/imagephysio.png';

interface LoginForm {
  email: string;
  password: string;
}

interface QuickAccount {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export const Login: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [kineAccounts, setKineAccounts] = useState<QuickAccount[]>([]);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get('/auth/demo-accounts')
      .then((res) => {
        if (!cancelled) setKineAccounts(res.data?.accounts || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    setValue
  } = useForm<LoginForm>();

  const onSubmit = async (data: LoginForm) => {
    console.log('🔐 Login attempt with email:', data.email);
    try {
      setIsLoading(true);
      await login(data.email, data.password);
      console.log('✅ Login successful for email:', data.email);
      // Navigation will be handled by the auth context and App component
    } catch (error: any) {
      console.error('❌ Login error for email:', data.email, error);
      setError('root', { message: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoCredentials = (role: 'admin' | 'kine' | 'patient' | 'doctor') => {
    const credentials = {
      admin: { email: 'admin@kinecare.com', password: 'admin123' },
      kine: { email: 'ahmed@kinecare.com', password: 'kine123' },
      patient: { email: 'fatima@example.com', password: 'patient123' },
      doctor: { email: 'doctor@kinecare.com', password: 'doctor123' }
    };
    
    setValue('email', credentials[role].email);
    setValue('password', credentials[role].password);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16  rounded-full flex items-center justify-center shadow-lg">
            <img src={logo} alt="phsiobader-performance Logo" className="h-12" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-secondary-900">
           Phsiobader Performance CRM
          </h2>
          <p className="mt-2 text-sm text-secondary-600">
            Accédez à votre espace professionnel
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            {errors.root && (
              <div className="flex items-center space-x-2 bg-red-50 text-red-700 p-4 rounded-lg border border-red-200">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <span className="text-sm">{errors.root.message}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-secondary-700 mb-2">
                Adresse email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-secondary-400" />
                </div>
                <input
                  {...register('email', {
                    required: 'L\'email est requis',
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Email invalide'
                    }
                  })}
                  type="email"
                  id="email"
                  autoComplete="email"
                  className={`w-full pl-10 pr-3 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors ${
                    errors.email ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                  placeholder="votre@email.com"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-secondary-700 mb-2">
                Mot de passe
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-secondary-400" />
                </div>
                <input
                  {...register('password', {
                    required: 'Le mot de passe est requis',
                    minLength: {
                      value: 6,
                      message: 'Le mot de passe doit contenir au moins 6 caractères'
                    }
                  })}
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  autoComplete="current-password"
                  className={`w-full pl-10 pr-12 py-3 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors ${
                    errors.password ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-secondary-400 hover:text-secondary-600"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <AlertCircle className="w-4 h-4 mr-1" />
                  {errors.password.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                />
                <label htmlFor="remember-me" className="ml-2 block text-sm text-secondary-700">
                  Se souvenir de moi
                </label>
              </div>

              <div className="text-sm">
                <Link to="/forgot-password" className="text-primary-600 hover:text-primary-500 font-medium">
                  Mot de passe oublié ?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-white bg-primary-500 hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {isLoading ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Connexion...
                </div>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>

          {/* Demo Accounts */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-xs text-center text-secondary-500 mb-4 font-medium">
              Comptes de démonstration
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemoCredentials('admin')}
                className="p-3 bg-blue-50 text-blue-700 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors text-xs font-medium"
              >
                <div className="text-center">
                  <div className="font-semibold">Admin</div>
                  <div className="text-blue-600">Gestion complète</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemoCredentials('kine')}
                className="p-3 bg-green-50 text-green-700 rounded-lg border border-green-200 hover:bg-green-100 transition-colors text-xs font-medium"
              >
                <div className="text-center">
                  <div className="font-semibold">Kiné</div>
                  <div className="text-green-600">Thérapeute</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemoCredentials('patient')}
                className="p-3 bg-purple-50 text-purple-700 rounded-lg border border-purple-200 hover:bg-purple-100 transition-colors text-xs font-medium"
              >
                <div className="text-center">
                  <div className="font-semibold">Patient</div>
                  <div className="text-purple-600">Utilisateur</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemoCredentials('doctor')}
                className="p-3 bg-red-50 text-red-700 rounded-lg border border-red-200 hover:bg-red-100 transition-colors text-xs font-medium"
              >
                <div className="text-center">
                  <div className="font-semibold">Médecin</div>
                  <div className="text-red-600">Prescripteur</div>
                </div>
              </button>
            </div>
            <p className="text-xs text-center text-secondary-400 mt-3">
              Cliquez sur un rôle pour remplir automatiquement les champs
            </p>

            {kineAccounts.length > 0 && (
              <>
                <p className="text-xs text-center text-secondary-500 mt-5 mb-3 font-medium">
                  Connexion rapide — tous les kinés inscrits
                </p>
                <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {kineAccounts.map((kine) => (
                    <button
                      key={kine.email}
                      type="button"
                      onClick={() => {
                        setValue('email', kine.email);
                        setValue('password', kine.password);
                      }}
                      className="p-2.5 bg-green-50 text-green-700 rounded-lg border border-green-200 hover:bg-green-100 transition-colors text-xs font-medium text-left"
                    >
                      <div className="font-semibold truncate">{kine.firstName} {kine.lastName}</div>
                      <div className="text-green-600 truncate text-[11px]">{kine.email}</div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="text-center space-y-4">
          <p className="text-sm text-secondary-600">
            Pas encore de compte ?{' '}
            <Link to="/register" className="text-primary-600 hover:text-primary-500 font-medium">
              Créer un compte
            </Link>
          </p>
          
          <Link
            to="/"
            className="inline-flex items-center text-sm text-secondary-500 hover:text-secondary-700 transition-colors"
          >
            ← Retour au site
          </Link>
        </div>
      </div>
    </div>
  );
};
