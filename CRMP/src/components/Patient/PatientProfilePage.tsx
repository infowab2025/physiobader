import { useEffect, useMemo, useState } from 'react';
import { Loader2, Mail, Phone, MapPin, ShieldCheck, UserRound, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface PatientProfileForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  address: string;
  city: string;
  country: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
}

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const emptyProfile: PatientProfileForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  birthDate: '',
  address: '',
  city: '',
  country: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelationship: '',
};

const emptyPassword: PasswordForm = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export const PatientProfilePage: React.FC = () => {
  const { user, apiClient } = useAuth();
  const [profileForm, setProfileForm] = useState<PatientProfileForm>(emptyProfile);
  const [passwordForm, setPasswordForm] = useState<PasswordForm>(emptyPassword);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileSummary = useMemo(() => {
    const birthDateLabel = profileForm.birthDate
      ? new Date(profileForm.birthDate).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })
      : 'Non renseignée';

    const addressLine = profileForm.address
      ? `${profileForm.address}${profileForm.city ? `, ${profileForm.city}` : ''}${
          profileForm.country ? ` (${profileForm.country})` : ''
        }`
      : 'Adresse non renseignée';

    const emergencyName = profileForm.emergencyContactName || 'Non renseigné';
    const emergencyPhone = profileForm.emergencyContactPhone || '—';
    const emergencyRelationship = profileForm.emergencyContactRelationship || 'Non renseigné';

    return {
      fullName: `${profileForm.firstName || ''} ${profileForm.lastName || ''}`.trim() || 'Patient',
      email: profileForm?.email || user?.email || '—',
      phone: profileForm.phone || '—',
      addressLine,
      birthDate: birthDateLabel,
      city: profileForm.city || 'Non renseignée',
      country: profileForm.country || 'Non renseigné',
      emergencyContact:
        emergencyName !== 'Non renseigné' ? `${emergencyName} (${emergencyPhone})` : 'Aucun contact d’urgence',
      emergencyContactName: emergencyName,
      emergencyContactPhone: emergencyPhone,
      emergencyContactRelationship: emergencyRelationship,
    };
  }, [profileForm, user?.email]);

  const detailedFields = useMemo(
    () => [
      { label: 'Prénom', value: profileForm.firstName || 'Non renseigné' },
      { label: 'Nom', value: profileForm.lastName || 'Non renseigné' },
      { label: 'Email', value: profileSummary.email },
      { label: 'Téléphone', value: profileSummary.phone },
      { label: 'Date de naissance', value: profileSummary.birthDate },
      { label: 'Adresse', value: profileForm.address || 'Non renseignée' },
      { label: 'Ville', value: profileSummary.city },
      { label: 'Pays', value: profileSummary.country },
      { label: "Contact d’urgence", value: profileSummary.emergencyContactName },
      { label: "Téléphone d’urgence", value: profileSummary.emergencyContactPhone },
      { label: "Relation d’urgence", value: profileSummary.emergencyContactRelationship },
    ],
    [profileForm, profileSummary]
  );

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
        email: payload.email || '',
        phone: payload.phone || '',
        birthDate: payload.birthDate ? new Date(payload.birthDate).toISOString().split('T')[0] : '',
        address: payload.address || '',
        city: payload.city || '',
        country: payload.country || '',
        emergencyContactName: payload.emergencyContact?.name || '',
        emergencyContactPhone: payload.emergencyContact?.phone || '',
        emergencyContactRelationship: payload.emergencyContact?.relationship || '',
      });
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de charger vos informations.');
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

    const payload = {
      firstName: profileForm.firstName.trim(),
      lastName: profileForm.lastName.trim(),
      email: profileForm?.email?.trim() || '',
      phone: profileForm.phone.trim(),
      birthDate: profileForm.birthDate || null,
      address: profileForm.address.trim(),
      city: profileForm.city.trim(),
      country: profileForm.country.trim(),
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
      toast.error(error.response?.data?.message || 'Mise à jour impossible.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.id) return;

    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      toast.error('Tous les champs sont requis.');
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
      setPasswordForm(emptyPassword);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Impossible de modifier le mot de passe.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-primary-500">Profil patient</p>
            <h1 className="text-2xl font-bold text-secondary-900">Mes informations personnelles</h1>
            <p className="text-sm text-secondary-500">Assurez-vous que vos coordonnées et votre contact d’urgence sont à jour.</p>
          </div>
          {loadingProfile ? (
            <div className="flex items-center gap-2 text-secondary-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
            </div>
          ) : (
            <div className="text-sm text-secondary-500">
              Dernière mise à jour : {new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </div>
          )}
        </div>
      </header>

      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <article className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-4">
            <div className="bg-primary-50 p-4 rounded-2xl">
              <UserRound className="w-8 h-8 text-primary-600" />
            </div>
            <div>
              <p className="text-lg font-semibold text-secondary-900">{profileSummary.fullName}</p>
              <p className="text-sm text-secondary-500">Patient Phsiobader Performance</p>
              {user?.id && <p className="text-xs text-secondary-400">ID patient : {user.id}</p>}
            </div>
          </div>
          <div className="space-y-3 text-sm text-secondary-600">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-secondary-400" />
              <span>{profileSummary.email}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-secondary-400" />
              <span>{profileSummary.phone}</span>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-secondary-400 mt-1" />
              <span>{profileSummary.addressLine}</span>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-secondary-400 mt-1" />
              <span>Contact d’urgence : {profileSummary.emergencyContact}</span>
            </div>
            <div className="pt-3 border-t border-gray-100">
              <p className="text-xs uppercase tracking-widest font-semibold text-secondary-500">Coordonnées complètes</p>
              <div className="mt-3 grid grid-cols-1 gap-2">
                {detailedFields.map((field) => (
                  <div
                    key={field.label}
                    className="rounded-xl border border-gray-100 bg-secondary-50 px-3 py-2"
                  >
                    <p className="text-xs uppercase tracking-wide text-secondary-500">{field.label}</p>
                    <p className="text-sm font-medium text-secondary-900 break-words">{field.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>

        <article className="xl:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-primary-500 font-semibold">Informations personnelles</p>
              <h2 className="text-xl font-semibold text-secondary-900 mt-1">Mettre à jour mes coordonnées</h2>
            </div>
            {savingProfile && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
          </div>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Prénom</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.firstName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, firstName: event.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Nom</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.lastName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, lastName: event.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Email</label>
                <input
                  type="email"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm?.email || ''}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, email: event.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Téléphone</label>
                <input
                  type="tel"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.phone}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, phone: event.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Date de naissance</label>
                <input
                  type="date"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.birthDate}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, birthDate: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Ville</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.city}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, city: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Pays</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.country}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, country: event.target.value }))}
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-secondary-700">Adresse complète</label>
              <input
                type="text"
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                value={profileForm.address}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, address: event.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Contact d’urgence</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.emergencyContactName}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyContactName: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Téléphone d’urgence</label>
                <input
                  type="tel"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.emergencyContactPhone}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyContactPhone: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Relation</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
                  value={profileForm.emergencyContactRelationship}
                  onChange={(event) => setProfileForm((prev) => ({ ...prev, emergencyContactRelationship: event.target.value }))}
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-60"
              disabled={savingProfile}
            >
              Mettre à jour
            </button>
          </form>
        </article>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-primary-500 font-semibold">Sécurité</p>
            <h2 className="text-xl font-semibold text-secondary-900 mt-1">Changer mon mot de passe</h2>
          </div>
          {savingPassword && <Loader2 className="w-5 h-5 text-primary-500 animate-spin" />}
        </div>
        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium text-secondary-700">Mot de passe actuel</label>
            <input
              type="password"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
              value={passwordForm.currentPassword}
              onChange={(event) => setPasswordForm((prev) => ({ ...prev, currentPassword: event.target.value }))}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Nouveau mot de passe</label>
            <input
              type="password"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
              value={passwordForm.newPassword}
              onChange={(event) => setPasswordForm((prev) => ({ ...prev, newPassword: event.target.value }))}
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-secondary-700">Confirmation</label>
            <input
              type="password"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2"
              value={passwordForm.confirmPassword}
              onChange={(event) => setPasswordForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
              required
            />
          </div>
          <div className="md:col-span-3 flex flex-col md:flex-row gap-3">
            <button
              type="submit"
              className="flex-1 bg-secondary-900 text-white py-2.5 rounded-lg font-semibold hover:bg-secondary-800 transition-colors disabled:opacity-60"
              disabled={savingPassword}
            >
              Mettre à jour le mot de passe
            </button>
            <div className="flex items-center gap-2 text-xs text-secondary-500">
              <AlertTriangle className="w-4 h-4 text-secondary-400" />
              Utilisez un mot de passe unique de 8 caractères minimum.
            </div>
          </div>
        </form>
      </section>
    </div>
  );
};
