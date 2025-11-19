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
  Download
} from 'lucide-react';
import { apiClient, ApiResponse } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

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

export const PaymentSystem: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [kines, setKines] = useState<Kine[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [patientSearch, setPatientSearch] = useState('');
  const [paymentForm, setPaymentForm] = useState<PaymentFormData>({
    patientId: '',
    amount: 0,
    method: 'cash',
    status: 'completed',
    transactionId: '',
    notes: '',
    discount: 0
  });

  const [filters, setFilters] = useState({
    status: '',
    method: '',
    startDate: '',
    endDate: ''
  });

  const filteredPayments = useMemo(() => {
    const normalizedSearch = patientSearch.trim().toLowerCase();
    if (!normalizedSearch) return payments;

    return payments.filter((payment) => {
      const patientName = `${payment.patient.firstName} ${payment.patient.lastName}`.toLowerCase();
      return patientName.includes(normalizedSearch);
    });
  }, [payments, patientSearch]);

  useEffect(() => {
    fetchPayments();
    fetchPatients();
    fetchKines();
    fetchAppointments();
  }, [filters]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });

      const response = await apiClient.get(`payments?${params}`);
      setPayments(response.data.payments || []);
    } catch (error) {
      toast.error('Erreur lors du chargement des paiements');
    } finally {
      setLoading(false);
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
      const response = await apiClient.get<ApiResponse<Appointment[]>>('appointments', {
        params: { isPaid: false }
      });
      setAppointments(response.data.data || []);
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
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Erreur lors de l\'enregistrement');
    }
  };

  const updatePaymentStatus = async (paymentId: string, status: PaymentStatus) => {
    try {
      await apiClient.put(`payments/${paymentId}`, { status });
      toast.success('Statut mis à jour');
      fetchPayments();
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
            <input
              type="text"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              list="patient-suggestions"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              placeholder="Rechercher un patient"
            />
            <datalist id="patient-suggestions">
              {patients.map((patient) => (
                <option
                  key={patient._id}
                  value={`${patient.firstName} ${patient.lastName}`}
                />
              ))}
            </datalist>
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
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
            onChange={(e) => setFilters({ ...filters, method: e.target.value })}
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
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Date de début"
          />

          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            placeholder="Date de fin"
          />
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Reçu
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Patient
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Service
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Montant
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Méthode
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Statut
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Chargement...
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                    Aucun paiement trouvé
                  </td>
                </tr>
              ) : (
                filteredPayments.map((payment) => (
                  <tr key={payment._id} className="hover:bg-gray-50">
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
      </div>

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
