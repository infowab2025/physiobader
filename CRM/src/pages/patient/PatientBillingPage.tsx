import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Download, Receipt, RefreshCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';

interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

interface PatientInvoice {
  _id: string;
  invoiceNumber: string;
  total: number;
  paymentMethod: 'cash' | 'card' | 'transfer' | 'check';
  status: 'draft' | 'pending' | 'paid' | 'cancelled';
  createdAt: string;
  dueDate?: string;
  notes?: string;
  items?: InvoiceItem[];
  appointment?: {
    service?: string;
    date?: string;
  };
}

interface PatientPayment {
  _id: string;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
  transactionId?: string;
  appointment?: {
    date?: string;
    service?: string;
  };
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Espèces',
  card: 'Carte bancaire',
  transfer: 'Virement',
  check: 'Chèque'
};

const STATUS_LABELS: Record<string, string> = {
  draft: 'Brouillon',
  pending: 'En attente',
  paid: 'Payée',
  cancelled: 'Annulée'
};

const methodLabel = (method: string) => PAYMENT_METHOD_LABELS[method] || method;

const generateInvoiceFile = (invoice: PatientInvoice) => {
  const lines = (invoice.items || [])
    .map((item) => `- ${item.description} (${item.quantity} x ${item.unitPrice.toFixed(2)}€)`)
    .join('\n');
  return `Facture ${invoice.invoiceNumber}\nDate : ${new Date(invoice.createdAt).toLocaleDateString('fr-FR')}\nMontant : ${invoice.total.toFixed(2)}€\nMode de paiement : ${methodLabel(invoice.paymentMethod)}\nStatut : ${STATUS_LABELS[invoice.status] || invoice.status}\n${invoice.notes ? `Notes : ${invoice.notes}\n` : ''}\nDétails :\n${lines}`;
};

export const PatientBillingPage: React.FC = () => {
  const { apiClient } = useAuth();
  const [invoices, setInvoices] = useState<PatientInvoice[]>([]);
  const [payments, setPayments] = useState<PatientPayment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [invoiceResponse, paymentResponse] = await Promise.all([
          apiClient.get('invoices'),
          apiClient.get('payments', { params: { limit: 50 } })
        ]);
        setInvoices(invoiceResponse.data?.invoices || []);
        setPayments(paymentResponse.data?.payments || []);
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Impossible de charger vos paiements');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [apiClient]);

  const summary = useMemo(() => {
    const paid = invoices.filter((invoice) => invoice.status === 'paid');
    const pending = invoices.filter((invoice) => invoice.status === 'pending');
    const totalPaid = paid.reduce((sum, invoice) => sum + invoice.total, 0);
    return {
      paidCount: paid.length,
      pendingCount: pending.length,
      totalPaid
    };
  }, [invoices]);

  const methodBreakdown = useMemo(() => {
    return invoices.reduce<Record<string, number>>((acc, invoice) => {
      const key = invoice.paymentMethod || 'card';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }, [invoices]);

  const handleDownload = (invoice: PatientInvoice) => {
    const content = generateInvoiceFile(invoice);
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${invoice.invoiceNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Mes paiements & factures</h1>
          <p className="text-secondary-500 text-sm">Consultez vos modalités de paiement, factures détaillées et reçus.</p>
        </div>
        <button
          onClick={async () => {
            try {
              setLoading(true);
              const [invoiceResponse, paymentResponse] = await Promise.all([
                apiClient.get('invoices'),
                apiClient.get('payments', { params: { limit: 50 } })
              ]);
              setInvoices(invoiceResponse.data?.invoices || []);
              setPayments(paymentResponse.data?.payments || []);
            } catch (error: any) {
              toast.error(error.response?.data?.message || 'Impossible d\'actualiser les paiements');
            } finally {
              setLoading(false);
            }
          }}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
        >
          <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <p className="text-sm text-secondary-500">Factures réglées</p>
          <p className="text-2xl font-semibold text-secondary-900">{summary.paidCount}</p>
          <p className="text-xs text-secondary-500">Total {summary.totalPaid.toFixed(2)}€</p>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <p className="text-sm text-secondary-500">Factures en attente</p>
          <p className="text-2xl font-semibold text-secondary-900">{summary.pendingCount}</p>
          <p className="text-xs text-secondary-500">Pensez à préparer votre règlement.</p>
        </div>
        <div className="p-4 bg-white border border-gray-200 rounded-lg">
          <p className="text-sm text-secondary-500">Modalités utilisées</p>
          <div className="flex flex-wrap gap-2 mt-2 text-xs">
            {Object.entries(methodBreakdown).map(([method, count]) => (
              <span key={method} className="px-2 py-0.5 rounded-full bg-secondary-50 text-secondary-700">
                {methodLabel(method)} : {count}
              </span>
            ))}
            {Object.keys(methodBreakdown).length === 0 && (
              <span className="text-secondary-500">Aucun paiement pour le moment</span>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div>
            <p className="font-semibold text-secondary-900">Mes factures</p>
            <p className="text-xs text-secondary-500">Chaque facture détaille la séance, le tarif et le mode de paiement.</p>
          </div>
          <Receipt className="w-5 h-5 text-secondary-500" />
        </div>
        {loading ? (
          <div className="p-6 text-center text-secondary-500">Chargement...</div>
        ) : invoices.length === 0 ? (
          <div className="p-6 text-center text-secondary-500">Aucune facture disponible.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100">
              <thead className="bg-gray-50 text-left text-xs font-semibold text-secondary-500">
                <tr>
                  <th className="px-4 py-3">Facture</th>
                  <th className="px-4 py-3">Séance</th>
                  <th className="px-4 py-3">Modalité</th>
                  <th className="px-4 py-3">Montant</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {invoices.map((invoice) => (
                  <tr key={invoice._id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-secondary-900">{invoice.invoiceNumber}</p>
                      <p className="text-xs text-secondary-500">{new Date(invoice.createdAt).toLocaleDateString('fr-FR')}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-secondary-900">{invoice.appointment?.service || 'Séance'}</p>
                      <p className="text-xs text-secondary-500">{invoice.dueDate ? `Échéance ${new Date(invoice.dueDate).toLocaleDateString('fr-FR')}` : 'Échéance libre'}</p>
                    </td>
                    <td className="px-4 py-3">{methodLabel(invoice.paymentMethod)}</td>
                    <td className="px-4 py-3 font-semibold text-secondary-900">{invoice.total.toFixed(2)}€</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs ${invoice.status === 'paid' ? 'bg-green-50 text-green-700' : invoice.status === 'cancelled' ? 'bg-red-50 text-red-700' : 'bg-yellow-50 text-yellow-700'}`}>
                        {STATUS_LABELS[invoice.status] || invoice.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDownload(invoice)}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg border border-gray-200 text-secondary-700 hover:bg-gray-50"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Télécharger
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div>
            <p className="font-semibold text-secondary-900">Historique des paiements</p>
            <p className="text-xs text-secondary-500">Suivez les opérations effectuées à la clinique.</p>
          </div>
          <CreditCard className="w-5 h-5 text-secondary-500" />
        </div>
        {loading ? (
          <div className="p-6 text-center text-secondary-500">Chargement...</div>
        ) : payments.length === 0 ? (
          <div className="p-6 text-center text-secondary-500">Aucun paiement enregistré.</div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {payments.map((payment) => (
              <li key={payment._id} className="px-4 py-4 flex items-center justify-between">
                <div>
                  <p className="font-medium text-secondary-900">{payment.amount.toFixed(2)}€ - {methodLabel(payment.method)}</p>
                  <p className="text-xs text-secondary-500">{payment.appointment?.service || 'Paiement direct'} • {new Date(payment.createdAt).toLocaleDateString('fr-FR')}</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-1 rounded-full ${payment.status === 'completed' ? 'bg-green-50 text-green-700' : 'bg-yellow-50 text-yellow-700'}`}>
                  {payment.status === 'completed' ? 'Validé' : payment.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default PatientBillingPage;
