const FeePolicy = require('../models/FeePolicy');
const LedgerEntry = require('../models/LedgerEntry');
const { minor, calculateFee } = require('../utils/finance');
const DEFAULT_TEN_PERCENT_POLICY = {
  mode: 'percentage',
  basisPoints: 1000, // Standard 10% platform commission when no custom FeePolicy override exists
  fixedMinor: 0,
  minimumMinor: 0,
  maximumMinor: null,
  active: true
};

async function snapshot(amount, category, now = new Date()) {
  const policy = await FeePolicy.findOne({ category, effectiveAt: { $lte: now } }).sort({ effectiveAt: -1 }).lean();
  const effectivePolicy = policy || DEFAULT_TEN_PERCENT_POLICY;
  return {
    ...calculateFee(minor(Number(amount)), effectivePolicy),
    category,
    policyVersion: policy ? String(policy._id) : 'default-10pct',
    policy: policy || null,
    acceptedAt: now
  };
}
// Run inside the same transaction as the verified Payment transition.
async function recordReceipt(payment, session) {
  if (!payment.fee_snapshot || !['live', 'sandbox'].includes(payment.payment_environment)) return; // Historical rates and environment cannot be reconstructed safely.
  const s = payment.fee_snapshot;
  await LedgerEntry.create([{
    payment: payment._id, eventKey: `payment:${payment._id}`, kind: 'payment_verified',
    category: payment.service_type, currency: 'BDT', grossMinor: s.grossMinor,
    feeMinor: s.feeMinor, providerMinor: s.providerMinor, gatewayFeeMinor: null,
    policyVersion: s.policyVersion, providerId: payment.provider_id,
    occurredAt: payment.paid_at, environment: payment.payment_environment
  }], { session });
}
module.exports = { snapshot, recordReceipt };
