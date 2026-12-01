const mongoose = require('mongoose');
const FeePolicy = require('../models/FeePolicy');
const LedgerEntry = require('../models/LedgerEntry');
const AuditLog = require('../models/AuditLog');
const { validatePolicy, calculateFee, minor, dateRange, csvCell, invalid } = require('../utils/finance');
const { successResponse } = require('../utils/responseHelper');
const definitions = {
  users: ['User', 'name email phone role is_active is_verified createdAt hospital_id pharmacy_id', ['name', 'email', 'phone']],
  doctors: ['Doctor', 'name specialty phone email city workplace hospital_id user_id verified is_active consultation_fee createdAt', ['name', 'specialty', 'email', 'phone', 'workplace']],
  hospitals: ['Hospital', 'name area address phone email type facility_type is_active is_verified latitude longitude bed_capacity_total data_quality_status google_rating last_verified_date services createdAt', ['name', 'area', 'address', 'phone']],
  diagnostics: ['Hospital', 'name area address phone type facility_type is_active is_verified latitude longitude google_rating google_review_count open_status createdAt', ['name', 'area', 'phone']],
  pharmacies: ['Pharmacy', 'name area address phone owner_id owner_user_id ownerUserId is_active is_verified createdAt', ['name', 'area', 'phone']],
  medicines: ['Medicine', 'brand_name generic_name strength category requires_prescription is_active createdAt', ['brand_name', 'generic_name', 'category']],
  inventory: ['PharmacyInventory', 'pharmacy_id medicine_id stock_quantity reserved_quantity available_quantity unit_price stock_status expiry_date createdAt', ['stock_status']],
  orders: ['PharmacyOrder', 'order_number patient_id pharmacy_id subtotal total_amount status payment_status payment_method prescription_required prescription_verified createdAt timeline', ['order_number']],
  ambulances: ['AmbulanceTracking', 'ambulanceId driverId vehicleNumber providerName ambulanceType registrationNumber verificationStatus status isTrackingActive lastUpdatedAt createdAt', ['ambulanceId', 'vehicleNumber', 'providerName']],
  appointments: ['Appointment', 'appointmentId serialNumber patientId patient_id patientName patientEmail patientPhone doctorId doctor_id branchId hospital_id appointmentDate time_slot status paymentStatus consultationFee createdAt cancelled_at completed_at', ['appointmentId', 'serialNumber', 'patientName', 'patientEmail', 'patientPhone']],
  payments: ['Payment', 'payment_number customer_name patient_id appointment_id order_id transaction_id amount currency status gateway service_type fee_snapshot provider_id payment_environment verified_at paid_at createdAt status_history', ['payment_number', 'transaction_id', 'customer_name']],
  refunds: ['Refund', 'payment_id requested_amount approved_amount currency status reason processed_at createdAt', ['status']],
  audit: ['AuditLog', 'actor_id actor_name actor_role action resource_type resource_id old_value new_value detail createdAt', ['actor_name', 'action', 'resource_type']],
  notifications: ['Notification', 'title type is_read createdAt user_id', ['title', 'type']]
};
for (const [name] of Object.values(definitions)) require(`../models/${name}`);
require('../models/DoctorBranch');
function configuration(key) {
  if (!Object.hasOwn(definitions, key)) throw invalid('Unknown collection');
  const [name, projection, searchFields] = definitions[key];
  return { Model: mongoose.model(name), projection, searchFields };
}
function queryFilter(key, query) {
  const { searchFields } = configuration(key);
  const filter = { createdAt: dateRange(query) };
  if (key === 'diagnostics') filter.facility_type = 'diagnostic_center';
  if (query.search) {
    if (typeof query.search !== 'string' || query.search.length > 100) throw invalid('Search is limited to 100 characters');
    const term = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = searchFields.map(field => ({ [field]: { $regex: term, $options: 'i' } }));
  }
  if (query.status) {
    if (typeof query.status !== 'string' || query.status.length > 40) throw invalid('Invalid status');
    if (['users', 'doctors', 'hospitals', 'pharmacies', 'diagnostics', 'medicines'].includes(key)) {
      if (!['active', 'inactive'].includes(query.status)) throw invalid('Invalid account status');
      filter.is_active = query.status === 'active';
    } else filter.status = query.status;
  }
  for (const field of ['role', 'specialty', 'area']) if (query[field]) {
    if (typeof query[field] !== 'string' || query[field].length > 100) throw invalid('Invalid filter');
    filter[field] = query[field];
  }
  if (query.verified) filter[key === 'doctors' ? 'verified' : 'is_verified'] = query.verified === 'true';
  if (key === 'inventory' && query.lowStock === 'true') filter.$expr = { $lte: ['$stock_quantity', '$reorder_level'] };
  if (query.paymentStatus) {
    if (typeof query.paymentStatus !== 'string' || query.paymentStatus.length > 40) throw invalid('Invalid payment status');
    filter[key === 'appointments' ? 'paymentStatus' : 'payment_status'] = query.paymentStatus;
  }
  for (const field of ['patient_id', 'doctorId', 'pharmacy_id', 'hospital_id', 'branchId', 'provider_id']) if (query[field]) {
    if (!mongoose.isObjectIdOrHexString(query[field])) throw invalid('Invalid reference ID');
    const reference = new mongoose.Types.ObjectId(query[field]);
    if (key === 'appointments' && ['patient_id','doctorId'].includes(field)) {
      const aliases = field === 'patient_id' ? ['patientId','patient_id'] : ['doctorId','doctor_id'];
      (filter.$and ||= []).push({ $or: aliases.map(alias => ({ [alias]: reference })) });
    } else filter[key === 'appointments' && field === 'hospital_id' ? 'facility_id' : field] = reference;
  }
  return filter;
}
function pagination(query) {
  const page = Number(query.page || 1), limit = Number(query.limit || 20);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw invalid('Invalid pagination');
  return { page, limit, skip: (page - 1) * limit };
}
function references(query, key) {
  if (key === 'appointments') return query.populate('doctorId doctor_id', 'name specialty').populate('patientId patient_id', 'name email phone').populate('branchId', 'name address');
  if (key === 'payments') return query.populate('patient_id', 'name').populate('appointment_id', 'appointmentId serialNumber');
  if (key === 'doctors') return query.populate('hospital_id', 'name area').populate('user_id', 'name email phone is_active');
  if (key === 'pharmacies') return query.populate('owner_id owner_user_id ownerUserId', 'name email phone');
  if (key === 'inventory') return query.populate('medicine_id', 'brand_name generic_name').populate('pharmacy_id', 'name');
  if (key === 'ambulances') return query.populate('driverId', 'name phone');
  return query;
}
exports.list = async (req, res, next) => {
  try {
    const key = req.params.collection, { Model, projection } = configuration(key);
    const filter = queryFilter(key, req.query), { page, limit, skip } = pagination(req.query);
    const sort = req.query.sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };
    const [rows, total] = await Promise.all([references(Model.find(filter).select(projection).sort(sort).skip(skip).limit(limit), key).lean(), Model.countDocuments(filter)]);
    return successResponse(res, { rows, total, page, limit }, 'Records retrieved');
  } catch (error) { next(error); }
};
exports.detail = async (req, res, next) => {
  try {
    const key = req.params.collection, { Model, projection } = configuration(key);
    if (!mongoose.isObjectIdOrHexString(req.params.id)) throw invalid('Invalid record ID');
    const record = await references(Model.findById(req.params.id).select(projection), key).lean();
    if (!record) return res.status(404).json({ success: false, message: 'Record not found' });
    const id = record._id, related = {};
    let appointmentFilter, paymentFilter;
    if (key === 'users') { appointmentFilter = { $or: [{ patientId: id }, { patient_id: id }] }; paymentFilter = { patient_id: id }; }
    if (key === 'doctors') { appointmentFilter = { $or: [{ doctorId: id }, { doctor_id: id }] }; paymentFilter = { provider_id: id }; related.branches = await mongoose.model('DoctorBranch').find({ doctorId: id }).select('name address phone consultationFee').limit(25).lean(); }
    if (key === 'hospitals' || key === 'diagnostics') { appointmentFilter = { facility_id: id }; paymentFilter = { hospital_id: id }; }
    if (appointmentFilter) related.appointments = await mongoose.model('Appointment').find(appointmentFilter).select(definitions.appointments[1]).sort({ createdAt: -1 }).limit(25).lean();
    if (paymentFilter) related.payments = await mongoose.model('Payment').find(paymentFilter).select(definitions.payments[1]).sort({ createdAt: -1 }).limit(25).lean();
    if (key === 'pharmacies') {
      related.orders = await mongoose.model('PharmacyOrder').find({ pharmacy_id: id }).select(definitions.orders[1]).sort({ createdAt: -1 }).limit(25).lean();
      related.inventory = await mongoose.model('PharmacyInventory').find({ pharmacy_id: id }).select(definitions.inventory[1]).sort({ stock_quantity: 1 }).limit(25).lean();
    }
    if (key === 'payments') related.ledger = await LedgerEntry.find({ payment: id }).sort({ occurredAt: -1 }).limit(25).lean();
    if (['doctors', 'pharmacies'].includes(key)) related.earnings = await LedgerEntry.aggregate([{ $match: { providerId: id, environment: 'live' } }, { $group: { _id: null, grossMinor: { $sum: '$grossMinor' }, feeMinor: { $sum: '$feeMinor' }, providerMinor: { $sum: '$providerMinor' } } }]);
    related.audit = await AuditLog.find({ resource_id: id }).select(definitions.audit[1]).sort({ createdAt: -1 }).limit(25).lean();
    await AuditLog.create({ actor_id: req.user._id, actor_role: req.user.role, action: 'ADMIN_RECORD_VIEWED', resource_type: Model.modelName, resource_id: id, detail: 'Permitted administrative fields viewed' });
    return successResponse(res, { record, related, relatedLimit: 25, payouts: 'Unavailable: no verified payout integration' });
  } catch (error) { next(error); }
};
exports.setStatus = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const key = req.params.collection;
    if (!['users', 'doctors', 'hospitals', 'pharmacies', 'diagnostics'].includes(key)) throw invalid('Status changes are not supported for this collection');
    if (!mongoose.isObjectIdOrHexString(req.params.id) || typeof req.body.active !== 'boolean') throw invalid('Invalid status update');
    const { Model } = configuration(key);
    await session.withTransaction(async () => {
      const record = await Model.findById(req.params.id).session(session);
      if (!record) throw invalid('Record not found');
      if (key === 'users' && ['super_admin', 'compliance_auditor'].includes(record.role)) throw invalid('Administrator account suspension requires a separate owner workflow');
      const before = record.is_active;
      record.is_active = req.body.active;
      if (key === 'pharmacies') record.active = req.body.active;
      await record.save({ session });
      if (key === 'doctors' && record.user_id) await mongoose.model('User').updateOne({ _id: record.user_id, role: { $in: ['doctor', 'specialist_doctor'] } }, { $set: { is_active: req.body.active } }, { session });
      await AuditLog.create([{ actor_id: req.user._id, actor_role: req.user.role, action: 'ADMIN_STATUS_CHANGED', resource_type: Model.modelName, resource_id: record._id, old_value: { is_active: before }, new_value: { is_active: req.body.active }, detail: req.body.reason }], { session });
    });
    return successResponse(res, { active: req.body.active });
  } catch (error) { next(error); } finally { await session.endSession(); }
};
exports.policies = async (req, res, next) => {
  try { return successResponse(res, await FeePolicy.find().sort({ effectiveAt: -1 }).limit(100).lean()); } catch (error) { next(error); }
};
exports.verifyListing = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const key = req.params.collection;
    if (!['doctors','hospitals','diagnostics','pharmacies','ambulances'].includes(key) || typeof req.body.verified !== 'boolean' || !mongoose.isObjectIdOrHexString(req.params.id)) throw invalid('Invalid verification decision');
    const { Model } = configuration(key), field = key === 'doctors' ? 'verified' : key === 'ambulances' ? 'verificationStatus' : 'is_verified';
    await session.withTransaction(async () => {
      const record = await Model.findById(req.params.id).session(session);
      if (!record) throw invalid('Record not found');
      const before = record[field]; record[field] = key === 'ambulances' ? (req.body.verified ? 'verified' : 'unverified') : req.body.verified;
      if (Model.modelName === 'Hospital') { record.verification_level = req.body.verified ? 'admin_verified' : 'unverified'; record.verified_by = req.user._id; record.verified_at = new Date(); }
      await record.save({ session });
      await AuditLog.create([{ actor_id: req.user._id, actor_role: req.user.role, action: 'ADMIN_VERIFICATION_DECISION', resource_type: Model.modelName, resource_id: record._id, old_value: { [field]: before }, new_value: { [field]: req.body.verified }, detail: req.body.reason }], { session });
    });
    return successResponse(res, { verified: req.body.verified });
  } catch(error) { next(error); } finally { await session.endSession(); }
};
exports.preview = (req, res, next) => {
  try { const policy = validatePolicy(req.body); return successResponse(res, calculateFee(minor(req.body.amount), policy)); } catch (error) { next(error); }
};
exports.createPolicy = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const data = validatePolicy(req.body);
    if (data.effectiveAt < new Date()) throw invalid('Effective time must be in the future');
    let created;
    await session.withTransaction(async () => {
      const previous = await FeePolicy.findOne({ category: data.category }).sort({ effectiveAt: -1 }).session(session);
      [created] = await FeePolicy.create([{ ...data, actor: req.user._id, previousPolicy: previous?._id }], { session });
      await AuditLog.create([{ actor_id: req.user._id, actor_role: req.user.role, action: 'FEE_POLICY_CREATED', resource_type: 'FeePolicy', resource_id: created._id, old_value: previous?.toObject(), new_value: data, detail: data.reason }], { session });
    });
    return successResponse(res, created, 'Future fee policy created', 201);
  } catch (error) { next(error); } finally { await session.endSession(); }
};
function ledgerFilter(query) {
  const env = query.environment === 'all'
    ? { $in: ['live', 'sandbox'] }
    : (query.environment === 'sandbox' ? 'sandbox' : 'live');
  const filter = { occurredAt: dateRange(query), environment: env };
  if (query.category) { if (typeof query.category !== 'string' || query.category.length > 40) throw invalid('Invalid category'); filter.category = query.category; }
  if (query.provider_id) { if (!mongoose.isObjectIdOrHexString(query.provider_id)) throw invalid('Invalid provider'); filter.providerId = new mongoose.Types.ObjectId(query.provider_id); }
  return filter;
}
exports.account = async (req, res, next) => {
  try {
    const filter = ledgerFilter(req.query), { page, limit, skip } = pagination(req.query);
    const group = { grossMinor: { $sum: '$grossMinor' }, feeMinor: { $sum: '$feeMinor' }, providerMinor: { $sum: '$providerMinor' }, count: { $sum: 1 } };
    const [totals, daily, categories, rows, total, unclassified, pending, refunds] = await Promise.all([
      LedgerEntry.aggregate([{ $match: filter }, { $group: { _id: null, ...group } }]),
      LedgerEntry.aggregate([{ $match: filter }, { $group: { _id: { $dateToString: { date: '$occurredAt', format: '%Y-%m-%d', timezone: 'Asia/Dhaka' } }, ...group } }, { $sort: { _id: 1 } }]),
      LedgerEntry.aggregate([{ $match: filter }, { $group: { _id: '$category', ...group } }]),
      LedgerEntry.find(filter).sort({ occurredAt: -1, _id: -1 }).skip(skip).limit(limit).lean(), LedgerEntry.countDocuments(filter),
      mongoose.model('Payment').countDocuments({ createdAt: filter.occurredAt, status: { $in: ['successful', 'PAID', 'refunded', 'partially_refunded'] }, $or: [{ fee_snapshot: null }, { verified_at: null }] }),
      mongoose.model('Payment').aggregate([{ $match: { createdAt: filter.occurredAt, payment_environment: filter.environment, status: { $in: ['pending', 'initiated', 'processing', 'PENDING'] }, ...(filter.category ? { service_type: filter.category } : {}) } }, { $group: { _id: null, feeMinor: { $sum: '$fee_snapshot.feeMinor' } } }]),
      mongoose.model('Refund').countDocuments({ status: 'completed', processed_at: filter.occurredAt })
    ]);
    return successResponse(res, { totals: totals[0] || { grossMinor: 0, feeMinor: 0, providerMinor: 0, count: 0 }, daily, categories, rows, total, page, limit, pendingFeeMinor: pending[0]?.feeMinor || 0, unclassifiedPayments: unclassified, completedRefundsNeedingReconciliation: refunds, netRevenueMinor: refunds ? null : totals[0]?.feeMinor || 0, gatewayFees: null, settledFees: null, providerPayouts: null, outstandingLiabilities: null, basis: 'Verified gateway receipts; settlement and gateway charges unavailable. Net shown before gateway charges, taxes and operating costs; unavailable when completed refunds require allocation.' });
  } catch (error) { next(error); }
};
exports.overview = async (req, res, next) => {
  try {
    const range = dateRange(req.query);
    const counters = { users: 'User', doctors: 'Doctor', hospitals: 'Hospital', pharmacies: 'Pharmacy', medicines: 'Medicine', appointments: 'Appointment', payments: 'Payment', orders: 'PharmacyOrder', ambulanceVehicles: 'AmbulanceTracking', branches: 'DoctorBranch' };
    const counts = Object.fromEntries(await Promise.all(Object.entries(counters).map(async ([key, name]) => [key, await mongoose.model(name).countDocuments(['appointments','payments','orders'].includes(key) ? { createdAt: range } : {})])));
    counts.patients = await mongoose.model('User').countDocuments({ role: 'patient' });
    counts.diagnostics = await mongoose.model('Hospital').countDocuments({ facility_type: 'diagnostic_center' });
    const statuses = await mongoose.model('Appointment').aggregate([{ $match: { createdAt: range } }, { $group: { _id: { $toLower: '$status' }, count: { $sum: 1 } } }]);
    for (const status of ['completed','cancelled','pending_payment','confirmed']) counts[`appointments_${status}`] = statuses.find(s => s._id === status)?.count || 0;
    const charts = {};
    for (const [key, name] of Object.entries({ registrations: 'User', appointments: 'Appointment', orders: 'PharmacyOrder', payments: 'Payment' })) {
      charts[key] = await mongoose.model(name).aggregate([{ $match: { createdAt: range } }, { $group: { _id: { day: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Dhaka' } }, status: { $ifNull: ['$status', 'registered'] } }, count: { $sum: 1 } } }, { $sort: { '_id.day': 1 } }]);
    }
    const recentPayments = await mongoose.model('Payment')
      .find({ createdAt: range })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('payment_number transaction_id customer_name service_type amount currency status payment_environment fee_snapshot paid_at createdAt')
      .lean();
    return successResponse(res, { counts, charts, recentPayments, database: mongoose.connection.readyState === 1 ? 'connected' : 'unavailable', generatedAt: new Date(), timeZone: 'Asia/Dhaka' });
  } catch (error) { next(error); }
};
exports.export = async (req, res, next) => {
  try {
    const summary = req.params.collection === 'fee-summary';
    const ledger = req.params.collection === 'ledger' || summary;
    const key = req.params.collection;
    const { Model, projection } = ledger ? { Model: LedgerEntry, projection: 'eventKey category currency grossMinor feeMinor providerMinor environment occurredAt settlementStatus' } : configuration(key);
    const filter = ledger ? ledgerFilter(req.query) : queryFilter(key, req.query);
    // Exports intentionally exclude all patient contact and medical data.
    const allowed = ledger ? projection : { payments: 'payment_number amount currency status gateway service_type createdAt', appointments: 'appointmentId status paymentStatus appointmentDate createdAt', orders: 'order_number total_amount status payment_status createdAt', refunds: 'requested_amount approved_amount currency status processed_at createdAt' }[key];
    if (!allowed) throw invalid('Export is not supported for this collection');
    let rows = summary ? [] : await Model.find(filter).select(allowed).sort({ createdAt: -1 }).limit(5001).lean();
    if (rows.length > 5000) throw invalid('Export exceeds 5000 records. Narrow the date range.');
    let fields = allowed.split(' ');
    if (summary) {
      const format = req.query.group === 'month' ? '%Y-%m' : '%Y-%m-%d';
      rows = await LedgerEntry.aggregate([{ $match: filter }, { $group: { _id: { period: { $dateToString: { date: '$occurredAt', format, timezone: 'Asia/Dhaka' } }, category: '$category' }, grossMinor: { $sum: '$grossMinor' }, feeMinor: { $sum: '$feeMinor' }, providerMinor: { $sum: '$providerMinor' }, transactions: { $sum: 1 } } }, { $sort: { '_id.period': 1, '_id.category': 1 } }]);
      rows = rows.map(row => ({ ...row, period: row._id.period, category: row._id.category }));
      fields = ['period','category','transactions','grossMinor','feeMinor','providerMinor'];
    }
    const stamp = new Date().toISOString();
    const output = [['generatedAt', 'currency', 'timezone', 'filters', ...fields], ...rows.map(row => [stamp, 'BDT', 'Asia/Dhaka', JSON.stringify(req.query), ...fields.map(field => row[field] instanceof Date ? row[field].toISOString() : row[field])])].map(row => row.map(csvCell).join(',')).join('\r\n');
    await AuditLog.create({ actor_id: req.user._id, actor_role: req.user.role, action: 'ADMIN_REPORT_EXPORTED', detail: `${key}: ${rows.length} records; ${stamp}` });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', `attachment; filename="niramoy-${key}.csv"`); return res.send(output);
  } catch (error) { next(error); }
};
exports.definitions = definitions;
