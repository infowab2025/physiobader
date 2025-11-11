import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  DollarSign,
  Calendar as CalendarIcon,
  CreditCard,
  CheckCircle,
  XCircle,
  Info,
  User
} from 'lucide-react';

interface Payment {
  _id: string;
  appointment?: {
    _id: string;
    date: string;
    time: string;
    service: {
      _id: string;
      name: string;
    };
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
  method: string;
  status: string;
  createdAt: string;
}

interface PatientPaymentsProps {
  patientId: string;
}

export const PatientPayments: React.FC<PatientPaymentsProps> = ({ patientId }) => {
  const { apiClient } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (patientId) {
      fetchPatientPayments();
    }
  }, [patientId]);

  const fetchPatientPayments = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get(`/payments/patient/${patientId}`);
      setPayments(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      toast.error('Erreur lors du chargement des paiements du patient');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="text-center py-4 text-gray-500">Chargement des paiements...</div>
      ) : payments.length === 0 ? (
        <div className="text-center py-4 text-gray-500">Aucun paiement trouvé pour ce patient.</div>
      ) : (
        payments.map((payment) => (
          <div key={payment._id} className="bg-gray-50 rounded-lg p-4 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                <DollarSign className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-lg text-secondary-900">{payment.amount} €</span>
              </div>
              <span className={`px-2 py-1 rounded-full text-xs ${
                payment.status === 'completed' ? 'bg-green-100 text-green-800' :
                payment.status === 'failed' ? 'bg-red-100 text-red-800' :
                'bg-blue-100 text-blue-800'
              }`}>
                {payment.status === 'completed' && 'Terminé'}
                {payment.status === 'pending' && 'En attente'}
                {payment.status === 'failed' && 'Échoué'}
                {payment.status === 'refunded' && 'Remboursé'}
              </span>
            </div>
            <div className="space-y-1 text-sm text-secondary-600">
              {payment.appointment ? (
                <div className="flex items-center space-x-2">
                  <CalendarIcon className="w-4 h-4" />
                  <span>
                    {new Date(payment.appointment.date).toLocaleDateString('fr-FR')} à {payment.appointment.time} ({payment.appointment.service.name})
                  </span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Info className="w-4 h-4" />
                  <span>Paiement direct pour {payment.patient.firstName} {payment.patient.lastName}</span>
                </div>
              )}
              {payment.kine && (
                <div className="flex items-center space-x-2">
                  <User className="w-4 h-4" />
                  <span>Kiné: {payment.kine.firstName} {payment.kine.lastName}</span>
                </div>
              )}
              <div className="flex items-center space-x-2">
                <CreditCard className="w-4 h-4" />
                <span>Méthode: {payment.method}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4" />
                <span>Date du paiement: {new Date(payment.createdAt).toLocaleDateString('fr-FR')}</span>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
};
