const CATEGORIES = ['doctor_appointment', 'video_consultation', 'pharmacy_order', 'ambulance', 'diagnostic_test', 'hospital_admission', 'hospital_bed', 'blood_service'];
function invalid(message) { const error = new Error(message); error.statusCode = 422; return error; }
function integer(value, name, max = 100000000000) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > max) throw invalid(`Invalid ${name}`);
  return value;
}
function minor(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0 || amount > 1000000000) throw invalid('Invalid BDT amount');
  const result = Math.round((amount + Number.EPSILON) * 100);
  if (Math.abs(amount * 100 - result) > 0.00001) throw invalid('BDT supports at most two decimal places');
  return result;
}
function validatePolicy(input) {
  if (!CATEGORIES.includes(input.category)) throw invalid('Unknown service category');
  if (!['percentage', 'fixed', 'combined'].includes(input.mode)) throw invalid('Unknown fee mode');
  const basisPoints = integer(input.basisPoints, 'percentage basis points', 10000);
  const fixedMinor = integer(input.fixedMinor, 'fixed fee');
  const minimumMinor = integer(input.minimumMinor, 'minimum fee');
  const maximumMinor = input.maximumMinor == null ? null : integer(input.maximumMinor, 'maximum fee');
  if (maximumMinor != null && maximumMinor < minimumMinor) throw invalid('Maximum must be at least minimum');
  if (input.mode === 'fixed' && basisPoints !== 0) throw invalid('Fixed fees cannot include a percentage');
  if (input.mode === 'percentage' && fixedMinor !== 0) throw invalid('Percentage fees cannot include a fixed amount');
  if (typeof input.active !== 'boolean') throw invalid('Active must be a boolean');
  const effectiveAt = new Date(input.effectiveAt);
  if (!Number.isFinite(effectiveAt.getTime())) throw invalid('Invalid effective date');
  if (typeof input.reason !== 'string' || input.reason.trim().length < 10 || input.reason.length > 500) throw invalid('A reason of 10–500 characters is required');
  return { category: input.category, mode: input.mode, basisPoints, fixedMinor, minimumMinor, maximumMinor, active: input.active, effectiveAt, reason: input.reason.trim() };
}
function calculateFee(grossMinor, policy) {
  integer(grossMinor, 'gross amount');
  let fee = 0;
  if (policy?.active) {
    integer(policy.basisPoints, 'basis points', 10000);
    integer(policy.fixedMinor, 'fixed fee');
    // Integer half-up rounding; all persisted values are poisha.
    fee = Math.floor((grossMinor * policy.basisPoints + 5000) / 10000) + policy.fixedMinor;
    fee = Math.max(policy.minimumMinor || 0, fee);
    if (policy.maximumMinor != null) fee = Math.min(policy.maximumMinor, fee);
    fee = Math.min(grossMinor, fee);
  }
  return { grossMinor, feeMinor: fee, providerMinor: grossMinor - fee, gatewayFeeMinor: null, currency: 'BDT' };
}
function dateRange(query = {}, now = new Date()) {
  const day = new Date(now.getTime() + 21600000).toISOString().slice(0, 10);
  let start = new Date(`${day}T00:00:00+06:00`), end = new Date(start.getTime() + 86400000);
  switch (query.range || '30d') {
    case 'today': break;
    case '7d': start = new Date(end - 7 * 86400000); break;
    case '30d': start = new Date(end - 30 * 86400000); break;
    case 'month': start = new Date(`${day.slice(0, 7)}-01T00:00:00+06:00`); break;
    case 'previous': {
      end = new Date(`${day.slice(0, 7)}-01T00:00:00+06:00`);
      const previous = new Date(end.getTime() + 21600000); previous.setUTCMonth(previous.getUTCMonth() - 1);
      start = new Date(previous.getTime() - 21600000); break;
    }
    case 'custom': {
      for (const key of ['startDate', 'endDate']) {
        if (typeof query[key] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(query[key]) || !Number.isFinite(Date.parse(`${query[key]}T00:00:00Z`)) || new Date(`${query[key]}T00:00:00Z`).toISOString().slice(0,10) !== query[key]) throw invalid('Valid start and end dates are required');
      }
      start = new Date(`${query.startDate}T00:00:00+06:00`);
      end = new Date(new Date(`${query.endDate}T00:00:00+06:00`).getTime() + 86400000); break;
    }
    default: throw invalid('Unknown date range');
  }
  if (!(end > start) || end - start > 366 * 86400000) throw invalid('Date range must be between 1 and 366 days');
  return { $gte: start, $lt: end };
}
function csvCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
module.exports = { CATEGORIES, integer, minor, validatePolicy, calculateFee, dateRange, csvCell, invalid };
