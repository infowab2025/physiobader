import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  DollarSign,
  Receipt,
  Calendar,
  User,
  Package,
  Percent,
  Check,
  X,
  Download,
  FileText,
  Trash2
} from 'lucide-react';
import { apiClient, ApiResponse } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { focusSearchTarget } from '../../utils/searchFocus';
import { SearchInput, SearchSuggestion } from '../Common/SearchInput';
import { Pagination, SortableTh } from '../Common/TableControls';
import { csvFilename, downloadCsv } from '../../utils/csv';
import { SortState, paginate, sortRows, toggleSort } from '../../utils/table';

type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';
const PAYMENT_STATUS_VALUES: PaymentStatus[] = ['pending', 'completed', 'failed', 'refunded'];

interface Payment {
  _id: string;
  appointment?: {
    _id: string;
    date: string;
    time: string;
    service: {
      name: string;
      price: number;
    };
    patient: {
      firstName: string;
      lastName: string;
    };
    kine: {
      firstName: string;
      lastName: string;
    };
    amount: number;
    discount: number;
    finalAmount: number;
  };
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  kine?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  amount: number;
  method: 'cash' | 'card' | 'transfer' | 'check';
  status: PaymentStatus;
  receiptNumber: string;
  transactionId?: string;
  notes?: string;
  createdAt: string;
}

interface Patient {
  _id: string;
  firstName: string;
  lastName: string;
}

interface Kine {
  _id: string;
  firstName: string;
  lastName: string;
}

interface Appointment {
  _id: string;
  date: string;
  time: string;
  service: {
    name: string;
  };
  patient: string;
  kine: string;
  amount: number;
  discount: number;
  finalAmount: number;
}

interface PaymentFormData {
  appointmentId?: string;
  patientId: string;
  kineId?: string;
  amount: number;
  method: 'cash' | 'card' | 'transfer' | 'check';
  status: PaymentStatus;
  transactionId?: string;
  notes?: string;
  discount?: number;
}

type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'cancelled';

interface InvoiceItemForm {
  description: string;
  quantity: number;
  unitPrice: number;
}

interface Invoice {
  _id: string;
  invoiceNumber: string;
  patient: Patient;
  kine?: Kine;
  appointment?: Appointment;
  paymentMethod: 'cash' | 'card' | 'transfer' | 'check';
  status: InvoiceStatus;
  dueDate?: string;
  notes?: string;
  items: InvoiceItemForm[];
  subtotal: number;
  discount: number;
  total: number;
  createdAt: string;
  payment?: Payment;
}

interface InvoiceForm {
  patientId: string;
  kineId?: string;
  appointmentId?: string;
  paymentMethod: 'cash' | 'card' | 'transfer' | 'check';
  dueDate: string;
  discount: number;
  notes?: string;
  items: InvoiceItemForm[];
}

export const PaymentSystem: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [kines, setKines] = useState<Kine[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [patientSearch, setPatientSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [paymentForm, setPaymentForm] = useState<PaymentFormData>({
    patientId: '',
    amount: 0,
    method: 'cash',
    status: 'completed',
    transactionId: '',
    notes: '',
    discount: 0
  });
  const [invoiceForm, setInvoiceForm] = useState<InvoiceForm>({
    patientId: '',
    kineId: undefined,
    appointmentId: undefined,
    paymentMethod: 'cash',
    dueDate: new Date().toISOString().slice(0, 10),
    discount: 0,
    notes: '',
    items: [{ description: '', quantity: 1, unitPrice: 0 }]
  });

  const [filters, setFilters] = useState({
    status: '',
    method: '',
    startDate: '',
    endDate: ''
  });

  const [paymentsSort, setPaymentsSort] = useState<SortState | null>(null);
  const [invoicesSort, setInvoicesSort] = useState<SortState | null>(null);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [invoicesPage, setInvoicesPage] = useState(1);
  const PAGE_SIZE = 10;

  const getPaymentMethodLabel = (method: string) => {
    const labels = {
      cash: 'Espèces',
      card: 'Carte bancaire',
      transfer: 'Virement',
      check: 'Chèque'
    };
    return labels[method as keyof typeof labels] || method;
  };

  const getStatusLabel = (status: string) => {
    const labels = {
      pending: 'En attente',
      completed: 'Complété',
      failed: 'Échoué',
      refunded: 'Remboursé'
    };
    return labels[status as keyof typeof labels] || status;
  };

  const getStatusColor = (status: string) => {
    const colors = {
      pending: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      failed: 'bg-red-100 text-red-800',
      refunded: 'bg-gray-100 text-gray-800'
    };
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const getMethodColor = (method: string) => {
    const colors = {
      cash: 'bg-green-100 text-green-800',
      card: 'bg-blue-100 text-blue-800',
      transfer: 'bg-purple-100 text-purple-800',
      check: 'bg-orange-100 text-orange-800'
    };
    return colors[method as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const updateFilters = (patch: Partial<typeof filters>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setPaymentsPage(1);
    setInvoicesPage(1);
  };

  const handleInvoiceSort = (key: string) => {
    setInvoicesSort((current) => toggleSort(current, key));
    setInvoicesPage(1);
  };

  const handlePaymentSort = (key: string) => {
    setPaymentsSort((current) => toggleSort(current, key));
    setPaymentsPage(1);
  };

  const filteredPayments = useMemo(() => {
    const normalizedSearch = patientSearch.trim().toLowerCase();
    if (!normalizedSearch) return payments;

    return payments.filter((payment) => {
      const patientName = `${payment.patient.firstName} ${payment.patient.lastName}`.toLowerCase();
      return patientName.includes(normalizedSearch);
    });
  }, [payments, patientSearch]);

  const filteredInvoices = useMemo(() => {
    const normalizedSearch = invoiceSearch.trim().toLowerCase();
    if (!normalizedSearch) return invoices;
    return invoices.filter((invoice) => {
      const patientName = `${invoice.patient.firstName} ${invoice.patient.lastName}`.toLowerCase();
      return (
        invoice.invoiceNumber.toLowerCase().includes(normalizedSearch) ||
        patientName.includes(normalizedSearch)
      );
    });
  }, [invoices, invoiceSearch]);

  const sortedPayments = useMemo(
    () =>
      sortRows(filteredPayments, paymentsSort, {
        receipt: (payment) => payment.receiptNumber,
        date: (payment) => new Date(payment.createdAt),
        patient: (payment) => `${payment.patient.firstName} ${payment.patient.lastName}`,
        service: (payment) => payment.appointment?.service?.name || '',
        amount: (payment) => payment.amount,
        method: (payment) => payment.method,
        status: (payment) => payment.status
      }),
    [filteredPayments, paymentsSort]
  );

  const sortedInvoices = useMemo(
    () =>
      sortRows(filteredInvoices, invoicesSort, {
        invoice: (invoice) => invoice.invoiceNumber,
        date: (invoice) => new Date(invoice.createdAt),
        patient: (invoice) => `${invoice.patient.firstName} ${invoice.patient.lastName}`,
        amount: (invoice) => invoice.total,
        method: (invoice) => invoice.paymentMethod,
        dueDate: (invoice) => (invoice.dueDate ? new Date(invoice.dueDate) : null),
        status: (invoice) => invoice.status
      }),
    [filteredInvoices, invoicesSort]
  );

  const visiblePayments = useMemo(
    () => paginate(sortedPayments, paymentsPage, PAGE_SIZE),
    [sortedPayments, paymentsPage]
  );
  const visibleInvoices = useMemo(
    () => paginate(sortedInvoices, invoicesPage, PAGE_SIZE),
    [sortedInvoices, invoicesPage]
  );

  const paymentSuggestions = useMemo<SearchSuggestion[]>(() => {
    const term = patientSearch.trim().toLowerCase();
    if (!term) return [];
    const seen = new Set<string>();
    return filteredPayments
      .filter((payment) => {
        const name = `${payment.patient.firstName} ${payment.patient.lastName}`;
        if (!name.toLowerCase().includes(term)) return false;
        if (seen.has(payment.patient._id)) return false;
        seen.add(payment.patient._id);
        return true;
      })
      .slice(0, 8)
      .map((payment) => ({
        id: payment._id,
        label: `${payment.patient.firstName} ${payment.patient.lastName}`,
        description: payment.receiptNumber,
        meta: getStatusLabel(payment.status)
      }));
  }, [filteredPayments, patientSearch]);

  const invoiceSuggestions = useMemo<SearchSuggestion[]>(() => {
    const term = invoiceSearch.trim().toLowerCase();
    if (!term) return [];
    return filteredInvoices
      .filter((invoice) =>
        `${invoice.invoiceNumber} ${invoice.patient.firstName} ${invoice.patient.lastName}`
          .toLowerCase()
          .includes(term)
      )
      .slice(0, 8)
      .map((invoice) => ({
        id: invoice._id,
        label: invoice.invoiceNumber,
        description: `${invoice.patient.firstName} ${invoice.patient.lastName}`,
        meta: `${invoice.total.toFixed(2)}€`
      }));
  }, [filteredInvoices, invoiceSearch]);

  useEffect(() => {
    fetchPatients();
    fetchKines();
    fetchAppointments();
    fetchInvoices();
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [filters]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: '1', limit: '1000' });
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await apiClient.get(`payments?${params}`);
      setPayments(response.data.payments || []);
      setPaymentsPage(1);
    } catch (error) {
      toast.error('Erreur lors du chargement des paiements');
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async () => {
    try {
      const response = await apiClient.get('invoices');
      setInvoices(response.data?.invoices || []);
    } catch (error) {
      toast.error('Erreur lors du chargement des factures');
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await apiClient.get<ApiResponse<Patient[]>>('users/role/patient');
      setPatients(response.data.data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des patients:', error);
      toast.error('Erreur lors du chargement des patients');
    }
  };

  const fetchKines = async () => {
    try {
      const response = await apiClient.get<ApiResponse<Kine[]>>('users/role/kines');
      setKines(response.data.data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des kinés:', error);
      toast.error('Erreur lors du chargement des kinés');
    }
  };

  const fetchAppointments = async () => {
    try {
      const response = await apiClient.get<{ appointments?: Appointment[]; data?: Appointment[] }>('appointments', {
        params: { isPaid: false }
      });
      setAppointments(response.data.appointments || response.data.data || []);
    } catch (error) {
      console.error('Erreur lors du chargement des rendez-vous:', error);
      toast.error('Erreur lors du chargement des rendez-vous');
    }
  };

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const finalAmount = paymentForm.amount * (1 - (paymentForm.discount || 0) / 100);
      
      const payload: any = {
        amount: finalAmount,
        method: paymentForm.method,
        status: paymentForm.status,
        transactionId: paymentForm.transactionId,
        notes: paymentForm.notes,
      };

      if (paymentForm.patientId) {
        payload.patient = paymentForm.patientId;
      }
      if (paymentForm.kineId) {
        payload.kine = paymentForm.kineId;
      }
      if (paymentForm.appointmentId) {
        payload.appointment = paymentForm.appointmentId;
      }
      
      await apiClient.post('payments', payload);
      
      toast.success('Paiement enregistré avec succès');
      setShowPaymentModal(false);
      setPaymentForm({
        patientId: '',
        amount: 0,
        method: 'cash',
        status: 'completed',
        transactionId: '',
        notes: '',
        discount: 0
      });
      fetchPayments();
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de l\'enregistrement');
    }
  };

  const updatePaymentStatus = async (paymentId: string, status: PaymentStatus) => {
    try {
      await apiClient.put(`payments/${paymentId}`, { status });
      toast.success('Statut mis à jour');
      fetchPayments();
      fetchInvoices();
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const generateReceipt = (payment: Payment) => {
    const receiptContent = `
      REÇU DE PAIEMENT
      ================
      
      Numéro: ${payment.receiptNumber}
      Date: ${new Date(payment.createdAt).toLocaleDateString('fr-FR')}
      
      Patient: ${payment.appointment.patient.firstName} ${payment.appointment.patient.lastName}
      Kinésithérapeute: ${payment.appointment.kine.firstName} ${payment.appointment.kine.lastName}
      
      Service: ${payment.appointment.service.name}
      Date de séance: ${new Date(payment.appointment.date).toLocaleDateString('fr-FR')} à ${payment.appointment.time}
      
      Montant initial: ${payment.appointment.amount}€
      Remise: ${payment.appointment.discount}%
      Montant final: ${payment.amount}€
      
      Méthode de paiement: ${getPaymentMethodLabel(payment.method)}
      ${payment.transactionId ? `ID Transaction: ${payment.transactionId}` : ''}
      
      Statut: ${getStatusLabel(payment.status)}
      
      ${payment.notes ? `Notes: ${payment.notes}` : ''}
      
      ================
      PhysioBader - Centre de Kinésithérapie
    `;
    
    const blob = new Blob([receiptContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recu-${payment.receiptNumber}.txt`;
    a.click();
  };

  const handleInvoiceItemChange = (index: number, key: keyof InvoiceItemForm, value: string | number) => {
    setInvoiceForm((prev) => {
      const items = [...prev.items];
      items[index] = {
        ...items[index],
        [key]: key === 'description' ? value : Number(value)
      };
      return { ...prev, items };
    });
  };

  const addInvoiceItem = () => {
    setInvoiceForm((prev) => ({
      ...prev,
      items: [...prev.items, { description: '', quantity: 1, unitPrice: 0 }]
    }));
  };

  const removeInvoiceItem = (index: number) => {
    setInvoiceForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index)
    }));
  };

  const invoiceTotal = useMemo(() => {
    const subtotal = invoiceForm.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    return (subtotal * (1 - (invoiceForm.discount || 0) / 100)).toFixed(2);
  }, [invoiceForm]);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('invoices', {
        patientId: invoiceForm.patientId,
        kineId: invoiceForm.kineId,
        appointmentId: invoiceForm.appointmentId,
        paymentMethod: invoiceForm.paymentMethod,
        dueDate: invoiceForm.dueDate,
        discount: invoiceForm.discount,
        notes: invoiceForm.notes,
        items: invoiceForm.items
      });
      toast.success('Facture créée');
      setShowInvoiceModal(false);
      setInvoiceForm({
        patientId: '',
        kineId: undefined,
        appointmentId: undefined,
        paymentMethod: 'cash',
        dueDate: new Date().toISOString().slice(0, 10),
        discount: 0,
        notes: '',
        items: [{ description: '', quantity: 1, unitPrice: 0 }]
      });
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création de la facture');
    }
  };

  const updateInvoiceStatus = async (invoiceId: string, status: InvoiceStatus) => {
    try {
      await apiClient.patch(`invoices/${invoiceId}/status`, { status });
      toast.success('Facture mise à jour');
      fetchInvoices();
      fetchPayments();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de la mise à jour de la facture');
    }
  };

  const generateInvoiceDocument = (invoice: Invoice) => {
    const lines = invoice.items
      .map((item) => `${item.quantity} x ${item.description} - ${(item.unitPrice * item.quantity).toFixed(2)}€`)
      .join('\n');

    const doc = `Facture ${invoice.invoiceNumber}\nPatient : ${invoice.patient.firstName} ${invoice.patient.lastName}\nMontant : ${invoice.total.toFixed(2)}€\nModalité : ${getPaymentMethodLabel(invoice.paymentMethod)}\nÉchéance : ${invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('fr-FR') : 'Non définie'}\n\nDétails :\n${lines}`;

    const blob = new Blob([doc], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoice.invoiceNumber}.txt`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const getInvoiceStatusLabel = (status: InvoiceStatus) => {
    const labels: Record<InvoiceStatus, string> = {
      draft: 'Brouillon',
      pending: 'En attente',
      paid: 'Payée',
      cancelled: 'Annulée'
    };
    return labels[status] || status;
  };

  const exportInvoicesCsv = () => {
    downloadCsv<Invoice>(csvFilename('factures'), [
      { header: 'N° facture', accessor: (invoice) => invoice.invoiceNumber },
      { header: 'Patient', accessor: (invoice) => `${invoice.patient.firstName} ${invoice.patient.lastName}` },
      {
        header: 'Kinésithérapeute',
        accessor: (invoice) => (invoice.kine ? `${invoice.kine.firstName} ${invoice.kine.lastName}` : '')
      },
      { header: 'Montant total (€)', accessor: (invoice) => invoice.total.toFixed(2) },
      { header: 'Remise (%)', accessor: (invoice) => invoice.discount || 0 },
      { header: 'Modalité', accessor: (invoice) => getPaymentMethodLabel(invoice.paymentMethod) },
      {
        header: 'Échéance',
        accessor: (invoice) =>
          invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('fr-FR') : ''
      },
      { header: 'Statut', accessor: (invoice) => getInvoiceStatusLabel(invoice.status) },
      {
        header: 'Créée le',
        accessor: (invoice) => new Date(invoice.createdAt).toLocaleDateString('fr-FR')
      },
      {
        header: 'Détail',
        accessor: (invoice) =>
          (invoice.items || [])
            .map((item) => `${item.quantity} x ${item.description} @ ${item.unitPrice}`)
            .join(' | ')
      },
      { header: 'Notes', accessor: (invoice) => invoice.notes || '' }
    ], sortedInvoices);

    toast.success(`${sortedInvoices.length} facture(s) exportée(s)`);
  };

  const exportPaymentsCsv = () => {
    downloadCsv<Payment>(csvFilename('paiements'), [
      { header: 'N° reçu', accessor: (payment) => payment.receiptNumber },
      {
        header: 'Date',
        accessor: (payment) => new Date(payment.createdAt).toLocaleDateString('fr-FR')
      },
      { header: 'Patient', accessor: (payment) => `${payment.patient.firstName} ${payment.patient.lastName}` },
      {
        header: 'Kinésithérapeute',
        accessor: (payment) => (payment.kine ? `${payment.kine.firstName} ${payment.kine.lastName}` : '')
      },
      {
        header: 'Service',
        accessor: (payment) => payment.appointment?.service?.name || 'Paiement direct'
      },
      { header: 'Montant (€)', accessor: (payment) => payment.amount.toFixed(2) },
      { header: 'Méthode', accessor: (payment) => getPaymentMethodLabel(payment.method) },
      { header: 'Statut', accessor: (payment) => getStatusLabel(payment.status) },
      { header: 'Transaction', accessor: (payment) => payment.transactionId || '' },
      { header: 'Notes', accessor: (payment) => payment.notes || '' }
    ], sortedPayments);

    toast.success(`${sortedPayments.length} paiement(s) exporté(s)`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Système de Paiement</h1>
        <button
          onClick={() => setShowPaymentModal(true)}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <CreditCard className="w-4 h-4" />
          <span>Nouveau paiement</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div className="md:col-span-2">
            <SearchInput
              value={patientSearch}
              onChange={setPatientSearch}
              suggestions={paymentSuggestions}
              onSelect={(suggestion) => {
                setPaymentsPage(1);
                focusSearchTarget(suggestion.id);
              }}
              className="w-full"
              placeholder="Rechercher un patient"
              ariaLabel="Rechercher un paiement par patient"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => updateFilters({ status: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Tous les statuts</option>
            <option value="pending">En attente</option>
            <option value="completed">Complété</option>
            <option value="failed">Échoué</option>
            <option value="refunded">Remboursé</option>
          </select>

          <select
            value={filters.method}
            onChange={(e) => updateFilters({ method: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Toutes les méthodes</option>
            <option value="cash">Espèces</option>
            <option value="card">Carte bancaire</option>
            <option value="transfer">Virement</option>
            <option value="check">Chèque</option>
          </select>

          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => updateFilters({ startDate: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Date de début"
          />

          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => updateFilters({ endDate: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Date de fin"
          />
        </div>
      </div>

      {/* Invoice Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900">Factures</h2>
            <p className="text-sm text-secondary-500">Créez des factures par modalité de paiement et suivez leur statut.</p>
          </div>
          <button
            onClick={() => setShowInvoiceModal(true)}
            className="inline-flex items-center space-x-2 px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            <FileText className="w-4 h-4" />
            <span>Nouvelle facture</span>
          </button>
        </div>

        <div className="px-6 py-4 border-b border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="w-full md:max-w-xs">
            <SearchInput
              value={invoiceSearch}
              onChange={(value) => {
                setInvoiceSearch(value);
                setInvoicesPage(1);
              }}
              suggestions={invoiceSuggestions}
              onSelect={(suggestion) => {
                setInvoicesPage(1);
                focusSearchTarget(suggestion.id);
              }}
              placeholder="Rechercher une facture..."
              ariaLabel="Rechercher une facture"
            />
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-secondary-500">
              Total: {invoices.length} • Résultats: {sortedInvoices.length} • En attente:{' '}
              {invoices.filter((inv) => inv.status === 'pending').length}
            </div>
            <button
              onClick={exportInvoicesCsv}
              className="inline-flex items-center space-x-2 px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm text-secondary-700"
            >
              <Download className="w-4 h-4" />
              <span>Exporter CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <SortableTh
                  label="Facture"
                  sortKey="invoice"
                  active={invoicesSort?.key === 'invoice'}
                  direction={invoicesSort?.direction}
                  onSort={handleInvoiceSort}
                />
                <SortableTh
                  label="Patient"
                  sortKey="patient"
                  active={invoicesSort?.key === 'patient'}
                  direction={invoicesSort?.direction}
                  onSort={handleInvoiceSort}
                />
                <SortableTh
                  label="Montant"
                  sortKey="amount"
                  active={invoicesSort?.key === 'amount'}
                  direction={invoicesSort?.direction}
                  onSort={handleInvoiceSort}
                />
                <SortableTh
                  label="Modalité"
                  sortKey="method"
                  active={invoicesSort?.key === 'method'}
                  direction={invoicesSort?.direction}
                  onSort={handleInvoiceSort}
                />
                <SortableTh
                  label="Échéance"
                  sortKey="dueDate"
                  active={invoicesSort?.key === 'dueDate'}
                  direction={invoicesSort?.direction}
                  onSort={handleInvoiceSort}
                />
                <SortableTh
                  label="Statut"
                  sortKey="status"
                  active={invoicesSort?.key === 'status'}
                  direction={invoicesSort?.direction}
                  onSort={handleInvoiceSort}
                />
                <SortableTh label="Actions" />
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {visibleInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-6 text-center text-sm text-secondary-500">
                    Aucune facture trouvée
                  </td>
                </tr>
              ) : (
                visibleInvoices.map((invoice) => (
                  <tr key={invoice._id} data-search-id={invoice._id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="font-semibold text-secondary-900">{invoice.invoiceNumber}</div>
                      <div className="text-xs text-secondary-500">{new Date(invoice.createdAt).toLocaleDateString('fr-FR')}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">{invoice.patient.firstName} {invoice.patient.lastName}</div>
                      {invoice.kine && (
                        <div className="text-xs text-secondary-500">Kiné: {invoice.kine.firstName} {invoice.kine.lastName}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap font-semibold text-secondary-900">{invoice.total.toFixed(2)}€</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getMethodColor(invoice.paymentMethod)}`}>
                        {getPaymentMethodLabel(invoice.paymentMethod)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-900">
                      {invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('fr-FR') : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(invoice.status === 'paid' ? 'completed' : invoice.status === 'cancelled' ? 'failed' : 'pending')}`}>
                        {invoice.status === 'paid' ? 'Payée' : invoice.status === 'cancelled' ? 'Annulée' : invoice.status === 'draft' ? 'Brouillon' : 'En attente'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-3 text-sm">
                        <button
                          onClick={() => generateInvoiceDocument(invoice)}
                          className="text-blue-600 hover:text-blue-800"
                          title="Télécharger"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {invoice.status !== 'paid' && (
                          <button
                            onClick={() => updateInvoiceStatus(invoice._id, 'paid')}
                            className="text-green-600 hover:text-green-800"
                            title="Marquer comme payée"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {invoice.status !== 'cancelled' && invoice.status !== 'paid' && (
                          <button
                            onClick={() => updateInvoiceStatus(invoice._id, 'cancelled')}
                            className="text-red-600 hover:text-red-800"
                            title="Annuler"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={invoicesPage}
          totalPages={Math.ceil(sortedInvoices.length / PAGE_SIZE)}
          onPageChange={setInvoicesPage}
        />
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 pt-6 pb-2 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-secondary-900">Paiements</h2>
            <p className="text-sm text-secondary-500">
              {sortedPayments.length} paiement(s) correspondant aux filtres
            </p>
          </div>
          <button
            onClick={exportPaymentsCsv}
            className="inline-flex items-center space-x-2 px-3 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 text-sm text-secondary-700"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <SortableTh
                  label="Reçu"
                  sortKey="receipt"
                  active={paymentsSort?.key === 'receipt'}
                  direction={paymentsSort?.direction}
                  onSort={handlePaymentSort}
                />
                <SortableTh
                  label="Patient"
                  sortKey="patient"
                  active={paymentsSort?.key === 'patient'}
                  direction={paymentsSort?.direction}
                  onSort={handlePaymentSort}
                />
                <SortableTh
                  label="Service"
                  sortKey="service"
                  active={paymentsSort?.key === 'service'}
                  direction={paymentsSort?.direction}
                  onSort={handlePaymentSort}
                />
                <SortableTh
                  label="Montant"
                  sortKey="amount"
                  active={paymentsSort?.key === 'amount'}
                  direction={paymentsSort?.direction}
                  onSort={handlePaymentSort}
                />
                <SortableTh
                  label="Méthode"
                  sortKey="method"
                  active={paymentsSort?.key === 'method'}
                  direction={paymentsSort?.direction}
                  onSort={handlePaymentSort}
                />
                <SortableTh
                  label="Statut"
                  sortKey="status"
                  active={paymentsSort?.key === 'status'}
                  direction={paymentsSort?.direction}
                  onSort={handlePaymentSort}
                />
                <SortableTh label="Actions" />
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : visiblePayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Aucun paiement trouvé
                  </td>
                </tr>
              ) : (
                visiblePayments.map((payment) => (
                  <tr key={payment._id} data-search-id={payment._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Receipt className="w-4 h-4 text-gray-400 mr-2" />
                        <span className="text-sm font-medium text-secondary-900">
                          {payment.receiptNumber}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {new Date(payment.createdAt).toLocaleDateString('fr-FR')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">
                        {payment.patient.firstName} {payment.patient.lastName}
                      </div>
                      {payment.kine && (
                        <div className="text-xs text-gray-500">
                          Kiné: {payment.kine.firstName} {payment.kine.lastName}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {payment.appointment ? (
                        <div className="text-sm text-secondary-900">
                          {payment.appointment.service.name}
                        </div>
                      ) : (
                        <div className="text-sm text-gray-500">Paiement direct</div>
                      )}
                      {payment.appointment && (
                        <div className="text-xs text-gray-500">
                          {new Date(payment.appointment.date).toLocaleDateString('fr-FR')} à {payment.appointment.time}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-secondary-900">
                        {payment.amount.toFixed(2)}€
                      </div>
                      {payment.appointment && payment.appointment.discount > 0 && (
                        <div className="text-xs text-green-600">
                          -{payment.appointment.discount}% remise
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getMethodColor(payment.method)}`}>
                        {getPaymentMethodLabel(payment.method)}
                      </span>
                      {payment.transactionId && (
                        <div className="text-xs text-gray-500 mt-1">
                          ID: {payment.transactionId}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(payment.status)}`}>
                        {getStatusLabel(payment.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="space-y-2">
                        <select
                          value={payment.status}
                          onChange={(e) => updatePaymentStatus(payment._id, e.target.value as PaymentStatus)}
                          className="w-full px-2 py-1 border border-gray-200 rounded-md text-xs focus:ring-2 focus:ring-primary-500"
                        >
                          {PAYMENT_STATUS_VALUES.map((statusOption) => (
                            <option key={statusOption} value={statusOption}>
                              {getStatusLabel(statusOption)}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => generateReceipt(payment)}
                            className="text-blue-600 hover:text-blue-900"
                            title="Télécharger le reçu"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {payment.status === 'pending' && (
                            <>
                              <button
                                onClick={() => updatePaymentStatus(payment._id, 'completed')}
                                className="text-green-600 hover:text-green-900"
                                title="Marquer comme complété"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => updatePaymentStatus(payment._id, 'failed')}
                                className="text-red-600 hover:text-red-900"
                                title="Marquer comme échoué"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={paymentsPage}
          totalPages={Math.ceil(sortedPayments.length / PAGE_SIZE)}
          onPageChange={setPaymentsPage}
        />
      </div>

      {/* Invoice Modal */}
      {showInvoiceModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold mb-4">Créer une facture</h2>
            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Patient</label>
                  <select
                    value={invoiceForm.patientId}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, patientId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  >
                    <option value="">Sélectionner un patient</option>
                    {patients.map((patient) => (
                      <option key={patient._id} value={patient._id}>
                        {patient.firstName} {patient.lastName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Kiné (optionnel)</label>
                  <select
                    value={invoiceForm.kineId || ''}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, kineId: e.target.value || undefined })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">Non spécifié</option>
                    {kines.map((kine) => (
                      <option key={kine._id} value={kine._id}>
                        {kine.firstName} {kine.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rendez-vous (optionnel)</label>
                  <select
                    value={invoiceForm.appointmentId || ''}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, appointmentId: e.target.value || undefined })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">Sans rendez-vous</option>
                    {appointments.map((appt) => (
                      <option key={appt._id} value={appt._id}>
                        {new Date(appt.date).toLocaleDateString('fr-FR')} - {appt.service.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Échéance</label>
                  <input
                    type="date"
                    value={invoiceForm.dueDate}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Méthode de paiement</label>
                  <select
                    value={invoiceForm.paymentMethod}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, paymentMethod: e.target.value as any })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="cash">Espèces</option>
                    <option value="card">Carte bancaire</option>
                    <option value="transfer">Virement</option>
                    <option value="check">Chèque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Remise (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={invoiceForm.discount}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, discount: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">Lignes de facture</label>
                  <button type="button" onClick={addInvoiceItem} className="text-primary-600 text-sm font-medium">
                    + Ajouter
                  </button>
                </div>
                {invoiceForm.items.map((item, index) => (
                  <div key={index} className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => handleInvoiceItemChange(index, 'description', e.target.value)}
                      placeholder="Description"
                      className="col-span-3 px-3 py-2 border border-gray-300 rounded-lg"
                      required
                    />
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => handleInvoiceItemChange(index, 'quantity', Number(e.target.value))}
                      className="px-3 py-2 border border-gray-300 rounded-lg"
                      required
                    />
                    <div className="flex items-center space-x-2">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => handleInvoiceItemChange(index, 'unitPrice', Number(e.target.value))}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
                        required
                      />
                      {invoiceForm.items.length > 1 && (
                        <button type="button" onClick={() => removeInvoiceItem(index)} className="text-red-500">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={invoiceForm.notes}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  rows={3}
                />
              </div>

              <div className="bg-gray-50 rounded-lg p-4 flex items-center justify-between">
                <span className="text-sm font-medium text-secondary-700">Total estimé</span>
                <span className="text-2xl font-semibold text-secondary-900">{invoiceTotal}€</span>
              </div>

              <div className="flex space-x-3">
                <button type="submit" className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600">
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => setShowInvoiceModal(false)}
                  className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">Enregistrer un paiement</h2>
            <form onSubmit={handleCreatePayment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Patient
                </label>
                <select
                  value={paymentForm.patientId}
                  onChange={(e) => {
                    setPaymentForm({ ...paymentForm, patientId: e.target.value, appointmentId: '' });
                    setSelectedAppointment(null);
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="">Sélectionner un patient</option>
                  {patients.map((patient) => (
                    <option key={patient._id} value={patient._id}>
                      {patient.firstName} {patient.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kinésithérapeute (optionnel)
                </label>
                <select
                  value={paymentForm.kineId || ''}
                  onChange={(e) => setPaymentForm({ ...paymentForm, kineId: e.target.value || undefined })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">Sélectionner un kiné</option>
                  {kines.map((kine) => (
                    <option key={kine._id} value={kine._id}>
                      {kine.firstName} {kine.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Montant (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Remise (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={paymentForm.discount || 0}
                  onChange={(e) => setPaymentForm({ ...paymentForm, discount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Méthode de paiement
                </label>
                <select
                  value={paymentForm.method}
                  onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value as any })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="cash">Espèces</option>
                  <option value="card">Carte bancaire</option>
                  <option value="transfer">Virement</option>
                  <option value="check">Chèque</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Statut du paiement
                </label>
                <select
                  value={paymentForm.status}
                  onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value as PaymentStatus })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                >
                  <option value="completed">Paiement complété</option>
                  <option value="pending">En attente</option>
                  <option value="failed">Échoué</option>
                  <option value="refunded">Remboursé</option>
                </select>
              </div>

              {paymentForm.method !== 'cash' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ID de transaction (optionnel)
                  </label>
                  <input
                    type="text"
                    value={paymentForm.transactionId || ''}
                    onChange={(e) => setPaymentForm({ ...paymentForm, transactionId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notes (optionnel)
                </label>
                <textarea
                  value={paymentForm.notes || ''}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  rows={3}
                />
              </div>

              {paymentForm.discount && paymentForm.discount > 0 && (
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-sm text-green-800">
                    Montant final après remise: {(paymentForm.amount * (1 - paymentForm.discount / 100)).toFixed(2)}€
                  </p>
                </div>
              )}

              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="flex-1 bg-primary-500 text-white py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  Enregistrer
                </button>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 rounded-lg hover:bg-gray-400 transition-colors"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
