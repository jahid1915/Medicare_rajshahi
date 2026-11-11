/**
 * Test Suite: Pharmacy Directory, Area Filters, Live Distance & Google Maps Navigation
 * Covers Phase 12 acceptance criteria.
 */

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');

const Pharmacy = require('../models/Pharmacy');
const {
  deriveArea,
  extractCoordinates,
  parseRating,
  parseOpeningHours,
  importPharmacyDirectory
} = require('../services/pharmacyDirectoryService');
const {
  parseTimeToMinutes,
  getCurrentDhakaTime,
  calculatePharmacyLiveStatus
} = require('../utils/pharmacyScheduleHelper');
const {
  calculateDistanceKm,
  formatDistance,
  buildNavigationUrl,
  isValidCoordinate
} = require('../utils/geoHelper');

describe('Pharmacy Directory & Geospatial Navigation Test Suite', () => {
  before(async () => {
    await connectDB();
  });

  after(async () => {
    await mongoose.disconnect();
  });

  test('1. Excel File Accounted For: Total rows and idempotent import verification', async () => {
    const filePath = path.join(__dirname, '../../data/rajshahi_pharmacy_directory.xlsx');
    const report1 = await importPharmacyDirectory({ filePath });

    assert.equal(report1.totalRows, 116, 'Excel file must contain exactly 116 listings');
    assert.equal(report1.skipped, 0, 'No rows should be skipped or discarded');
    assert.equal(report1.duplicatesFlagged, 2, 'Two explicit duplicate listings flagged');

    // Running a second time should be idempotent (0 newly created, all updated)
    const report2 = await importPharmacyDirectory({ filePath });
    assert.equal(report2.totalRows, 116, 'Second import reads all 116 rows');
    assert.equal(report2.imported, 0, 'Idempotent: 0 new records created on re-import');
    assert.equal(report2.skipped, 0, 'No rows skipped on second import');
  });

  test('2. Area Classification: Derives known localities and classifies ambiguous ones as "Area not verified"', () => {
    const testCases = [
      { addr: '9J6F+7WC Talaimari Bazaar', name: 'Sef Pharmacy', expected: 'Talaimari', verified: true },
      { addr: 'Medical Road, Laxmipur', name: 'Kansat Pharmacy', expected: 'Laxmipur', verified: true },
      { addr: 'Kumarpara Saheb Bazar Rd', name: 'Moon Light Medical Hall', expected: 'Shaheb Bazar', verified: true },
      { addr: 'Nowdapara Bazar, Airport road', name: 'Maa Medical Hall', expected: 'Nowdapara', verified: true },
      { addr: '9J7F+CMJ, Nowdapara, Sopura', name: 'M/S. Satota Pharmacy', expected: 'Nowdapara', verified: true },
      { addr: 'Sheroil Colony 1No Road', name: 'M/S. Rajshahi Pharmacy', expected: 'Sheroil', verified: true },
      { addr: '9J6C+8C4, Raninagar Shaheed Minar', name: 'Oyasi Pharmacy', expected: 'Raninagar', verified: true },
      { addr: 'Vodra Bazar Road, Raninagar', name: 'Fatema Medical Hall', expected: 'Raninagar', verified: true },
      { addr: 'University of Rajshahi, Juberi Rd', name: 'Motihar Pharma', expected: 'Motihar', verified: true },
      { addr: '9J6M+V33', name: 'Chorkajla', expected: 'Kajla', verified: true },
      { addr: '9J89+HMR', name: 'Double Hazi Pharmacy', expected: 'Area not verified', verified: false }
    ];

    for (const tc of testCases) {
      const res = deriveArea(tc.addr, tc.name);
      assert.equal(res.area, tc.expected, `Address "${tc.addr}" should map to "${tc.expected}"`);
      assert.equal(res.verified, tc.verified, `Verified status should be ${tc.verified}`);
    }
  });

  test('3. Coordinate Extraction: Decodes Plus Codes accurately without inventing fake coords', () => {
    // 9HCM+P62 is Islami Bank Hospital in Laxmipur
    const res1 = extractCoordinates('9HCM+P62, Ground Floor, Islami Bank Hospital');
    assert.equal(res1.status, 'plus_code_resolved');
    assert(res1.latitude >= 24.3 && res1.latitude <= 24.4, 'Latitude in Rajshahi range');
    assert(res1.longitude >= 88.5 && res1.longitude <= 88.7, 'Longitude in Rajshahi range');

    // Ambiguous address without coordinates
    const res2 = extractCoordinates('Biswas super market, Rajshahi');
    assert.equal(res2.status, 'unverified');
    assert.equal(res2.latitude, null);
    assert.equal(res2.longitude, null);
  });

  test('4. Live Schedule & Asia/Dhaka Status Calculation', () => {
    // 24/7 Pharmacy
    const p247 = { is_24_7: true, name: 'Model Pharmacy' };
    const live247 = calculatePharmacyLiveStatus(p247);
    assert.equal(live247.status, 'open_24_7');
    assert.equal(live247.isOpen, true);
    assert.equal(live247.badgeTextEn, '24/7 Open');
    assert.equal(live247.badgeTextBn, '২৪/৭ খোলা');

    // Unverified hours
    const pUnverified = { is_24_7: false, opening_hours: null, raw_opening_hours: null };
    const liveUnverified = calculatePharmacyLiveStatus(pUnverified);
    assert.equal(liveUnverified.status, 'hours_not_available');
    assert.equal(liveUnverified.isOpen, false);
    assert.equal(liveUnverified.badgeTextEn, 'Hours Not Available');
    assert.equal(liveUnverified.badgeTextBn, 'সময়সূচী অপ্রাপ্য');

    // Standard hours test at 10:00 AM (minutes = 600)
    const pDay = {
      is_24_7: false,
      opening_hours: { open: '08:00 AM', close: '10:00 PM' }
    };
    // Mock time: 2026-10-28T10:00:00+06:00 (which is 10:00 AM Dhaka)
    const dhakaMorning = new Date('2026-10-28T04:00:00Z'); // UTC 04:00 = Dhaka 10:00
    const liveMorning = calculatePharmacyLiveStatus(pDay, dhakaMorning);
    assert.equal(liveMorning.status, 'open_now');
    assert.equal(liveMorning.isOpen, true);

    // Mock time: 2026-10-28T23:30:00+06:00 (which is 11:30 PM Dhaka - Closed)
    const dhakaNight = new Date('2026-10-28T17:30:00Z'); // UTC 17:30 = Dhaka 23:30
    const liveNight = calculatePharmacyLiveStatus(pDay, dhakaNight);
    assert.equal(liveNight.status, 'closed_now');
    assert.equal(liveNight.isOpen, false);
  });

  test('5. Geospatial Haversine & Google Maps Navigation URL Building', () => {
    const userLat = 24.3745;
    const userLng = 88.6042;
    const destLat = 24.3725;
    const destLng = 88.5835;

    const dist = calculateDistanceKm(userLat, userLng, destLat, destLng);
    assert(dist > 0 && dist < 5, 'Distance between Laxmipur and City Center should be ~2.1 km');

    const label = formatDistance(dist);
    assert(label.includes('km away') || label.includes('m away'));

    // Navigation URL with origin and destination
    const navUrlWithOrigin = buildNavigationUrl(destLat, destLng, userLat, userLng);
    assert(navUrlWithOrigin.includes('origin=24.3745%2C88.6042'), 'Contains origin coordinates');
    assert(navUrlWithOrigin.includes('destination=24.3725%2C88.5835'), 'Contains destination coordinates');
    assert(navUrlWithOrigin.includes('travelmode=driving'), 'Specifies driving mode');

    // Navigation URL without origin
    const navUrlDestOnly = buildNavigationUrl(destLat, destLng);
    assert(!navUrlDestOnly.includes('origin='), 'Does not include origin when user coordinates missing');
    assert(navUrlDestOnly.includes('destination=24.3725%2C88.5835'), 'Contains destination coordinates');

    // Missing destination returns null
    const navInvalid = buildNavigationUrl(null, null, userLat, userLng);
    assert.equal(navInvalid, null, 'Invalid destination returns null navigation URL');
  });

  test('6. Database API: Dynamic Areas & Pharmacy Filtering', async () => {
    // Check that we can query areas
    const areas = await Pharmacy.distinct('area', { is_active: true });
    assert(areas.length >= 20, 'At least 20 distinct areas found in active database');
    assert(areas.includes('Talaimari'), 'Talaimari is in area list');
    assert(areas.includes('Laxmipur'), 'Laxmipur is in area list');
    assert(areas.includes('Area not verified'), 'Area not verified is in area list');

    // Query pharmacies in Talaimari
    const talaimariPharmacies = await Pharmacy.find({ area: 'Talaimari', is_active: true }).lean();
    assert(talaimariPharmacies.length > 0, 'Talaimari should have pharmacies');
    for (const p of talaimariPharmacies) {
      assert.equal(p.area, 'Talaimari');
    }

    // Query pharmacies in Area not verified
    const unverifiedPharmacies = await Pharmacy.find({ area: 'Area not verified', is_active: true }).lean();
    assert(unverifiedPharmacies.length > 0, 'Unverified area pharmacies should be accessible');
  });
});
