const Appointment = require('../../models/Appointment');
const Prescription = require('../../models/Prescription');
const Medicine = require('../../models/Medicine');
const { fail, signDraft, readDraft } = require('./safety');
const { getDoctorSlots, slotInstant } = require('./slots');
const { offersFor } = require('./catalog');
function invoke(controller, ctx, body, params = {}, headers = {}) {
  return new Promise((resolve, reject) => {
    let status = 200;
    const req = { user: { ...ctx.user, id: String(ctx.user._id) }, body, params, get: name => headers[name.toLowerCase()], headers };
    const res = { status(n) { status = n; return this; }, json(value) { status >= 400 || value.success === false ? reject(fail(value.message || 'Request failed', status)) : resolve(value.data ?? value); } };
    Promise.resolve(controller(req, res, reject)).catch(reject);
  });
}
async function stageAppointmentBooking(args, ctx) {
  if (!ctx.user?._id) throw fail('Sign in to book an appointment', 401);
  const result = await getDoctorSlots(args);
  const slot = result.slots.find(s => s.branchId === args.branchId && s.time === args.time);
  if (!slot) throw fail('Slot is no longer available', 409);
  const patientName = args.patientName || ctx.user.name, patientPhone = args.patientPhone || ctx.user.phone;
  if (!patientName || !patientPhone) throw fail('Patient name and phone are required');
  const data = { ...args, patientName, patientPhone, fee: slot.fee };
  return { ...data, doctorName: result.doctorName, branchName: slot.branchName, bookingDraftToken: signDraft('appointment', data, ctx.user), expiresInSeconds: 600 };
}
async function confirmAndCreateAppointment(args, ctx) {
  if (ctx.source !== 'ui' || args.confirmed !== true) throw fail('Use the confirmation button to create the appointment', 403);
  const draft = readDraft(args.bookingDraftToken, 'appointment', ctx.user);
  let appt = await Appointment.findOne({ patientId: ctx.user._id, agentRequestKey: draft.jti });
  if (!appt) {
    const a = draft.data;
    const result = await getDoctorSlots(a);
    const slot = result.slots.find(s => s.branchId === a.branchId && s.time === a.time);
    if (!slot) {
      // A concurrent retry may have committed between our first lookup and the slot query.
      const committed = await Appointment.findOne({ patientId: ctx.user._id, agentRequestKey: draft.jti });
      if (committed) return { appointmentId: committed._id, status: committed.status, fee: committed.consultationFee, paymentRequired: committed.paymentStatus !== 'PAID', paymentEndpoint: '/api/payments/sslcommerz/initiate' };
      throw fail('Slot is no longer available. Choose another slot.', 409);
    }
    if (slot.fee !== a.fee) throw fail('Fee changed. Review a new booking draft.', 409);
    await Appointment.updateMany({ doctorId: a.doctorId, status: { $in: ['PENDING_PAYMENT', 'awaiting_payment'] }, holdExpiresAt: { $lt: new Date() } }, { $set: { status: 'EXPIRED', paymentStatus: 'FAILED' } });
    try {
      appt = await Appointment.create({ agentRequestKey: draft.jti, patientId: ctx.user._id, doctorId: a.doctorId, branchId: a.branchId, appointmentDate: new Date(a.date), time_slot: a.time, consultationFee: slot.fee, consultation_fee: slot.fee, appointmentType: a.mode === 'online' ? 'online' : 'chamber', patientName: a.patientName, patientPhone: a.patientPhone, patientEmail: ctx.user.email, consultationReason: a.note || '', status: slot.fee === 0 ? 'CONFIRMED' : 'PENDING_PAYMENT', paymentStatus: slot.fee === 0 ? 'PAID' : 'PENDING', holdExpiresAt: new Date(Date.now() + 900000) });
    } catch (err) {
      if (err.code !== 11000) throw err;
      appt = await Appointment.findOne({ patientId: ctx.user._id, agentRequestKey: draft.jti });
      if (!appt) throw fail('Slot was just booked by another patient', 409);
    }
  }
  return { appointmentId: appt._id, status: appt.status, fee: appt.consultationFee, paymentRequired: appt.paymentStatus !== 'PAID', paymentEndpoint: '/api/payments/sslcommerz/initiate' };
}
async function manageUserAppointment(a, ctx) {
  if (!ctx.user?._id) throw fail('Sign in to view appointments', 401);
  const appt = await Appointment.findById(a.appointmentId);
  if (!appt || String(appt.patientId || appt.patient_id) !== String(ctx.user._id)) throw fail('Appointment access denied', 403);
  if (a.operation === 'STATUS') return { appointmentId: appt._id, date: appt.appointmentDate, time: appt.time_slot, status: appt.status, paymentStatus: appt.paymentStatus };
  if (ctx.source !== 'ui' || a.confirmed !== true) throw fail('Explicit confirmation is required', 403);
  const instant = slotInstant(appt.appointmentDate.toISOString().slice(0, 10), appt.time_slot);
  if (!Number.isFinite(instant) || instant - Date.now() < (Number(process.env.AI_CANCEL_WINDOW_HOURS) || 24) * 3600000) throw fail('The appointment change window has closed. Contact support.', 409);
  if (a.operation === 'CANCEL') {
    const cancelled = await invoke(require('../../controllers/appointmentController').cancelAppointment, ctx, { cancel_reason: a.reason }, { id: a.appointmentId });
    return { appointmentId: cancelled._id, status: cancelled.status, date: cancelled.appointmentDate, time: cancelled.time_slot };
  }
  if (['PAID', 'paid'].includes(appt.paymentStatus) || !['PENDING_PAYMENT', 'awaiting_payment'].includes(appt.status)) throw fail('Contact support to reschedule this appointment', 409);
  const slots = await getDoctorSlots({ doctorId: String(appt.doctorId), branchId: String(appt.branchId), date: a.date, mode: appt.appointmentType === 'online' ? 'online' : 'chamber' });
  const slot = slots.slots.find(s => s.time === a.time);
  if (!slot || slot.fee !== appt.consultationFee) throw fail('New slot or fee requires a new booking', 409);
  try {
    const result = await Appointment.findOneAndUpdate({ _id: appt._id, status: appt.status, paymentStatus: appt.paymentStatus }, { $set: { appointmentDate: new Date(a.date), appointment_date: new Date(a.date), time_slot: a.time, startTime: a.time } }, { new: true });
    if (!result) throw fail('Appointment changed. Refresh and retry.', 409);
    return { appointmentId: result._id, status: result.status, date: result.appointmentDate, time: result.time_slot };
  } catch (e) { if (e.code === 11000) throw fail('Slot already booked', 409); throw e; }
}
async function mutateCart(a, ctx) {
  if (ctx.source !== 'ui') throw fail('Use the medicine card to update your cart', 403);
  const map = new Map();
  for (const item of ctx.cart || []) map.set(`${item.medicineId}:${item.pharmacyId}`, { medicineId: item.medicineId, pharmacyId: item.pharmacyId, quantity: (map.get(`${item.medicineId}:${item.pharmacyId}`)?.quantity || 0) + item.quantity });
  const key = `${a.medicineId}:${a.pharmacyId}`;
  if (a.operation === 'REMOVE') map.delete(key);
  if (['ADD', 'UPDATE_QTY'].includes(a.operation)) map.set(key, { medicineId: a.medicineId, pharmacyId: a.pharmacyId, quantity: a.operation === 'ADD' ? (map.get(key)?.quantity || 0) + a.quantity : a.quantity });
  if (map.size > 50) throw fail('Cart has too many items');
  const items = [];
  for (const row of map.values()) {
    const medicine = await Medicine.findOne({ _id: row.medicineId, is_active: true, publication_status: 'published' }).lean();
    const offer = (await offersFor(row.medicineId)).find(o => String(o.pharmacy._id) === row.pharmacyId);
    if (!medicine || !offer || row.quantity > offer.quantity) throw fail('Stock changed. Review this item in your cart.', 409);
    if (medicine.requires_prescription !== false) {
      const rx = ctx.user && await Prescription.findOne({ _id: a.prescriptionId, patient_id: ctx.user._id, is_verified: true, verified_by: { $ne: null } }).lean();
      const normalized = value => String(value).toLowerCase().replace(/\s+/g, '');
      const expectedName = normalized(medicine.brand_name).includes(normalized(medicine.strength)) ? normalized(medicine.brand_name) : normalized(`${medicine.brand_name} ${medicine.strength}`);
      if (!medicine.strength || !rx || !rx.medicines.some(m => normalized(m.medicine_name) === expectedName)) throw fail('A pharmacist-verified prescription matching the medicine name and strength is required', 403);
    }
    if (a.reviewToken && row.medicineId === a.medicineId) {
      const review = readDraft(a.reviewToken, 'prescription-review', ctx.user);
      const extracted = review.data.rows.find(r => r.matchedMedicineId === row.medicineId);
      if (!extracted || (extracted.requiresManualVerification && a.manuallyVerified !== true)) throw fail('Confirm the extracted medicine name and strength first', 403);
    }
    items.push({ ...row, brandName: medicine.brand_name, genericName: medicine.generic_name, strength: medicine.strength, dosageForm: medicine.dosage_form, requiresPrescription: medicine.requires_prescription !== false, unitPrice: offer.unitPrice, pharmacyName: offer.pharmacy.name, pharmacyArea: offer.pharmacy.area, pharmacyDeliveryFee: offer.pharmacy.delivery_fee, freeDeliveryAbove: offer.pharmacy.free_delivery_above });
  }
  return { items, total: items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0) };
}
module.exports = { invoke, stageAppointmentBooking, confirmAndCreateAppointment, manageUserAppointment, mutateCart };
