const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');

const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const Diagnostic = require('../models/Diagnostic');
const Test = require('../models/Test');
const Ambulance = require('../models/Ambulance');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const RagKnowledgeBase = require('../models/RagKnowledgeBase');

// ─── CANONICAL SPECIALTY MAPPER ─────────────────────────────────────────────
const CANONICAL_SPECIALTY_NAMES = {
  'ent': 'ENT (Ear, Nose, Throat)',
  'otorhinolaryngology': 'ENT (Ear, Nose, Throat)',
  'ear nose throat': 'ENT (Ear, Nose, Throat)',
  'medicine': 'Medicine Specialist',
  'medicine specialist': 'Medicine Specialist',
  'internal medicine': 'Medicine Specialist',
  'general practice': 'Medicine Specialist',
  'gynecology': 'Gynecology & Obstetrics',
  'gynecology & obstetrics': 'Gynecology & Obstetrics',
  'obstetrics & gynecology': 'Gynecology & Obstetrics',
  'gyne & obs': 'Gynecology & Obstetrics',
  'pediatrics': 'Pediatrics',
  'child specialist': 'Pediatrics',
  'orthopedics': 'Orthopedics',
  'cardiology': 'Cardiology',
  'cardiac': 'Cardiology',
  'general surgery': 'General Surgery',
  'surgery': 'General Surgery',
  'dermatology': 'Dermatology & Venereology',
  'dermatology & venereology': 'Dermatology & Venereology',
  'skin & vd': 'Dermatology & Venereology',
  'neurology': 'Neurology',
  'neurosurgery': 'Neurosurgery',
  'urology': 'Urology',
  'nephrology': 'Nephrology',
  'gastroenterology': 'Gastroenterology & Hepatology',
  'gastroenterology & hepatology': 'Gastroenterology & Hepatology',
  'hepatology': 'Gastroenterology & Hepatology',
  'pulmonology': 'Pulmonology & Respiratory Medicine',
  'pulmonology & respiratory medicine': 'Pulmonology & Respiratory Medicine',
  'chest': 'Pulmonology & Respiratory Medicine',
  'respiratory medicine': 'Pulmonology & Respiratory Medicine',
  'oncology': 'Oncology',
  'cancer': 'Oncology',
  'ophthalmology': 'Ophthalmology (Eye)',
  'ophthalmology (eye)': 'Ophthalmology (Eye)',
  'eye': 'Ophthalmology (Eye)',
  'psychiatry': 'Psychiatry & Mental Health',
  'psychiatry & mental health': 'Psychiatry & Mental Health',
  'mental health': 'Psychiatry & Mental Health',
  'dentistry': 'Dentistry',
  'dental': 'Dentistry',
  'endocrinology': 'Endocrinology & Diabetes',
  'endocrinology & diabetes': 'Endocrinology & Diabetes',
  'diabetes': 'Endocrinology & Diabetes',
  'pediatric surgery': 'Pediatric Surgery',
  'physical medicine': 'Physical Medicine & Rehabilitation',
  'physical medicine & rehabilitation': 'Physical Medicine & Rehabilitation',
  'radiology & imaging': 'Radiology & Imaging',
  'radiology': 'Radiology & Imaging',
  'reproductive medicine & infertility': 'Reproductive Medicine & Infertility',
  'alternative medicine': 'Alternative Medicine',
  'anaesthesiology': 'Anaesthesiology',
  'anesthesiology': 'Anaesthesiology',
  'hematology': 'Hematology',
  'rheumatology': 'Rheumatology',
  'plastic surgery': 'Plastic Surgery',
  'vascular surgery': 'Vascular Surgery',
  'nutrition & dietetics': 'Nutrition & Dietetics',
  'pathology & laboratory medicine': 'Pathology & Laboratory Medicine'
};

function normalizeDoctorName(rawName) {
  if (!rawName) return '';
  let n = rawName.toLowerCase().trim();
  // Strip common titles repeatedly
  let prev;
  do {
    prev = n;
    n = n.replace(/^(dr\.|dr|prof\.|prof|professor|assoc\.|associate|asst\.|assistant|brig\.|brigadier|gen\.|general|col\.|col|major|maj\.|capt\.|captain|consultant)\s+/i, '');
  } while (n !== prev);
  // Remove punctuation except alphanumeric and single space
  n = n.replace(/[^a-z0-9\s]/gi, ' ');
  n = n.replace(/\s+/g, ' ').trim();
  return n;
}

function resolveCanonicalSpecialty(d) {
  const current = (d.specialty || '').trim();
  const degrees = Array.isArray(d.degrees) ? d.degrees.join(' ') : (d.degrees || '');
  const qual = d.qualifications || '';
  const desig = d.designation || '';
  const fullProfileText = `${current} ${degrees} ${qual} ${desig}`.toLowerCase();

  // 1. High precision degree / qualification inference
  if (fullProfileText.includes('obgyn') || fullProfileText.includes('gyne') || fullProfileText.includes('obs')) {
    return 'Gynecology & Obstetrics';
  }
  if (fullProfileText.includes('pediatric surg') || fullProfileText.includes('ped. surg')) {
    return 'Pediatric Surgery';
  }
  if (fullProfileText.includes('neurosurg')) {
    return 'Neurosurgery';
  }
  if (fullProfileText.includes('plastic surg')) {
    return 'Plastic Surgery';
  }
  if (fullProfileText.includes('thoracic') || fullProfileText.includes('cardiovascular')) {
    return 'Cardiothoracic Surgery';
  }
  if (fullProfileText.includes('urolog')) {
    return 'Urology';
  }
  if (fullProfileText.includes('nephrolog') || fullProfileText.includes('kidney')) {
    return 'Nephrology';
  }
  if (fullProfileText.includes('cardiolog') || fullProfileText.includes('heart')) {
    return 'Cardiology';
  }
  if (fullProfileText.includes('gastro') || fullProfileText.includes('hepatol')) {
    return 'Gastroenterology & Hepatology';
  }
  if (fullProfileText.includes('neurolog')) {
    return 'Neurology';
  }
  if (fullProfileText.includes('psychiat') || fullProfileText.includes('mental')) {
    return 'Psychiatry & Mental Health';
  }
  if (fullProfileText.includes('dermatol') || fullProfileText.includes('skin') || fullProfileText.includes('venereol') || fullProfileText.includes('ddv')) {
    return 'Dermatology & Venereology';
  }
  if (fullProfileText.includes('ophthalm') || fullProfileText.includes('eye specialist') || fullProfileText.includes(' d.o.')) {
    return 'Ophthalmology (Eye)';
  }
  if (fullProfileText.includes('ent') || fullProfileText.includes('otorhino') || fullProfileText.includes('ear, nose')) {
    return 'ENT (Ear, Nose, Throat)';
  }
  if (fullProfileText.includes('orthop')) {
    return 'Orthopedics';
  }
  if (fullProfileText.includes('pediatr') || fullProfileText.includes('dch') || fullProfileText.includes('child')) {
    return 'Pediatrics';
  }
  if (fullProfileText.includes('pulmono') || fullProfileText.includes('respirat') || fullProfileText.includes('dtcd') || fullProfileText.includes('chest')) {
    return 'Pulmonology & Respiratory Medicine';
  }
  if (fullProfileText.includes('oncolog') || fullProfileText.includes('cancer') || fullProfileText.includes('radiotherapy')) {
    return 'Oncology';
  }
  if (fullProfileText.includes('endocrin') || fullProfileText.includes('diabet')) {
    return 'Endocrinology & Diabetes';
  }
  if (fullProfileText.includes('dent') || fullProfileText.includes('bds')) {
    return 'Dentistry';
  }
  if (fullProfileText.includes('physical med') || fullProfileText.includes('pmr') || fullProfileText.includes('physiatry')) {
    return 'Physical Medicine & Rehabilitation';
  }
  if (fullProfileText.includes('anaesth') || fullProfileText.includes('anesthes')) {
    return 'Anaesthesiology';
  }
  if (fullProfileText.includes('hematol')) {
    return 'Hematology';
  }
  if (fullProfileText.includes('rheumatol')) {
    return 'Rheumatology';
  }
  if (fullProfileText.includes('nutrition') || fullProfileText.includes('diet')) {
    return 'Nutrition & Dietetics';
  }
  if (fullProfileText.includes('radiolog') || fullProfileText.includes('sonolog') || fullProfileText.includes('imaging')) {
    return 'Radiology & Imaging';
  }
  if (fullProfileText.includes('general surg') || fullProfileText.includes('fcps (surgery)') || fullProfileText.includes('ms (surgery)')) {
    return 'General Surgery';
  }
  if (fullProfileText.includes('internal medicine') || fullProfileText.includes('fcps (medicine)') || fullProfileText.includes('md (medicine)')) {
    return 'Medicine Specialist';
  }

  // 2. Direct string mapping
  const currentNorm = current.toLowerCase().trim();
  if (CANONICAL_SPECIALTY_NAMES[currentNorm]) {
    return CANONICAL_SPECIALTY_NAMES[currentNorm];
  }

  // 3. Reject invalid scrape artifacts
  if (!current || current === 'Skip to content' || currentNorm.includes('skip to content')) {
    return 'Medicine Specialist'; // Safe medical default
  }

  return current;
}

// ─── MASTER CLEANUP FUNCTION ────────────────────────────────────────────────
async function cleanupMaster() {
  await connectToDatabase();
  console.log('===============================================================');
  console.log('🚀 MASTER CLEANUP & DEDUPLICATION: ZERO DUPLICACY ENFORCEMENT');
  console.log('===============================================================\n');

  // ───────────────────────────────────────────────────────────────────────────
  // 1. DOCTORS DEDUPLICATION & MERGING
  // ───────────────────────────────────────────────────────────────────────────
  console.log('🩺 [1/5] Processing Doctors Deduplication & Chamber Merging...');
  const initialDoctorCount = await Doctor.countDocuments();
  console.log(`   Current Doctor documents in MongoDB Atlas: ${initialDoctorCount}`);

  const allDoctors = await Doctor.find({}).lean();
  const doctorsByNormName = new Map();

  for (const doc of allDoctors) {
    const norm = normalizeDoctorName(doc.name);
    if (!doctorsByNormName.has(norm)) {
      doctorsByNormName.set(norm, []);
    }
    doctorsByNormName.get(norm).push(doc);
  }

  console.log(`   Distinct doctor identities found by normalized name: ${doctorsByNormName.size}`);

  let doctorsMerged = 0;
  let doctorsDeleted = 0;
  const docsToDelete = [];
  const docsToUpdate = [];

  for (const [normName, group] of doctorsByNormName.entries()) {
    if (group.length === 1) {
      // Single doctor - just ensure normalized_name and canonical specialty
      const d = group[0];
      const canonicalSpec = resolveCanonicalSpecialty(d);
      if (d.specialty !== canonicalSpec || !d.normalized_name) {
        docsToUpdate.push({
          _id: d._id,
          specialty: canonicalSpec,
          specialties: [canonicalSpec],
          normalized_name: normName
        });
      }
      continue;
    }

    // Multiple records for the same doctor!
    doctorsMerged++;

    // Select primary document:
    // Prefer doc that has real degrees, valid specialty (not 'Skip to content'), more chambers
    group.sort((a, b) => {
      const aIsSkip = (a.specialty || '').toLowerCase().includes('skip to content') ? 1 : 0;
      const bIsSkip = (b.specialty || '').toLowerCase().includes('skip to content') ? 1 : 0;
      if (aIsSkip !== bIsSkip) return aIsSkip - bIsSkip; // Non-skip first

      const aDegLen = (a.degrees || []).length;
      const bDegLen = (b.degrees || []).length;
      if (aDegLen !== bDegLen) return bDegLen - aDegLen; // More degrees first

      const aChambLen = (a.chambers || []).length;
      const bChambLen = (b.chambers || []).length;
      if (aChambLen !== bChambLen) return bChambLen - aChambLen; // More chambers first

      // Keep original slug without 'dr-' prefix if available
      const aHasDrSlug = (a.slug || '').startsWith('dr-') ? 1 : 0;
      const bHasDrSlug = (b.slug || '').startsWith('dr-') ? 1 : 0;
      if (aHasDrSlug !== bHasDrSlug) return aHasDrSlug - bHasDrSlug;

      return 0;
    });

    const primary = group[0];
    const secondaries = group.slice(1);

    // Merge chambers from all records into primary
    const chamberMap = new Map();
    // Add primary chambers
    for (const c of (primary.chambers || [])) {
      const cKey = `${(c.name || '').toLowerCase().trim()}_${(c.visiting_hours || c.visiting_hour || '').toLowerCase().trim()}`;
      if (cKey !== '_') chamberMap.set(cKey, c);
    }
    // Add secondaries chambers
    for (const sec of secondaries) {
      for (const c of (sec.chambers || [])) {
        const cKey = `${(c.name || '').toLowerCase().trim()}_${(c.visiting_hours || c.visiting_hour || '').toLowerCase().trim()}`;
        if (cKey !== '_' && !chamberMap.has(cKey)) {
          chamberMap.set(cKey, c);
        }
      }
    }
    const mergedChambers = Array.from(chamberMap.values());

    // Merge degrees
    const degSet = new Set(primary.degrees || []);
    for (const sec of secondaries) {
      for (const deg of (sec.degrees || [])) {
        if (deg && deg.trim()) degSet.add(deg.trim());
      }
    }
    const mergedDegrees = Array.from(degSet);

    // Merge qualifications
    let mergedQual = primary.qualifications;
    if (!mergedQual) {
      for (const sec of secondaries) {
        if (sec.qualifications) {
          mergedQual = sec.qualifications;
          break;
        }
      }
    }

    // Merge image URL
    let mergedImage = primary.imageUrl;
    if (!mergedImage) {
      for (const sec of secondaries) {
        if (sec.imageUrl) {
          mergedImage = sec.imageUrl;
          break;
        }
      }
    }

    // Resolve accurate canonical specialty
    // First test if any record in group has specific qualification/specialty
    let canonicalSpec = resolveCanonicalSpecialty(primary);
    if (canonicalSpec === 'Medicine Specialist') {
      for (const sec of secondaries) {
        const secSpec = resolveCanonicalSpecialty(sec);
        if (secSpec !== 'Medicine Specialist' && secSpec !== 'Skip to content') {
          canonicalSpec = secSpec;
          break;
        }
      }
    }

    // Summary & Search text
    const chambersSummary = mergedChambers.map(c => `${c.name || 'Chamber'} (${c.visiting_hours || c.visiting_hour || 'Hours upon request'})`).join(' | ');
    const summary = `${primary.name} (${mergedQual || mergedDegrees.join(', ') || 'Specialist Physician'}) is a ${canonicalSpec} specialist practicing at ${primary.workplace || 'Rajshahi'}. Designation: ${primary.designation || 'Consultant'}. Chambers: ${chambersSummary || 'Contact chamber'}. Rating: ${primary.rating || 4.8}/5 (${primary.reviewCount || 12} reviews).`;
    const search_text = `${primary.name} ${canonicalSpec} ${mergedQual || ''} ${mergedDegrees.join(' ')} ${primary.designation || ''} ${primary.workplace || ''} Rajshahi ${mergedChambers.map(c => c.name).join(' ')} doctor specialist`;

    docsToUpdate.push({
      _id: primary._id,
      specialty: canonicalSpec,
      specialties: [canonicalSpec],
      degrees: mergedDegrees,
      qualifications: mergedQual,
      imageUrl: mergedImage,
      chambers: mergedChambers,
      normalized_name: normName,
      summary,
      search_text,
      is_active: true
    });

    for (const sec of secondaries) {
      docsToDelete.push(sec._id);
      doctorsDeleted++;
    }
  }

  // Execute doctor updates
  console.log(`   Applying updates to ${docsToUpdate.length} primary doctor records...`);
  for (const u of docsToUpdate) {
    const { _id, ...fields } = u;
    await Doctor.updateOne({ _id }, { $set: fields });
  }

  // Execute doctor deletions
  console.log(`   Deleting ${docsToDelete.length} duplicate doctor documents...`);
  if (docsToDelete.length > 0) {
    await Doctor.deleteMany({ _id: { $in: docsToDelete } });
  }

  const finalDoctorCount = await Doctor.countDocuments();
  console.log(`✅ [Doctors Deduplication Complete]:`);
  console.log(`   Initial: ${initialDoctorCount} -> Final: ${finalDoctorCount} (Removed ${doctorsDeleted} duplicates across ${doctorsMerged} duplicate groups)\n`);

  // ───────────────────────────────────────────────────────────────────────────
  // 2. HOSPITALS DEDUPLICATION
  // ───────────────────────────────────────────────────────────────────────────
  console.log('🏥 [2/5] Processing Hospitals Deduplication...');
  const initialHospitalCount = await Hospital.countDocuments();
  const allHospitals = await Hospital.find({}).lean();
  const hospitalsByName = new Map();

  for (const h of allHospitals) {
    const norm = (h.name || '').toLowerCase().replace(/[^a-z0-9]/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!norm) continue;
    if (!hospitalsByName.has(norm)) hospitalsByName.set(norm, []);
    hospitalsByName.get(norm).push(h);
  }

  const hospToDelete = [];
  for (const [norm, group] of hospitalsByName.entries()) {
    if (group.length > 1) {
      // Sort: prefer one with google_place_id, bed counts, emergency phone
      group.sort((a, b) => {
        const aScore = (a.google_place_id ? 10 : 0) + (a.bed_capacity_total ? 5 : 0) + (a.emergency_phone ? 3 : 0) + (a.phone ? 2 : 0);
        const bScore = (b.google_place_id ? 10 : 0) + (b.bed_capacity_total ? 5 : 0) + (b.emergency_phone ? 3 : 0) + (b.phone ? 2 : 0);
        return bScore - aScore;
      });
      const primary = group[0];
      const secondaries = group.slice(1);
      for (const s of secondaries) {
        hospToDelete.push(s._id);
      }
    }
  }

  if (hospToDelete.length > 0) {
    await Hospital.deleteMany({ _id: { $in: hospToDelete } });
  }
  const finalHospitalCount = await Hospital.countDocuments();
  console.log(`✅ [Hospitals Deduplication Complete]:`);
  console.log(`   Initial: ${initialHospitalCount} -> Final: ${finalHospitalCount} (Removed ${hospToDelete.length} duplicates)\n`);

  // ───────────────────────────────────────────────────────────────────────────
  // 3. DIAGNOSTICS DEDUPLICATION
  // ───────────────────────────────────────────────────────────────────────────
  console.log('🔬 [3/5] Processing Diagnostics Deduplication...');
  const initialDiagCount = await Diagnostic.countDocuments();
  const allDiagnostics = await Diagnostic.find({}).lean();
  const diagByName = new Map();

  for (const d of allDiagnostics) {
    const norm = (d.name || '').toLowerCase().replace(/[^a-z0-9]/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!norm) continue;
    if (!diagByName.has(norm)) diagByName.set(norm, []);
    diagByName.get(norm).push(d);
  }

  const diagToDelete = [];
  for (const [norm, group] of diagByName.entries()) {
    if (group.length > 1) {
      group.sort((a, b) => (b.phone ? 1 : 0) - (a.phone ? 1 : 0));
      for (const s of group.slice(1)) {
        diagToDelete.push(s._id);
      }
    }
  }

  if (diagToDelete.length > 0) {
    await Diagnostic.deleteMany({ _id: { $in: diagToDelete } });
  }
  const finalDiagCount = await Diagnostic.countDocuments();
  console.log(`✅ [Diagnostics Deduplication Complete]:`);
  console.log(`   Initial: ${initialDiagCount} -> Final: ${finalDiagCount} (Removed ${diagToDelete.length} duplicates)\n`);

  // ───────────────────────────────────────────────────────────────────────────
  // 4. PHARMACIES DEDUPLICATION
  // ───────────────────────────────────────────────────────────────────────────
  console.log('💊 [4/5] Processing Pharmacies Deduplication...');
  const initialPharmCount = await Pharmacy.countDocuments();
  const allPharmacies = await Pharmacy.find({}).lean();
  const pharmByName = new Map();

  for (const p of allPharmacies) {
    const norm = (p.name || '').toLowerCase().replace(/[^a-z0-9]/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!norm) continue;
    if (!pharmByName.has(norm)) pharmByName.set(norm, []);
    pharmByName.get(norm).push(p);
  }

  const pharmToDelete = [];
  for (const [norm, group] of pharmByName.entries()) {
    if (group.length > 1) {
      group.sort((a, b) => (b.phone ? 2 : 0) + (b.address ? 1 : 0) - ((a.phone ? 2 : 0) + (a.address ? 1 : 0)));
      for (const s of group.slice(1)) {
        pharmToDelete.push(s._id);
      }
    }
  }

  if (pharmToDelete.length > 0) {
    await Pharmacy.deleteMany({ _id: { $in: pharmToDelete } });
  }
  const finalPharmCount = await Pharmacy.countDocuments();
  console.log(`✅ [Pharmacies Deduplication Complete]:`);
  console.log(`   Initial: ${initialPharmCount} -> Final: ${finalPharmCount} (Removed ${pharmToDelete.length} duplicates)\n`);

  // ───────────────────────────────────────────────────────────────────────────
  // 5. RAG KNOWLEDGE BASE REBUILD (Zero Duplication)
  // ───────────────────────────────────────────────────────────────────────────
  console.log('📚 [5/5] Rebuilding Unified RAG Knowledge Base with Zero Duplicates...');
  await RagKnowledgeBase.deleteMany({});

  const [currentHospitals, currentDoctors, currentDiagnostics, currentTests, currentAmbulances, currentPharmacies, currentMedicines] = await Promise.all([
    Hospital.find({ is_active: true }).lean(),
    Doctor.find({ is_active: true }).lean(),
    Diagnostic.find({ is_active: true }).lean(),
    Test.find({ is_active: true }).lean(),
    Ambulance.find({ is_active: true }).lean(),
    Pharmacy.find({ is_active: true }).lean(),
    Medicine.find({ is_active: true }).lean()
  ]);

  const ragDocs = [];

  // Hospitals
  for (const h of currentHospitals) {
    ragDocs.push({
      entity_type: 'hospital',
      entity_id: String(h._id),
      title: `${h.name} (${h.area || 'Rajshahi'})`,
      category: 'Hospital & Healthcare Facility',
      summary: h.summary || `${h.name} in ${h.area || 'Rajshahi'}. Phone: ${h.phone || h.emergency_phone || 'N/A'}.`,
      search_text: h.search_text || `${h.name} ${h.area || ''} hospital clinic`,
      city: h.city || 'Rajshahi',
      area: h.area || 'Rajshahi',
      metadata: {
        phone: h.phone,
        emergency_phone: h.emergency_phone,
        address: h.address,
        has_icu: h.has_icu,
        has_emergency: h.has_emergency,
        google_maps_url: h.google_maps_url
      }
    });
  }

  // Doctors
  for (const d of currentDoctors) {
    ragDocs.push({
      entity_type: 'doctor',
      entity_id: String(d._id),
      title: `${d.name} — ${d.specialty || 'Specialist'}`,
      category: d.specialty || 'Medical Specialist',
      summary: d.summary || `${d.name} is a ${d.specialty} specialist practicing in Rajshahi.`,
      search_text: d.search_text || `${d.name} ${d.specialty} doctor specialist`,
      city: 'Rajshahi',
      area: 'Rajshahi',
      metadata: {
        name: d.name,
        specialty: d.specialty,
        qualifications: d.qualifications,
        workplace: d.workplace,
        consultation_fee: d.consultation_fee || 800,
        chambers: d.chambers
      }
    });
  }

  // Diagnostics
  for (const diag of currentDiagnostics) {
    ragDocs.push({
      entity_type: 'diagnostic',
      entity_id: String(diag._id),
      title: `${diag.name} (${diag.area || 'Rajshahi'})`,
      category: 'Diagnostic Center',
      summary: diag.summary || `${diag.name} diagnostic complex in Rajshahi.`,
      search_text: diag.search_text || `${diag.name} diagnostic lab`,
      city: diag.city || 'Rajshahi',
      area: diag.area || 'Laxmipur',
      metadata: {
        phone: diag.phone,
        address: diag.address,
        open_status: diag.open_status
      }
    });
  }

  // Tests
  for (const t of currentTests) {
    ragDocs.push({
      entity_type: 'test',
      entity_id: String(t._id),
      title: `${t.name || t.test_name} — ${t.center_name}`,
      category: t.category || 'Diagnostic Test',
      summary: t.summary || `${t.name || t.test_name} at ${t.center_name}. Price: ৳${t.price || t.fee || 400}.`,
      search_text: t.search_text || `${t.name || t.test_name} ${t.center_name} test lab`,
      city: 'Rajshahi',
      area: 'Laxmipur',
      metadata: {
        test_name: t.name || t.test_name,
        center_name: t.center_name,
        fee: t.price || t.fee || 400,
        preparation: t.preparation,
        delivery: t.delivery
      }
    });
  }

  // Ambulances
  for (const amb of currentAmbulances) {
    ragDocs.push({
      entity_type: 'ambulance',
      entity_id: String(amb._id),
      title: `${amb.provider_name} (${amb.ambulance_type})`,
      category: 'Emergency Ambulance',
      summary: amb.summary || `${amb.provider_name} 24/7 ambulance. Phone: ${amb.phone}.`,
      search_text: amb.search_text || `${amb.provider_name} ambulance hotline`,
      city: amb.city || 'Rajshahi',
      area: amb.area || 'Rajshahi',
      metadata: {
        phone: amb.phone,
        type: amb.ambulance_type,
        base_fare: amb.base_fare
      }
    });
  }

  // Pharmacies
  for (const p of currentPharmacies) {
    ragDocs.push({
      entity_type: 'pharmacy',
      entity_id: String(p._id),
      title: `${p.name} (${p.area || 'Rajshahi'})`,
      category: 'Pharmacy & Drug Store',
      summary: p.summary || `${p.name} pharmacy in Rajshahi. Phone: ${p.phone}.`,
      search_text: p.search_text || `${p.name} pharmacy medicine`,
      city: p.city || 'Rajshahi',
      area: p.area || 'Rajshahi',
      metadata: {
        phone: p.phone,
        address: p.address,
        delivery_available: p.delivery_available
      }
    });
  }

  // Medicines
  for (const m of currentMedicines) {
    ragDocs.push({
      entity_type: 'medicine',
      entity_id: String(m._id),
      title: `${m.brand_name} (${m.generic_name} ${m.strength || ''})`,
      category: m.category || 'Medicine',
      summary: m.summary || `${m.brand_name} (${m.generic_name}) manufactured by ${m.manufacturer}.`,
      search_text: m.search_text || `${m.brand_name} ${m.generic_name} medicine`,
      city: 'Rajshahi',
      area: 'Rajshahi',
      metadata: {
        brand_name: m.brand_name,
        generic_name: m.generic_name,
        strength: m.strength,
        manufacturer: m.manufacturer,
        price: m.external_selling_price || m.external_mrp
      }
    });
  }

  console.log(`   Ingesting ${ragDocs.length} unique documents into 'rag_knowledge_base'...`);
  const BATCH_SIZE = 500;
  for (let i = 0; i < ragDocs.length; i += BATCH_SIZE) {
    const chunk = ragDocs.slice(i, i + BATCH_SIZE);
    await RagKnowledgeBase.insertMany(chunk, { ordered: false });
  }

  const finalRagCount = await RagKnowledgeBase.countDocuments();
  console.log(`✅ [RAG Knowledge Base Rebuild Complete]: Total = ${finalRagCount}\n`);

  console.log('===============================================================');
  console.log('🎉 FINAL ZERO-DUPLICACY AUDIT SUMMARY');
  console.log('===============================================================');
  console.log(`1. Doctors:              ${finalDoctorCount}`);
  console.log(`2. Hospitals:            ${finalHospitalCount}`);
  console.log(`3. Diagnostic Centers:   ${finalDiagCount}`);
  console.log(`4. Diagnostic Tests:     ${currentTests.length}`);
  console.log(`5. Ambulances:           ${currentAmbulances.length}`);
  console.log(`6. Pharmacies:           ${finalPharmCount}`);
  console.log(`7. Medicines:            ${currentMedicines.length}`);
  console.log(`8. RAG Knowledge Base:   ${finalRagCount}`);
  console.log('===============================================================\n');

  process.exit(0);
}

cleanupMaster().catch(err => {
  console.error('❌ Master cleanup failed:', err);
  process.exit(1);
});

