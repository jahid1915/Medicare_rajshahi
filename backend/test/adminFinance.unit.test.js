const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculateFee, validatePolicy, minor, dateRange, csvCell } = require('../utils/finance');
const policy = { category:'doctor_appointment',mode:'percentage',basisPoints:1000,fixedMinor:0,minimumMinor:0,maximumMinor:null,active:true,effectiveAt:'2027-01-01T00:00:00Z',reason:'Approved provider contract' };
test('1000 BDT at 10% gives 100 fee and 900 provider entitlement', () => {
  const result = calculateFee(minor(1000),policy);
  assert.equal(result.feeMinor,10000); assert.equal(result.providerMinor,90000); assert.equal(result.gatewayFeeMinor,null);
});
test('fixed and combined calculations use integer poisha', () => {
  assert.equal(calculateFee(100000,{...policy,basisPoints:0,fixedMinor:2500}).feeMinor,2500);
  assert.equal(calculateFee(100000,{...policy,fixedMinor:2500}).feeMinor,12500);
});
test('half-poisha rounds up; minimum and maximum never exceed gross', () => {
  assert.equal(calculateFee(5,policy).feeMinor,1);
  assert.equal(calculateFee(500,{...policy,minimumMinor:10000}).feeMinor,500);
  assert.equal(calculateFee(100000,{...policy,maximumMinor:500}).feeMinor,500);
});
test('disabled/no policy has zero fee', () => {
  assert.equal(calculateFee(100000,null).feeMinor,0); assert.equal(calculateFee(100000,{...policy,active:false}).feeMinor,0);
});
test('invalid policy configurations and over-precision rejected', () => {
  for(const patch of [{basisPoints:-1},{basisPoints:10001},{basisPoints:1.5},{fixedMinor:-1},{mode:'fixed'},{maximumMinor:1,minimumMinor:2},{active:'true'},{category:'injected'},{reason:'short'}]) assert.throws(()=>validatePolicy({...policy,...patch}));
  for(const amount of [NaN,Infinity,-1,1.001,'10']) assert.throws(()=>minor(amount));
});
test('Dhaka day boundaries are UTC+6 and upper-exclusive', () => {
  const range = dateRange({range:'today'},new Date('2026-10-26T20:00:00Z'));
  assert.equal(range.$gte.toISOString(),'2026-10-26T18:00:00.000Z'); assert.equal(range.$lt.toISOString(),'2026-10-27T18:00:00.000Z');
});
test('previous month crosses year correctly', () => {
  const range = dateRange({range:'previous'},new Date('2026-01-15T00:00:00Z'));
  assert.equal(range.$gte.toISOString(),'2025-11-30T18:00:00.000Z'); assert.equal(range.$lt.toISOString(),'2025-12-31T18:00:00.000Z');
});
test('invalid/reversed/unbounded date ranges rejected', () => {
  assert.throws(()=>dateRange({range:'custom',startDate:'2026-02-30',endDate:'2026-03-01'}));
  assert.throws(()=>dateRange({range:'custom',startDate:'2026-03-02',endDate:'2026-03-01'}));
  assert.throws(()=>dateRange({range:'custom',startDate:'2020-01-01',endDate:'2026-01-01'}));
});
test('CSV formula injection and quote escaping', () => {
  assert.equal(csvCell('=SUM(A1)'), '"\'=SUM(A1)"'); assert.equal(csvCell('a"b'), '"a""b"');
});
