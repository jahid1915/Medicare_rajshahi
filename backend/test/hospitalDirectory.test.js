const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const express = require('express');

const Hospital = require('../models/Hospital');
const HospitalResource = require('../models/HospitalResource');
require('../models/Doctor');
const { calculateDistanceKm, formatDistance, buildNavigationUrl } = require('../utils/geoHelper');

let repl, app;

before(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(repl.getUri('test_niramoy_hospitals'));
  await Hospital.init();
  await HospitalResource.init();

  app = express();
  app.use(express.json());
  app.use('/api/hospitals', require('../routes/hospitals'));
  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  });
}, { timeout: 120000 });

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('Hospital Directory & Extraction Test Suite', async (t) => {
  await t.test('1. STRICT HOSPITAL FILTER: Verified hospital directory contains real hospitals and excludes non-hospitals', async () => {
    const verifiedHosp = await Hospital.create({
      name: 'Rajshahi Medical College Hospital',
      short_name: 'RMCH',
      type: 'government',
      area: 'Laxmipur',
      address: 'Medical College Road, Laxmipur, Rajshahi',
      latitude: 24.3722,
      longitude: 88.6042,
      is_verified: true,
      has_icu: true,
      has_emergency: true,
      bed_capacity_total: 1200,
      facility_type: 'hospital',
      data_quality_status: 'verified',
      source_url: 'http://rmch.gov.bd',
      last_verified_date: '2026-10-28',
      is_active: true
    });

    const unlocatedLegacy = await Hospital.create({
      name: 'Unlocated Legacy Center',
      type: 'private',
      facility_type: 'hospital',
      latitude: null,
      longitude: null,
      is_active: false,
      data_quality_status: 'needs_review'
    });

    const res = await request(app).get('/api/hospitals?facility_type=hospital');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    
    // Must include the active verified hospital
    const foundVerified = res.body.data.find(h => h.name.includes('RMCH') || h.name.includes('Rajshahi Medical College'));
    assert.ok(foundVerified, 'Active verified hospital must appear in API response');
    assert.equal(foundVerified.latitude, 24.3722);

    // Must NOT include the unlocated deactivated hospital
    const foundUnlocated = res.body.data.find(h => h.name === 'Unlocated Legacy Center');
    assert.equal(foundUnlocated, undefined, 'Unlocated legacy record must be excluded from public directory');
  });

  await t.test('2. AUTHENTIC BED CAPACITIES: Reports verifiable bed capacity without inventing fake numbers', async () => {
    const barind = await Hospital.create({
      name: 'Barind Medical College & Hospital',
      short_name: 'BMCH',
      type: 'private',
      area: 'Rajshahi City',
      latitude: 24.3635,
      longitude: 88.6241,
      is_verified: true,
      has_icu: true,
      has_ccu: true,
      bed_capacity_total: 500,
      bed_capacity_available: null, // fluctuates constantly
      facility_type: 'hospital',
      data_quality_status: 'verified',
      is_active: true
    });

    const privateClinic = await Hospital.create({
      name: 'Small Community Hospital',
      type: 'private',
      area: 'Laxmipur',
      latitude: 24.3710,
      longitude: 88.5820,
      is_verified: true,
      bed_capacity_total: null, // Unverified capacity
      facility_type: 'hospital',
      data_quality_status: 'partially_verified',
      is_active: true
    });

    const resBarind = await request(app).get(`/api/hospitals/${barind._id}`);
    assert.equal(resBarind.status, 200);
    assert.equal(resBarind.body.data.bed_capacity_total, 500);
    assert.equal(resBarind.body.data.bed_capacity_available, null);

    const resClinic = await request(app).get(`/api/hospitals/${privateClinic._id}`);
    assert.equal(resClinic.status, 200);
    assert.equal(resClinic.body.data.bed_capacity_total, null, 'Unverified hospitals must not report invented bed numbers');
  });

  await t.test('3. CAPABILITY FILTERING: Queries by ICU, CCU, Emergency, Dialysis and minimum bed capacity', async () => {
    const ccuHosp = await Hospital.create({
      name: 'National Heart Foundation Hospital, Rajshahi',
      type: 'ngo',
      area: 'Laxmipur',
      latitude: 24.3730,
      longitude: 88.5880,
      has_icu: true,
      has_ccu: true,
      has_emergency: true,
      has_dialysis: false,
      bed_capacity_total: 50,
      facility_type: 'hospital',
      is_active: true
    });

    // Test ICU filter
    const resIcu = await request(app).get('/api/hospitals?has_icu=true');
    assert.equal(resIcu.status, 200);
    assert.ok(resIcu.body.data.every(h => h.has_icu === true));

    // Test CCU filter
    const resCcu = await request(app).get('/api/hospitals?has_ccu=true');
    assert.equal(resCcu.status, 200);
    assert.ok(resCcu.body.data.every(h => h.has_ccu === true));

    // Test Min Beds filter (>= 1000)
    const resMinBeds = await request(app).get('/api/hospitals?min_beds=1000');
    assert.equal(resMinBeds.status, 200);
    assert.ok(resMinBeds.body.data.length >= 1);
    assert.ok(resMinBeds.body.data.every(h => h.bed_capacity_total >= 1000));
  });

  await t.test('4. HAVERSINE DISTANCE & NAVIGATION: Computes real distance and navigation URL', async () => {
    // User at Laxmipur Mor
    const userLat = 24.3725;
    const userLng = 88.5865;

    const res = await request(app).get(`/api/hospitals?userLat=${userLat}&userLng=${userLng}&sortBy=distance`);
    assert.equal(res.status, 200);
    assert.ok(res.body.data.length > 0);

    const first = res.body.data[0];
    assert.notEqual(first.distanceKm, null);
    assert.ok(typeof first.distanceKm === 'number');
    assert.ok(first.distanceLabel.includes('km') || first.distanceLabel.includes('m'));
    assert.ok(first.navigationUrl.includes('google.com/maps/dir/?api=1'));
    assert.ok(first.navigationUrl.includes('origin='));
  });

  await t.test('5. DEDUPLICATION & SEPARATE CAMPUSES: Distinct campuses maintain separate verified locations', async () => {
    const campusA = await Hospital.create({
      name: 'Islami Bank Medical College Hospital, Nawdapara',
      type: 'private',
      area: 'Nawdapara',
      latitude: 24.3950,
      longitude: 88.6150,
      facility_type: 'hospital',
      is_active: true
    });

    const campusB = await Hospital.create({
      name: 'Islami Bank Hospital, Laxmipur',
      type: 'private',
      area: 'Laxmipur',
      latitude: 24.3715,
      longitude: 88.5815,
      facility_type: 'hospital',
      is_active: true
    });

    const res = await request(app).get('/api/hospitals?search=Islami+Bank');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.length >= 2);

    const areas = res.body.data.map(h => h.area);
    assert.ok(areas.includes('Nawdapara'));
    assert.ok(areas.includes('Laxmipur'));
  });

  await t.test('6. PROVENANCE & DATA AUDIT: Tracks source URL, verification date, and diagnostics', async () => {
    const hosp = await Hospital.create({
      name: 'Christian Mission Hospital, Rajshahi',
      type: 'ngo',
      area: 'Kazihata',
      latitude: 24.3687,
      longitude: 88.5750,
      source_url: 'http://christianmissionhospital.org',
      last_verified_date: '2026-10-28',
      data_quality_status: 'verified',
      imaging_diagnostic_services: ['X-Ray', 'Ultrasound', 'Clinical Lab'],
      facility_type: 'hospital',
      is_active: true
    });

    const res = await request(app).get(`/api/hospitals/${hosp._id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.source_url, 'http://christianmissionhospital.org');
    assert.equal(res.body.data.data_quality_status, 'verified');
    assert.ok(Array.isArray(res.body.data.imaging_diagnostic_services));
    assert.ok(res.body.data.imaging_diagnostic_services.includes('X-Ray'));
  });

  await t.test('7. HOSPITAL RESOURCES INTEGRATION: Linked bed resources available via API', async () => {
    const hosp = await Hospital.create({
      name: 'Rajshahi Shishu Hospital',
      type: 'government',
      area: 'Boalia',
      latitude: 24.3704,
      longitude: 88.6045,
      facility_type: 'hospital',
      is_active: true
    });

    await HospitalResource.create({
      hospital_id: hosp._id,
      resource_type: 'nicu',
      resource_name: 'Shishu Hospital NICU',
      total_capacity: 15,
      available_count: 3,
      occupied_count: 12,
      status: 'available',
      verification_status: 'verified'
    });

    const res = await request(app).get(`/api/hospitals/${hosp._id}/resources`);
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].resource_type, 'nicu');
    assert.equal(res.body.data[0].total_capacity, 15);
  });
});
