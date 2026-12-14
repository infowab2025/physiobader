import { useEffect, useMemo, useState } from 'react';
import { Loader2, Mail, Phone, ShieldCheck, UserRound, MapPin, ClipboardList, Lock, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface ProfileFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialization: string;
  commissionRate: string;
  medicalHistory: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  isAvailable: boolean;
}

interface PasswordFormState {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const defaultProfile: ProfileFormState = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  specialization: '',
  commissionRate: '',
  medicalHistory: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelationship: '',
  isAvailable: true,
};

const defaultPassword: PasswordFormState = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export const KineProfile: React.FC = () => {
  const { user, apiClient } = useAuth();
  const [profileForm, setProfileForm] = useState<ProfileFormState>(defaultProfile);
  const [passwordForm, setPasswordForm] = useState<PasswordFormState>(defaultPassword);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileDisplay = useMemo(() => ({
    fullName: `${profileForm.firstName || ''} ${profileForm.lastName || ''}`.trim() || 'Kinésithérapeute',
    email: profileForm?.email || user?.email || '—',
    phone: profileForm.phone || '—',
    specialization: profileForm.specialization || 'Spécialité non définie',
    commissionRate: profileForm.commissionRate ? `${profileForm.commissionRate}%` : '—',
    availability: profileForm.isAvailable ? 'Disponible pour les rendez-vous' : 'Marqué comme indisponible',
    emergencyContact:
      profileForm.emergencyContactName || profileForm.emergencyContactPhone
        ? `${profileForm.emergencyContactName} (${profileForm.emergencyContactPhone || '—'})`
        : 'Aucun contact renseigné',
  }), [profileForm, user?.email]);

  const refreshProfile = async () => {
    if (!user?.id) return;
    try {
      setLoadingProfile(true);
      const response = await apiClient.get(`/users/${user.id}`);
      const payload = response.data?.user || response.data;
      if (!payload) return;
      setProfileForm({
        firstName: payload.firstName || '',
        lastName: payload.lastName || '',
        email: payload?.email || '',
        phone: payload.phone || '',
        specialization: payload.specialization || '',
        commissionRate: payload.commissionRate !== undefined && payload.commissionRate !== null ? String(payload.commissionRate) : '',
        medicalHistory: payload.medicalHistory || '',
        emergencyContactName: payload.emergencyContact?.name || '',
        emergencyContactPhone: payload.emergencyContact?.phone || '',
        emergencyContactRelationship: payload.emergencyContact?.relationship || '',
        isAvailable: payload.isAvailable !== undefined ? Boolean(payload.isAvailable) : true,
      });
    } catch (error: any) {
      const message = error.response?.data?.message || 'Impossible de charger le profil.';
      toast.error(message);
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    refreshProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleProfileSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.id) return;

    const payload: Record<string, unknown> = {
      firstName: profileForm.firstName.trim(),
      lastName: profileForm.lastName.trim(),
      email: profileForm?.email?.trim() || '',
      phone: profileForm.phone.trim(),
      specialization: profileForm.specialization.trim(),
      commissionRate: profileForm.commissionRate ? Number(profileForm.commissionRate) : undefined,
      medicalHistory: profileForm.medicalHistory.trim(),
      isAvailable: profileForm.isAvailable,
      emergencyContact: {
        name: profileForm.emergencyContactName.trim() || undefined,
        phone: profileForm.emergencyContactPhone.trim() || undefined,
        relationship: profileForm.emergencyContactRelationship.trim() || undefined,
      },
    };

    try {
      setSavingProfile(true);
      await apiClient.put(`/users/${user.id}`, payload);
      toast.success('Profil mis à jour');
      refreshProfile();
    } catch (error: any) {
      const message = error.response?.data?.message || 'Mise à jour impossible.';
      toast.error(message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.id) return;

    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      toast.error('Merci de remplir tous les champs.');
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      toast.error('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('La confirmation ne correspond pas.');
      return;
    }

    try {
      setSavingPassword(true);
      await apiClient.put(`/users/${user.id}`, {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast.success('Mot de passe mis à jour');
      setPasswordForm(defaultPassword);
    } catch (error: any) {
      const message = error.response?.data?.message || 'Impossible de modifier le mot de passe.';
      toast.error(message);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-primary-500">Profil Kiné</p>
            <h1 className="text-2xl font-bold text-secondary-900">Mon identite professionnelle</h1>
            <p className="text-secondary-600 text-sm">Actualisez vos informations visibles par l’équipe et les patients.</p>
          </div>
          {loadingProfile ? (
            <div className="flex items-center text-secondary-500 text-sm">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Chargement…
            </div>
          ) : (
            <div className="text-sm text-secondary-500">
              Dernière synchro : {new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </div>
          )}
        </div>
      </header>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <article className="xl:col-span-1 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-4">
            <div className="bg-primary-50 p-4 rounded-2xl">
              <UserRound className="w-8 h-8 text-primary-600" />
            </div>
            <div>
              <p className="text-lg font-semibold text-secondary-900">{profileDisplay.fullName}</p>
              <p className="text-sm text-secondary-500">{profileDisplay.specialization}</p>
            </div>
          </div>

          <div className="space-y-3 text-sm text-secondary-600">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-secondary-400" />
              <span>{profileDisplay?.email || ''}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-secondary-400" />
              <span>{profileDisplay.phone}</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="w-4 h-4 text-secondary-400" />
              <span>{profileDisplay.availability}</span>
            </div>
            <div className="flex items-center gap-3">
              <ClipboardList className="w-4 h-4 text-secondary-400" />
              <span>Commission : {profileDisplay.commissionRate}</span>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-secondary-400 mt-1" />
              <span>Contact d’urgence : {profileDisplay.emergencyContact}</span>
            </div>
          </div>
        </article>

        <article className="xl:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-primary-500 font-semibold">Informations personnelles</p>
              <h2 className="text-xl font-semibold text-secondary-900 mt-1">Mettre à jour mon profil</h2>
            </div>
            {savingProfile && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
          </div>

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Prénom</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.firstName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, firstName: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Nom</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.lastName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, lastName: event.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Email professionnel</label>
                <input
                  type="email"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm?.email || ''}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, email: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Téléphone</label>
                <input
                  type="tel"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.phone}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, phone: event.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Spécialité</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.specialization}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, specialization: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Commission (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.commissionRate}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, commissionRate: event.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-secondary-700">Historique / notes médicales</label>
              <textarea
                rows={3}
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                value={profileForm.medicalHistory}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, medicalHistory: event.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Contact d’urgence</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.emergencyContactName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyContactName: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Téléphone</label>
                <input
                  type="tel"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.emergencyContactPhone}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyContactPhone: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Relation</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={profileForm.emergencyContactRelationship}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyContactRelationship: event.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input
                id="availabilityToggle"
                type="checkbox"
                checked={profileForm.isAvailable}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, isAvailable: event.target.checked }))}
                className="h-4 w-4 text-primary-600 border-gray-300 rounded"
              />
              <label htmlFor="availabilityToggle" className="text-sm text-secondary-700">
                Visible comme disponible pour les rendez-vous
              </label>
            </div>

            <button
              type="submit"
              className="w-full md:w-auto px-6 py-2.5 bg-primary-600 text-white rounded-lg font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60"
              disabled={savingProfile}
            >
              {savingProfile ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
          </form>
        </article>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary-500 font-semibold">Sécurité</p>
            <h2 className="text-xl font-semibold text-secondary-900 mt-1">Modifier mon mot de passe</h2>
          </div>
          {savingPassword && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
        </div>

        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium text-secondary-700">Mot de passe actuel</label>
            <input
              type="password"
              className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
              value={passwordForm.currentPassword}
              onChange={(event) => setPasswordForm((prev) => ({ ...prev, currentPassword: event.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Nouveau mot de passe</label>
            <input
              type="password"
              className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
              value={passwordForm.newPassword}
              onChange={(event) => setPasswordForm((prev) => ({ ...prev, newPassword: event.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Confirmer</label>
            <input
              type="password"
              className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
              value={passwordForm.confirmPassword}
              onChange={(event) => setPasswordForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
            />
          </div>

          <div className="md:col-span-3 flex flex-col md:flex-row gap-3">
            <button
              type="submit"
              className="flex-1 bg-secondary-900 text-white py-2.5 rounded-lg font-semibold hover:bg-secondary-800 transition-colors disabled:opacity-60"
              disabled={savingPassword}
            >
              {savingPassword ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
            </button>
            <div className="flex items-center gap-2 text-xs text-secondary-500">
              <Lock className="w-4 h-4 text-secondary-400" />
              Utilisez au moins 8 caractères, mélangez lettres et chiffres.
            </div>
          </div>
        </form>

        <div className="mt-4 flex items-start gap-3 text-sm text-secondary-600 bg-gray-50 border border-gray-100 rounded-xl p-4">
          <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5" />
          <p>
            Pour des raisons de sécurité, vous serez automatiquement déconnecté si le mot de passe est modifié depuis un autre appareil. Prévenez l’administrateur en cas d’activité suspecte.
          </p>
        </div>
      </section>
    </div>
  );
};
