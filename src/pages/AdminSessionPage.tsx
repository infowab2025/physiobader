import { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  PlusCircle,
  ShieldCheck,
  UserCog,
  Users,
} from 'lucide-react';

interface UserFormState {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

interface AccessUpdateState {
  targetEmail: string;
  role: 'patient' | 'kine';
  newPassword: string;
  confirmPassword: string;
}

const emptyUserForm: UserFormState = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

const emptyAccessForm: AccessUpdateState = {
  targetEmail: '',
  role: 'patient',
  newPassword: '',
  confirmPassword: '',
};

export default function AdminSessionPage() {
  const [patientForm, setPatientForm] = useState<UserFormState>(emptyUserForm);
  const [kineForm, setKineForm] = useState<UserFormState>(emptyUserForm);
  const [accessForm, setAccessForm] = useState<AccessUpdateState>(emptyAccessForm);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const validatePasswords = (password: string, confirmPassword: string) => {
    if (password.length < 8) {
      setStatusMessage('Le mot de passe doit contenir au moins 8 caractères.');
      return false;
    }
    if (password !== confirmPassword) {
      setStatusMessage('Les mots de passe ne correspondent pas.');
      return false;
    }
    return true;
  };

  const handlePatientSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!patientForm.fullName || !patientForm.email || !patientForm.phone) {
      setStatusMessage('Merci de remplir tous les champs patient.');
      return;
    }
    if (!validatePasswords(patientForm.password, patientForm.confirmPassword)) return;

    setStatusMessage(`Patient ${patientForm.fullName} créé avec succès.`);
    setPatientForm(emptyUserForm);
  };

  const handleKineSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!kineForm.fullName || !kineForm.email || !kineForm.phone) {
      setStatusMessage('Merci de remplir tous les champs kiné.');
      return;
    }
    if (!validatePasswords(kineForm.password, kineForm.confirmPassword)) return;

    setStatusMessage(`Kiné ${kineForm.fullName} ajouté avec succès.`);
    setKineForm(emptyUserForm);
  };

  const handleAccessSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessForm.targetEmail) {
      setStatusMessage('Indiquez l\'email de l\'utilisateur.');
      return;
    }
    if (!validatePasswords(accessForm.newPassword, accessForm.confirmPassword)) return;

    setStatusMessage(`Mot de passe ${accessForm.role} mis à jour avec succès.`);
    setAccessForm(emptyAccessForm);
  };

  return (
    <div className="pt-20 bg-gradient-to-b from-black via-gray-950 to-black text-white min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <header className="bg-gradient-to-r from-red-900/80 to-red-600/70 border border-red-500/30 rounded-3xl p-8">
          <div className="flex items-center gap-4">
            <ShieldCheck className="text-white" size={36} />
            <div>
              <p className="text-sm uppercase tracking-widest text-red-200">Session Admin</p>
              <h1 className="text-3xl font-bold">Gestion des accès patients & kinés</h1>
              <p className="text-gray-200 mt-2">
                Créez des comptes complets avec mot de passe et gérez les réinitialisations directement depuis ce tableau de bord sécurisé.
              </p>
            </div>
          </div>
        </header>

        {statusMessage && (
          <div className="bg-green-500/10 text-green-200 border border-green-500/30 rounded-2xl px-4 py-3 flex items-center gap-2">
            <CheckCircle2 size={20} />
            <span>{statusMessage}</span>
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Users className="text-red-300" />
              <div>
                <p className="text-sm uppercase tracking-widest text-gray-400">Création patient</p>
                <h2 className="text-xl font-semibold">Nouveau dossier patient</h2>
              </div>
            </div>
            <form className="space-y-4" onSubmit={handlePatientSubmit}>
              <input
                type="text"
                placeholder="Nom complet"
                value={patientForm.fullName}
                onChange={(event) => setPatientForm({ ...patientForm, fullName: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="email"
                placeholder="Email"
                value={patientForm.email}
                onChange={(event) => setPatientForm({ ...patientForm, email: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="tel"
                placeholder="Téléphone"
                value={patientForm.phone}
                onChange={(event) => setPatientForm({ ...patientForm, phone: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="password"
                  placeholder="Mot de passe"
                  value={patientForm.password}
                  onChange={(event) => setPatientForm({ ...patientForm, password: event.target.value })}
                  className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                />
                <input
                  type="password"
                  placeholder="Confirmer"
                  value={patientForm.confirmPassword}
                  onChange={(event) => setPatientForm({ ...patientForm, confirmPassword: event.target.value })}
                  className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                />
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 bg-red-600 rounded-2xl py-3 font-semibold hover:bg-red-500 transition"
              >
                <PlusCircle size={18} /> Créer le patient
              </button>
            </form>
          </article>

          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <UserCog className="text-red-300" />
              <div>
                <p className="text-sm uppercase tracking-widest text-gray-400">Création kiné</p>
                <h2 className="text-xl font-semibold">Ajouter un membre de l'équipe</h2>
              </div>
            </div>
            <form className="space-y-4" onSubmit={handleKineSubmit}>
              <input
                type="text"
                placeholder="Nom complet"
                value={kineForm.fullName}
                onChange={(event) => setKineForm({ ...kineForm, fullName: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="email"
                placeholder="Email professionnel"
                value={kineForm.email}
                onChange={(event) => setKineForm({ ...kineForm, email: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <input
                type="tel"
                placeholder="Téléphone"
                value={kineForm.phone}
                onChange={(event) => setKineForm({ ...kineForm, phone: event.target.value })}
                className="w-full rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
              />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="password"
                  placeholder="Mot de passe"
                  value={kineForm.password}
                  onChange={(event) => setKineForm({ ...kineForm, password: event.target.value })}
                  className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                />
                <input
                  type="password"
                  placeholder="Confirmer"
                  value={kineForm.confirmPassword}
                  onChange={(event) => setKineForm({ ...kineForm, confirmPassword: event.target.value })}
                  className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                />
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 bg-red-600 rounded-2xl py-3 font-semibold hover:bg-red-500 transition"
              >
                <PlusCircle size={18} /> Ajouter le kiné
              </button>
            </form>
          </article>
        </section>

        <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <KeyRound className="text-red-300" />
            <div>
              <p className="text-sm uppercase tracking-widest text-gray-400">Réinitialisation</p>
              <h2 className="text-xl font-semibold">Modifier un mot de passe existant</h2>
            </div>
          </div>
          <form className="grid grid-cols-1 md:grid-cols-2 gap-4" onSubmit={handleAccessSubmit}>
            <input
              type="email"
              placeholder="Email de l'utilisateur"
              value={accessForm.targetEmail}
              onChange={(event) => setAccessForm({ ...accessForm, targetEmail: event.target.value })}
              className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
            />
            <select
              value={accessForm.role}
              onChange={(event) => setAccessForm({ ...accessForm, role: event.target.value as 'patient' | 'kine' })}
              className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
            >
              <option value="patient">Patient</option>
              <option value="kine">Kiné</option>
            </select>
            <input
              type="password"
              placeholder="Nouveau mot de passe"
              value={accessForm.newPassword}
              onChange={(event) => setAccessForm({ ...accessForm, newPassword: event.target.value })}
              className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
            />
            <input
              type="password"
              placeholder="Confirmer le mot de passe"
              value={accessForm.confirmPassword}
              onChange={(event) => setAccessForm({ ...accessForm, confirmPassword: event.target.value })}
              className="rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
            />
            <button
              type="submit"
              className="md:col-span-2 bg-red-600 rounded-2xl py-3 font-semibold hover:bg-red-500 transition"
            >
              Mettre à jour l'accès
            </button>
          </form>
        </article>
      </div>
    </div>
  );
}
