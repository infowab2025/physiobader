import { useState } from 'react';
import {
  CalendarClock,
  ClipboardEdit,
  Lock,
  MessageSquareDot,
  ShieldCheck,
  UserRound,
} from 'lucide-react';

const initialKineProfile = {
  fullName: 'Amine Bouchra',
  role: 'Kiné référent',
  email: 'amine.bouchra@physiobader.com',
  phone: '+212 6 77 11 23 45',
  speciality: 'Rééducation scapulaire et épaule',
  room: 'Salle 3',
};

const assignedPatients = [
  { id: 'PT-0094', name: 'Bader Mahfoud', nextSession: 'Aujourd’hui 14h30' },
  { id: 'PT-0112', name: 'Nadia Oualid', nextSession: 'Jeudi 10h00' },
  { id: 'PT-0103', name: 'Karim Amrani', nextSession: 'Vendredi 12h00' },
];

export default function KineSessionPage() {
  const [profileForm, setProfileForm] = useState(initialKineProfile);
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [status, setStatus] = useState<string | null>(null);
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);

  const handleProfileSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profileForm.fullName || !profileForm.email) {
      setStatus('Merci de renseigner au minimum le nom et l\'email.');
      return;
    }
    setStatus('Profil kiné mis à jour.');
  };

  const handlePasswordSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!passwordForm.current || !passwordForm.next || !passwordForm.confirm) {
      setPasswordStatus('Tous les champs sont requis.');
      return;
    }
    if (passwordForm.next.length < 8) {
      setPasswordStatus('Le nouveau mot de passe doit contenir 8 caractères minimum.');
      return;
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordStatus('La confirmation ne correspond pas.');
      return;
    }
    setPasswordStatus('Mot de passe kiné mis à jour.');
    setPasswordForm({ current: '', next: '', confirm: '' });
  };

  return (
    <div className="pt-20 bg-gradient-to-b from-black via-gray-950 to-black text-white min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <header className="bg-gradient-to-r from-red-900/80 to-red-600/70 border border-red-500/30 rounded-3xl p-8 flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <UserRound className="text-white" size={40} />
            <div>
              <p className="text-sm uppercase tracking-widest text-red-100">Session Kiné</p>
              <h1 className="text-3xl font-bold">Profil & accès thérapeute</h1>
              <p className="text-gray-200">Mettez à jour vos informations professionnelles et vos identifiants d'un seul endroit.</p>
            </div>
          </div>
        </header>

        {status && (
          <div className="bg-green-500/10 border border-green-500/30 text-green-200 rounded-2xl px-4 py-3">
            {status}
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <ClipboardEdit className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Mes informations</p>
                <h2 className="text-xl font-semibold">Modifier mes coordonnées</h2>
              </div>
            </div>
            <form className="space-y-4" onSubmit={handleProfileSubmit}>
              <input
                type="text"
                value={profileForm.fullName}
                onChange={(event) => setProfileForm({ ...profileForm, fullName: event.target.value })}
                placeholder="Nom complet"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="text"
                value={profileForm.role}
                onChange={(event) => setProfileForm({ ...profileForm, role: event.target.value })}
                placeholder="Fonction"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="email"
                value={profileForm.email}
                onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })}
                placeholder="Email"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })}
                placeholder="Téléphone"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="text"
                value={profileForm.speciality}
                onChange={(event) => setProfileForm({ ...profileForm, speciality: event.target.value })}
                placeholder="Spécialité"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="text"
                value={profileForm.room}
                onChange={(event) => setProfileForm({ ...profileForm, room: event.target.value })}
                placeholder="Salle / Plateau"
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <button
                type="submit"
                className="w-full bg-red-600 rounded-2xl py-3 font-semibold hover:bg-red-500 transition"
              >
                Enregistrer les modifications
              </button>
            </form>
          </article>

          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Lock className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Sécurité</p>
                <h2 className="text-xl font-semibold">Modifier mon mot de passe</h2>
              </div>
            </div>
            <form className="space-y-4" onSubmit={handlePasswordSubmit}>
              <input
                type="password"
                placeholder="Mot de passe actuel"
                value={passwordForm.current}
                onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="password"
                placeholder="Nouveau mot de passe"
                value={passwordForm.next}
                onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="password"
                placeholder="Confirmer"
                value={passwordForm.confirm}
                onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              {passwordStatus && (
                <div className="text-sm text-red-200 bg-red-500/10 border border-red-500/30 rounded-2xl px-4 py-3">
                  {passwordStatus}
                </div>
              )}
              <button
                type="submit"
                className="w-full bg-red-600 rounded-2xl py-3 font-semibold hover:bg-red-500 transition"
              >
                Mettre à jour le mot de passe
              </button>
            </form>
          </article>
        </section>

        <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <CalendarClock className="text-red-300" />
            <div>
              <p className="text-sm text-gray-400 uppercase tracking-widest">Planning rapide</p>
              <h2 className="text-xl font-semibold">Patients assignés</h2>
            </div>
          </div>
          <div className="space-y-3">
            {assignedPatients.map((patient) => (
              <div key={patient.id} className="bg-black/30 border border-white/5 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="font-semibold">{patient.name}</p>
                  <p className="text-xs text-gray-400">ID {patient.id}</p>
                </div>
                <div className="text-sm text-gray-300 flex items-center gap-2">
                  <MessageSquareDot size={16} className="text-red-300" />
                  {patient.nextSession}
                </div>
                <button className="text-sm text-red-200 underline">Accéder au dossier</button>
              </div>
            ))}
          </div>
        </article>

        <article className="bg-black/30 border border-dashed border-white/10 rounded-3xl p-6 text-sm text-gray-300">
          <div className="flex items-center gap-2 text-red-200">
            <ShieldCheck size={18} />
            Conseils sécurité
          </div>
          <p className="mt-2">
            Changez votre mot de passe tous les 60 jours et n'utilisez jamais les mêmes identifiants que vos comptes personnels. Contactez l'admin si vous suspectez une intrusion.
          </p>
        </article>
      </div>
    </div>
  );
}
