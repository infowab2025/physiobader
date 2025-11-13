const User = require('../models/User');
const Appointment = require('../models/Appointment');

const formatName = (first = '', last = '') => {
  const full = `${first} ${last}`.trim();
  return full || 'Kiné';
};

const getDayBounds = (isoDateString) => {
  const base = isoDateString ? new Date(isoDateString) : new Date();
  const start = new Date(base);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

const getKineTracking = async (req, res) => {
  try {
    const { start, end } = getDayBounds(req.query.date);

    const [kines, appointments] = await Promise.all([
      User.find({ role: 'kine', isActive: true }).select('firstName lastName email phone specialization'),
      Appointment.find({ date: { $gte: start, $lte: end } })
        .populate('patient', 'firstName lastName')
        .populate('room', 'name')
        .populate('service', 'duration')
        .select('date time status kine patient room service')
        .lean()
    ]);

    const now = new Date();

    const rows = kines.map((kine) => {
      const fullName = formatName(kine.firstName, kine.lastName);
      const email = kine.email || 'contact@physiobader.com';
      const phone = kine.phone || '—';

      const kineAppointments = appointments
        .filter((appt) => String(appt.kine) === String(kine._id))
        .map((appt) => {
          const apptDate = new Date(appt.date);
          const isoDate = `${apptDate.getFullYear()}-${String(apptDate.getMonth() + 1).padStart(2, '0')}-${String(apptDate.getDate()).padStart(2, '0')}`;
          const startDate = new Date(`${isoDate}T${appt.time}`);
          const duration = appt.service?.duration || 60;
          const endDate = new Date(startDate.getTime() + duration * 60000);
          return { ...appt, startDate, endDate };
        })
        .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());

      const appointmentsToday = kineAppointments.length;
      const completedToday = kineAppointments.filter((appt) => appt.status === 'completed').length;
      const current = kineAppointments.find((appt) => now >= appt.startDate && now <= appt.endDate);
      const upcoming = kineAppointments.find((appt) => appt.startDate > now);

      let status = 'offline';
      if (current) {
        status = 'busy';
      } else if (appointmentsToday > 0) {
        status = upcoming ? 'active' : 'offline';
      }

      return {
        id: kine._id,
        name: fullName,
        email,
        phone,
        status,
        location: current?.room?.name || upcoming?.room?.name || null,
        currentPatient: current?.patient ? formatName(current.patient.firstName, current.patient.lastName) : null,
        appointmentsToday,
        completedToday,
        nextAppointment: upcoming
          ? {
              time: upcoming.time,
              patient: upcoming.patient ? formatName(upcoming.patient.firstName, upcoming.patient.lastName) : 'Patient',
              location: upcoming.room?.name || null
            }
          : null
      };
    });

    const summary = {
      active: rows.filter((row) => row.status === 'active').length,
      busy: rows.filter((row) => row.status === 'busy').length,
      offline: rows.filter((row) => row.status === 'offline').length,
      completed: rows.reduce((sum, row) => sum + row.completedToday, 0)
    };

    res.json({ success: true, data: rows, summary, date: start.toISOString() });
  } catch (error) {
    console.error('kine tracking error:', error);
    res.status(500).json({ message: 'Impossible de charger le suivi des kinés.' });
  }
};

module.exports = { getKineTracking };
