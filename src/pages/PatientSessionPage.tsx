import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Mail,
  MessageCircle,
  Paperclip,
  Phone,
  Send,
  ShieldCheck,
  Target,
  Trash2,
  TrendingUp,
  UserRound,
  UserSquare2,
} from 'lucide-react';

interface DocumentItem {
  id: string;
  title: string;
  author: string;
  addedOn: string;
  url: string;
  size: string;
  category: 'Document médical' | 'Ordonnance' | 'Bilan';
}

interface DownloadTask {
  id: string;
  label: string;
  status: 'En attente' | 'En cours' | 'Téléchargé';
  progress: number;
}

interface ChatMessage {
  id: string;
  from: 'patient' | 'kine';
  content: string;
  time: string;
}

interface AppointmentSlot {
  time: string;
  practitioner: string;
  focus: string;
  location: string;
}

interface AppointmentDay {
  dayLabel: string;
  date: string;
  slots: AppointmentSlot[];
}

interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  date: string;
  type: 'rdv' | 'document' | 'message';
}

interface PatientProfile {
  name: string;
  id: string;
  birthDate: string;
  email: string;
  phone: string;
  emergencyContact: string;
  emergencyPhone: string;
  address: string;
}

interface KineMember {
  id: string;
  name: string;
  role: string;
  speciality: string;
  phone: string;
  email: string;
  availability: string;
}

interface SessionSummary {
  date: string;
  focus: string;
  intensity: 'Faible' | 'Modérée' | 'Élevée';
  painBefore: string;
  painAfter: string;
  compliance: number;
  notes: string;
  goals: string[];
  nextActions: string[];
}

interface SessionIndicator {
  id: string;
  label: string;
  value: string;
  detail: string;
  trend: string;
}

const patientOverview = {
  nextAppointment: {
    date: 'Jeu. 10 Octobre',
    time: '14h30',
    practitioner: 'Dr. Sofia Rahmani',
  },
  progress: 76,
  sessionsCompleted: 18,
  sessionsPlanned: 24,
  lastMeasurement: {
    weight: '78,2 kg',
    fat: '17,4 %',
    mobility: '+12 %',
  },
};

const initialPatientProfile: PatientProfile = {
  name: 'Bader Mahfoud',
  id: 'PT-0094',
  birthDate: '08 Mai 1990',
  email: 'bader.mahfoud@email.com',
  phone: '+212 6 45 78 01 22',
  emergencyContact: 'Imane Mahfoud',
  emergencyPhone: '+212 6 70 11 45 08',
  address: 'Résidence Al Andalous, Casablanca',
};

const initialDocuments: DocumentItem[] = [
  {
    id: 'doc-1',
    title: 'Compte rendu IRM épaule droite',
    author: 'Dr. Pierre Martin',
    addedOn: '12 Septembre 2024',
    url: '/patient-documents/irm-epaule-droite.pdf',
    size: '1,2 Mo',
    category: 'Document médical',
  },
  {
    id: 'doc-2',
    title: 'Ordonnance anti-inflammatoire',
    author: 'Dr. Sofia Rahmani',
    addedOn: '02 Octobre 2024',
    url: '/patient-documents/ordo-anti-inflammatoire.pdf',
    size: '220 Ko',
    category: 'Ordonnance',
  },
  {
    id: 'doc-3',
    title: 'Bilan fonctionnel - Phase 2',
    author: 'Kiné : Amine Bouchra',
    addedOn: '25 Septembre 2024',
    url: '/patient-bilans/bilan-phase-2.pdf',
    size: '980 Ko',
    category: 'Bilan',
  },
];

const initialDownloadQueue: DownloadTask[] = [
  {
    id: 'task-1',
    label: 'Bilan complet - Juin 2024',
    status: 'En attente',
    progress: 0,
  },
  {
    id: 'task-2',
    label: 'Compte rendu radiographie',
    status: 'En cours',
    progress: 45,
  },
];

const initialMessages: ChatMessage[] = [
  {
    id: 'msg-1',
    from: 'kine',
    content: 'Bonjour Bader, comment se passe la douleur depuis la dernière séance ?',
    time: '09:12',
  },
  {
    id: 'msg-2',
    from: 'patient',
    content: 'Bonjour, c’est beaucoup mieux ce matin, juste une légère raideur.',
    time: '09:18',
  },
  {
    id: 'msg-3',
    from: 'kine',
    content: 'Super, on adaptera la séance de cet après-midi pour travailler la mobilité.',
    time: '09:22',
  },
];

const appointmentDays: AppointmentDay[] = [
  {
    dayLabel: 'Aujourd’hui',
    date: 'Mercredi 09 Octobre',
    slots: [
      {
        time: '14h30',
        practitioner: 'Kiné : Amine Bouchra',
        focus: 'Renforcement scapulaire',
        location: 'Salle 3',
      },
    ],
  },
  {
    dayLabel: 'Demain',
    date: 'Jeudi 10 Octobre',
    slots: [
      {
        time: '10h00',
        practitioner: 'Kiné : Sanae Idrissi',
        focus: 'Cryothérapie + Mobilité',
        location: 'Salle cryo',
      },
      {
        time: '16h15',
        practitioner: 'Dr. Sofia Rahmani',
        focus: 'Consultation de suivi',
        location: 'Bureau 2',
      },
    ],
  },
  {
    dayLabel: 'Vendredi',
    date: '11 Octobre',
    slots: [
      {
        time: '12h00',
        practitioner: 'Coach : Othmane Si',
        focus: 'Prépa physique personnalisée',
        location: 'Plateau performance',
      },
    ],
  },
];

const notifications: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Rendez-vous confirmé',
    detail: 'Séance avec Amine confirmée pour aujourd’hui 14h30.',
    date: 'Il y a 2 heures',
    type: 'rdv',
  },
  {
    id: 'notif-2',
    title: 'Nouveau document',
    detail: 'L’ordonnance anti-inflammatoire a été ajoutée à vos documents.',
    date: 'Hier',
    type: 'document',
  },
  {
    id: 'notif-3',
    title: 'Message du kiné',
    detail: 'Sanae vous a envoyé un message concernant l’exercice à faire ce soir.',
    date: 'Hier',
    type: 'message',
  },
];

const kineTeam: KineMember[] = [
  {
    id: 'kine-1',
    name: 'Amine Bouchra',
    role: 'Kiné référent',
    speciality: 'Rééducation scapulaire & stabilisation',
    phone: '+212 6 77 11 23 45',
    email: 'amine.bouchra@physiobader.com',
    availability: 'Présent aujourd’hui • 14h30',
  },
  {
    id: 'kine-2',
    name: 'Sanae Idrissi',
    role: 'Kiné mobilité',
    speciality: 'Cryothérapie & mobilité active assistée',
    phone: '+212 6 98 55 74 10',
    email: 'sanae.idrissi@physiobader.com',
    availability: 'Disponible demain matin • 10h00',
  },
  {
    id: 'kine-3',
    name: 'Dr. Sofia Rahmani',
    role: 'Médecin du sport',
    speciality: 'Suivi post-opératoire et ordonnances',
    phone: '+212 6 40 20 90 11',
    email: 'sofia.rahmani@physiobader.com',
    availability: 'Consultation jeudi • 16h15',
  },
];

const sessionSummary: SessionSummary = {
  date: 'Mercredi 09 Octobre • Séance 18/24',
  focus: 'Renforcement scapulaire + mobilité gléno-humérale',
  intensity: 'Modérée',
  painBefore: '4/10',
  painAfter: '2/10',
  compliance: 92,
  notes: 'Bonne stabilité scapulaire, raideur résiduelle en rotation interne sous fatigue.',
  goals: [
    'Atteindre 160° en flexion active sans compensation.',
    'Renforcer les rotateurs externes avec élastique niveau 3.',
  ],
  nextActions: [
    'Auto-mobilisation contre le mur 2x/jour (3 séries de 10).',
    'Cryothérapie ciblée 10 min après l’effort tard le soir.',
  ],
};

const sessionIndicators: SessionIndicator[] = [
  {
    id: 'mobility',
    label: 'Mobilité active',
    value: '+12°',
    detail: 'Rotation externe par rapport à J-7.',
    trend: '+2° vs dernière séance',
  },
  {
    id: 'strength',
    label: 'Force rotateurs',
    value: '78%',
    detail: 'Test élastique niveau 2 → niveau 3.',
    trend: '+8% vs objectif',
  },
  {
    id: 'endurance',
    label: 'Endurance posturale',
    value: '6 min',
    detail: 'Maintien de la planche scapulaire.',
    trend: '+1 min vs semaine dernière',
  },
];

const bilanReports = [
  {
    id: 'bilan-1',
    title: 'Bilan d’évolution - Septembre 2024',
    description: 'Comparatif des amplitudes et de la force musculaire.',
    url: '/patient-bilans/bilan-evolution-septembre.pdf',
  },
  {
    id: 'bilan-2',
    title: 'Synthèse post-opératoire',
    description: 'Résumé des progrès 6 semaines après l’intervention.',
    url: '/patient-bilans/synthese-post-op.pdf',
  },
];

export default function PatientSessionPage() {
  const [patientProfile, setPatientProfile] = useState(initialPatientProfile);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [documents, setDocuments] = useState(initialDocuments);
  const [downloadQueue, setDownloadQueue] = useState(initialDownloadQueue);
  const [messages, setMessages] = useState(initialMessages);
  const [newMessage, setNewMessage] = useState('');
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [passwordStatus, setPasswordStatus] = useState<null | { type: 'success' | 'error'; text: string }>(null);

  const completedSessions = useMemo(
    () => `${patientOverview.sessionsCompleted}/${patientOverview.sessionsPlanned}`,
    []
  );

  const handleRemoveDocument = (id: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
  };

  const handleDownloadTask = (id: string) => {
    setDownloadQueue((prev) =>
      prev.map((task) =>
        task.id === id
          ? {
              ...task,
              status: 'Téléchargé',
              progress: 100,
            }
          : task
      )
    );
  };

  const handlePasswordChange = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!passwordForm.current || !passwordForm.next || !passwordForm.confirm) {
      setPasswordStatus({ type: 'error', text: 'Merci de remplir tous les champs.' });
      return;
    }

    if (passwordForm.next.length < 8) {
      setPasswordStatus({ type: 'error', text: 'Le nouveau mot de passe doit contenir 8 caractères minimum.' });
      return;
    }

    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordStatus({ type: 'error', text: 'La confirmation ne correspond pas.' });
      return;
    }

    setPasswordStatus({ type: 'success', text: 'Mot de passe mis à jour avec succès.' });
    setPasswordForm({ current: '', next: '', confirm: '' });
  };

  const handleProfileUpdate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!patientProfile.email || !patientProfile.phone) {
      setProfileStatus('Email et téléphone sont obligatoires.');
      return;
    }
    setProfileStatus('Informations personnelles enregistrées.');
  };

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        from: 'patient',
        content: newMessage.trim(),
        time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setNewMessage('');
  };

  return (
    <div className="pt-20 bg-gradient-to-b from-black via-gray-950 to-black text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Header */}
        <header className="bg-gradient-to-r from-red-900/70 to-red-600/60 rounded-3xl p-8 border border-red-500/20 shadow-2xl">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <p className="text-sm uppercase tracking-widest text-red-200">Espace Patient</p>
              <h1 className="text-3xl font-bold mt-2">Dashboard personnel</h1>
              <p className="text-gray-100 mt-2 max-w-2xl">
                Suivez vos séances, échangez avec votre kinésithérapeute et retrouvez vos documents en un seul endroit.
              </p>
            </div>
            <div className="bg-black/30 border border-white/10 rounded-2xl p-6 w-full md:w-auto grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-300">Prochain rendez-vous</p>
                <p className="font-semibold">{patientOverview.nextAppointment.date}</p>
                <p className="text-gray-200">{patientOverview.nextAppointment.time}</p>
              </div>
              <div>
                <p className="text-gray-300">Praticien</p>
                <p className="font-semibold">{patientOverview.nextAppointment.practitioner}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Overview cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          <article className="bg-gray-900/70 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Progression globale</p>
              <Activity className="text-red-400" size={20} />
            </div>
            <p className="text-4xl font-bold mt-4">{patientOverview.progress}%</p>
            <p className="text-sm text-gray-400 mt-2">Basé sur vos bilans et séances validées.</p>
          </article>

          <article className="bg-gray-900/70 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Séances réalisées</p>
              <CalendarDays className="text-red-400" size={20} />
            </div>
            <p className="text-4xl font-bold mt-4">{completedSessions}</p>
            <p className="text-sm text-gray-400 mt-2">{patientOverview.sessionsPlanned - patientOverview.sessionsCompleted} séances restantes.</p>
          </article>

          <article className="bg-gray-900/70 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Dernières mesures</p>
              <ShieldCheck className="text-red-400" size={20} />
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <p>Poids : <span className="font-semibold">{patientOverview.lastMeasurement.weight}</span></p>
              <p>Masse grasse : <span className="font-semibold">{patientOverview.lastMeasurement.fat}</span></p>
              <p>Mobilité : <span className="font-semibold">{patientOverview.lastMeasurement.mobility}</span></p>
            </div>
          </article>

          <article className="bg-gray-900/70 border border-white/5 rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-400">Notifications actives</p>
              <BellRing className="text-red-400" size={20} />
            </div>
            <p className="text-4xl font-bold mt-4">{notifications.length}</p>
            <p className="text-sm text-gray-400 mt-2">Rendez-vous, documents et messages récents.</p>
          </article>
        </section>

        {/* Kiné info & session performance */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6">
            <div className="flex items-center gap-3">
              <UserRound className="text-red-300" size={28} />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Équipe kiné</p>
                <h2 className="text-xl font-semibold">Vos interlocuteurs directs</h2>
              </div>
            </div>
            <div className="mt-6 space-y-4">
              {kineTeam.map((member) => (
                <div key={member.id} className="bg-black/30 border border-white/5 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div>
                      <p className="font-semibold">{member.name}</p>
                      <p className="text-sm text-gray-400">{member.role}</p>
                    </div>
                    <span className="text-xs text-red-200 bg-red-600/10 px-3 py-1 rounded-full">
                      {member.availability}
                    </span>
                  </div>
                  <p className="text-sm text-gray-300">{member.speciality}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                    <span>{member.phone}</span>
                    <span className="hidden sm:block">•</span>
                    <span>{member.email}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-sm">
                    <a
                      href={`tel:${member.phone.replace(/\s+/g, '')}`}
                      className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 hover:border-red-500/50"
                    >
                      <Phone size={14} /> Appeler
                    </a>
                    <a
                      href={`mailto:${member.email}`}
                      className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 hover:border-red-500/50"
                    >
                      <Mail size={14} /> Écrire
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-5">
            <div className="flex items-center gap-3">
              <TrendingUp className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Rendement de séance</p>
                <h2 className="text-xl font-semibold">Synthèse de la dernière session</h2>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 text-xs sm:text-sm text-gray-200">
              <span className="bg-white/5 rounded-full px-3 py-1 border border-white/10">{sessionSummary.date}</span>
              <span className="bg-white/5 rounded-full px-3 py-1 border border-white/10">{sessionSummary.focus}</span>
              <span className="bg-red-600/20 text-red-100 rounded-full px-3 py-1 border border-red-500/20">
                Intensité {sessionSummary.intensity}
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="bg-black/30 rounded-2xl p-3 border border-white/5">
                <p className="text-gray-400 text-xs">Douleur avant</p>
                <p className="text-xl font-semibold">{sessionSummary.painBefore}</p>
              </div>
              <div className="bg-black/30 rounded-2xl p-3 border border-white/5">
                <p className="text-gray-400 text-xs">Douleur après</p>
                <p className="text-xl font-semibold">{sessionSummary.painAfter}</p>
              </div>
              <div className="bg-black/30 rounded-2xl p-3 border border-white/5">
                <p className="text-gray-400 text-xs">Respect protocole</p>
                <p className="text-xl font-semibold">{sessionSummary.compliance}%</p>
              </div>
              <div className="bg-black/30 rounded-2xl p-3 border border-white/5">
                <p className="text-gray-400 text-xs">Coach référent</p>
                <p className="text-xl font-semibold">{kineTeam[0].name}</p>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-sm text-gray-300">
                <p>Respect du protocole</p>
                <span>{sessionSummary.compliance}%</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-gray-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-500 via-red-400 to-red-300"
                  style={{ width: `${sessionSummary.compliance}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {sessionIndicators.map((indicator) => (
                <div key={indicator.id} className="bg-black/30 border border-white/5 rounded-2xl p-4">
                  <p className="text-xs uppercase tracking-widest text-red-200">{indicator.label}</p>
                  <p className="text-2xl font-semibold">{indicator.value}</p>
                  <p className="text-xs text-gray-400 mt-1">{indicator.detail}</p>
                  <p className="text-xs text-green-300 mt-2">{indicator.trend}</p>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-black/30 border border-white/5 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-red-200 text-sm">
                  <CheckCircle2 size={16} />
                  Objectifs validés
                </div>
                <ul className="space-y-1 text-sm text-gray-200 list-disc list-inside">
                  {sessionSummary.goals.map((goal) => (
                    <li key={goal}>{goal}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-black/30 border border-white/5 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-red-200 text-sm">
                  <Target size={16} />
                  À faire avant la prochaine séance
                </div>
                <ul className="space-y-1 text-sm text-gray-200 list-disc list-inside">
                  {sessionSummary.nextActions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-sm text-gray-300 bg-black/30 border border-white/5 rounded-2xl p-4">
              {sessionSummary.notes}
            </p>
          </article>
        </section>

        {/* Profile & password */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6 space-y-6">
            <div className="flex items-center gap-4">
              <div className="bg-red-600/30 rounded-2xl p-4">
                <UserRound size={36} className="text-red-300" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Ma fiche patient</p>
                <p className="text-2xl font-semibold">{patientProfile.name}</p>
                <p className="text-gray-300">ID {patientProfile.id}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <p className="text-gray-400">Date de naissance</p>
                <p className="font-medium">{patientProfile.birthDate}</p>
              </div>
              <div className="space-y-1">
                <p className="text-gray-400">Adresse</p>
                <p className="font-medium">{patientProfile.address}</p>
              </div>
              <div className="space-y-1">
                <p className="text-gray-400">Email</p>
                <p className="font-medium">{patientProfile.email}</p>
              </div>
              <div className="space-y-1">
                <p className="text-gray-400">Téléphone</p>
                <p className="font-medium">{patientProfile.phone}</p>
              </div>
              <div className="space-y-1">
                <p className="text-gray-400">Contact d’urgence</p>
                <p className="font-medium">{patientProfile.emergencyContact} ({patientProfile.emergencyPhone})</p>
              </div>
            </div>
            <div className="bg-black/30 border border-white/5 rounded-2xl p-4 text-sm space-y-3">
              <div className="flex items-center gap-2 text-red-200 text-xs uppercase tracking-widest">
                <UserSquare2 size={16} /> Modifier mes informations
              </div>
              <form onSubmit={handleProfileUpdate} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={patientProfile.email}
                  onChange={(event) =>
                    setPatientProfile((prev) => ({ ...prev, email: event.target.value }))
                  }
                  className="rounded-2xl bg-black/60 border border-white/10 px-3 py-2 focus:outline-none focus:border-red-500"
                  placeholder="Email"
                />
                <input
                  type="tel"
                  value={patientProfile.phone}
                  onChange={(event) =>
                    setPatientProfile((prev) => ({ ...prev, phone: event.target.value }))
                  }
                  className="rounded-2xl bg-black/60 border border-white/10 px-3 py-2 focus:outline-none focus:border-red-500"
                  placeholder="Téléphone"
                />
                <input
                  type="text"
                  value={patientProfile.address}
                  onChange={(event) =>
                    setPatientProfile((prev) => ({ ...prev, address: event.target.value }))
                  }
                  className="md:col-span-2 rounded-2xl bg-black/60 border border-white/10 px-3 py-2 focus:outline-none focus:border-red-500"
                  placeholder="Adresse"
                />
                <input
                  type="text"
                  value={patientProfile.emergencyContact}
                  onChange={(event) =>
                    setPatientProfile((prev) => ({ ...prev, emergencyContact: event.target.value }))
                  }
                  className="rounded-2xl bg-black/60 border border-white/10 px-3 py-2 focus:outline-none focus:border-red-500"
                  placeholder="Contact d'urgence"
                />
                <input
                  type="tel"
                  value={patientProfile.emergencyPhone}
                  onChange={(event) =>
                    setPatientProfile((prev) => ({ ...prev, emergencyPhone: event.target.value }))
                  }
                  className="rounded-2xl bg-black/60 border border-white/10 px-3 py-2 focus:outline-none focus:border-red-500"
                  placeholder="Téléphone d'urgence"
                />
                <button
                  type="submit"
                  className="md:col-span-2 bg-red-600 rounded-2xl py-2 text-sm font-semibold hover:bg-red-500 transition"
                >
                  Enregistrer mes infos
                </button>
                {profileStatus && (
                  <div className="md:col-span-2 text-xs text-green-300 bg-green-500/10 border border-green-500/20 rounded-2xl px-3 py-2">
                    {profileStatus}
                  </div>
                )}
              </form>
            </div>
            <div className="bg-black/30 border border-white/5 rounded-2xl p-4 text-sm">
              <p className="text-gray-400">Remarques du kiné</p>
              <p className="text-gray-100 mt-2">
                Excellente progression musculaire. Poursuivre les exercices de mobilité active 2 fois / jour.
              </p>
            </div>
          </article>

          <article className="bg-gray-900/80 border border-white/5 rounded-3xl p-6">
            <div className="flex items-center gap-3 text-red-300">
              <Lock size={24} />
              <div>
                <p className="text-sm uppercase tracking-widest text-gray-400">Sécurité</p>
                <h2 className="text-xl font-semibold">Changer mon mot de passe</h2>
              </div>
            </div>
            <form onSubmit={handlePasswordChange} className="space-y-4 mt-6">
              <div>
                <label className="text-sm text-gray-400">Mot de passe actuel</label>
                <input
                  type="password"
                  value={passwordForm.current}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, current: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label className="text-sm text-gray-400">Nouveau mot de passe</label>
                <input
                  type="password"
                  value={passwordForm.next}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, next: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                  placeholder="Minimum 8 caractères"
                />
              </div>
              <div>
                <label className="text-sm text-gray-400">Confirmer</label>
                <input
                  type="password"
                  value={passwordForm.confirm}
                  onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirm: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                  placeholder="Répétez le mot de passe"
                />
              </div>
              {passwordStatus && (
                <div
                  className={`flex items-center gap-2 text-sm rounded-xl px-4 py-3 border ${
                    passwordStatus.type === 'success'
                      ? 'text-green-300 border-green-500/30 bg-green-500/10'
                      : 'text-red-300 border-red-500/30 bg-red-500/10'
                  }`}
                >
                  <ShieldCheck size={16} />
                  {passwordStatus.text}
                </div>
              )}
              <button
                type="submit"
                className="w-full bg-red-600 hover:bg-red-500 transition-colors duration-300 rounded-xl py-3 font-semibold"
              >
                Mettre à jour
              </button>
            </form>
          </article>
        </section>

        {/* Documents */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-sm text-gray-400 uppercase tracking-widest">Mes documents</p>
              <h2 className="text-2xl font-semibold">Comptes rendus et ordonnances</h2>
            </div>
            <button className="flex items-center justify-center gap-2 bg-black/50 border border-white/10 rounded-2xl px-4 py-2 text-sm">
              <Paperclip size={16} />
              Ajouter un document
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {documents.map((doc) => (
              <article key={doc.id} className="bg-gray-900/70 border border-white/5 rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-widest text-red-300">{doc.category}</span>
                  <span className="text-gray-400 text-xs">{doc.size}</span>
                </div>
                <h3 className="text-xl font-semibold">{doc.title}</h3>
                <p className="text-sm text-gray-400">{doc.author}</p>
                <p className="text-xs text-gray-500">Ajouté le {doc.addedOn}</p>
                <div className="flex items-center gap-3 pt-3">
                  <a
                    href={doc.url}
                    download
                    className="flex-1 flex items-center justify-center gap-2 bg-red-600/90 hover:bg-red-600 rounded-xl py-2 text-sm font-semibold"
                  >
                    <Download size={16} /> Télécharger
                  </a>
                  <button
                    onClick={() => handleRemoveDocument(doc.id)}
                    className="p-2 rounded-xl bg-black/40 border border-red-500/20 text-red-300 hover:bg-red-600/20"
                    type="button"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            ))}
            {documents.length === 0 && (
              <div className="col-span-full text-center py-10 text-gray-400 border border-dashed border-white/10 rounded-3xl">
                Aucun document disponible pour le moment.
              </div>
            )}
          </div>
        </section>

        {/* Download queue & reports */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <article className="bg-gray-900/70 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Download className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">File d’attente</p>
                <h2 className="text-xl font-semibold">Téléchargements en préparation</h2>
              </div>
            </div>
            {downloadQueue.map((task) => (
              <div key={task.id} className="bg-black/30 rounded-2xl p-4 border border-white/5">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{task.label}</p>
                  <span
                    className={`text-xs px-3 py-1 rounded-full ${
                      task.status === 'Téléchargé'
                        ? 'bg-green-500/20 text-green-300'
                        : task.status === 'En cours'
                        ? 'bg-yellow-500/20 text-yellow-300'
                        : 'bg-gray-500/20 text-gray-200'
                    }`}
                  >
                    {task.status}
                  </span>
                </div>
                <div className="mt-3 h-2 bg-gray-800 rounded-full overflow-hidden">
                  <div className="h-full bg-red-500" style={{ width: `${task.progress}%` }} />
                </div>
                {task.status !== 'Téléchargé' && (
                  <button
                    onClick={() => handleDownloadTask(task.id)}
                    className="mt-3 text-sm text-red-300 underline"
                    type="button"
                  >
                    Lancer le téléchargement
                  </button>
                )}
              </div>
            ))}
          </article>

          <article className="bg-gray-900/70 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <FileText className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Bilans</p>
                <h2 className="text-xl font-semibold">Synthèses téléchargeables</h2>
              </div>
            </div>
            <div className="space-y-4">
              {bilanReports.map((report) => (
                <div key={report.id} className="bg-black/30 rounded-2xl p-4 border border-white/5">
                  <p className="font-semibold">{report.title}</p>
                  <p className="text-sm text-gray-400">{report.description}</p>
                  <a
                    href={report.url}
                    download
                    className="mt-3 inline-flex items-center gap-2 text-red-300 hover:text-red-200"
                  >
                    <Download size={16} /> Télécharger le PDF
                  </a>
                </div>
              ))}
            </div>
          </article>
        </section>

        {/* Messages & notifications */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <article className="bg-gray-900/70 border border-white/5 rounded-3xl p-6 flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <MessageCircle className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Messages</p>
                <h2 className="text-xl font-semibold">Échanger avec le kiné</h2>
              </div>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto max-h-80 pr-2">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`rounded-2xl px-4 py-3 text-sm max-w-[85%] ${
                    message.from === 'patient'
                      ? 'bg-red-600/80 ml-auto text-white'
                      : 'bg-black/40 border border-white/5 text-gray-100'
                  }`}
                >
                  <p>{message.content}</p>
                  <p className="text-xs text-gray-300 mt-1 text-right">{message.time}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="flex-1 rounded-2xl bg-black/40 border border-white/10 px-4 py-3 focus:outline-none focus:border-red-500"
                placeholder="Écrire un message"
              />
              <button
                onClick={handleSendMessage}
                className="bg-red-600 rounded-2xl p-3 hover:bg-red-500 transition"
                type="button"
              >
                <Send size={18} />
              </button>
            </div>
          </article>

          <article className="bg-gray-900/70 border border-white/5 rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <BellRing className="text-red-300" />
              <div>
                <p className="text-sm text-gray-400 uppercase tracking-widest">Notifications</p>
                <h2 className="text-xl font-semibold">Rappels quotidiens</h2>
              </div>
            </div>
            <div className="space-y-3">
              {notifications.map((notif) => (
                <div key={notif.id} className="bg-black/30 border border-white/5 rounded-2xl p-4 flex gap-3">
                  <div className="p-2 rounded-xl bg-red-600/20 text-red-200">
                    {notif.type === 'rdv' && <CalendarClock size={18} />}
                    {notif.type === 'document' && <FileText size={18} />}
                    {notif.type === 'message' && <MessageCircle size={18} />}
                  </div>
                  <div>
                    <p className="font-semibold">{notif.title}</p>
                    <p className="text-sm text-gray-400">{notif.detail}</p>
                    <p className="text-xs text-gray-500 mt-1">{notif.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </section>

        {/* Appointments */}
        <section className="bg-gray-900/70 border border-white/5 rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <CalendarDays className="text-red-300" />
            <div>
              <p className="text-sm text-gray-400 uppercase tracking-widest">Agenda</p>
              <h2 className="text-xl font-semibold">Rendez-vous par jour</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {appointmentDays.map((day) => (
              <div key={day.date} className="bg-black/30 border border-white/5 rounded-2xl p-4 space-y-3">
                <div>
                  <p className="text-xs uppercase tracking-widest text-red-300">{day.dayLabel}</p>
                  <p className="font-semibold">{day.date}</p>
                </div>
                <div className="space-y-3">
                  {day.slots.map((slot) => (
                    <div key={`${day.date}-${slot.time}`} className="bg-gray-900/40 rounded-2xl p-3 text-sm space-y-1">
                      <p className="font-semibold">{slot.time}</p>
                      <p className="text-gray-300">{slot.practitioner}</p>
                      <p className="text-gray-400">{slot.focus}</p>
                      <p className="text-xs text-gray-500">{slot.location}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-black/40 border border-dashed border-white/10 rounded-3xl p-6 text-sm flex items-center gap-3 text-gray-300">
          <AlertCircle className="text-red-300" />
          <p>
            Toutes les données affichées sont synchronisées avec votre dernière visite. Pour toute anomalie, merci de contacter directement votre kinésithérapeute.
          </p>
        </section>
      </div>
    </div>
  );
}
