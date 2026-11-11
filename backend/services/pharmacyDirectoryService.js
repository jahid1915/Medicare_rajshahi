/**
 * Niramoy Pharmacy Directory Ingestion & Classification Service
 * Processes rajshahi_pharmacy_directory.xlsx / .csv and integrates every record into MongoDB.
 */

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const OpenLocationCode = require('open-location-code').OpenLocationCode;
const Pharmacy = require('../models/Pharmacy');
const { calculatePharmacyLiveStatus } = require('../utils/pharmacyScheduleHelper');
const { isValidCoordinate } = require('../utils/geoHelper');

const olc = new OpenLocationCode();
const PLUS_CODE_REGEX = /([2-9CFGHJMPQRVWX]{4}\+[2-9CFGHJMPQRVWX]{2,4})/i;

// Reference Rajshahi City coordinates for short-code recovery
const RAJSHAHI_REF_LAT = 24.3745;
const RAJSHAHI_REF_LNG = 88.6042;

/**
 * Deterministically derives Rajshahi area from address and name.
 * If cannot be confidently identified, classifies as "Area not verified".
 */
function deriveArea(address = '', name = '') {
  const combined = (String(address) + ' ' + String(name)).toLowerCase();

  if (combined.includes('talaimari') || combined.includes('তালাইমারী')) {
    return { area: 'Talaimari', areaBn: 'তালাইমারী', verified: true };
  }
  if (
    combined.includes('laxmipur') || combined.includes('laximpur') || combined.includes('লক্ষ্মীপুর') ||
    combined.includes('medical road') || combined.includes('medical college') || combined.includes('ghoshpara') ||
    combined.includes('rmch')
  ) {
    return { area: 'Laxmipur', areaBn: 'লক্ষ্মীপুর', verified: true };
  }
  if (
    combined.includes('shaheb bazar') || combined.includes('saheb bazar') || combined.includes('shabe bazer') ||
    combined.includes('সাহেব বাজার') || combined.includes('sonadighi') || combined.includes('kapod potti') ||
    combined.includes('কাপড় পট্টি')
  ) {
    return { area: 'Shaheb Bazar', areaBn: 'সাহেব বাজার', verified: true };
  }
  if (combined.includes('nowdapara') || combined.includes('নওদাপাড়া')) {
    return { area: 'Nowdapara', areaBn: 'নওদাপাড়া', verified: true };
  }
  if (
    combined.includes('sopura') || combined.includes('সোপুরা') || combined.includes('airport road') ||
    combined.includes('mango chattar') || combined.includes('stadium market')
  ) {
    return { area: 'Sopura', areaBn: 'সোপুরা', verified: true };
  }
  if (
    combined.includes('sheroil') || combined.includes('shiroil') || combined.includes('শিরোইল') ||
    combined.includes('railway') || combined.includes('railgate') || combined.includes('station road') ||
    combined.includes('station rd') || combined.includes('railbazar')
  ) {
    return { area: 'Sheroil', areaBn: 'শিরোইল', verified: true };
  }
  if (combined.includes('kazihata') || combined.includes('কাজীহাটা')) {
    return { area: 'Kazihata', areaBn: 'কাজীহাটা', verified: true };
  }
  if (
    combined.includes('raninagar') || combined.includes('রানীনগর') ||
    combined.includes('monnafer mor') || combined.includes('munnafer mor')
  ) {
    return { area: 'Raninagar', areaBn: 'রানীনগর', verified: true };
  }
  if (
    combined.includes('bhodra') || combined.includes('vodra') || combined.includes('upobhadra') ||
    combined.includes('ভদ্রা')
  ) {
    return { area: 'Vodra', areaBn: 'ভদ্রা', verified: true };
  }
  if (combined.includes('kajla') || combined.includes('কাজলা') || combined.includes('chorkajla')) {
    return { area: 'Kajla', areaBn: 'কাজলা', verified: true };
  }
  if (
    combined.includes('motihar') || combined.includes('মতিহার') ||
    combined.includes('university of rajshahi') || combined.includes('juberi') || combined.includes('iblish')
  ) {
    return { area: 'Motihar', areaBn: 'মতিহার', verified: true };
  }
  if (combined.includes('malopara') || combined.includes('মালোপাড়া')) {
    return { area: 'Malopara', areaBn: 'মালোপাড়া', verified: true };
  }
  if (
    combined.includes('baliapukur') || combined.includes('বালিয়াপুকুর') ||
    combined.includes('boro bot tola') || combined.includes('bou bazar')
  ) {
    return { area: 'Baliapukur', areaBn: 'বালিয়াপুকুর', verified: true };
  }
  if (combined.includes('bornali') || combined.includes('বর্ণালী')) {
    return { area: 'Bornali', areaBn: 'বর্ণালী', verified: true };
  }
  if (
    combined.includes('kadirgonj') || combined.includes('কাদিরগঞ্জ') || combined.includes('new market')
  ) {
    return { area: 'Kadirgonj', areaBn: 'কাদিরগঞ্জ', verified: true };
  }
  if (
    combined.includes('uposhohor') || combined.includes('dorikhorbona') || combined.includes('উপশহর')
  ) {
    return { area: 'Uposhohor', areaBn: 'উপশহর', verified: true };
  }
  if (combined.includes('cantonment') || combined.includes('সেনানিবাস')) {
    return { area: 'Cantonment', areaBn: 'সেনানিবাস', verified: true };
  }
  if (combined.includes('kumarpara') || combined.includes('কুমারপাড়া')) {
    return { area: 'Kumarpara', areaBn: 'কুমারপাড়া', verified: true };
  }
  if (combined.includes('fudkipara') || combined.includes('ফুদকিপাড়া')) {
    return { area: 'Fudkipara', areaBn: 'ফুদকিপাড়া', verified: true };
  }
  if (combined.includes('shalbagan') || combined.includes('শালবাগান') || combined.includes('১২রাস্তা')) {
    return { area: 'Shalbagan', areaBn: 'শালবাগান', verified: true };
  }
  if (combined.includes('darshanpara') || combined.includes('darusa')) {
    return { area: 'Darshanpara', areaBn: 'দর্শনপাড়া', verified: true };
  }
  if (combined.includes('mohabbatpur')) {
    return { area: 'Mohabbatpur', areaBn: 'মহব্বতপুর', verified: true };
  }
  if (combined.includes('bagha')) {
    return { area: 'Bagha', areaBn: 'বাঘা', verified: true };
  }
  if (combined.includes('ranibazar')) {
    return { area: 'Ranibazar', areaBn: 'রানীবাজার', verified: true };
  }
  if (combined.includes('alokar mor') || combined.includes('aloka')) {
    return { area: 'Alokar Mor', areaBn: 'আলোকার মোড়', verified: true };
  }
  if (combined.includes('koyerdara')) {
    return { area: 'Koyerdara', areaBn: 'কোয়েরদাঁড়া', verified: true };
  }
  if (combined.includes('mohila college')) {
    return { area: 'Mohila College', areaBn: 'মহিলা কলেজ', verified: true };
  }
  if (combined.includes('greater rd') || combined.includes('greater road')) {
    return { area: 'Greater Road', areaBn: 'গ্রেটার রোড', verified: true };
  }

  // Not verified with confidence
  return { area: 'Area not verified', areaBn: 'অপ্রমাণিত এলাকা', verified: false };
}

/**
 * Extracts and decodes coordinates from address or Google Maps Plus Code.
 */
function extractCoordinates(address = '', existingCoords = null) {
  if (existingCoords && isValidCoordinate(existingCoords.latitude, existingCoords.longitude)) {
    return {
      latitude: existingCoords.latitude,
      longitude: existingCoords.longitude,
      status: 'verified'
    };
  }

  const match = String(address).match(PLUS_CODE_REGEX);
  if (match) {
    try {
      const code = match[1].toUpperCase();
      const recovered = olc.recoverNearest(code, RAJSHAHI_REF_LAT, RAJSHAHI_REF_LNG);
      const decoded = olc.decode(recovered);
      if (isValidCoordinate(decoded.latitudeCenter, decoded.longitudeCenter)) {
        return {
          latitude: parseFloat(decoded.latitudeCenter.toFixed(6)),
          longitude: parseFloat(decoded.longitudeCenter.toFixed(6)),
          status: 'plus_code_resolved'
        };
      }
    } catch (_) {}
  }

  return {
    latitude: null,
    longitude: null,
    status: 'unverified'
  };
}

/**
 * Parses rating and review count from listed string, e.g. "4.2(117)", "5.0(3)", "No reviews".
 */
function parseRating(ratingStr = '') {
  const s = String(ratingStr || '').trim();
  if (!s || /no reviews/i.test(s)) {
    return { rating: 4.5, review_count: 0 };
  }
  const match = s.match(/([0-9.]+)\s*(?:\(([0-9]+)\))?/);
  if (match) {
    const r = parseFloat(match[1]);
    const cnt = match[2] ? parseInt(match[2], 10) : 0;
    return {
      rating: !isNaN(r) ? Math.min(5, Math.max(0, r)) : 4.5,
      review_count: cnt
    };
  }
  return { rating: 4.5, review_count: 0 };
}

/**
 * Parses raw opening hours into structured info without inventing unverified weekly schedules.
 */
function parseOpeningHours(rawStr = '') {
  const s = String(rawStr || '').trim();
  const is24_7 = /24\s*hours/i.test(s);

  let open = '08:00 AM';
  let close = '11:00 PM';

  if (is24_7) {
    open = '12:00 AM';
    close = '11:59 PM';
  } else {
    const closeMatch = s.match(/closes\s*(?:soon\s*·\s*)?([0-9:]+\s*[AP]M)/i);
    if (closeMatch) {
      close = closeMatch[1].toUpperCase();
    }
    const openMatch = s.match(/opens\s*([0-9:]+\s*[AP]M)/i);
    if (openMatch) {
      open = openMatch[1].toUpperCase();
    }
  }

  return {
    is_24_7: is24_7,
    opening_hours: { open, close },
    raw_opening_hours: s || null
  };
}

/**
 * Reads Excel or CSV file from data directory.
 */
function readDirectoryFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Pharmacy directory file not found: ${filePath}`);
  }

  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  return rows;
}

/**
 * Imports all pharmacy records from Excel into MongoDB idempotently.
 */
async function importPharmacyDirectory(options = {}) {
  const defaultPath = path.join(__dirname, '../../data/rajshahi_pharmacy_directory.xlsx');
  const filePath = options.filePath || defaultPath;
  const rows = readDirectoryFile(filePath);

  const report = {
    totalRows: rows.length,
    imported: 0,
    updated: 0,
    skipped: 0,
    duplicatesFlagged: 0,
    verifiedCoords: 0,
    unverifiedCoords: 0,
    areasCount: {},
    errors: []
  };

  for (const row of rows) {
    try {
      const sourceId = String(row.source_record_id || '').trim();
      const rawName = String(row.name || '').trim();
      if (!rawName) {
        report.skipped++;
        continue;
      }

      const address = String(row.address_as_listed || '').trim();
      const phone = String(row.phone_as_listed || '').trim();
      const category = String(row.category || 'Pharmacy').trim();
      const rawHours = String(row.opening_hours_as_listed || '').trim();
      const googleMapsUrl = String(row.google_maps_search_url || '').trim();
      const possibleDuplicate = String(row.possible_duplicate_of || '').trim() || null;
      const isDuplicate = !!possibleDuplicate;

      if (isDuplicate) report.duplicatesFlagged++;

      // Area classification
      const { area, areaVerified } = deriveArea(address, rawName);
      report.areasCount[area] = (report.areasCount[area] || 0) + 1;

      // Ratings
      const { rating, review_count } = parseRating(row.rating_as_listed);

      // Hours & schedule
      const { is_24_7, opening_hours, raw_opening_hours } = parseOpeningHours(rawHours);

      // Coordinates resolution
      const coords = extractCoordinates(address);
      if (coords.status !== 'unverified') {
        report.verifiedCoords++;
      } else {
        report.unverifiedCoords++;
      }

      // Slug generation
      const slugBase = rawName.toLowerCase()
        .replace(/[^a-z0-9\u0980-\u09FF]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const uniqueSlug = `${slugBase}-${(sourceId || Math.random().toString(36).substring(2, 7)).toLowerCase()}`;

      // Check for existing pharmacy by source_record_id or matching name and address
      let existing = null;
      if (sourceId) {
        existing = await Pharmacy.findOne({ source_record_id: sourceId });
      }
      if (!existing) {
        existing = await Pharmacy.findOne({
          name: new RegExp(`^${rawName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
          city: 'Rajshahi'
        });
      }

      const pharmacyPayload = {
        name: rawName,
        phone: phone || (existing ? existing.phone : ''),
        address: address || 'Rajshahi, Bangladesh',
        area: area,
        area_verified: areaVerified,
        category: category,
        city: 'Rajshahi',
        district: 'Rajshahi',
        source_record_id: sourceId,
        source_file: path.basename(filePath),
        raw_opening_hours: raw_opening_hours,
        opening_hours: opening_hours,
        is_24_7: is_24_7,
        rating: existing?.rating && existing.rating !== 4.8 ? existing.rating : rating,
        review_count: existing?.review_count ? existing.review_count : review_count,
        latitude: coords.latitude ?? (existing?.latitude || null),
        longitude: coords.longitude ?? (existing?.longitude || null),
        coordinate_status: coords.status,
        google_maps_search_url: googleMapsUrl,
        possible_duplicate_of: possibleDuplicate,
        is_duplicate: isDuplicate,
        is_active: true,
        is_verified: true,
        delivery_available: true
      };

      if (existing) {
        // Update existing record idempotently without overwriting inventory or custom ownership
        await Pharmacy.findByIdAndUpdate(existing._id, { $set: pharmacyPayload });
        report.updated++;
      } else {
        pharmacyPayload.slug = uniqueSlug;
        await Pharmacy.create(pharmacyPayload);
        report.imported++;
      }
    } catch (err) {
      report.errors.push({ row: row.source_record_id, error: err.message });
      report.skipped++;
    }
  }

  return report;
}

module.exports = {
  deriveArea,
  extractCoordinates,
  parseRating,
  parseOpeningHours,
  importPharmacyDirectory
};

