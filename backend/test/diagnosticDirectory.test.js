const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const express = require('express');

const Hospital = require('../models/Hospital');
require('../models/Doctor');
const { calculateDistanceKm, formatDistance, buildNavigationUrl } = require('../utils/geoHelper');

let repl, app;

before(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(repl.getUri('test_niramoy_diagnostics'));
  await Hospital.init();

  app = express();
  app.use(express.json());
  app.use('/api/diagnostics', require('../routes/hospitals'));
  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  });
}, { timeout: 120000 });

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

test('Diagnostic Center Directory Suite', async (t) => {
  await t.test('1. STRICT LOCATION FILTER: Imports location-verified listings and excludes unlocated records', async () => {
    // Insert 1 verified center with coordinates and 1 unlocated center without coordinates
    const verifiedDoc = await Hospital.create({
      name: 'Revive Diagnostics - রিভাইভ ডায়াগনস্টিকস',
      facility_type: 'diagnostic_center',
      type: 'private',
      area: 'Laxmipur',
      address: 'Shershah Road, Laxmipur, Rajshahi',
      city: 'Rajshahi',
      latitude: 24.3725007,
      longitude: 88.5802874,
      google_rating: 5.0,
      google_review_count: 26,
      phone: '09611-900350',
      is_verified: true,
      is_active: true
    });

    const unlocatedDoc = await Hospital.create({
      name: 'Unlocated Mystery Lab',
      facility_type: 'diagnostic_center',
      type: 'private',
      area: 'Unknown',
      latitude: null,
      longitude: null,
      is_verified: false,
      is_active: false
    });

    const res = await request(app).get('/api/diagnostics');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    const names = res.body.data.map(d => d.name);
    assert.ok(names.includes('Revive Diagnostics - রিভাইভ ডায়াগনস্টিকস'), 'Verified center must appear in directory');
    assert.ok(!names.includes('Unlocated Mystery Lab'), 'Unlocated center must be excluded from active directory');
  });

  await t.test('2. IDEMPOTENT IMPORTS: Separate branches of the same brand retain distinct verified locations', async () => {
    const branch1 = await Hospital.create({
      name: 'Popular Diagnostic Center Ltd. (Rajshahi)',
      facility_type: 'diagnostic_center',
      type: 'private',
      area: 'Laxmipur',
      address: 'House # 474, Chowdhury Tower, Laxmipur, Rajshahi',
      city: 'Rajshahi',
      latitude: 24.3722017,
      longitude: 88.5811489,
      google_place_id: 'place_popular_branch_1',
      is_active: true,
      is_verified: true
    });

    const branch2 = await Hospital.create({
      name: 'Popular Diagnostic Centre Limited, Building-1',
      facility_type: 'diagnostic_center',
      type: 'private',
      area: 'Laxmipur',
      address: 'Building 1, Laxmipur Mor, Rajshahi',
      city: 'Rajshahi',
      latitude: 24.3717927,
      longitude: 88.5818628,
      google_place_id: 'place_popular_building_1',
      is_active: true,
      is_verified: true
    });

    assert.notEqual(branch1.latitude, branch2.latitude, 'Different branches must retain distinct physical coordinates');
    assert.notEqual(branch1.google_place_id, branch2.google_place_id, 'Branches must have distinct place IDs');

    const res = await request(app).get('/api/diagnostics?search=Popular');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 2, 'Both distinct physical branches must be accessible');
  });

  await t.test('3. AREA-WISE FILTERING: Groups and filters centers by actual geographic neighborhood', async () => {
    await Hospital.create({
      name: 'Kazla Digital Diagnostic Center',
      facility_type: 'diagnostic_center',
      type: 'private',
      area: 'Kazla',
      address: 'Near RUET Gate, Kazla, Rajshahi',
      city: 'Rajshahi',
      latitude: 24.3645,
      longitude: 88.6275,
      is_active: true,
      is_verified: true
    });

    const resKazla = await request(app).get('/api/diagnostics?area=Kazla');
    assert.equal(resKazla.status, 200);
    assert.equal(resKazla.body.data.length, 1);
    assert.equal(resKazla.body.data[0].name, 'Kazla Digital Diagnostic Center');

    const resLaxmipur = await request(app).get('/api/diagnostics?area=Laxmipur');
    assert.equal(resLaxmipur.status, 200);
    assert.ok(resLaxmipur.body.data.length >= 2);
  });

  await t.test('4. LIVE DISTANCE & NAVIGATION: Haversine distance and Google Maps navigation URL calculation', async () => {
    // User located at Shaheb Bazar Zero Point: 24.3636, 88.6000
    const userLat = 24.3636;
    const userLng = 88.6000;

    const res = await request(app).get(`/api/diagnostics?userLat=${userLat}&userLng=${userLng}`);
    assert.equal(res.status, 200);

    const first = res.body.data[0];
    assert.ok(first.distanceKm !== null, 'Distance in km must be computed when user coordinates supplied');
    assert.ok(first.distanceLabel, 'Distance label (e.g. 1.8 km) must be formatted');
    assert.ok(first.navigationUrl, 'Google Maps navigation URL must be provided');
    assert.ok(first.navigationUrl.includes('google.com/maps/dir/'), 'Navigation URL must point to Google Maps directions');
    assert.ok(first.navigationUrl.includes(String(userLat)), 'Navigation URL must include user origin latitude');
  });

  await t.test('5. SEARCH & SORTING: Supports rating, review count, and alphabetical ordering', async () => {
    const resRating = await request(app).get('/api/diagnostics?sort=rating');
    assert.equal(resRating.status, 200);
    assert.ok(resRating.body.data.length >= 2);
    // Highest rating first
    assert.equal(resRating.body.data[0].google_rating, 5.0);

    const resAlpha = await request(app).get('/api/diagnostics?sort=alpha');
    assert.equal(resAlpha.status, 200);
    const names = resAlpha.body.data.map(d => d.name);
    const sortedNames = [...names].sort((a, b) => a.localeCompare(b));
    assert.deepEqual(names, sortedNames, 'Alpha sort must order results alphabetically');
  });

  await t.test('6. CENTER DETAILS: Fetches rich diagnostic center profile with test services and pricing', async () => {
    const sample = await Hospital.findOne({ name: /Revive/ }).lean();
    assert.ok(sample, 'Sample center must exist');

    const res = await request(app).get(`/api/diagnostics/${sample._id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.name, sample.name);
    assert.equal(res.body.data.facility_type, 'diagnostic_center');
  });

  await t.test('7. TEST CATALOG AGGREGATION & COMPARISON: Aggregates verified tests with price range and metadata', async () => {
    // Add sample diagnostic tests to Revive
    await Hospital.updateOne(
      { name: /Revive/ },
      {
        $set: {
          diagnostic_tests: [
            { name: 'Complete Blood Count (CBC)', fee: 400, preparation: 'No fasting needed', active: true },
            { name: 'Lipid Profile (Full)', fee: 1200, preparation: '12h fasting', active: true }
          ]
        }
      }
    );

    const res = await request(app).get('/api/diagnostics/tests/catalog');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.total >= 2);

    const cbc = res.body.data.tests.find(t => t.name.includes('CBC'));
    assert.ok(cbc, 'CBC test must be aggregated in catalog');
    assert.equal(cbc.categoryKey, 'blood');
    assert.equal(cbc.minFee, 400);
    assert.ok(cbc.centers.length >= 1);
  });

  await t.test('8. DIAGNOSTIC CATEGORIES ENDPOINT: Provides visual navigation chips with Bengali localization', async () => {
    const res = await request(app).get('/api/diagnostics/categories');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    const keys = res.body.data.map(c => c.key);
    assert.ok(keys.includes('all'));
    assert.ok(keys.includes('blood'));
    assert.ok(keys.includes('xray'));
    assert.ok(keys.includes('usg'));
  });

  await t.test('9. TEST SEARCH & SYNONYM FILTERING: Matches acronyms and category queries', async () => {
    const resSearch = await request(app).get('/api/diagnostics/tests/catalog?search=CBC');
    assert.equal(resSearch.status, 200);
    assert.ok(resSearch.body.data.tests.length >= 1);
    assert.ok(resSearch.body.data.tests[0].name.includes('CBC'));

    const resCategory = await request(app).get('/api/diagnostics/tests/catalog?category=blood');
    assert.equal(resCategory.status, 200);
    assert.ok(resCategory.body.data.tests.every(t => t.categoryKey === 'blood'));
  });
});
