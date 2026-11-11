// Self-contained replica set. Never reads .env or connects to MONGO_URI from the host.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.PAYMENT_SANDBOX_SIMULATION_ENABLED = 'false';
const User = require('../models/User');
const FeePolicy = require('../models/FeePolicy');
const Payment = require('../models/Payment');
const LedgerEntry = require('../models/LedgerEntry');
const gateway = require('../services/sslcommerzService');
const axios = require('axios');
let repl, app, admin, patient, auditor, adminToken, patientToken, auditToken;
const password = crypto.randomBytes(18).toString('base64');
const policy = { category:'doctor_appointment',mode:'percentage',basisPoints:1000,fixedMinor:0,minimumMinor:0,maximumMinor:null,active:true,effectiveAt:new Date(Date.now()-60000),reason:'Test provider contract' };
const token = (user, extra={}) => jwt.sign({id:String(user._id),isAdmin:true,sessionVersion:0,...extra},process.env.JWT_SECRET,{expiresIn:'5m'});
before(async()=>{
  repl = await MongoMemoryReplSet.create({ replSet:{ count:1 }, binary:{ version:'7.0.14' } });
  process.env.MONGO_URI = repl.getUri('niramoy_admin_test');
  await mongoose.connect(process.env.MONGO_URI);
  app=express();app.use(express.json());app.use('/api/admin',require('../routes/admin'));app.use('/api/payments',require('../routes/payments'));app.use(require('../middleware/errorHandler'));
  admin=await User.create({name:'Test administrator',email:'owner@test.invalid',admin_username:'TESTOWNER',password,role:'super_admin',is_active:true});
  patient=await User.create({name:'Test patient',email:'patient@test.invalid',password,role:'patient',medical_history:'DO_NOT_EXPOSE'});
  auditor=await User.create({name:'Test auditor',email:'auditor@test.invalid',password,role:'compliance_auditor'});
  adminToken=token(admin);patientToken=token(patient,{isAdmin:false});auditToken=token(auditor);
  await Promise.all([FeePolicy.init(),LedgerEntry.init(),Payment.init(),User.init()]);
  await FeePolicy.create({...policy,actor:admin._id});
}, {timeout:180000});
after(async()=>{await mongoose.disconnect();if(repl)await repl.stop();});
const get=(path,t=adminToken)=>request(app).get('/api/admin'+path).set('Authorization',`Bearer ${t}`);
test('unauthenticated, patient, and forged role cannot read admin API', async()=>{
  assert.equal((await request(app).get('/api/admin/overview')).status,401);
  assert.equal((await get('/overview',patientToken)).status,403);
  assert.equal((await get('/overview',token(patient,{role:'super_admin'}))).status,403);
});
test('ordinary admin JWT without dedicated session is rejected',async()=>{assert.equal((await get('/overview',token(admin,{isAdmin:false}))).status,401);});
test('expired sessions rejected',async()=>{const expired=jwt.sign({id:String(admin._id),isAdmin:true,sessionVersion:0},process.env.JWT_SECRET,{expiresIn:-1});assert.equal((await get('/overview',expired)).status,401);});
test('username login validates credentials and returns no password',async()=>{
  const bad=await request(app).post('/api/admin/auth/login').send({email:'TESTOWNER',password:'incorrect'});assert.equal(bad.status,401);
  const good=await request(app).post('/api/admin/auth/login').send({email:'TESTOWNER',password});assert.equal(good.status,200);assert.ok(good.body.data.token);assert.equal(good.body.data.user.password,undefined);
});
test('users search/pagination excludes clinical and authentication fields',async()=>{
  const response=await get('/records/users?range=30d&search=patient&limit=1');assert.equal(response.status,200);assert.equal(response.body.data.total,1);assert.equal(response.body.data.rows.length,1);assert.equal(response.body.data.rows[0].medical_history,undefined);assert.equal(response.body.data.rows[0].password,undefined);
  assert.equal((await get('/records/users?limit=999')).status,422);assert.equal((await get('/records/users?search=%5B')).status,200);
});
test('auditor cannot create policy or change account status',async()=>{
  assert.equal((await request(app).post('/api/admin/fee-policies').set('Authorization',`Bearer ${auditToken}`).send(policy)).status,403);
  assert.equal((await request(app).patch(`/api/admin/records/users/${patient._id}/status`).set('Authorization',`Bearer ${auditToken}`).send({active:false})).status,403);
});
test('temporary password blocks all console data until changed',async()=>{
  const temporary=await User.create({email:'temporary@test.invalid',password,role:'super_admin',must_change_password:true});const t=token(temporary);
  assert.equal((await get('/records/users',t)).status,403);assert.equal((await get('/auth/me',t)).status,200);
  const change=await request(app).put('/api/admin/auth/change-password').set('Authorization',`Bearer ${t}`).send({currentPassword:password,newPassword:password+'x'});assert.equal(change.status,200);
  assert.equal((await get('/overview',t)).status,401);assert.equal((await get('/overview',change.body.data.token)).status,200);
});
test('fee changes require current password and preserve old snapshots',async()=>{
  const old=await Payment.create({patient_id:patient._id,amount:1000,payment_environment:'live',transaction_id:crypto.randomUUID()});assert.equal(old.fee_snapshot.feeMinor,10000);
  const body={...policy,basisPoints:2000,effectiveAt:new Date(Date.now()+3600000).toISOString(),currentPassword:password};
  assert.equal((await request(app).post('/api/admin/fee-policies').set('Authorization',`Bearer ${adminToken}`).send({...body,currentPassword:'wrong'})).status,401);
  assert.equal((await request(app).post('/api/admin/fee-policies').set('Authorization',`Bearer ${adminToken}`).send(body)).status,201);
  assert.equal((await Payment.findById(old._id)).fee_snapshot.feeMinor,10000);
  const future=await require('../services/financeService').snapshot(1000,'doctor_appointment',new Date(Date.now()+7200000));assert.equal(future.feeMinor,20000);
  await assert.rejects(FeePolicy.updateOne({_id:old.fee_snapshot.policyVersion},{$set:{basisPoints:9000}}),/append-only/);
});
test('gateway validation rejects mismatched amount, currency, transaction and NaN',async t=>{
  for(const patch of [{amount:'not-a-number'},{amount:'1000.01'},{currency:'USD'},{currency:undefined},{tran_id:'other'}]){
    const mock=t.mock.method(axios,'get',async()=>({data:{status:'VALID',amount:'1000.00',currency:'BDT',tran_id:'expected',...patch}}));
    assert.equal((await gateway.validateOrder({val_id:'test-validation',transactionId:'expected',expectedAmount:1000})).success,false);mock.mock.restore();
  }
});
test('invalid callbacks cannot fail or cancel pending payments',async t=>{
  const p=await Payment.create({patient_id:patient._id,amount:1000,payment_environment:'live',status:'pending',transaction_id:crypto.randomUUID()});
  t.mock.method(gateway,'validateOrder',async()=>({success:false}));
  const result=await request(app).post('/api/payments/sslcommerz/ipn').send({tran_id:p.transaction_id,val_id:'invalid'});assert.equal(result.body.success,false);assert.equal((await Payment.findById(p._id)).status,'pending');assert.equal(await LedgerEntry.countDocuments({payment:p._id}),0);
});
test('concurrent callbacks produce one ledger receipt, with gross distinct from fees',async t=>{
  const p=await Payment.create({patient_id:patient._id,amount:1000,payment_environment:'live',status:'pending',transaction_id:crypto.randomUUID()});
  t.mock.method(gateway,'validateOrder',async()=>({success:true,status:'VALID',bankTranId:'TEST-REFERENCE',raw:{status:'VALID'}}));
  const replies=await Promise.all(Array.from({length:4},()=>request(app).post('/api/payments/sslcommerz/ipn').send({tran_id:p.transaction_id,val_id:'verified-test'})));
  for(const result of replies)assert.equal(result.body.success,true);
  assert.equal(await LedgerEntry.countDocuments({payment:p._id}),1);
  const entry=await LedgerEntry.findOne({payment:p._id});assert.equal(entry.grossMinor,100000);assert.equal(entry.feeMinor,10000);assert.equal(entry.providerMinor,90000);
  await assert.rejects(LedgerEntry.updateOne({_id:entry._id},{$set:{feeMinor:0}}),/append-only/);
  const account=await get('/platform-account?range=30d');assert.equal(account.status,200);assert.equal(account.body.data.totals.feeMinor,10000);assert.equal(account.body.data.totals.grossMinor,100000);assert.equal(account.body.data.settledFees,null);assert.equal(account.body.data.providerPayouts,null);
});
test('CSV export is authorized, bounded, and omits patient identifiers',async()=>{
  assert.equal((await request(app).get('/api/admin/exports/ledger')).status,401);
  assert.equal((await get('/exports/ledger',patientToken)).status,403);
  const r=await get('/exports/ledger');assert.equal(r.status,200);assert.match(r.text,/Asia\/Dhaka/);assert.ok(!r.text.includes('patient@test.invalid'));assert.ok(!r.text.includes('DO_NOT_EXPOSE'));
});
test('historical pending payments complete without invented fee receipts',async t=>{
  const id=new mongoose.Types.ObjectId(),transaction_id=crypto.randomUUID();
  await Payment.collection.insertOne({_id:id,patient_id:patient._id,amount:1000,currency:'BDT',service_type:'doctor_appointment',status:'pending',transaction_id,createdAt:new Date()});
  t.mock.method(gateway,'validateOrder',async()=>({success:true,status:'VALID',raw:{status:'VALID'}}));
  const result=await request(app).post('/api/payments/sslcommerz/ipn').send({tran_id:transaction_id,val_id:'verified-historical-test'});
  assert.equal(result.body.success,true);assert.equal((await Payment.findById(id)).status,'successful');assert.equal(await LedgerEntry.countDocuments({payment:id}),0);
});
test('daily and monthly fee summaries export verified ledger amounts',async()=>{
  for(const group of ['day','month']){const result=await get('/exports/fee-summary?group='+group);assert.equal(result.status,200);assert.match(result.text,/doctor_appointment/);assert.match(result.text,/10000/);}
});
test('ledger failure rolls back verified payment state',async t=>{
  const p=await Payment.create({patient_id:patient._id,amount:1000,payment_environment:'live',status:'pending',transaction_id:crypto.randomUUID()});
  t.mock.method(gateway,'validateOrder',async()=>({success:true,status:'VALID',raw:{status:'VALID'}}));
  t.mock.method(require('../services/financeService'),'recordReceipt',async()=>{throw new Error('Test ledger failure');});
  const result=await request(app).post('/api/payments/sslcommerz/ipn').send({tran_id:p.transaction_id,val_id:'verified-test'});
  assert.equal(result.status,500);assert.equal((await Payment.findById(p._id)).status,'pending');assert.equal(await LedgerEntry.countDocuments({payment:p._id}),0);
});
test('sandbox receipts never enter live revenue totals',async t=>{
  const p=await Payment.create({patient_id:patient._id,amount:2000,payment_environment:'sandbox',status:'pending',transaction_id:crypto.randomUUID()});
  t.mock.method(gateway,'validateOrder',async()=>({success:true,status:'VALID',raw:{status:'VALID'}}));
  assert.equal((await request(app).post('/api/payments/sslcommerz/ipn').send({tran_id:p.transaction_id,val_id:'verified-test'})).body.success,true);
  assert.equal((await get('/platform-account?environment=live')).body.data.totals.grossMinor,100000);
  assert.equal((await get('/platform-account?environment=sandbox')).body.data.totals.grossMinor,200000);
});
test('completed refunds disable unreconciled net-revenue claims',async()=>{
  await mongoose.model('Refund').create({payment_id:new mongoose.Types.ObjectId(),order_id:new mongoose.Types.ObjectId(),patient_id:patient._id,requested_amount:100,approved_amount:100,reason:'patient_request',status:'completed',processed_at:new Date()});
  const account=await get('/platform-account');assert.equal(account.body.data.netRevenueMinor,null);assert.equal(account.body.data.completedRefundsNeedingReconciliation,1);
});
test('controlled suspension records reason and changes account state',async()=>{
  const response=await request(app).patch(`/api/admin/records/users/${patient._id}/status`).set('Authorization',`Bearer ${adminToken}`).send({active:false,currentPassword:password,reason:'Test suspension for compliance review'});
  assert.equal(response.status,200);assert.equal((await User.findById(patient._id)).is_active,false);
  const audit=await mongoose.model('AuditLog').findOne({resource_id:patient._id,action:'ADMIN_STATUS_CHANGED'});assert.equal(audit.detail,'Test suspension for compliance review');
});
test('logout revokes previously issued admin tokens',async()=>{
  const user=await User.create({email:'logout@test.invalid',password,role:'super_admin'}),t=token(user);
  assert.equal((await request(app).post('/api/admin/auth/logout').set('Authorization',`Bearer ${t}`)).status,200);assert.equal((await get('/overview',t)).status,401);
});
test('five failed logins persist account lockout',async()=>{
  for(let i=0;i<5;i++)await request(app).post('/api/admin/auth/login').send({email:'missing@test.invalid',password:'wrong'});
  assert.equal((await request(app).post('/api/admin/auth/login').send({email:'missing@test.invalid',password:'wrong'})).status,429);
});
test('application startup loads all routes and serves health using isolated database',async()=>{
  const fullApp=require('../server');
  assert.equal((await request(fullApp).get('/health')).status,200);
});
