const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const Equipment = require('../models/Equipment');

const getAdminDashboardStats = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalPatients,
      activeKines,
      totalDoctors,
      monthlyRevenueAgg,
      recentAppointments,
      lowEquipment,
      todayAppointments
    ] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      User.countDocuments({ role: 'kine', isActive: true }),
      User.countDocuments({ role: 'doctor' }),
      Payment.aggregate([
        {
          $match: {
            status: 'completed',
            createdAt: { $gte: startOfMonth, $lte: now }
          }
        },
        {
          $group: {
            _id: null,
            total: { $sum: '$amount' }
          }
        }
      ]),
      Appointment.find()
        .populate('patient', 'firstName lastName')
        .populate('kine', 'firstName lastName')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Equipment.find({ quantity: { $lte: 1 } })
        .select('name quantity status')
        .lean(),
      Appointment.countDocuments({
        date: {
          $gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
          $lt: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
        }
      })
    ]);

    const stats = {
      totalPatients,
      activeKines,
      totalDoctors,
      monthlyRevenue: monthlyRevenueAgg[0]?.total || 0,
      todayAppointments,
      recentActivities: recentAppointments.map((apt) => ({
        id: apt._id,
        patient: apt.patient ? `${apt.patient.firstName} ${apt.patient.lastName}` : 'Patient inconnu',
        kine: apt.kine ? `${apt.kine.firstName} ${apt.kine.lastName}` : 'Non assigné',
        service: apt.service?.name,
        status: apt.status,
        createdAt: apt.createdAt
      })),
      alerts: lowEquipment.map(item => ({
        id: item._id,
        item: item.name,
        quantity: item.quantity,
        status: item.status
      }))
    };

    res.json(stats);
  } catch (error) {
    console.error('Admin dashboard stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getAdminDashboardStats
};
