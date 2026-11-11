const Doctor = require('../../models/Doctor');
const Branch = require('../../models/DoctorBranch');
const Schedule = require('../../models/DoctorSchedule');
const Appointment = require('../../models/Appointment');
const { fail } = require('./safety');
function minutes(value) {
  const m = String(value).match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!m || +m[2] > 59 || (m[3] ? +m[1] < 1 || +m[1] > 12 : +m[1] > 23)) return NaN;
  return (m[3] ? +m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0) : +m[1]) * 60 + +m[2];
}
const label = n => `${String(Math.floor(n / 60) % 12 || 12).padStart(2, '0')}:${String(n % 60).padStart(2, '0')} ${n >= 720 ? 'PM' : 'AM'}`;
function dateValid(date) { return /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date; }
function slotInstant(date, time) { return Date.parse(`${date}T00:00:00+06:00`) + minutes(time) * 60000; }
async function getDoctorSlots({ doctorId, branchId, date, mode = 'chamber' }) {
  if (!dateValid(date)) throw fail('Use a valid YYYY-MM-DD date');
  const doctor = await Doctor.findOne({ _id: doctorId, is_active: true }).lean();
  if (!doctor) throw fail('Doctor not found', 404);
  if (mode === 'online' && !doctor.available_for_telemedicine) return { doctorId, date, slots: [] };
  const branches = await Branch.find({ doctorId, active: true, ...(branchId ? { _id: branchId } : {}) }).lean();
  const schedules = await Schedule.find({ doctorId, branchId: { $in: branches.map(b => b._id) }, active: true, dayOfWeek: new Date(date).getUTCDay(), consultationType: { $in: [mode === 'online' ? 'online' : 'in_person', 'both'] } }).lean();
  const booked = await Appointment.find({ $and: [ { $or: [{ doctorId }, { doctor_id: doctorId }] }, { $or: [{ appointmentDate: new Date(date) }, { appointment_date: new Date(date) }] } ], status: { $nin: ['CANCELLED', 'cancelled', 'EXPIRED', 'REFUNDED', 'RESCHEDULED'] } }).lean();
  const now = Date.now();
  const active = booked.filter(a => !(['PENDING_PAYMENT', 'awaiting_payment'].includes(a.status) && a.holdExpiresAt && +a.holdExpiresAt < now));
  const occupied = new Set(active.map(a => minutes(a.time_slot || a.startTime)));
  const slots = [];
  for (const s of schedules) {
    const b = branches.find(b => String(b._id) === String(s.branchId));
    if (!b || !Number.isFinite(b.consultationFee) || b.consultationFee < 0 || !Number.isInteger(s.slotDuration) || s.slotDuration < 5) continue;
    const capacity = s.maxPatients - active.filter(a => String(a.branchId || a.branch_id) === String(b._id)).length;
    if (capacity <= 0) continue;
    for (let n = minutes(s.startTime); n + s.slotDuration <= minutes(s.endTime); n += s.slotDuration) {
      if (occupied.has(n) || slotInstant(date, label(n)) <= now) continue;
      if (!slots.some(x => x.branchId === String(b._id) && x.time === label(n))) slots.push({ time: label(n), branchId: String(b._id), branchName: b.name, address: b.address, fee: b.consultationFee, mode });
    }
  }
  return { doctorId, doctorName: doctor.name, date, slots };
}
module.exports = { getDoctorSlots, minutes, label, slotInstant, dateValid };
