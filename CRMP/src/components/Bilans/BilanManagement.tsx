import React, { useEffect, useMemo, useState } from 'react';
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

interface PatientOption {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
}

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

interface SessionBilanRecord {
  id: string;
  patientId: string;
  patientName: string;
  date: string;
  time: string;
  note: string;
  createdAt: string;
  kineId?: string;
  kineName?: string;
}

interface ProtocolItem {
  id: string;
  title: string;
  details: string;
}

interface ReportFormState {
  patientId: string;
  reportDate: string;
  doctorName: string;
  sessionsCount: string;
  conclusion: string;
}

interface ReportRecord {
  id: string;
  patientId: string;
  patientName: string;
  reportDate: string;
  doctorName: string;
  sessionsCount: string;
  conclusion: string;
  createdAt: string;
  protocols: Array<Pick<ProtocolItem, 'title' | 'details'>>;
  kineId?: string;
  kineName?: string;
}

interface ReportPayloadBase {
  patientId: string;
  patientName: string;
  reportDate: string;
  doctorName: string;
  sessionsCount: string;
  conclusion: string;
  protocols: Array<Pick<ProtocolItem, 'title' | 'details'>>;
}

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

const PDF_PAGE_WIDTH = 612;
const PDF_PAGE_HEIGHT = 792;
const TABLE_LEFT = 60;
const TABLE_RIGHT = PDF_PAGE_WIDTH - 60;
const TABLE_MIDDLE = TABLE_LEFT + 220;
const LINE_HEIGHT = 14;
const CELL_PADDING = 10;

const addTextCommand = (
  commands: string[],
  text: string,
  x: number,
  y: number,
  size = 12,
  align: 'left' | 'center' | 'right' = 'left'
) => {
  const sanitized = escapePdfText(text);
  const estimatedWidth = (text.length || 1) * (size * 0.32);
  let anchorX = x;
  if (align === 'center') {
    anchorX = x - estimatedWidth / 2;
  } else if (align === 'right') {
    anchorX = x - estimatedWidth;
  }
  commands.push(`BT /F1 ${size} Tf ${anchorX.toFixed(2)} ${y.toFixed(2)} Td (${sanitized}) Tj ET`);
};

const drawLine = (commands: string[], x1: number, y1: number, x2: number, y2: number) => {
  commands.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
};

const chunkValueForColumn = (value: string, maxChars: number) => {
  const safeValue = value?.trim() ? value.trim() : 'Non renseigné';
  const lines = safeValue
    .split('\n')
    .flatMap((segment) => wrapText(segment, maxChars))
    .filter((line) => line.length > 0);
  return lines.length ? lines : ['Non renseigné'];
};

const buildPdfDocument = (report: ReportRecord) => {
  const diagnosis = report.protocols[0]?.title || report.protocols[0]?.details || report.conclusion || 'Non renseigné';
  const protocolBlock = report.protocols.length
    ? report.protocols
        .map((protocol, index) => `${index + 1}. ${protocol.title}${protocol.details ? ` : ${protocol.details}` : ''}`)
        .join('\n')
    : 'Non renseigné';

  const rows = [
    { label: 'Nom et Prénom du patient', value: report.patientName || 'Non renseigné' },
    { label: 'Médecin traitant', value: report.doctorName || 'Non renseigné' },
    { label: 'Kiné traitant', value: report.kineName || 'Non renseigné' },
    { label: 'Diagnostic', value: diagnosis },
    { label: 'Nombre de séances demandées', value: report.sessionsCount || '—' },
    { label: 'Protocole suivi', value: protocolBlock },
    { label: 'Conclusion', value: report.conclusion || 'Non renseignée' }
  ];

  const commands: string[] = ['0.7 w'];
  const headerY = PDF_PAGE_HEIGHT - 70;
  addTextCommand(commands, 'SPORT PHYSIO BDADER', PDF_PAGE_WIDTH / 2, headerY, 18, 'center');
  addTextCommand(commands, 'BILAN / RAPPORT DE KINÉSITHÉRAPIE', PDF_PAGE_WIDTH / 2, headerY - 22, 12, 'center');
  drawLine(commands, TABLE_LEFT, headerY - 30, TABLE_RIGHT, headerY - 30);
  addTextCommand(commands, `Date du rapport : ${formatDate(report.reportDate)}`, TABLE_RIGHT, headerY - 48, 10, 'right');

  const tableTop = headerY - 70;
  let rowTop = tableTop;
  drawLine(commands, TABLE_LEFT, tableTop, TABLE_RIGHT, tableTop);

  rows.forEach((row) => {
    const leftLines = chunkValueForColumn(row.label, 34);
    const rightLines = chunkValueForColumn(row.value, row.label === 'Conclusion' ? 70 : 52);
    const lineCount = Math.max(leftLines.length, rightLines.length);
    const rowHeight = lineCount * LINE_HEIGHT + CELL_PADDING * 2;
    const rowBottom = rowTop - rowHeight;

    let leftY = rowTop - CELL_PADDING - 4;
    leftLines.forEach((line) => {
      addTextCommand(commands, line.toUpperCase(), TABLE_LEFT + 12, leftY, 9);
      leftY -= LINE_HEIGHT;
    });

    let rightY = rowTop - CELL_PADDING - 4;
    rightLines.forEach((line) => {
      addTextCommand(commands, line, TABLE_MIDDLE + 12, rightY, 11);
      rightY -= LINE_HEIGHT;
    });

    drawLine(commands, TABLE_LEFT, rowBottom, TABLE_RIGHT, rowBottom);
    rowTop = rowBottom;
  });

  drawLine(commands, TABLE_LEFT, tableTop, TABLE_LEFT, rowTop);
  drawLine(commands, TABLE_RIGHT, tableTop, TABLE_RIGHT, rowTop);
  drawLine(commands, TABLE_MIDDLE, tableTop, TABLE_MIDDLE, rowTop);

  const signatureLineY = Math.max(rowTop - 80, 140);
  const signatureNameY = signatureLineY + 18;
  const signatureLabelY = signatureLineY - 14;
  const signatureWidth = 150;

  const signatureSlots = [
    { label: 'Kiné traitant', name: report.kineName || 'Kiné traitant', x: TABLE_LEFT },
    { label: 'Mᵉ Lahcen BENSALEH', name: 'Mᵉ Lahcen BENSALEH', x: TABLE_LEFT + 200 },
    { label: 'Mᵉ Yassir BAKHALEK', name: 'Mᵉ Yassir BAKHALEK', x: TABLE_LEFT + 380 }
  ];

  signatureSlots.forEach((slot) => {
    const centerX = slot.x + signatureWidth / 2;
    drawLine(commands, slot.x, signatureLineY, slot.x + signatureWidth, signatureLineY);
    addTextCommand(commands, slot.name, centerX, signatureNameY, 11, 'center');
    addTextCommand(commands, slot.label, centerX, signatureLabelY, 9, 'center');
  });

  addTextCommand(
    commands,
    'Document généré automatiquement par SPORT PHYSIO BDADER',
    TABLE_LEFT,
    signatureLabelY - 30,
    8
  );

  const content = commands.join('\n');
  const pdf = assemblePdf(content);
  return new Blob([pdf], { type: 'application/pdf' });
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
  addObject(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_WIDTH} ${PDF_PAGE_HEIGHT}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n`);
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
  const { user, apiClient } = useAuth();
  const userIdentifier = user?.id || user?.email || '';
  const userObjectId = user?.id || '';
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loadingBilans, setLoadingBilans] = useState(false);
  const [sessionForm, setSessionForm] = useState<SessionBilanForm>({
    patientId: '',
    date: '',
    time: '',
    note: ''
  });
  const [sessionHistory, setSessionHistory] = useState<SessionBilanRecord[]>([]);
  const [savingSession, setSavingSession] = useState(false);

  const [protocols, setProtocols] = useState<ProtocolItem[]>([
    { id: generateId(), title: 'Phase initiale', details: '' }
  ]);

  const [reportForm, setReportForm] = useState<ReportFormState>({
    patientId: '',
    reportDate: '',
    doctorName: '',
    sessionsCount: '6',
    conclusion: ''
  });
  const [reportHistory, setReportHistory] = useState<ReportRecord[]>([]);
  const [savingReport, setSavingReport] = useState(false);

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

  const mapPatientFromApi = (patient: any): PatientOption => ({
    id: patient?._id || patient?.id || '',
    firstName: patient?.firstName || 'Patient',
    lastName: patient?.lastName || '',
    email: patient?.email || '',
  });

  const mapSessionRecord = (record: any): SessionBilanRecord => ({
    id: record?.id || record?._id || generateId(),
    patientId: record?.patientId || record?.patient?._id || record?.patient || '',
    patientName:
      record?.patientName ||
      (record?.patient ? `${record.patient.firstName || ''} ${record.patient.lastName || ''}`.trim() : 'Patient'),
    date: record?.date || '',
    time: record?.time || '',
    note: record?.note || '',
    createdAt: record?.createdAt || new Date().toISOString(),
    kineId: record?.kineId || record?.kine?._id || record?.kine,
    kineName:
      record?.kineName ||
      (record?.kine ? `${record.kine.firstName || ''} ${record.kine.lastName || ''}`.trim() : undefined),
  });

  const mapReportRecord = (record: any): ReportRecord => ({
    id: record?.id || record?._id || generateId(),
    patientId: record?.patientId || record?.patient?._id || record?.patient || '',
    patientName:
      record?.patientName ||
      (record?.patient ? `${record.patient.firstName || ''} ${record.patient.lastName || ''}`.trim() : 'Patient'),
    reportDate: record?.reportDate || '',
    doctorName: record?.doctorName || '',
    sessionsCount: String(record?.sessionsCount ?? ''),
    conclusion: record?.conclusion || '',
    createdAt: record?.createdAt || new Date().toISOString(),
    protocols: Array.isArray(record?.protocols)
      ? record.protocols.map((protocol: any) => ({
          title: protocol?.title || '',
          details: protocol?.details || '',
        }))
      : [],
    kineId: record?.kineId || record?.kine?._id || record?.kine,
    kineName:
      record?.kineName ||
      (record?.kine ? `${record.kine.firstName || ''} ${record.kine.lastName || ''}`.trim() : undefined),
  });

  useEffect(() => {
    let isMounted = true;
    const fetchPatients = async () => {
      try {
        setLoadingPatients(true);
        const endpoint = context === 'admin' ? '/users/role/patient' : '/users/my-patients';
        const response = await apiClient.get(endpoint);
        const payload = Array.isArray(response.data?.data ?? response.data)
          ? response.data?.data ?? response.data
          : [];
        if (!isMounted) return;
        setPatients(payload.map(mapPatientFromApi));
      } catch (error: any) {
        if (!isMounted) return;
        const message = error.response?.data?.message || 'Impossible de charger les patients.';
        toast.error(message);
      } finally {
        if (isMounted) {
          setLoadingPatients(false);
        }
      }
    };

    fetchPatients();

    return () => {
      isMounted = false;
    };
  }, [apiClient, context]);

  useEffect(() => {
    let active = true;
    const fetchBilans = async () => {
      try {
        setLoadingBilans(true);
        const [sessionsResponse, reportsResponse] = await Promise.all([
          apiClient.get('/bilans/sessions'),
          apiClient.get('/bilans/reports'),
        ]);
        if (!active) return;
        const sessionsPayload = sessionsResponse.data?.data ?? sessionsResponse.data ?? [];
        const reportsPayload = reportsResponse.data?.data ?? reportsResponse.data ?? [];
        setSessionHistory(sessionsPayload.map(mapSessionRecord));
        setReportHistory(reportsPayload.map(mapReportRecord));
      } catch (error: any) {
        if (!active) return;
        const message = error.response?.data?.message || 'Impossible de charger les bilans.';
        toast.error(message);
      } finally {
        if (active) {
          setLoadingBilans(false);
        }
      }
    };

    fetchBilans();

    return () => {
      active = false;
    };
  }, [apiClient, context]);

  const handleSessionSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionForm.patientId || !sessionForm.date || !sessionForm.time || !sessionForm.note.trim()) {
      toast.error('Merci de renseigner l\'ensemble des champs du bilan séance.');
      return;
    }

    try {
      setSavingSession(true);
      const response = await apiClient.post('/bilans/sessions', {
        patientId: sessionForm.patientId,
        date: sessionForm.date,
        time: sessionForm.time,
        note: sessionForm.note.trim(),
      });
      const savedRecord = mapSessionRecord(response.data?.data ?? response.data);
      setSessionHistory((prev) => [savedRecord, ...prev]);
      setSessionForm({ patientId: '', date: '', time: '', note: '' });
      toast.success('Bilan de séance enregistré');
    } catch (error: any) {
      const message = error.response?.data?.message || 'Impossible d\'enregistrer le bilan de séance.';
      toast.error(message);
    } finally {
      setSavingSession(false);
    }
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
    setReportForm({ patientId: '', reportDate: '', doctorName: '', sessionsCount: '6', conclusion: '' });
    setProtocols([{ id: generateId(), title: 'Phase initiale', details: '' }]);
  };

  const buildReportPayload = (): ReportPayloadBase | null => {
    if (!reportForm.patientId) {
      toast.error('Merci de sélectionner un patient.');
      return null;
    }

    if (!reportForm.reportDate || !reportForm.conclusion.trim()) {
      toast.error('Date et conclusion sont obligatoires pour le bilan rapport.');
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
      patientId: reportForm.patientId,
      patientName: patientNameMap.get(reportForm.patientId) || 'Patient',
      reportDate: reportForm.reportDate,
      doctorName: reportForm.doctorName.trim(),
      sessionsCount: sessionsCount.toString(),
      conclusion: reportForm.conclusion.trim(),
      protocols: cleanedProtocols,
    };
  };

  const handleReportSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildReportPayload();
    if (!payload) return;

    try {
      setSavingReport(true);
      const response = await apiClient.post('/bilans/reports', {
        patientId: payload.patientId,
        reportDate: payload.reportDate,
        doctorName: payload.doctorName || undefined,
        sessionsCount: Number(payload.sessionsCount),
        conclusion: payload.conclusion,
        protocols: payload.protocols,
      });
      const savedRecord = mapReportRecord(response.data?.data ?? response.data);
      setReportHistory((prev) => [savedRecord, ...prev]);
      toast.success('Bilan rapport enregistré');
      resetReportForm();
    } catch (error: any) {
      const message = error.response?.data?.message || 'Impossible d\'enregistrer le rapport.';
      toast.error(message);
    } finally {
      setSavingReport(false);
    }
  };

  const handleGeneratePdf = () => {
    const payload = buildReportPayload();
    if (!payload) return;
    const pdfRecord: ReportRecord = {
      id: generateId(),
      patientId: payload.patientId,
      patientName: payload.patientName,
      reportDate: payload.reportDate,
      doctorName: payload.doctorName,
      sessionsCount: payload.sessionsCount,
      conclusion: payload.conclusion,
      createdAt: new Date().toISOString(),
      protocols: payload.protocols,
      kineId: userIdentifier || 'admin',
      kineName: user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : undefined,
    };
    const blob = buildPdfDocument(pdfRecord);
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = payload.patientName.toLowerCase().replace(/[^a-z0-9]+/gi, '-');
    link.href = url;
    link.download = `bilan-rapport-${safeName || 'patient'}.pdf`;
    link.click();
    window.URL.revokeObjectURL(url);
    toast.success('PDF généré');
  };

  const patientNameMap = useMemo(() => {
    const map = new Map<string, string>();
    patients.forEach((patient) => {
      const display = `${patient.firstName} ${patient.lastName}`.trim();
      map.set(patient.id, display || patient?.email || 'Patient');
    });
    return map;
  }, [patients]);

  const accessiblePatients = useMemo(() => patients, [patients]);

  const visibleSessions = useMemo(() => {
    if (context === 'admin') return sessionHistory;
    if (!userObjectId) return [];
    return sessionHistory.filter((record) => record.kineId === userObjectId || record.kineId === userIdentifier);
  }, [context, sessionHistory, userIdentifier, userObjectId]);

  const visibleReports = useMemo(() => {
    if (context === 'admin') return reportHistory;
    if (!userObjectId) return [];
    return reportHistory.filter((record) => record.kineId === userObjectId || record.kineId === userIdentifier);
  }, [context, reportHistory, userIdentifier, userObjectId]);

  const patientOptionsEmpty = context === 'kine' && !loadingPatients && accessiblePatients.length === 0;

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
                  disabled={patientOptionsEmpty || loadingPatients}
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
              className="w-full bg-primary-500 text-white py-2.5 rounded-lg font-semibold hover:bg-primary-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              disabled={savingSession}
            >
              {savingSession ? 'Enregistrement...' : 'Enregistrer la note de séance'}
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
                    <p className="font-semibold text-secondary-900">{record.patientName || patientNameMap.get(record.patientId) || 'Patient'}</p>
                    <span className="text-xs text-secondary-500">{formatDate(record.date)} • {formatTime(record.time)}</span>
                  </div>
                  <p className="text-sm text-secondary-600 mt-1">{record.note}</p>
                  <p className="text-xs text-secondary-400 mt-2">Rédigé par {record.kineName || 'Kinésithérapeute'}</p>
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
              <div className="mt-1 relative">
                <Users className="w-4 h-4 absolute left-3 top-3 text-secondary-400" />
                <select
                  className="w-full border border-gray-200 rounded-lg pl-10 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
                  value={reportForm.patientId}
                  onChange={(event) => setReportForm((prev) => ({ ...prev, patientId: event.target.value }))}
                  disabled={patientOptionsEmpty || loadingPatients}
                >
                  <option value="">Sélectionner un patient</option>
                  {accessiblePatients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.firstName} {patient.lastName}
                    </option>
                  ))}
                </select>
                {patientOptionsEmpty && (
                  <p className="text-xs text-secondary-500 mt-1">Aucun patient n'est assigné pour le moment.</p>
                )}
              </div>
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
                className="flex-1 bg-secondary-900 text-white py-2.5 rounded-lg font-semibold hover:bg-secondary-800 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                disabled={savingReport}
              >
                {savingReport ? 'Enregistrement...' : 'Enregistrer le rapport'}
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
