import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Download, 
  Calendar,
  DollarSign,
  Users,
  Clock,
  Award,
  Filter,
  RefreshCw,
  FileText,
  PieChart
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { SortableTh } from '../Common/TableControls';
import { csvFilename, downloadCsv } from '../../utils/csv';
import { SortState, sortRows, toggleSort } from '../../utils/table';

interface ReportData {
  revenue: {
    total: number;
    byPeriod: Array<{ period: string; amount: number; count: number }>;
    growth: number;
    byService: Array<{ name: string; amount: number; count: number }>;
    byKine: Array<{ name: string; amount: number; commission: number }>;
  };
  appointments: {
    total: number;
    completed: number;
    cancelled: number;
    noShow: number;
    attendanceRate: number;
  };
  patients: {
    total: number;
    new: number;
    returning: number;
    satisfaction: number;
  };
  kines: {
    total: number;
    performance: Array<{
      name: string;
      sessions: number;
      revenue: number;
      satisfaction: number;
      attendanceRate: number;
    }>;
  };
}

export const AdvancedReports: React.FC = () => {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
  });
  const [reportType, setReportType] = useState<'overview' | 'revenue' | 'performance' | 'satisfaction'>('overview');
  const [kineSort, setKineSort] = useState<SortState>({ key: 'sessions', direction: 'desc' });

  useEffect(() => {
    fetchReportData();
  }, [dateRange, reportType]);

  const fetchReportData = async () => {
    try {
      setLoading(true);
      
      // Simuler des données de rapport avancées
      const mockData: ReportData = {
        revenue: {
          total: 45680,
          growth: 12.5,
          byPeriod: [
            { period: 'Semaine 1', amount: 8500, count: 25 },
            { period: 'Semaine 2', amount: 12300, count: 35 },
            { period: 'Semaine 3', amount: 15200, count: 42 },
            { period: 'Semaine 4', amount: 9680, count: 28 }
          ],
          byService: [
            { name: 'HydraFacial', amount: 15000, count: 30 },
            { name: 'Pack Amincissement', amount: 11700, count: 3 },
            { name: 'Rééducation', amount: 9000, count: 60 },
            { name: 'Cryothérapie', amount: 6400, count: 16 },
            { name: 'Laser Épilation', amount: 3580, count: 14 }
          ],
          byKine: [
            { name: 'Ahmed Benali', amount: 18500, commission: 3700 },
            { name: 'Sara Alami', amount: 16200, commission: 2430 },
            { name: 'Karim Tazi', amount: 10980, commission: 1977 }
          ]
        },
        appointments: {
          total: 130,
          completed: 118,
          cancelled: 8,
          noShow: 4,
          attendanceRate: 90.8
        },
        patients: {
          total: 85,
          new: 12,
          returning: 73,
          satisfaction: 4.6
        },
        kines: {
          total: 3,
          performance: [
            { name: 'Ahmed Benali', sessions: 45, revenue: 18500, satisfaction: 4.8, attendanceRate: 95.6 },
            { name: 'Sara Alami', sessions: 38, revenue: 16200, satisfaction: 4.7, attendanceRate: 89.5 },
            { name: 'Karim Tazi', sessions: 35, revenue: 10980, satisfaction: 4.5, attendanceRate: 88.6 }
          ]
        }
      };

      setData(mockData);
    } catch (error) {
      toast.error('Erreur lors du chargement des rapports');
    } finally {
      setLoading(false);
    }
  };

  const kinePerformance = useMemo(
    () =>
      sortRows(data?.kines.performance || [], kineSort, {
        name: (kine) => kine.name,
        sessions: (kine) => kine.sessions,
        revenue: (kine) => kine.revenue,
        satisfaction: (kine) => kine.satisfaction,
        attendance: (kine) => kine.attendanceRate
      }),
    [data, kineSort]
  );

  const handleKineSort = (key: string) => {
    setKineSort((current) => toggleSort(current, key));
  };

  const exportReport = (format: 'csv' | 'pdf') => {
    if (!data) return;

    if (format === 'csv') {
      downloadCsv(csvFilename(`rapport-${reportType}-${dateRange.startDate}`), [
        { header: 'Période', accessor: (item: { period: string; amount: number; count: number }) => item.period },
        { header: 'Revenus', accessor: (item: { period: string; amount: number; count: number }) => item.amount },
        { header: 'Nombre de séances', accessor: (item: { period: string; amount: number; count: number }) => item.count }
      ], data.revenue.byPeriod);
    } else {
      toast.info('Export PDF en cours de développement');
    }
  };

  const renderOverviewReport = () => (
    <div className="space-y-6">
      {/* KPIs Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <DollarSign className="w-8 h-8 text-green-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Revenus Total</p>
              <p className="text-2xl font-bold text-secondary-900">{data?.revenue.total.toLocaleString()} DH</p>
              <p className="text-sm text-green-600">+{data?.revenue.growth}% vs période précédente</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Calendar className="w-8 h-8 text-blue-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">RDV Total</p>
              <p className="text-2xl font-bold text-secondary-900">{data?.appointments.total}</p>
              <p className="text-sm text-blue-600">{data?.appointments.attendanceRate}% de présence</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Users className="w-8 h-8 text-purple-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Patients</p>
              <p className="text-2xl font-bold text-secondary-900">{data?.patients.total}</p>
              <p className="text-sm text-purple-600">{data?.patients.new} nouveaux ce mois</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <div className="flex items-center">
            <Award className="w-8 h-8 text-yellow-500 mr-3" />
            <div>
              <p className="text-sm font-medium text-secondary-600">Satisfaction</p>
              <p className="text-2xl font-bold text-secondary-900">{data?.patients.satisfaction}/5</p>
              <p className="text-sm text-yellow-600">Excellent niveau</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Évolution des Revenus</h3>
          <div className="space-y-3">
            {data?.revenue.byPeriod.map((item, index) => (
              <div key={index} className="flex items-center justify-between">
                <span className="text-sm text-secondary-600">{item.period}</span>
                <div className="flex items-center space-x-4">
                  <div className="w-32 bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-primary-500 h-2 rounded-full" 
                      style={{ width: `${(item.amount / Math.max(...data.revenue.byPeriod.map(p => p.amount))) * 100}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-medium text-secondary-900 w-20 text-right">
                    {item.amount.toLocaleString()} DH
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Top Services</h3>
          <div className="space-y-3">
            {data?.revenue.byService.slice(0, 5).map((service, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-secondary-900">{service.name}</p>
                  <p className="text-sm text-secondary-500">{service.count} séances</p>
                </div>
                <span className="font-semibold text-green-600">{service.amount.toLocaleString()} DH</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const renderRevenueReport = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-secondary-900 mb-4">Analyse des Revenus</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <h4 className="font-medium text-secondary-700 mb-3">Revenus par Service</h4>
            <div className="space-y-3">
              {data?.revenue.byService.map((service, index) => (
                <div key={index} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-secondary-900">{service.name}</p>
                    <p className="text-sm text-secondary-500">{service.count} séances</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-secondary-900">{service.amount.toLocaleString()} DH</p>
                    <p className="text-sm text-green-600">
                      {((service.amount / (data?.revenue.total || 1)) * 100).toFixed(1)}% du total
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-medium text-secondary-700 mb-3">Commissions Kinés</h4>
            <div className="space-y-3">
              {data?.revenue.byKine.map((kine, index) => (
                <div key={index} className="p-3 bg-accent-50 rounded-lg">
                  <p className="font-medium text-secondary-900">{kine.name}</p>
                  <p className="text-sm text-secondary-600">Revenus: {kine.amount.toLocaleString()} DH</p>
                  <p className="text-sm text-accent-600 font-medium">Commission: {kine.commission.toLocaleString()} DH</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderPerformanceReport = () => (
    <div className="space-y-6">
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <h3 className="text-lg font-semibold text-secondary-900 mb-4">Performance des Kinésithérapeutes</h3>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <SortableTh label="Kinésithérapeute" sortKey="name" active={kineSort.key === 'name'} direction={kineSort.direction} onSort={handleKineSort} />
                <SortableTh label="Séances" sortKey="sessions" active={kineSort.key === 'sessions'} direction={kineSort.direction} onSort={handleKineSort} />
                <SortableTh label="Revenus" sortKey="revenue" active={kineSort.key === 'revenue'} direction={kineSort.direction} onSort={handleKineSort} />
                <SortableTh label="Satisfaction" sortKey="satisfaction" active={kineSort.key === 'satisfaction'} direction={kineSort.direction} onSort={handleKineSort} />
                <SortableTh label="Présence" sortKey="attendance" active={kineSort.key === 'attendance'} direction={kineSort.direction} onSort={handleKineSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {kinePerformance.map((kine, index) => (
                <tr key={`${kine.name}-${index}`} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="font-medium text-secondary-900">{kine.name}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-secondary-900">{kine.sessions}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="font-medium text-green-600">{kine.revenue.toLocaleString()} DH</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <span className="text-secondary-900">{kine.satisfaction}/5</span>
                      <div className="ml-2 flex">
                        {[...Array(5)].map((_, i) => (
                          <span key={i} className={`text-sm ${i < Math.floor(kine.satisfaction) ? 'text-yellow-400' : 'text-gray-300'}`}>
                            ★
                          </span>
                        ))}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      kine.attendanceRate >= 90 ? 'bg-green-100 text-green-800' : 
                      kine.attendanceRate >= 80 ? 'bg-yellow-100 text-yellow-800' : 
                      'bg-red-100 text-red-800'
                    }`}>
                      {kine.attendanceRate.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderSatisfactionReport = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Satisfaction Globale</h3>
          <div className="text-center">
            <div className="text-4xl font-bold text-primary-600 mb-2">{data?.patients.satisfaction}/5</div>
            <div className="flex justify-center mb-4">
              {[...Array(5)].map((_, i) => (
                <span key={i} className={`text-2xl ${i < Math.floor(data?.patients.satisfaction || 0) ? 'text-yellow-400' : 'text-gray-300'}`}>
                  ★
                </span>
              ))}
            </div>
            <p className="text-secondary-600">Basé sur {data?.appointments.completed} évaluations</p>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-secondary-900 mb-4">Répartition des Notes</h3>
          <div className="space-y-3">
            {[5, 4, 3, 2, 1].map(rating => {
              const percentage = rating === 5 ? 65 : rating === 4 ? 25 : rating === 3 ? 8 : rating === 2 ? 2 : 0;
              return (
                <div key={rating} className="flex items-center">
                  <span className="w-8 text-sm text-secondary-600">{rating}★</span>
                  <div className="flex-1 mx-3 bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-yellow-400 h-2 rounded-full" 
                      style={{ width: `${percentage}%` }}
                    ></div>
                  </div>
                  <span className="w-12 text-sm text-secondary-600 text-right">{percentage}%</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Rapports Avancés</h1>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => exportReport('csv')}
            className="flex items-center space-x-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>CSV</span>
          </button>
          <button
            onClick={() => exportReport('pdf')}
            className="flex items-center space-x-2 bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type de rapport</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            >
              <option value="overview">Vue d'ensemble</option>
              <option value="revenue">Revenus</option>
              <option value="performance">Performance</option>
              <option value="satisfaction">Satisfaction</option>
            </select>
          </div>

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

          <div className="flex items-end">
            <button
              onClick={fetchReportData}
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>
      </div>

      {/* Report Content */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-lg text-secondary-600">Génération du rapport...</div>
        </div>
      ) : (
        <>
          {reportType === 'overview' && renderOverviewReport()}
          {reportType === 'revenue' && renderRevenueReport()}
          {reportType === 'performance' && renderPerformanceReport()}
          {reportType === 'satisfaction' && renderSatisfactionReport()}
        </>
      )}
    </div>
  );
};