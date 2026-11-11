const Ajv = require('ajv');
const { fail, signDraft, readDraft } = require('./safety');
const catalog = require('./catalog');
const actions = require('./actions');
const ajv = new Ajv({ allErrors: true });
const str = { type: 'string', minLength: 1, maxLength: 200 };
const id = { type: 'string', pattern: '^[a-fA-F0-9]{24}$' };
const date = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const token = { type: 'string', minLength: 20, maxLength: 30000 };
const bool = { type: 'boolean' };
const mode = { enum: ['online', 'chamber'] };
const registry = {};
function register(name, properties, required, run, widget, uiOnly = false) {
  const schema = { type: 'object', properties, required, additionalProperties: false };
  registry[name] = { name, description: `${name}: live Niramoy data. ${uiOnly ? 'Explicit UI action only.' : 'Never invent missing fields.'}`, parametersJsonSchema: schema, validate: ajv.compile(schema), run, widget, uiOnly };
}
register('searchDoctors', { specialty: str, city: str, branchId: id, mode, maxFee: { type: 'number', minimum: 0, maximum: 100000 }, date }, [], catalog.searchDoctors, 'DOCTOR_CARDS');
register('getDoctorSlots', { doctorId: id, branchId: id, date, mode }, ['doctorId', 'date'], require('./slots').getDoctorSlots, 'BOOKING_STEPPER_WIDGET');
register('stageAppointmentBooking', { doctorId: id, branchId: id, date, time: str, mode, patientName: str, patientPhone: { type: 'string', pattern: '^\\+?[0-9 -]{7,25}$' }, note: { type: 'string', maxLength: 1000 } }, ['doctorId', 'branchId', 'date', 'time', 'mode'], actions.stageAppointmentBooking, 'BOOKING_CONFIRMATION_WIDGET');
register('confirmAndCreateAppointment', { bookingDraftToken: token, confirmed: { const: true } }, ['bookingDraftToken', 'confirmed'], actions.confirmAndCreateAppointment, 'APPOINTMENT_RESULT_WIDGET', true);
register('manageUserAppointment', { appointmentId: id, operation: { enum: ['STATUS', 'CANCEL', 'RESCHEDULE'] }, confirmed: bool, reason: str, date, time: str }, ['appointmentId', 'operation'], actions.manageUserAppointment, 'APPOINTMENT_RESULT_WIDGET');
register('searchMedicines', { query: str, alternativeTo: id }, [], async a => { if (!a.query && !a.alternativeTo) throw fail('Enter a medicine name'); return catalog.searchMedicines(a); }, 'MEDICINE_CARDS');
register('mutateCart', { operation: { enum: ['ADD', 'UPDATE_QTY', 'REMOVE', 'GET'] }, medicineId: id, pharmacyId: id, quantity: { type: 'integer', minimum: 1, maximum: 100 }, prescriptionId: id, reviewToken: token, manuallyVerified: bool }, ['operation'], async (a, ctx) => { if (a.operation !== 'GET' && (!a.medicineId || !a.pharmacyId || (a.operation !== 'REMOVE' && !a.quantity))) throw fail('Medicine, pharmacy and quantity are required'); return actions.mutateCart(a, ctx); }, 'CART_SUMMARY_WIDGET', true);
register('analyzeUploadedPrescription', { fileReference: token }, ['fileReference'], require('./prescriptions').analyzeUploadedPrescription, 'PRESCRIPTION_REVIEW_WIDGET');
register('queryHospitalsAndBeds', { city: str, facility: { enum: ['ICU', 'CCU', 'NICU', 'PICU', 'HDU', 'General'] }, emergencyOnly: bool }, [], catalog.queryHospitalsAndBeds, 'HOSPITAL_CARDS');
register('compareDiagnosticTests', { query: str, city: str }, ['query'], catalog.compareDiagnosticTests, 'DIAGNOSTIC_CARDS');
register('findAndBookAmbulance', { operation: { enum: ['SEARCH', 'STAGE', 'CONFIRM'] }, vehicleType: { enum: ['Basic', 'Cardiac/ICU', 'Freezer'] }, latitude: { type: 'number', minimum: -90, maximum: 90 }, longitude: { type: 'number', minimum: -180, maximum: 180 }, ambulanceId: str, pickup: str, destination: str, contactName: str, contactPhone: str, bookingDraftToken: token, confirmed: bool }, [], async (a, ctx) => {
  if (!a.operation || a.operation === 'SEARCH') return catalog.ambulances(a);
  if (a.operation === 'STAGE') {
    for (const key of ['ambulanceId', 'pickup', 'destination', 'contactName', 'contactPhone']) if (!a[key]) throw fail(`${key} is required`);
    const vehicle = await require('../../models/AmbulanceTracking').findOne({ ambulanceId: a.ambulanceId, verificationStatus: 'verified', status: 'available' }).lean();
    if (!vehicle) throw fail('Ambulance is unavailable', 409);
    return { ...a, bookingDraftToken: signDraft('ambulance', a, ctx.user), requiresConfirmation: true };
  }
  if (ctx.source !== 'ui' || a.confirmed !== true) throw fail('Use the confirm trip request button', 403);
  const draft = readDraft(a.bookingDraftToken, 'ambulance', ctx.user);
  const existing = await require('../../models/AmbulanceTrip').findOne({ patient: ctx.user._id, requestKey: draft.jti }).lean();
  if (existing) return { tripId: existing._id, status: existing.status };
  const trip = await actions.invoke(require('../../controllers/portalController').requestTrip, ctx, draft.data, {}, { 'idempotency-key': draft.jti });
  return { tripId: trip._id, status: trip.status, message: 'Request sent; call the provider to confirm dispatch.' };
}, 'AMBULANCE_CARDS');
register('queryNiramoyKnowledge', { query: str }, [], a => catalog.knowledge.filter(k => !a.query || `${k.name} ${k.text}`.toLowerCase().includes(a.query.toLowerCase())).length ? catalog.knowledge.filter(k => !a.query || `${k.name} ${k.text}`.toLowerCase().includes(a.query.toLowerCase())) : catalog.knowledge, 'KNOWLEDGE_CARDS');
async function execute(name, args, ctx) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw fail('Invalid tool arguments');
  if (Object.keys(args).some(k => /user_?id|patient_?id|owner/i.test(k))) throw fail('Identity must come from the verified session', 403);
  const tool = registry[name];
  if (!tool) throw fail('Unknown tool', 404);
  if (tool.uiOnly && ctx.source !== 'ui') throw fail('Explicit UI action is required', 403);
  if (!tool.validate(args)) throw fail('Invalid tool parameters');
  const data = await tool.run(args, ctx);
  return { widget: tool.widget, data };
}
const declarations = () => Object.values(registry).filter(t => !t.uiOnly).map(({ name, description, parametersJsonSchema }) => ({ name, description, parametersJsonSchema }));
module.exports = { execute, declarations, registry, id };
