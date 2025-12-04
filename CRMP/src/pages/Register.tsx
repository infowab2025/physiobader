import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useAuth } from '../contexts/AuthContext';
import { User, Lock, Mail, Phone, AlertCircle, UserCheck, Users } from 'lucide-react';
import { normalizePhoneForApi } from '../utils/phone';
import logo from '../public/logo.jpeg';

interface RegisterForm {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
  role: 'patient' | 'kine' | 'doctor';
  specialization?: string;
  rppsNumber?: string;
}

export const Register: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  
  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    watch
  } = useForm<RegisterForm>({
    defaultValues: {
      role: 'patient'
    }
  });

  const watchRole = watch('role');
  const watchPassword = watch('password');

  const onSubmit = async (data: RegisterForm) => {
    console.log(`📝 Registration attempt for ${data.role} with email:`, data.email);
    if (data.password !== data.confirmPassword) {
      setError('confirmPassword', { message: 'Les mots de passe ne correspondent pas' });
      return;
    }

    try {
      setIsLoading(true);
      const { confirmPassword, ...userData } = data;
      const phone = normalizePhoneForApi(userData.phone);
      if (phone) {
        userData.phone = phone;
      } else {
        delete userData.phone;
      }
      await registerUser(userData);
      console.log('✅ Registration successful for email:', data.email);
      
      // Redirect based on user role
      const dashboardPath = data.role === 'kine' ? '/kine' : 
                           data.role === 'doctor' ? '/doctor' : '/patient';
      navigate(dashboardPath);
    } catch (error: any) {
      console.error('❌ Registration error for email:', data.email, error);
      setError('root', { message: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 bg-primary-500 rounded-full flex items-center justify-center">
            <img src={logo} alt="phsiobader-performance Logo" className="h-12" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-secondary-900">
            Créer un compte
          </h2>
          <p className="mt-2 text-sm text-secondary-600">
            Rejoignez Phsiobader Performance CRM dès aujourd'hui
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-8">
          <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            {errors.root && (
              <div className="flex items-center space-x-2 bg-red-50 text-red-700 p-3 rounded-lg">
                <AlertCircle className="w-5 h-5" />
                <span className="text-sm">{errors.root.message}</span>
              </div>
            )}

            {/* Role Selection */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Type de compte
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="relative">
                  <input
                    {...register('role')}
                    type="radio"
                    value="patient"
                    className="sr-only"
                  />
                  <div className={`p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    watchRole === 'patient' 
                      ? 'border-primary-500 bg-primary-50 text-primary-700' 
                      : 'border-gray-300 hover:border-gray-400'
                  }`}>
                    <div className="text-center">
                      <Users className="w-5 h-5 mx-auto mb-1" />
                      <span className="text-xs font-medium">Patient</span>
                    </div>
                  </div>
                </label>
                <label className="relative">
                  <input
                    {...register('role')}
                    type="radio"
                    value="kine"
                    className="sr-only"
                  />
                  <div className={`p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    watchRole === 'kine' 
                      ? 'border-primary-500 bg-primary-50 text-primary-700' 
                      : 'border-gray-300 hover:border-gray-400'
                  }`}>
                    <div className="text-center">
                      <UserCheck className="w-5 h-5 mx-auto mb-1" />
                      <span className="text-xs font-medium">Kiné</span>
                    </div>
                  </div>
                </label>
                <label className="relative">
                  <input
                    {...register('role')}
                    type="radio"
                    value="doctor"
                    className="sr-only"
                  />
                  <div className={`p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    watchRole === 'doctor' 
                      ? 'border-primary-500 bg-primary-50 text-primary-700' 
                      : 'border-gray-300 hover:border-gray-400'
                  }`}>
                    <div className="text-center">
                      <img src={logo} alt="phsiobader-performance Logo" className="h-12" />
                      <span className="text-xs font-medium">Médecin</span>
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {/* Name Fields */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  Prénom
                </label>
                <input
                  {...register('firstName', { required: 'Le prénom est requis' })}
                  type="text"
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Prénom"
                />
                {errors.firstName && (
                  <p className="mt-1 text-sm text-red-600">{errors.firstName.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  Nom
                </label>
                <input
                  {...register('lastName', { required: 'Le nom est requis' })}
                  type="text"
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Nom"
                />
                {errors.lastName && (
                  <p className="mt-1 text-sm text-red-600">{errors.lastName.message}</p>
                )}
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Adresse email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-secondary-400" />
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
                  className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="votre@email.com"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Téléphone (optionnel)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone className="h-5 w-5 text-secondary-400" />
                </div>
                <input
                  {...register('phone')}
                  type="tel"
                  className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="01 23 45 67 89"
                />
              </div>
            </div>

            {/* Specialization for Kine and Doctor */}
            {(watchRole === 'kine' || watchRole === 'doctor') && (
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  Spécialisation
                </label>
                <select
                  {...register('specialization', { 
                    required: (watchRole === 'kine' || watchRole === 'doctor') ? 'La spécialisation est requise' : false 
                  })}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="">Sélectionnez une spécialisation</option>
                  {watchRole === 'kine' && (
                    <>
                      <option value="reeducation">Rééducation</option>
                      <option value="sport">Kinésithérapie du sport</option>
                      <option value="pediatrie">Pédiatrie</option>
                      <option value="neurologie">Neurologie</option>
                      <option value="geriatrie">Gériatrie</option>
                      <option value="respiratoire">Kinésithérapie respiratoire</option>
                    </>
                  )}
                  {watchRole === 'doctor' && (
                    <>
                      <option value="generaliste">Médecine générale</option>
                      <option value="rhumatologie">Rhumatologie</option>
                      <option value="neurologie">Neurologie</option>
                      <option value="orthopédie">Orthopédie</option>
                      <option value="medecine_physique">Médecine physique et réadaptation</option>
                    </>
                  )}
                </select>
                {errors.specialization && (
                  <p className="mt-1 text-sm text-red-600">{errors.specialization.message}</p>
                )}
              </div>
            )}

            {/* RPPS Number for Doctor */}
            {watchRole === 'doctor' && (
              <div>
                <label className="block text-sm font-medium text-secondary-700 mb-2">
                  Numéro RPPS
                </label>
                <input
                  {...register('rppsNumber', { 
                    required: watchRole === 'doctor' ? 'Le numéro RPPS est requis' : false 
                  })}
                  type="text"
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Numéro RPPS"
                />
                {errors.rppsNumber && (
                  <p className="mt-1 text-sm text-red-600">{errors.rppsNumber.message}</p>
                )}
              </div>
            )}

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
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
                  type="password"
                  className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Confirmer le mot de passe
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-secondary-400" />
                </div>
                <input
                  {...register('confirmPassword', {
                    required: 'Veuillez confirmer votre mot de passe',
                    validate: value => value === watchPassword || 'Les mots de passe ne correspondent pas'
                  })}
                  type="password"
                  className="w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-white bg-primary-500 hover:bg-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-colors"
            >
              {isLoading ? 'Création du compte...' : 'Créer mon compte'}
            </button>
          </form>
        </div>

        <div className="text-center">
          <p className="text-sm text-secondary-600">
            Déjà un compte ?{' '}
            <Link to="/login" className="text-primary-600 hover:text-primary-500 font-medium">
              Se connecter
            </Link>
          </p>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="text-sm text-secondary-500 hover:text-secondary-700"
          >
            ← Retour au site
          </Link>
        </div>
      </div>
    </div>
  );
};
