/**
 * extract_facilities.js
 *
 * Idempotent extraction and deduplication of Hospital and Diagnostic Center records
 * from Doctor profiles in MongoDB.
 *
 * Supports:
 *   node backend/scripts/extract_facilities.js --dry-run
 *   node backend/scripts/extract_facilities.js --commit
 */

const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');

const isDryRun = !process.argv.includes('--commit');

// Cleaning & Normalization helpers
function cleanName(raw) {
  if (!raw) return '';
  let name = raw.trim();
  // Remove suffix like " · Rajshahi" or " · Pabna"
  name = name.replace(/\s*·\s*[\w\s\u0980-\u09FF]+$/u, '').trim();
  // Normalize multiple spaces
  name = name.replace(/\s+/g, ' ');
  return name;
}

function isPrivateChamber(name) {
  const lower = name.toLowerCase();
  if (lower === 'chamber' || lower === 'home chamber' || lower.includes("'s chamber") || lower.includes("’s chamber")) {
    return true;
  }
  return false;
}

function determineFacilityType(name) {
  const lower = name.toLowerCase();
  if (lower.includes('diagnostic') || lower.includes('imaging') || lower.includes('pathology') || lower.includes('micropath') || lower.includes('medipath') || lower.includes('holy lab') || lower.includes('clinical laboratory')) {
    return 'diagnostic_center';
  }
  if (lower.includes('hospital') || lower.includes('medical college') || lower.includes('health complex') || lower.includes('shishu') || lower.includes('eye hospital') || lower.includes('clinic')) {
    return 'hospital';
  }
  return 'clinic';
}

function extractArea(address, city = 'Rajshahi') {
  if (!address) return 'Rajshahi';
  const lower = address.toLowerCase();
  if (lower.includes('laxmipur') || lower.includes('lazmipur')) return 'Laxmipur';
  if (lower.includes('kazihata') || lower.includes('kajihata')) return 'Kazihata';
  if (lower.includes('rajpara')) return 'Rajpara';
  if (lower.includes('boalia') || lower.includes('alupatti')) return 'Boalia';
  if (lower.includes('bornali')) return 'Bornali';
  if (lower.includes('sopura') || lower.includes('nawdapara') || lower.includes('nowdapara')) return 'Sopura';
  if (lower.includes('sipaipara') || lower.includes('sepaipara') || lower.includes('ghoshpara')) return 'Sipaipara';
  if (lower.includes('motihar')) return 'Motihar';
  if (lower.includes('shah makhdum') || lower.includes('airport')) return 'Shah Makhdum';
  if (lower.includes('c&b')) return 'C&B Mor';
  if (lower.includes('puthia') || lower.includes('baneswar')) return 'Puthia';
  if (lower.includes('dhanmondi') || lower.includes('mohammadpur') || lower.includes('uttara') || lower.includes('dhaka')) return 'Dhaka';
  return 'Rajshahi';
}

function extractCity(address) {
  if (!address) return 'Rajshahi';
  const lower = address.toLowerCase();
  if (lower.includes('dhaka') || lower.includes('dhanmondi') || lower.includes('uttara') || lower.includes('mohammadpur')) return 'Dhaka';
  if (lower.includes('pabna')) return 'Pabna';
  if (lower.includes('kushtia')) return 'Kushtia';
  if (lower.includes('bogura') || lower.includes('bogra')) return 'Bogura';
  if (lower.includes('chittagong') || lower.includes('chattogram') || lower.includes("cox's bazar")) return 'Chittagong';
  if (lower.includes('khulna')) return 'Khulna';
  if (lower.includes('chapai') || lower.includes('nawabganj')) return 'Chapainawabganj';
  return 'Rajshahi';
}

async function run() {
  console.log(`\n======================================================`);
  console.log(`FACILITY EXTRACTION & DEDUPLICATION (MODE: ${isDryRun ? 'DRY-RUN PREVIEW' : 'COMMIT MIGRATION'})`);
  console.log(`======================================================\n`);

  await mongoose.connect(process.env.MONGO_URI);

  const existingHospitals = await Hospital.find({}).lean();
  console.log(`Found ${existingHospitals.length} existing hospitals in the database:`);
  const existingMapByName = new Map();
  existingHospitals.forEach(h => {
    existingMapByName.set(cleanName(h.name).toLowerCase(), h);
    if (h.short_name) existingMapByName.set(h.short_name.toLowerCase(), h);
  });

  const doctors = await Doctor.find({}).lean();
  console.log(`Scanning ${doctors.length} doctor profiles...\n`);

  const facilitiesMap = new Map();

  let totalChambersScanned = 0;
  let skippedPrivateChambers = 0;

  doctors.forEach(doc => {
    const chambers = Array.isArray(doc.chambers) ? doc.chambers : [];
    chambers.forEach(ch => {
      totalChambersScanned++;
      const rawName = cleanName(ch.name);
      if (!rawName) return;

      if (isPrivateChamber(rawName)) {
        skippedPrivateChambers++;
        return;
      }

      // Canonical key for deduplication
      let canonicalKey = rawName.toLowerCase();
      // Handle known aliases / variations
      if (canonicalKey.includes('popular diagnostic') && (canonicalKey.includes('rajshahi') || !canonicalKey.includes('dhaka') && !canonicalKey.includes('bogra') && !canonicalKey.includes('kushtia'))) {
        canonicalKey = 'popular diagnostic center, rajshahi';
      } else if (canonicalKey.includes('islami bank hospital') && canonicalKey.includes('rajshahi')) {
        canonicalKey = 'islami bank hospital, rajshahi';
      } else if (canonicalKey.includes('islami bank medical college') && canonicalKey.includes('hospital')) {
        canonicalKey = 'islami bank medical college & hospital';
      } else if (canonicalKey.includes('labaid diagnostic') && canonicalKey.includes('rajshahi')) {
        canonicalKey = 'labaid diagnostic, rajshahi';
      } else if (canonicalKey.includes('medipath diagnostic') && canonicalKey.includes('rajshahi')) {
        canonicalKey = 'medipath diagnostic complex, rajshahi';
      } else if (canonicalKey.includes('rajshahi metropolitan hospital')) {
        canonicalKey = 'rajshahi metropolitan hospital';
      } else if (canonicalKey.includes('rajshahi central hospital')) {
        canonicalKey = 'rajshahi central hospital';
      } else if (canonicalKey.includes('rajshahi royal hospital')) {
        canonicalKey = 'rajshahi royal hospital pvt. ltd.';
      } else if (canonicalKey.includes('ibn sina diagnostic') && canonicalKey.includes('rajshahi')) {
        canonicalKey = 'ibn sina diagnostic & consultation center, rajshahi';
      } else if (canonicalKey.includes('al arafa clinic') && canonicalKey.includes('diagnostic')) {
        canonicalKey = 'al arafa clinic & diagnostic center, rajshahi';
      } else if (canonicalKey.includes('micropath diagnostic')) {
        canonicalKey = 'micropath diagnostic center, rajshahi';
      } else if (canonicalKey.includes('life line diagnostic')) {
        canonicalKey = 'life line diagnostic center, rajshahi';
      } else if (canonicalKey.includes('metro diagnostic')) {
        canonicalKey = 'metro diagnostic center, rajshahi';
      } else if (canonicalKey.includes('rajshahi model hospital')) {
        canonicalKey = 'rajshahi model hospital';
      } else if (canonicalKey.includes('zamzam islami hospital')) {
        canonicalKey = 'zamzam islami hospital, rajshahi';
      }

      if (!facilitiesMap.has(canonicalKey)) {
        facilitiesMap.set(canonicalKey, {
          canonicalName: rawName,
          key: canonicalKey,
          facilityType: determineFacilityType(rawName),
          doctorIds: new Set(),
          specialties: new Set(),
          addresses: new Map(), // address -> count
          phones: new Map(), // phone -> count
          visitingHours: new Set()
        });
      }

      const fac = facilitiesMap.get(canonicalKey);
      fac.doctorIds.add(doc._id);
      if (doc.specialty) fac.specialties.add(doc.specialty);

      const addr = (ch.address || '').trim();
      if (addr && addr !== 'Medical Sector, Bangladesh') {
        fac.addresses.set(addr, (fac.addresses.get(addr) || 0) + 1);
      }

      const phone = ch.appointment || (ch.appointment_numbers && ch.appointment_numbers[0]);
      if (phone && phone !== '+8801711000000') {
        fac.phones.set(phone.trim(), (fac.phones.get(phone.trim()) || 0) + 1);
      }

      if (ch.visiting_hours) fac.visitingHours.add(ch.visiting_hours.trim());
      else if (ch.visiting_hour) fac.visitingHours.add(ch.visiting_hour.trim());
    });
  });

  // Also include doctor workplace facilities (e.g. Rajshahi Medical College Hospital)
  doctors.forEach(doc => {
    const wp = cleanName(doc.workplace);
    if (!wp || wp.length < 5 || wp.toLowerCase().includes('bangladesh bank')) return;

    let canonicalKey = wp.toLowerCase();
    if (canonicalKey.includes('rajshahi medical college') && canonicalKey.includes('hospital')) {
      canonicalKey = 'rajshahi medical college hospital';
    } else if (canonicalKey.includes('barind medical college')) {
      canonicalKey = 'barind medical college & hospital';
    } else if (canonicalKey.includes('dental college, rajshahi')) {
      canonicalKey = 'rajshahi dental college & hospital';
    } else if (canonicalKey.includes('chest disease hospital')) {
      canonicalKey = 'chest disease hospital, rajshahi';
    }

    if (facilitiesMap.has(canonicalKey)) {
      const fac = facilitiesMap.get(canonicalKey);
      fac.doctorIds.add(doc._id);
      if (doc.specialty) fac.specialties.add(doc.specialty);
    } else if (determineFacilityType(wp) === 'hospital' || determineFacilityType(wp) === 'diagnostic_center') {
      facilitiesMap.set(canonicalKey, {
        canonicalName: wp,
        key: canonicalKey,
        facilityType: determineFacilityType(wp),
        doctorIds: new Set([doc._id]),
        specialties: new Set(doc.specialty ? [doc.specialty] : []),
        addresses: new Map([['Rajshahi', 1]]),
        phones: new Map(),
        visitingHours: new Set()
      });
    }
  });

  console.log(`Total chambers inspected: ${totalChambersScanned}`);
  console.log(`Skipped private doctor chambers: ${skippedPrivateChambers}`);
  console.log(`Normalized distinct facilities extracted: ${facilitiesMap.size}\n`);

  let matchedExisting = 0;
  let newHospitalsCreated = 0;
  let newDiagnosticsCreated = 0;
  let ambiguousSkipped = 0;

  const facilitiesList = Array.from(facilitiesMap.values()).sort((a, b) => b.doctorIds.size - a.doctorIds.size);

  const hospitalsToUpsert = [];
  const diagnosticsToUpsert = [];

  facilitiesList.forEach(fac => {
    // Pick most frequent address, prioritizing addresses that match the facility name's geography
    const rawAddrs = Array.from(fac.addresses.entries()).sort((a, b) => b[1] - a[1]);
    let bestAddress = 'Rajshahi, Bangladesh';
    
    if (rawAddrs.length > 0) {
      const lowerName = fac.canonicalName.toLowerCase();
      // If facility name specifies Rajshahi, prioritize Rajshahi addresses
      if (lowerName.includes('rajshahi')) {
        const rajshahiAddr = rawAddrs.find(([a]) => a.toLowerCase().includes('rajshahi') || a.toLowerCase().includes('laxmipur') || a.toLowerCase().includes('kazihata'));
        bestAddress = rajshahiAddr ? rajshahiAddr[0] : rawAddrs[0][0];
      } else if (lowerName.includes('pabna')) {
        const pabnaAddr = rawAddrs.find(([a]) => a.toLowerCase().includes('pabna'));
        bestAddress = pabnaAddr ? pabnaAddr[0] : rawAddrs[0][0];
      } else if (lowerName.includes('kushtia')) {
        const kushtiaAddr = rawAddrs.find(([a]) => a.toLowerCase().includes('kushtia'));
        bestAddress = kushtiaAddr ? kushtiaAddr[0] : rawAddrs[0][0];
      } else if (lowerName.includes('bogura') || lowerName.includes('bogra')) {
        const bograAddr = rawAddrs.find(([a]) => a.toLowerCase().includes('bogura') || a.toLowerCase().includes('bogra'));
        bestAddress = bograAddr ? bograAddr[0] : rawAddrs[0][0];
      } else {
        bestAddress = rawAddrs[0][0];
      }
    }

    // Pick most frequent phone
    const sortedPhones = Array.from(fac.phones.entries()).sort((a, b) => b[1] - a[1]);
    const bestPhone = sortedPhones[0] ? sortedPhones[0][0] : null;

    let city = extractCity(bestAddress);
    if (fac.canonicalName.toLowerCase().includes('rajshahi')) {
      city = 'Rajshahi';
    } else if (fac.canonicalName.toLowerCase().includes('pabna')) {
      city = 'Pabna';
    } else if (fac.canonicalName.toLowerCase().includes('kushtia')) {
      city = 'Kushtia';
    } else if (fac.canonicalName.toLowerCase().includes('bogura') || fac.canonicalName.toLowerCase().includes('bogra')) {
      city = 'Bogura';
    }

    const area = extractArea(bestAddress, city);
    const doctorCount = fac.doctorIds.size;
    const specialtiesList = Array.from(fac.specialties);
    const visitingHours = Array.from(fac.visitingHours).slice(0, 3).join('; ');

    // Match existing hospital by name or canonicalKey
    let existing = existingMapByName.get(fac.key) ||
      existingHospitals.find(h => cleanName(h.name).toLowerCase() === fac.key || (h.short_name && h.short_name.toLowerCase() === fac.key));

    // Also check partial match for Rajshahi Medical College Hospital
    if (!existing && fac.key.includes('rajshahi medical college')) {
      existing = existingHospitals.find(h => h.name.includes('Rajshahi Medical College'));
    }

    if (existing) {
      matchedExisting++;
      hospitalsToUpsert.push({
        isExisting: true,
        id: existing._id,
        name: existing.name,
        facilityType: fac.facilityType,
        doctorCount,
        doctorIds: Array.from(fac.doctorIds),
        specialties: Array.from(new Set([...(existing.services || []), ...specialtiesList])),
        address: existing.address || bestAddress,
        phone: existing.phone || bestPhone,
        area: existing.area || area,
        city: existing.city || city,
        isVerified: existing.is_verified
      });
      return;
    }

    // Skip ambiguous one-off non-medical entries
    if (fac.canonicalName.length < 4 || fac.canonicalName.toLowerCase().includes('oasishrd') || fac.canonicalName.toLowerCase().includes('training center')) {
      ambiguousSkipped++;
      return;
    }

    const payload = {
      isExisting: false,
      name: fac.canonicalName,
      facilityType: fac.facilityType,
      type: fac.canonicalName.toLowerCase().includes('government') || fac.canonicalName.toLowerCase().includes('college') ? 'government' : 'private',
      doctorCount,
      doctorIds: Array.from(fac.doctorIds),
      specialties: specialtiesList,
      address: bestAddress,
      phone: bestPhone,
      area,
      city,
      visitingHours,
      isVerified: doctorCount >= 5 // Facilities with 5+ verified doctors practicing get verified
    };

    if (fac.facilityType === 'diagnostic_center') {
      newDiagnosticsCreated++;
      diagnosticsToUpsert.push(payload);
    } else {
      newHospitalsCreated++;
      hospitalsToUpsert.push(payload);
    }
  });

  console.log(`--- EXTRACTION SUMMARY ---`);
  console.log(`Matched Existing Facilities: ${matchedExisting}`);
  console.log(`New Hospitals Extracted: ${newHospitalsCreated}`);
  console.log(`New Diagnostic Centers Extracted: ${newDiagnosticsCreated}`);
  console.log(`Ambiguous/Irrelevant Records Skipped: ${ambiguousSkipped}`);

  console.log(`\nSample Extracted Diagnostic Centers (Top 10):`);
  diagnosticsToUpsert.slice(0, 10).forEach(d => {
    console.log(`- [${d.city}/${d.area}] ${d.name} (${d.doctorCount} doctors, Specialties: ${d.specialties.slice(0, 3).join(', ')}, Phone: ${d.phone || 'N/A'})`);
  });

  console.log(`\nSample Extracted Hospitals (Top 10):`);
  hospitalsToUpsert.slice(0, 10).forEach(h => {
    console.log(`- [${h.isExisting ? 'EXISTING' : 'NEW'}] [${h.city}/${h.area}] ${h.name} (${h.doctorCount} doctors, Phone: ${h.phone || 'N/A'})`);
  });

  if (!isDryRun) {
    console.log(`\nApplying updates to MongoDB...`);

    // 1. Update matched existing hospitals with doctor relationships
    for (const h of hospitalsToUpsert.filter(x => x.isExisting)) {
      await Hospital.findByIdAndUpdate(h.id, {
        $set: {
          doctor_count: h.doctorCount,
          doctor_ids: h.doctorIds,
          specialties: h.specialties,
          visiting_hours: h.visitingHours,
          facility_type: 'hospital',
          ...(h.phone && { phone: h.phone })
        }
      });
    }

    // 2. Insert newly extracted hospitals
    // 2. Insert or update hospitals
    for (const h of hospitalsToUpsert.filter(x => !x.isExisting)) {
      const exists = await Hospital.findOne({ name: h.name });
      let facilityId;
      if (!exists) {
        const created = await Hospital.create({
          name: h.name,
          type: h.type,
          facility_type: 'hospital',
          city: h.city,
          district: h.city === 'Rajshahi' ? 'Rajshahi' : h.city,
          division: 'Rajshahi',
          area: h.area,
          address: h.address,
          phone: h.phone,
          is_verified: h.isVerified,
          verification_level: h.isVerified ? 'verified' : 'unverified',
          has_icu: h.name.toLowerCase().includes('hospital') && h.doctorCount >= 5,
          has_emergency: h.name.toLowerCase().includes('hospital'),
          has_diagnostic: true,
          has_pharmacy: true,
          services: h.specialties,
          doctor_count: h.doctorCount,
          doctor_ids: h.doctorIds,
          specialties: h.specialties,
          visiting_hours: h.visitingHours,
          description: `${h.name} is a healthcare facility in ${h.area}, ${h.city} providing healthcare services across ${h.specialties.length} medical specialties.`
        });
        facilityId = created._id;
      } else {
        await Hospital.findByIdAndUpdate(exists._id, {
          $set: {
            doctor_count: h.doctorCount,
            doctor_ids: h.doctorIds,
            specialties: h.specialties,
            visiting_hours: h.visitingHours,
            ...(h.phone && { phone: h.phone })
          }
        });
        facilityId = exists._id;
      }
      if (facilityId && h.doctorIds.length > 0) {
        await Doctor.updateMany(
          { _id: { $in: h.doctorIds }, hospital_id: null },
          { $set: { hospital_id: facilityId } }
        );
      }
    }

    // 3. Insert or update diagnostics
    for (const d of diagnosticsToUpsert) {
      const exists = await Hospital.findOne({ name: d.name });
      let facilityId;
      if (!exists) {
        const created = await Hospital.create({
          name: d.name,
          type: 'private',
          facility_type: 'diagnostic_center',
          city: d.city,
          district: d.city === 'Rajshahi' ? 'Rajshahi' : d.city,
          division: 'Rajshahi',
          area: d.area,
          address: d.address,
          phone: d.phone,
          is_verified: d.isVerified,
          verification_level: d.isVerified ? 'verified' : 'unverified',
          has_diagnostic: true,
          has_pharmacy: false,
          has_icu: false,
          has_emergency: false,
          services: d.specialties.length > 0 ? d.specialties : ['Pathology', 'Imaging', 'Diagnostic Tests'],
          doctor_count: d.doctorCount,
          doctor_ids: d.doctorIds,
          specialties: d.specialties,
          visiting_hours: d.visitingHours,
          description: `${d.name} is a comprehensive diagnostic center in ${d.area}, ${d.city} offering modern laboratory, imaging, and specialist doctor consultation facilities.`
        });
        facilityId = created._id;
      } else {
        await Hospital.findByIdAndUpdate(exists._id, {
          $set: {
            doctor_count: d.doctorCount,
            doctor_ids: d.doctorIds,
            specialties: d.specialties,
            facility_type: 'diagnostic_center',
            visiting_hours: d.visitingHours,
            ...(d.phone && { phone: d.phone })
          }
        });
        facilityId = exists._id;
      }
      if (facilityId && d.doctorIds.length > 0) {
        await Doctor.updateMany(
          { _id: { $in: d.doctorIds }, hospital_id: null },
          { $set: { hospital_id: facilityId } }
        );
      }
    }

    console.log(`Database updates successfully committed!`);
  } else {
    console.log(`\nDry run completed! No database changes made. To commit, run with --commit.`);
  }

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Extraction error:', err);
  process.exit(1);
});
