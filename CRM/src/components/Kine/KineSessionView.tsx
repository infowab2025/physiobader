import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  Calendar as CalendarIcon,
  DollarSign,
  User,
  CheckCircle,
  Clock,
  Info
} from 'lucide-react';

interface Appointment {
  _id: string;
  date: string;
  time: string;
  service: {
    name: string;
  };
  patient: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  kine: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  amount: number;
  discount: number;
  finalAmount: number;
}

interface Payment {
  _id: string;
  amount: number;
  method: string;
  status: string;
  createdAt: string;
  receiptNumber: string;
}

export const KineSessionView: React.FC = () => {
  const { apiClient, user } = useAuth();
  const [completedAppointments, setCompletedAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?._id) {
      fetchCompletedAppointments();
    }
  }, [user, apiClient]);

  const fetchCompletedAppointments = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('appointments', {
        params: {
          kine: user?._id,
          status: 'completed',
          limit: 1000 // Fetch all completed appointments for the kine
        }
      });
      const appointmentsData = response.data.appointments || [];

      // For each completed appointment, fetch its payments
      const appointmentsWithPayments = await Promise.all(appointmentsData.map(async (appt: Appointment) => {
        try {
          const paymentsResponse = await apiClient.get(`payments/patient/${appt.patient._id}`);
          return { ...appt, payments: paymentsResponse.data };
        } catch (paymentError) {
          console.error(`Error fetching payments for patient ${appt.patient._id}:`, paymentError);
          return { ...appt, payments: [] };
        }
      }));

      setCompletedAppointments(appointmentsWithPayments);
    } catch (error) {
      console.error('Error fetching completed appointments:', error);
      toast.error('Erreur lors du chargement des séances terminées');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-secondary-900">Mes Séances Terminées</h1>

      {loading ? (
        <div className="text-center py-8 text-gray-500">Chargement des séances...</div>
      ) : completedAppointments.length === 0 ? (
        <div className="text-center py-8 text-gray-500">Aucune séance terminée trouvée.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {completedAppointments.map((appt) => (
            <div key={appt._id} className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-secondary-900">
                  <User className="inline-block w-5 h-5 mr-2 text-primary-600" />
                  {appt.patient.firstName} {appt.patient.lastName}
                </h2>
                <span className="px-3 py-1 text-sm font-medium bg-green-100 text-green-800 rounded-full">
                  Terminé
                </span>
              </div>
              
              <div className="space-y-2 text-sm text-secondary-600 mb-4">
                <div className="flex items-center space-x-2">
                  <CalendarIcon className="w-4 h-4" />
                  <span>{new Date(appt.date).toLocaleDateString('fr-FR')} à {appt.time}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4" />
                  <span>Service: {appt.service.name}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <DollarSign className="w-4 h-4" />
                  <span>Montant: {appt.finalAmount}€</span>
                </div>
              </div>

              <h3 className="font-semibold text-secondary-800 mb-2">Paiements Associés:</h3>
              {appt.payments && appt.payments.length > 0 ? (
                <div className="space-y-2">
                  {appt.payments.map((payment: Payment) => (
                    <div key={payment._id} className="flex items-center justify-between text-xs bg-gray-50 p-2 rounded-lg">
                      <div className="flex items-center space-x-1">
                        <DollarSign className="w-3 h-3 text-green-600" />
                        <span>{payment.amount}€ ({payment.method})</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-xs ${
                        payment.status === 'completed' ? 'bg-green-100 text-green-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {payment.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">Aucun paiement enregistré pour cette séance.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};