import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle,
  Clock,
  Download,
  FileText,
  Plus,
  Trash2,
  Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

const patients = [
  { id: 'p1', firstName: 'Marie', lastName: 'Dubois', kineIdentifiers: ['ahmed@kinecare.com', 'kine-1'] },
  { id: 'p2', firstName: 'Pierre', lastName: 'Martin', kineIdentifiers: ['ahmed@kinecare.com', 'kine-1'] },
  { id: 'p3', firstName: 'Sophie', lastName: 'Laurent', kineIdentifiers: ['kine-2', 'sara@kinecare.com'] },
  { id: 'p4', firstName: 'Paul', lastName: 'Leroy', kineIdentifiers: ['kine-2', 'sara@kinecare.com'] },
  { id: 'p5', firstName: 'Mounia', lastName: 'El Idrissi', kineIdentifiers: ['kine-1', 'ahmed@kinecare.com'] }
];

const fullName = (patientId: string) => {
  const patient = patients.find((p) => p.id === patientId);
  if (!patient) return 'Patient inconnu';
  return `${patient.firstName} ${patient.lastName}`;
};

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 10);
};

interface SessionBilanForm {
  patientId: string;
  date: string;
  time: string;
  note: string;
}

interface SessionBilanRecord extends SessionBilanForm {
  id: string;
  createdAt: string;
  author: string;
  kineId?: string;
}

interface ProtocolItem {
  id: string;
  title: string;
  details: string;
}

interface ReportFormState {
  patientName: string;
  reportDate: string;
  doctorName: string;
  sessionsCount: string;
  conclusion: string;
}

interface ReportRecord extends ReportFormState {
  id: string;
  createdAt: string;
  protocols: Array<Pick<ProtocolItem, 'title' | 'details'>>;
  kineId?: string;
}

const initialSessionHistory: SessionBilanRecord[] = [
  {
    id: 'session-1',
    patientId: 'p1',
    date: '2024-09-12',
    time: '09:00',
    note: 'Amplitude articulaire améliorée, douleur réduite de 30%.',
    createdAt: '2024-09-12T10:15:00',
    author: 'Ahmed Benali',
    kineId: 'ahmed@kinecare.com'
  },
  {
    id: 'session-2',
    patientId: 'p3',
    date: '2024-09-13',
    time: '14:00',
    note: 'Bonne tolérance au renforcement, protocole maintenu.',
    createdAt: '2024-09-13T14:55:00',
    author: 'Sara Alami',
    kineId: 'sara@kinecare.com'
  }
];

const initialReportHistory: ReportRecord[] = [
  {
    id: 'report-1',
    patientName: 'Marie Dubois',
    reportDate: '2024-09-10',
    doctorName: 'Dr. Lefevre',
    sessionsCount: '12',
    conclusion: 'Objectifs atteints à 80%, poursuite en auto-rééducation recommandée.',
    createdAt: '2024-09-11T08:30:00',
    kineId: 'ahmed@kinecare.com',
    protocols: [
      { title: 'Phase 1 - Mobilisation douce', details: '3 séances/semaine sur 2 semaines' },
      { title: 'Phase 2 - Renforcement progressif', details: 'Ajout d\'élastiques, travail proprioceptif' }
    ]
  }
];

const formatDate = (value: string) => {
  if (!value) return 'Date non définie';
  return new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
};

const formatTime = (value: string) => (value ? value.slice(0, 5) : '—');

const escapePdfText = (value: string) =>
  value
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\r?\n/g, ' ');

const wrapText = (text: string, maxLength = 80) => {
  if (!text) return [] as string[];
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  words.forEach((word) => {
    if ((current + ` ${word}`).trim().length > maxLength) {
      lines.push(current.trim());
      current = word;
    } else {
      current = `${current} ${word}`.trim();
    }
  });

  if (current) {
    lines.push(current.trim());
  }

  return lines;
};

const buildPdfDocument = (report: ReportRecord) => {
  const baseLines = [
    'Centre PhysioBader',
    'Bilan rapport kinésithérapie',
    '-----------------------',
    `Patient : ${report.patientName}`,
    `Date : ${formatDate(report.reportDate)}`,
    `Médecin traitant : ${report.doctorName || 'Non renseigné'}`,
    `Nombre de séances : ${report.sessionsCount}`,
    ' ',
    'Protocoles de suivi :'
  ];

  const protocolLines = report.protocols.flatMap((protocol, index) => [
    `${index + 1}. ${protocol.title}`,
    ...wrapText(protocol.details, 90),
    ' '
  ]);

  const conclusionLines = ['Conclusion :', ...wrapText(report.conclusion, 95)];

  const lines = [...baseLines, ...protocolLines, ...conclusionLines];

  const content = createPdfContentStream(lines);
  const pdf = assemblePdf(content);
  return new Blob([pdf], { type: 'application/pdf' });
};

const createPdfContentStream = (lines: string[]) => {
  const commands = ['BT', '/F1 12 Tf', '72 750 Td'];
  lines.forEach((line, index) => {
    if (index === 0) {
      commands.push(`(${escapePdfText(line)}) Tj`);
      return;
    }
    commands.push('0 -18 Td');
    commands.push(`(${escapePdfText(line)}) Tj`);
  });
  commands.push('ET');
  return commands.join('\n');
};

const assemblePdf = (contentStream: string) => {
  const encoder = new TextEncoder();
  const contentLength = encoder.encode(contentStream).length;
  let pdf = '%PDF-1.3\n';
  const offsets: number[] = [];

  const addObject = (objectBody: string) => {
    offsets.push(pdf.length);
    pdf += objectBody;
  };

  addObject('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  addObject('2 0 obj\n<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj\n');
  addObject('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n');
  addObject(`4 0 obj\n<< /Length ${contentLength} >>\nstream\n${contentStream}\nendstream\nendobj\n`);
  addObject('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');

  const startXref = pdf.length;
  pdf += `xref\n0 ${offsets.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  offsets.forEach((offset) => {
    pdf += `${offset.toString().padStart(10, '0')} 00000 n \n`;
  });
  pdf += 'trailer\n';
  pdf += `<< /Size ${offsets.length + 1} /Root 1 0 R >>\n`;
  pdf += 'startxref\n';
  pdf += `${startXref}\n`;
  pdf += '%%EOF';

  return pdf;
};

export const BilanManagement: React.FC<{ context: 'admin' | 'kine' }> = ({ context }) => {
  const { user } = useAuth();
  const userIdentifier = user?.id || user?.email || '';
  const [sessionForm, setSessionForm] = useState<SessionBilanForm>({
    patientId: '',
    date: '',
    time: '',
    note: ''
  });
  const [sessionHistory, setSessionHistory] = useState<SessionBilanRecord[]>(initialSessionHistory);

  const [protocols, setProtocols] = useState<ProtocolItem[]>([
    { id: generateId(), title: 'Phase initiale', details: '' }
  ]);

  const [reportForm, setReportForm] = useState<ReportFormState>({
    patientName: '',
    reportDate: '',
    doctorName: '',
    sessionsCount: '6',
    conclusion: ''
  });
  const [reportHistory, setReportHistory] = useState<ReportRecord[]>(initialReportHistory);

  const heroCopy = useMemo(() => {
    if (context === 'admin') {
      return {
        title: 'Module Bilans',
        subtitle: 'Centralisez les comptes rendus des séances et les rapports officiels.',
        badge: 'Espace Administrateur'
      };
    }
    return {
      title: 'Mes Bilans Patients',
      subtitle: 'Rédigez les notes de séance et générez les rapports à partager.',
      badge: 'Espace Kinésithérapeute'
    };
  }, [context]);

  const handleSessionSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionForm.patientId || !sessionForm.date || !sessionForm.time || !sessionForm.note.trim()) {
      toast.error('Merci de renseigner l\'ensemble des champs du bilan séance.');
      return;
    }

    const newRecord: SessionBilanRecord = {
      ...sessionForm,
      id: generateId(),
      createdAt: new Date().toISOString(),
      author: context === 'admin' ? 'Administrateur' : user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Mon profil Kiné',
      kineId: userIdentifier || 'admin'
    };

    setSessionHistory((prev) => [newRecord, ...prev]);
    setSessionForm({ patientId: '', date: '', time: '', note: '' });
    toast.success('Bilan de séance enregistré');
  };

  const handleProtocolChange = (id: string, field: keyof ProtocolItem, value: string) => {
    setProtocols((prev) => prev.map((protocol) => (protocol.id === id ? { ...protocol, [field]: value } : protocol)));
  };

  const addProtocol = () => {
    setProtocols((prev) => [...prev, { id: generateId(), title: 'Nouveau protocole', details: '' }]);
  };

  const removeProtocol = (id: string) => {
    setProtocols((prev) => (prev.length === 1 ? prev : prev.filter((protocol) => protocol.id !== id)));
  };

  const resetReportForm = () => {
    setReportForm({ patientName: '', reportDate: '', doctorName: '', sessionsCount: '6', conclusion: '' });
    setProtocols([{ id: generateId(), title: 'Phase initiale', details: '' }]);
  };

  const buildReportPayload = (): ReportRecord | null => {
    if (!reportForm.patientName.trim() || !reportForm.reportDate || !reportForm.conclusion.trim()) {
      toast.error('Patient, date et conclusion sont obligatoires pour le bilan rapport.');
      return null;
    }

    const sessionsCount = Number(reportForm.sessionsCount);
    if (!sessionsCount || sessionsCount <= 0) {
      toast.error('Le nombre de séances doit être supérieur à 0.');
      return null;
    }

    const cleanedProtocols = protocols
      .map((protocol) => ({
        title: protocol.title.trim(),
        details: protocol.details.trim()
      }))
      .filter((protocol) => protocol.title || protocol.details);

    if (!cleanedProtocols.length) {
      toast.error('Ajoutez au moins un protocole de suivi.');
      return null;
    }

    return {
      ...reportForm,
      sessionsCount: sessionsCount.toString(),
      id: generateId(),
      createdAt: new Date().toISOString(),
      protocols: cleanedProtocols,
      kineId: userIdentifier || 'admin'
    };
  };

  const handleReportSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildReportPayload();
    if (!payload) return;

    setReportHistory((prev) => [payload, ...prev]);
    toast.success('Bilan rapport enregistré');
    resetReportForm();
  };

  const handleGeneratePdf = () => {
    const payload = buildReportPayload();
    if (!payload) return;
    const blob = buildPdfDocument(payload);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = payload.patientName.toLowerCase().replace(/[^a-z0-9]+/gi, '-');
    link.href = url;
    link.download = `bilan-rapport-${safeName || 'patient'}.pdf`;
    link.click();
    window.URL.revokeObjectURL(url);
    toast.success('PDF généré');
  };

  const accessiblePatients = useMemo(() => {
    if (context === 'admin') {
      return patients;
    }
    if (!userIdentifier) {
      return [];
    }
    return patients.filter((patient) => patient.kineIdentifiers?.includes(userIdentifier));
  }, [context, userIdentifier]);

  const visibleSessions = useMemo(() => {
    if (context === 'admin') return sessionHistory;
    if (!userIdentifier) return [];
    return sessionHistory.filter((record) => record.kineId === userIdentifier);
  }, [context, sessionHistory, userIdentifier]);

  const visibleReports = useMemo(() => {
    if (context === 'admin') return reportHistory;
    if (!userIdentifier) return [];
    return reportHistory.filter((record) => record.kineId === userIdentifier);
  }, [context, reportHistory, userIdentifier]);

  const patientOptionsEmpty = context === 'kine' && accessiblePatients.length === 0;

  return (
    <div className="space-y-8">
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary-500">{heroCopy.badge}</p>
            <h1 className="text-2xl font-bold text-secondary-900 mt-2">{heroCopy.title}</h1>
            <p className="text-secondary-600 mt-1">{heroCopy.subtitle}</p>
          </div>
          <div className="flex items-center space-x-4 text-sm text-secondary-500">
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4" />
              <span>{new Date().toLocaleDateString('fr-FR')}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4" />
              <span>{new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center space-x-2 text-xs font-semibold text-green-600 uppercase tracking-widest">
                <CheckCircle className="w-4 h-4" />
                <span>Bilan par séance</span>
              </div>
              <h2 className="text-xl font-semibold text-secondary-900 mt-2">Suivi immédiat post-séance</h2>
              <p className="text-secondary-600 text-sm">Sélectionnez la séance concernée et notez vos observations.</p>
            </div>
          </div>

          <form onSubmit={handleSessionSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-secondary-700">Patient</label>
              <div className="mt-1 relative">
                <Users className="w-4 h-4 absolute left-3 top-3 text-secondary-400" />
                <select
                  className="w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={sessionForm.patientId}
                  onChange={(event) => setSessionForm((prev) => ({ ...prev, patientId: event.target.value }))}
                  disabled={patientOptionsEmpty}
                >
                  <option value="">Sélectionner un patient</option>
                  {accessiblePatients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.firstName} {patient.lastName}
                    </option>
                  ))}
                </select>
                {patientOptionsEmpty && (
                  <p className="text-xs text-secondary-500 mt-1">Vous n'avez pas encore de patients assignés.</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Date de la séance</label>
                <input
                  type="date"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={sessionForm.date}
                  onChange={(event) => setSessionForm((prev) => ({ ...prev, date: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Heure</label>
                <input
                  type="time"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={sessionForm.time}
                  onChange={(event) => setSessionForm((prev) => ({ ...prev, time: event.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-secondary-700">Note de bilan</label>
              <textarea
                rows={4}
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                placeholder="Observations, consignes, évolution..."
                value={sessionForm.note}
                onChange={(event) => setSessionForm((prev) => ({ ...prev, note: event.target.value }))}
              />
            </div>

            <button
              type="submit"
              className="w-full bg-primary-500 text-white py-2.5 rounded-lg font-semibold hover:bg-primary-600 transition-colors"
            >
              Enregistrer la note de séance
            </button>
          </form>

          <div className="mt-8">
            <h3 className="text-sm font-semibold text-secondary-700 uppercase tracking-wide mb-3">Bilans récents</h3>
            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {visibleSessions.length === 0 && (
                <p className="text-secondary-500 text-sm">Aucun bilan enregistré pour le moment.</p>
              )}
              {visibleSessions.map((record) => (
                <div key={record.id} className="p-3 border border-gray-100 rounded-xl hover:border-primary-100 transition-colors bg-gray-50">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-secondary-900">{fullName(record.patientId)}</p>
                    <span className="text-xs text-secondary-500">{formatDate(record.date)} • {formatTime(record.time)}</span>
                  </div>
                  <p className="text-sm text-secondary-600 mt-1">{record.note}</p>
                  <p className="text-xs text-secondary-400 mt-2">Rédigé par {record.author}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center space-x-2 text-xs font-semibold text-primary-600 uppercase tracking-widest">
                <FileText className="w-4 h-4" />
                <span>Bilan rapport</span>
              </div>
              <h2 className="text-xl font-semibold text-secondary-900 mt-2">Rapport complet à destination du médecin</h2>
              <p className="text-secondary-600 text-sm">Renseignez le protocole suivi, la conclusion et générez un PDF officiel.</p>
            </div>
          </div>

          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-secondary-700">Patient</label>
              <input
                type="text"
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                placeholder="Nom et prénom"
                value={reportForm.patientName}
                onChange={(event) => setReportForm((prev) => ({ ...prev, patientName: event.target.value }))}
                list="bilan-patient-list"
              />
              <datalist id="bilan-patient-list">
                {accessiblePatients.map((patient) => (
                  <option key={patient.id} value={`${patient.firstName} ${patient.lastName}`} />
                ))}
              </datalist>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium text-secondary-700">Date du rapport</label>
                <input
                  type="date"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={reportForm.reportDate}
                  onChange={(event) => setReportForm((prev) => ({ ...prev, reportDate: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Médecin traitant (optionnel)</label>
                <input
                  type="text"
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  placeholder="Nom du médecin"
                  value={reportForm.doctorName}
                  onChange={(event) => setReportForm((prev) => ({ ...prev, doctorName: event.target.value }))}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-secondary-700">Nombre de séances</label>
                <input
                  type="number"
                  min={1}
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={reportForm.sessionsCount}
                  onChange={(event) => setReportForm((prev) => ({ ...prev, sessionsCount: event.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-secondary-700">Protocoles de suivi</label>
                <button
                  type="button"
                  onClick={addProtocol}
                  className="inline-flex items-center text-sm font-medium text-primary-600 hover:text-primary-700"
                >
                  <Plus className="w-4 h-4 mr-1" /> Ajouter un protocole
                </button>
              </div>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {protocols.map((protocol) => (
                  <div key={protocol.id} className="border border-gray-100 rounded-xl p-4 bg-gray-50">
                    <div className="flex items-center justify-between mb-3">
                      <input
                        type="text"
                        className="flex-1 border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                        value={protocol.title}
                        onChange={(event) => handleProtocolChange(protocol.id, 'title', event.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => removeProtocol(protocol.id)}
                        className="ml-3 p-2 text-secondary-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                        title="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                      placeholder="Détails, fréquence, objectifs..."
                      value={protocol.details}
                      onChange={(event) => handleProtocolChange(protocol.id, 'details', event.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-secondary-700">Conclusion</label>
              <textarea
                rows={4}
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                placeholder="État actuel du patient, recommandations, suites à donner..."
                value={reportForm.conclusion}
                onChange={(event) => setReportForm((prev) => ({ ...prev, conclusion: event.target.value }))}
              />
            </div>

            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
              <button
                type="submit"
                className="flex-1 bg-secondary-900 text-white py-2.5 rounded-lg font-semibold hover:bg-secondary-800 transition-colors"
              >
                Enregistrer le rapport
              </button>
              <button
                type="button"
                onClick={handleGeneratePdf}
                className="flex-1 flex items-center justify-center border border-primary-200 text-primary-700 py-2.5 rounded-lg font-semibold hover:bg-primary-50 transition-colors"
              >
                <Download className="w-4 h-4 mr-2" /> Générer le PDF
              </button>
            </div>
          </form>

          <div className="mt-8">
            <h3 className="text-sm font-semibold text-secondary-700 uppercase tracking-wide mb-3">Rapports enregistrés</h3>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {visibleReports.length === 0 && (
                <p className="text-secondary-500 text-sm">Aucun rapport disponible.</p>
              )}
              {visibleReports.map((record) => (
                <div key={record.id} className="p-4 border border-gray-100 rounded-xl bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-secondary-900">{record.patientName}</p>
                      <p className="text-sm text-secondary-500">{record.sessionsCount} séances • {formatDate(record.reportDate)}</p>
                    </div>
                    <button
                      type="button"
                      className="inline-flex items-center text-sm text-primary-600 hover:text-primary-700"
                      onClick={() => {
                        const blob = buildPdfDocument(record);
                        const url = window.URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        const safeName = record.patientName.toLowerCase().replace(/[^a-z0-9]+/gi, '-');
                        link.href = url;
                        link.download = `bilan-rapport-${safeName || 'patient'}.pdf`;
                        link.click();
                        window.URL.revokeObjectURL(url);
                      }}
                    >
                      <Download className="w-4 h-4 mr-1" /> PDF
                    </button>
                  </div>
                  <p className="text-sm text-secondary-600 mt-2">{record.conclusion}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
