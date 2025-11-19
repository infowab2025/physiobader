const Session = require('../models/Session');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const User = require('../models/User');

// @desc    Get dashboard statistics
// @route   GET /api/reports/dashboard
// @access  Private
const getDashboardStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = {};
    
    if (startDate && endDate) {
      dateFilter.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    let stats = {};

    if (req.user.role === 'admin') {
      // Admin dashboard stats
      const [
        totalPatients,
        totalKines,
        totalAppointments,
        completedSessions,
        totalRevenue,
        todayAppointments
      ] = await Promise.all([
        User.countDocuments({ role: 'patient', isActive: true }),
        User.countDocuments({ role: 'kine', isActive: true }),
        Appointment.countDocuments(dateFilter),
        Session.countDocuments({ ...dateFilter, attendance: 'present' }),
        Payment.aggregate([
          { $match: { status: 'completed', ...dateFilter } },
          { $group: { _id: null, total: { $sum: '$amount' } } }
        ]),
        Appointment.countDocuments({
          date: {
            $gte: new Date(new Date().setHours(0, 0, 0, 0)),
            $lt: new Date(new Date().setHours(23, 59, 59, 999))
          }
        })
      ]);

      stats = {
        totalPatients,
        totalKines,
        totalAppointments,
        completedSessions,
        totalRevenue: totalRevenue[0]?.total || 0,
        todayAppointments
      };
    } else if (req.user.role === 'kine') {
      // Kine dashboard stats
      const kineFilter = { kine: req.user._id, ...dateFilter };
      
      const [
        assignedPatients,
        totalSessions,
        completedSessions,
        totalCommissions,
        todayAppointments
      ] = await Promise.all([
        Appointment.distinct('patient', { kine: req.user._id }),
        Session.countDocuments(kineFilter),
        Session.countDocuments({ ...kineFilter, attendance: 'present' }),
        Session.aggregate([
          { $match: { kine: req.user._id, attendance: 'present', ...dateFilter } },
          { $group: { _id: null, total: { $sum: '$kineCommission' } } }
        ]),
        Appointment.countDocuments({
          kine: req.user._id,
          date: {
            $gte: new Date(new Date().setHours(0, 0, 0, 0)),
            $lt: new Date(new Date().setHours(23, 59, 59, 999))
          }
        })
      ]);

      stats = {
        assignedPatients: assignedPatients.length,
        totalSessions,
        completedSessions,
        totalCommissions: totalCommissions[0]?.total || 0,
        todayAppointments,
        attendanceRate: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0
      };
    } else if (req.user.role === 'patient') {
      // Patient dashboard stats
      const patientFilter = { patient: req.user._id, ...dateFilter };
      
      const [
        totalAppointments,
        completedSessions,
        upcomingAppointments,
        totalSpent
      ] = await Promise.all([
        Appointment.countDocuments(patientFilter),
        Session.countDocuments({ ...patientFilter, attendance: 'present' }),
        Appointment.countDocuments({
          patient: req.user._id,
          date: { $gte: new Date() },
          status: 'scheduled'
        }),
        Payment.aggregate([
          { $match: { patient: req.user._id, status: 'completed', ...dateFilter } },
          { $group: { _id: null, total: { $sum: '$amount' } } }
        ])
      ]);

      stats = {
        totalAppointments,
        completedSessions,
        upcomingAppointments,
        totalSpent: totalSpent[0]?.total || 0
      };
    }

    res.json(stats);
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get revenue report
// @route   GET /api/reports/revenue
// @access  Private (Admin only)
const getRevenueReport = async (req, res) => {
  try {
    const { period = 'month', year = new Date().getFullYear() } = req.query;
    
    let groupBy, dateFormat;
    if (period === 'month') {
      groupBy = { $month: '$createdAt' };
      dateFormat = 'month';
    } else if (period === 'week') {
      groupBy = { $week: '$createdAt' };
      dateFormat = 'week';
    } else {
      groupBy = { $dayOfMonth: '$createdAt' };
      dateFormat = 'day';
    }

    const revenue = await Payment.aggregate([
      {
        $match: {
          status: 'completed',
          createdAt: {
            $gte: new Date(`${year}-01-01`),
            $lt: new Date(`${parseInt(year) + 1}-01-01`)
          }
        }
      },
      {
        $group: {
          _id: groupBy,
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({ revenue, period, year });
  } catch (error) {
    console.error('Get revenue report error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get service performance report
// @route   GET /api/reports/services
// @access  Private (Admin only)
const getServiceReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const matchFilter = { attendance: 'present' };

    if (startDate && endDate) {
      matchFilter.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const serviceStats = await Session.aggregate([
      { $match: matchFilter },
      {
        $lookup: {
          from: 'services',
          localField: 'service',
          foreignField: '_id',
          as: 'serviceInfo'
        }
      },
      { $unwind: '$serviceInfo' },
      {
        $group: {
          _id: {
            serviceId: '$service',
            serviceName: '$serviceInfo.name',
            category: '$serviceInfo.category'
          },
          totalSessions: { $sum: 1 },
          averageSatisfaction: { $avg: '$patientSatisfaction' },
          totalRevenue: { $sum: '$serviceInfo.price' }
        }
      },
      { $sort: { totalSessions: -1 } }
    ]);

    res.json(serviceStats);
  } catch (error) {
    console.error('Get service report error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get kine performance report
// @route   GET /api/reports/kines
// @access  Private (Admin only)
const getKineReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const matchFilter = {};

    if (startDate && endDate) {
      matchFilter.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const kineStats = await Session.aggregate([
      { $match: matchFilter },
      {
        $lookup: {
          from: 'users',
          localField: 'kine',
          foreignField: '_id',
          as: 'kineInfo'
        }
      },
      { $unwind: '$kineInfo' },
      {
        $group: {
          _id: {
            kineId: '$kine',
            kineName: { $concat: ['$kineInfo.firstName', ' ', '$kineInfo.lastName'] },
            specialization: '$kineInfo.specialization'
          },
          totalSessions: { $sum: 1 },
          presentSessions: {
            $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, 1, 0] }
          },
          totalCommissions: {
            $sum: { $cond: [{ $eq: ['$attendance', 'present'] }, '$kineCommission', 0] }
          },
          averageSatisfaction: { $avg: '$patientSatisfaction' }
        }
      },
      {
        $addFields: {
          attendanceRate: {
            $multiply: [
              { $divide: ['$presentSessions', '$totalSessions'] },
              100
            ]
          }
        }
      },
      { $sort: { totalSessions: -1 } }
    ]);

    res.json(kineStats);
  } catch (error) {
    console.error('Get kine report error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getDashboardStats,
  getRevenueReport,
  getServiceReport,
  getKineReport
};