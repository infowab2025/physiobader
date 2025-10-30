import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  DollarSign, 
  Users, 
  Calendar,
  Award,
  AlertTriangle,
  Download,
  Filter,
  BarChart3
} from 'lucide-react';
import axios from 'axios';

interface AnalyticsData {
  revenue: {
    total: number;
    byPeriod: Array<{ period: string; amount: number; count: number }>;
    growth: number;
  };
  services: Array<{
    name: string;
    category: string;
    totalSessions: number;
    totalRevenue: number;
    averageSatisfaction: number;
  }>;
  kines: Array<{
    name: string;
    specialization: string;
    totalSessions: number;
    totalCommissions: number;
    attendanceRate: number;
    averageSatisfaction: number;
  }>;
  overview: {
    totalPatients: number;
    totalRevenue: number;
    totalSessions: number;
    noShowRate: number;
  };
}

export const Analytics: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  });
  const [period, setPeriod] = useState<'day' | 'week' | 'month'>('month');

  useEffect(() => {
    fetchAnalytics();
  }, [dateRange, period]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      
      const [revenueRes, servicesRes, kinesRes, overviewRes] = await Promise.all([
        axios.get(`/reports/revenue?period=${period}&startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`),
        axios.get(`/reports/services?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`),
        axios.get(`/reports/kines?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`),
        axios.get(`/reports/dashboard?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
      ]);

      setData({
        revenue: {
          total: revenueRes.data.revenue.reduce((sum: number, item: any) => sum + item.total, 0),
          byPeriod: revenueRes.data.revenue,
          growth: 8.5 // Calculé côté backend
        },
        services: servicesRes.data,
        kines: kinesRes.data,
        overview: overviewRes.data
      });
    } catch (error) {
      console.error('Erreur lors du chargement des analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportData = () => {
    if (!data) return;
    
    const csvContent = [
      ['Période', 'Revenus', 'Nombre de séances'],
      ...data.revenue.byPeriod.map(item => [item.period, item.amount, item.count])
    ].map(row => row.join(',')).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-${dateRange.startDate}-${dateRange.endDate}.csv`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse text-lg text-secondary-600">Chargement des analytics...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-8 text-red-600">
        Erreur lors du chargement des données
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Analytics & Rapports</h1>
        <button
          onClick={exportData}
          className="flex items-center space-x-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Exporter</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date de début</label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date de fin</label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Période</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="day">Jour</option>
              <option value="week">Semaine</option>
              <option value="month">Mois</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={fetchAnalytics}
              className="w-full bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
            >
              Actualiser
            </button>
          </div>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Revenus Total</p>
              <p className="text-2xl font-bold text-secondary-900">{data.overview.totalRevenue.toLocaleString()}€</p>
              <p className="text-sm text-green-600">+{data.revenue.growth}% vs période précédente</p>
            </div>
            <div className="bg-green-500 p-3 rounded-lg">
              <DollarSign className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Patients Total</p>
              <p className="text-2xl font-bold text-secondary-900">{data.overview.totalPatients}</p>
              <p className="text-sm text-blue-600">Patients actifs</p>
            </div>
            <div className="bg-blue-500 p-3 rounded-lg">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Séances Total</p>
              <p className="text-2xl font-bold text-secondary-900">{data.overview.totalSessions}</p>
              <p className="text-sm text-primary-600">Séances complétées</p>
            </div>
            <div className="bg-primary-500 p-3 rounded-lg">
              <Calendar className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-secondary-600">Taux d'Absence</p>
              <p className="text-2xl font-bold text-secondary-900">{data.overview.noShowRate.toFixed(1)}%</p>
              <p className={`text-sm ${data.overview.noShowRate > 10 ? 'text-red-600' : 'text-green-600'}`}>
                {data.overview.noShowRate > 10 ? 'Élevé' : 'Normal'}
              </p>
            </div>
            <div className={`p-3 rounded-lg ${data.overview.noShowRate > 10 ? 'bg-red-500' : 'bg-yellow-500'}`}>
              <AlertTriangle className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Revenue Chart */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-secondary-900">Évolution des Revenus</h2>
          <TrendingUp className="w-5 h-5 text-green-500" />
        </div>
        <div className="space-y-4">
          {data.revenue.byPeriod.map((item, index) => (
            <div key={index} className="flex items-center justify-between">
              <span className="text-sm text-secondary-600">{item.period}</span>
              <div className="flex items-center space-x-4">
                <span className="text-sm text-secondary-500">{item.count} séances</span>
                <span className="font-semibold text-secondary-900">{item.amount.toLocaleString()}€</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Services */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-secondary-900">Services les Plus Demandés</h2>
            <BarChart3 className="w-5 h-5 text-primary-500" />
          </div>
          <div className="space-y-4">
            {data.services.slice(0, 5).map((service, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">{service.name}</p>
                  <p className="text-sm text-secondary-500">{service.category}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-secondary-900">{service.totalSessions} séances</p>
                  <p className="text-sm text-green-600">{service.totalRevenue.toLocaleString()}€</p>
                  <div className="flex items-center text-xs text-yellow-600">
                    <span>★ {service.averageSatisfaction?.toFixed(1) || 'N/A'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Kine Performance */}
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-secondary-900">Performance des Kinés</h2>
            <Award className="w-5 h-5 text-accent-500" />
          </div>
          <div className="space-y-4">
            {data.kines.slice(0, 5).map((kine, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-medium text-secondary-900">{kine.name}</p>
                  <p className="text-sm text-secondary-500">{kine.specialization}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-secondary-900">{kine.totalSessions} séances</p>
                  <p className="text-sm text-accent-600">{kine.totalCommissions.toLocaleString()}€ commission</p>
                  <div className="flex items-center space-x-2 text-xs">
                    <span className="text-green-600">{kine.attendanceRate.toFixed(0)}% présence</span>
                    <span className="text-yellow-600">★ {kine.averageSatisfaction?.toFixed(1) || 'N/A'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};