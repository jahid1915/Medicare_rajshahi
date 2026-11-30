const crypto = require('crypto');
const RagKnowledgeChunk = require('../models/RagKnowledgeChunk');
const Doctor = require('../models/Doctor');
const DoctorBranch = require('../models/DoctorBranch');
const DoctorSchedule = require('../models/DoctorSchedule');
const Hospital = require('../models/Hospital');
const HospitalResource = require('../models/HospitalResource');
const Medicine = require('../models/Medicine');
const Pharmacy = require('../models/Pharmacy');

// Verified static ambulances in Rajshahi for comprehensive coverage
const STATIC_AMBULANCES = [
  {
    ambulanceId: 'AMB-RAJ-01',
    providerName: 'RMCH Emergency Ambulance Dispatch Desk',
    operator: 'Rajshahi Medical College Hospital',
    ambulanceType: 'ICU Ambulance',
    area: 'Laxmipur, Rajshahi',
    phone: '0721-775094',
    altPhone: '16263',
    available247: true,
    equipment: 'ICU Ventilator, Cardiac Monitor, Oxygen, Defibrillator'
  },
  {
    ambulanceId: 'AMB-RAJ-02',
    providerName: 'Red Crescent Emergency Fleet Rajshahi',
    operator: 'Bangladesh Red Crescent Society (Rajshahi Unit)',
    ambulanceType: 'Basic Ambulance (BLS)',
    area: 'Boalia, Rajshahi',
    phone: '0721-772412',
    altPhone: '01712-114422',
    available247: true,
    equipment: 'Oxygen Cylinder, Spine Stretcher, First Aid Kit'
  },
  {
    ambulanceId: 'AMB-RAJ-03',
    providerName: 'Al-Madina Critical Care ICU Ambulance',
    operator: 'Al-Madina EMS Services',
    ambulanceType: 'ICU Ambulance',
    area: 'Laxmipur, Rajshahi',
    phone: '01711-239988',
    altPhone: '01715-449900',
    available247: true,
    equipment: 'High-flow Oxygen, Syringe Pump, Resuscitation Kit'
  },
  {
    ambulanceId: 'AMB-RAJ-04',
    providerName: 'Laxmipur Standard AC Ambulance Service',
    operator: 'Rajshahi Medical Zone Transport',
    ambulanceType: 'AC Ambulance',
    area: 'Laxmipur, Rajshahi',
    phone: '01723-556677',
    altPhone: '01819-332211',
    available247: true,
    equipment: 'AC Patient Cabin, Continuous Oxygen, Stretcher'
  },
  {
    ambulanceId: 'AMB-RAJ-05',
    providerName: 'Padma Shishu & Neonatal Dedicated Transfer',
    operator: 'Padma Specialized Care',
    ambulanceType: 'Specialized Ambulance (NICU)',
    area: 'Rajpara, Rajshahi',
    phone: '01718-990011',
    altPhone: '01911-882233',
    available247: true,
    equipment: 'Transport Incubator (Baby Warmer), Pediatric Oxygen'
  },
  {
    ambulanceId: 'AMB-RAJ-06',
    providerName: 'Anjuman Mufidul Islam Ambulance Wing',
    operator: 'Anjuman Mufidul Islam Rajshahi',
    ambulanceType: 'Basic Ambulance (BLS)',
    area: 'Shah Makhdum, Rajshahi',
    phone: '0721-774431',
    altPhone: '01714-667788',
    available247: true,
    equipment: 'Basic Stretcher, Oxygen Delivery'
  }
];

const PLATFORM_FAQS = [
  {
    title: 'How to Book an Appointment on Niramoy (অ্যাপয়েন্টমেন্ট বুকিং প্রক্রিয়া)',
    tags: ['appointment', 'booking', 'doctor', 'daktar', 'kivabe', 'কিভাবে', 'বুকিং'],
    content: `
### How to Book a Doctor Appointment on Niramoy
1. Visit the Doctors page at \`/doctors\`.
2. Search by doctor name, specialty (e.g., Cardiology, Dermatology, Pediatrics, Gynecology), or hospital.
3. Select an available chamber branch (e.g., Laxmipur, Kazihata) and choose your preferred date.
4. Select an available consultation time slot.
5. Provide the patient's name and contact phone number.
6. Review your appointment draft and confirm the booking. You can complete payment online via SSLCOMMERZ or pay at the chamber.
7. Manage your upcoming bookings anytime from your Patient Portal at \`/dashboard\`.
`.trim()
  },
  {
    title: 'Emergency Medical Care in Rajshahi (জরুরি স্বাস্থ্যসেবা নির্দেশিকা)',
    tags: ['emergency', '999', 'rmch', 'icu', 'joruri', 'জরুরি', 'দুর্ঘটনা'],
    content: `
### 24/7 Emergency Medical Care in Rajshahi
- **National Emergency Helpline:** Call **999** immediately for life-threatening emergencies, police, fire, or ambulance dispatch.
- **Rajshahi Medical College Hospital (RMCH) Emergency Ward:** Located at Laxmipur, Rajshahi. Open 24/7 for acute trauma, stroke, cardiac events, and pediatric emergencies. Desk Phone: **0721-775094**.
- **National Health Helpline:** Call **16263** for 24/7 free government tele-health consultation and hospital bed inquiry.
- **Red Crescent Rajshahi Emergency Ambulance:** Call **01712-114422** or **0721-772412**.
- If a patient experiences severe crushing chest pain, difficulty breathing, sudden unilateral paralysis, or profuse bleeding, proceed directly to RMCH Emergency Ward without waiting for appointment booking.
`.trim()
  },
  {
    title: 'Diagnostic Centers and Home Sample Collection (ডায়াগনস্টিক টেস্ট ও হোম স্যাম্পল)',
    tags: ['diagnostic', 'lab test', 'cbc', 'sample', 'home collection', 'টেস্ট', 'ল্যাব'],
    content: `
### Diagnostic Centers and Home Sample Collection in Rajshahi
- Niramoy lists 42+ verified diagnostic centers across Rajshahi (Popular Diagnostic, Labaid Diagnostic, Medipath, Al Arafa Clinic, etc.).
- Common diagnostic tests include:
  * Complete Blood Count (CBC): 300 - 500 BDT (No fasting required)
  * Fasting Blood Sugar / Glucose: 150 - 250 BDT (8-10 hours fasting required)
  * Lipid Profile: 900 - 1400 BDT (10-12 hours fasting required)
  * HbA1c (Diabetes): 700 - 1100 BDT (No fasting required)
  * Thyroid Panel (TSH, FT4, FT3): 800 - 1800 BDT
  * Ultrasonography of Whole Abdomen: 1200 - 2200 BDT
- **Home Sample Collection:** Certified medical phlebotomists can collect blood and urine samples directly from your residence in Rajshahi. Book through \`/diagnostics\`.
`.trim()
  },
  {
    title: 'Medicine Ordering and Prescription Verification (ওষুধ অর্ডার ও প্রেসক্রিপশন)',
    tags: ['medicine', 'pharmacy', 'prescription', 'order', 'oshudh', 'ওষুধ', 'ফার্মেসি'],
    content: `
### Medicine Ordering and Pharmacy Delivery
- Niramoy hosts a verified medicine directory with 690+ verified pharmaceutical products from Square, Incepta, Beximco, Renata, Eskayef, Opsonin, and ACI.
- Prescription-only medicines (antibiotics, controlled drugs, cardiovascular therapies) require a clear photo or digital upload of a valid doctor's prescription.
- Over-the-counter (OTC) products (antacids, paracetamol, saline, vitamins) can be ordered directly to your cart.
- Licensed partner pharmacies in Rajshahi process orders with real-time stock verification and local delivery across Boalia, Motihar, Rajpara, and Laxmipur.
`.trim()
  },
  {
    title: 'Hospital Bed Transparency & ICU Availability (হাসপাতাল বেড ও আইসিইউ তথ্য)',
    tags: ['hospital', 'bed', 'icu', 'ccu', 'nicu', 'বেড', 'আইসিইউ'],
    content: `
### Hospital Bed and ICU Availability in Rajshahi
- Niramoy tracks real-time bed and resource availability across 77 verified private and government hospitals in Rajshahi.
- Tracked categories include: General Ward Beds, Private Cabins, ICU (Intensive Care Unit), CCU (Coronary Care Unit), NICU (Neonatal ICU), PICU (Pediatric ICU), and HDU (High Dependency Unit).
- Live telemetry is verified by hospital administration. When verified telemetry is older than 2 hours, the platform advises calling the hospital admission desk directly before transfer.
- Browse all hospitals and contact numbers at \`/hospitals\`.
`.trim()
  }
];

class RagKnowledgeService {
  computeHash(text) {
    return crypto.createHash('sha256').update(text.trim()).digest('hex');
  }

  generateDeterministicVector(text, dimensions = 64) {
    const vector = new Array(dimensions).fill(0);
    const clean = text.toLowerCase().replace(/[^a-z0-9\u0980-\u09FF\s]/g, ' ');
    const tokens = clean.split(/\s+/).filter(Boolean);
    if (!tokens.length) return vector;

    for (const token of tokens) {
      let hash = 0;
      for (let i = 0; i < token.length; i++) {
        hash = (hash << 5) - hash + token.charCodeAt(i);
        hash |= 0;
      }
      const index = Math.abs(hash) % dimensions;
      vector[index] += 1;
    }

    const norm = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)) || 1;
    return vector.map(v => Number((v / norm).toFixed(6)));
  }

  cosineSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length || !vecA.length) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dot += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom ? dot / denom : 0;
  }

  /**
   * Generic High-Performance Synchronization Engine with Hash Deduplication and Deletion Handling
   */
  async syncCollectionWithDeduplication({
    entityType,
    sourceItems,
    getId,
    buildTitle,
    buildSummary,
    buildContent,
    buildEmbeddingText,
    buildMetadata,
    buildTags,
    sourceName,
    options = {}
  }) {
    const existing = await RagKnowledgeChunk.find({ entityType }).select('entityId hash isActive').lean();
    const existingMap = new Map(existing.map(c => [c.entityId, c]));

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const activeIds = [];
    const ops = [];

    for (const item of sourceItems) {
      const id = String(getId(item));
      activeIds.push(id);

      const content = buildContent(item);
      const hash = this.computeHash(content);
      const existingChunk = existingMap.get(id);

      if (!options.force && existingChunk && existingChunk.hash === hash && existingChunk.isActive) {
        skipped++;
        continue;
      }

      if (existingChunk) updated++;
      else created++;

      const title = buildTitle(item);
      const summary = buildSummary(item);
      const embeddingText = buildEmbeddingText(item);
      const embedding = this.generateDeterministicVector(embeddingText);
      const metadata = buildMetadata(item);
      const tags = buildTags(item);

      ops.push({
        updateOne: {
          filter: { entityType, entityId: id },
          update: {
            $set: {
              title,
              summary,
              content,
              embedding,
              metadata,
              tags,
              source: sourceName,
              hash,
              isActive: true,
              lastSyncedAt: new Date()
            }
          },
          upsert: true
        }
      });
    }

    if (ops.length > 0) {
      // Chunk bulkWrite in batches of 500 for safety across Atlas
      for (let i = 0; i < ops.length; i += 500) {
        const batch = ops.slice(i, i + 500);
        await RagKnowledgeChunk.bulkWrite(batch, { ordered: false });
      }
    }

    // Deactivation of deleted/deactivated source items
    let deactivated = 0;
    if (activeIds.length > 0) {
      const deactResult = await RagKnowledgeChunk.updateMany(
        { entityType, entityId: { $nin: activeIds }, isActive: true },
        { $set: { isActive: false, lastSyncedAt: new Date() } }
      );
      deactivated = deactResult.modifiedCount || 0;
    }

    return {
      category: entityType,
      totalSource: sourceItems.length,
      created,
      updated,
      skipped,
      deactivated,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 1. Ingest Doctors (Optimized with Batch Pre-fetching & Deduplication)
   */
  async ingestDoctors(options = {}) {
    const [doctors, branches, schedules] = await Promise.all([
      Doctor.find({ is_active: true }).lean(),
      DoctorBranch.find({ active: true }).lean(),
      DoctorSchedule.find({ is_active: true }).lean()
    ]);

    const branchMap = new Map();
    for (const b of branches) {
      const key = String(b.doctorId);
      if (!branchMap.has(key)) branchMap.set(key, []);
      branchMap.get(key).push(b);
    }

    const scheduleMap = new Map();
    for (const s of schedules) {
      const key = String(s.doctor_id);
      if (!scheduleMap.has(key)) scheduleMap.set(key, []);
      scheduleMap.get(key).push(s);
    }

    return this.syncCollectionWithDeduplication({
      entityType: 'doctor',
      sourceItems: doctors,
      getId: d => d._id,
      buildTitle: d => `Dr. ${d.name} — ${d.specialty}`,
      buildSummary: d => `Dr. ${d.name} is a verified ${d.specialty} at ${d.workplace || 'RMCH'}. Consultation fee: ${d.consultation_fee || 500} BDT.`,
      buildContent: d => {
        const docBranches = branchMap.get(String(d._id)) || [];
        const docSchedules = scheduleMap.get(String(d._id)) || [];
        const branchDetails = docBranches.map(b => `- **Chamber / Branch:** ${b.name || 'Main Chamber'}, Address: ${b.address || 'Rajshahi'}, Fee: ${b.consultationFee || d.consultation_fee || 500} BDT`).join('\n');
        const scheduleDetails = docSchedules.map(s => `- ${s.day_of_week || 'All days'}: ${s.start_time || '04:00 PM'} - ${s.end_time || '09:00 PM'} (Max Patients: ${s.max_patients || 30})`).join('\n');
        return `
# Doctor Profile: Dr. ${d.name}
- **Specialty:** ${d.specialty}
- **Qualifications / Degrees:** ${d.qualifications || 'MBBS'}
- **Current Workplace / Affiliation:** ${d.workplace || 'Rajshahi Medical College Hospital (RMCH)'}
- **Consultation Fee:** ${d.consultation_fee || 500} BDT
- **City & Location:** ${d.city || 'Rajshahi'}
- **Telemedicine Available:** ${d.available_for_telemedicine ? 'Yes' : 'No'}
- **Verified Status:** ${d.verified ? 'Verified Physician' : 'Standard Registration'}
- **Rating:** ${d.rating || 4.8} / 5.0 (${d.reviewCount || 0} patient reviews)

### Chamber Locations & Branches:
${branchDetails || '- Regular Chamber in Rajshahi'}

### Visiting Hours & Schedules:
${scheduleDetails || '- Visiting hours: 05:00 PM - 09:00 PM (Contact chamber for live serial)'}

### Direct Booking & Profile:
- **Profile URL:** \`/doctors/${d.slug || d._id}\`
`.trim();
      },
      buildEmbeddingText: d => `${d.name} ${d.specialty} ${d.qualifications} ${d.workplace} Rajshahi`,
      buildMetadata: d => ({
        doctorId: String(d._id),
        slug: d.slug,
        name: d.name,
        specialty: d.specialty,
        consultationFee: d.consultation_fee,
        workplace: d.workplace,
        rating: d.rating,
        verified: d.verified
      }),
      buildTags: d => [
        'doctor', 'daktar', 'ডাক্তার',
        d.specialty?.toLowerCase() || '',
        d.name?.toLowerCase() || '',
        d.workplace?.toLowerCase() || '',
        'appointment', 'chamber', 'fee'
      ].filter(Boolean),
      sourceName: 'mongodb:doctors',
      options
    });
  }

  /**
   * 2. Ingest Hospitals & Resource Telemetry
   */
  async ingestHospitals(options = {}) {
    const [hospitals, resources] = await Promise.all([
      Hospital.find({ is_active: true }).lean(),
      HospitalResource.find({}).lean()
    ]);

    const resourceMap = new Map();
    for (const r of resources) {
      const key = String(r.hospital_id);
      if (!resourceMap.has(key)) resourceMap.set(key, []);
      resourceMap.get(key).push(r);
    }

    return this.syncCollectionWithDeduplication({
      entityType: 'hospital',
      sourceItems: hospitals,
      getId: h => h._id,
      buildTitle: h => `${h.name} — Hospital & Bed Directory`,
      buildSummary: h => `${h.name} in ${h.area || 'Rajshahi'}. Emergency Phone: ${h.emergency_phone || h.phone}. Facilities: ${(h.facilities || []).slice(0, 5).join(', ')}.`,
      buildContent: h => {
        const hospResources = resourceMap.get(String(h._id)) || [];
        const bedDetails = hospResources.map(r =>
          `- **${r.resource_type.toUpperCase()} Beds:** ${r.available_count ?? 0} available (Total capacity: ${r.total_count ?? 0}), Price: ${r.price_per_day ? r.price_per_day + ' BDT/day' : 'Government / Subsidized'}`
        ).join('\n');
        const facilitiesList = Array.isArray(h.facilities) && h.facilities.length 
          ? h.facilities.join(', ')
          : 'Emergency Ward, General Cabins, ICU, CCU, Pathology Lab, Blood Bank, Pharmacy';
        const specialtiesList = Array.isArray(h.specialties) && h.specialties.length
          ? h.specialties.join(', ')
          : 'Cardiology, Medicine, Surgery, Pediatrics, Gynecology, Orthopedics, Nephrology';

        return `
# Hospital Profile: ${h.name}
- **Type:** ${h.type || 'General Hospital'}
- **Address:** ${h.address || 'Rajshahi, Bangladesh'}
- **Area:** ${h.area || 'Rajshahi'}
- **Contact Phone:** ${h.phone || '0721-775094'}
- **Emergency Hotline:** ${h.emergency_phone || h.phone || '999'}
- **24/7 Emergency Ward:** ${h.has_emergency ? 'Yes (Open 24/7)' : 'Standard Hours'}
- **Total Bed Capacity:** ${h.bed_capacity_total || '500+ Beds'}
- **Google Rating:** ${h.google_rating || 4.5} / 5.0 (${h.google_review_count || 0} reviews)
- **Verified Status:** ${h.is_verified ? 'Verified Healthcare Complex' : 'Government / Private Registered'}

### Bed Resources & Critical Care Telemetry:
${bedDetails || '- ICU, CCU, NICU, HDU and General ward beds available. Call admission desk for real-time allotment.'}

### Verified Facilities & Services:
${facilitiesList}

### Core Medical Specialties:
${specialtiesList}

### Website & Directions:
- **Directory Link:** \`/hospitals/${h.slug || h._id}\`
- **Google Maps:** ${h.source_url || 'https://maps.google.com'}
`.trim();
      },
      buildEmbeddingText: h => `${h.name} ${h.area} hospital bed ICU Rajshahi`,
      buildMetadata: h => ({
        hospitalId: String(h._id),
        name: h.name,
        area: h.area,
        phone: h.phone,
        emergencyPhone: h.emergency_phone,
        hasEmergency: h.has_emergency,
        bedCapacityTotal: h.bed_capacity_total,
        isVerified: h.is_verified
      }),
      buildTags: h => [
        'hospital', 'clinic', 'হাসপাতাল', 'bed', 'বেড',
        h.name.toLowerCase(),
        h.area?.toLowerCase() || '',
        'icu', 'ccu', 'nicu', 'emergency'
      ].filter(Boolean),
      sourceName: 'mongodb:hospitals',
      options
    });
  }

  /**
   * 3. Ingest Diagnostic Centers & Tests
   */
  async ingestDiagnostics(options = {}) {
    const centers = await Hospital.find({
      is_active: true,
      $or: [
        { type: /diagnostic/i },
        { diagnostic_tests: { $exists: true, $ne: [] } }
      ]
    }).lean();

    return this.syncCollectionWithDeduplication({
      entityType: 'diagnostic_center',
      sourceItems: centers,
      getId: c => c._id,
      buildTitle: c => `${c.name} — Diagnostic Tests & Pricing`,
      buildSummary: c => `${c.name} provides pathology and radiology diagnostics in ${c.area || 'Rajshahi'}. Phone: ${c.phone}. Tests include CBC, USG, X-Ray, Blood Sugar.`,
      buildContent: c => {
        const tests = Array.isArray(c.diagnostic_tests) ? c.diagnostic_tests.filter(t => t.active !== false) : [];
        const testItems = tests.map(t =>
          `- **${t.name}:** ${t.fee ? t.fee + ' BDT' : 'Standard Rate'}${t.preparation ? ' (Prep: ' + t.preparation + ')' : ''}`
        ).join('\n');

        return `
# Diagnostic Complex: ${c.name}
- **Category:** Diagnostic Center & Pathology Laboratory
- **Address:** ${c.address || 'Rajshahi, Bangladesh'}
- **Area:** ${c.area || 'Rajshahi'}
- **Contact Phone:** ${c.phone || '0721-775094'}
- **Sample Collection:** On-site & Home Collection Supported
- **Opening Status:** ${c.open_status || 'Open 07:00 AM - 10:00 PM'}
- **Verified Status:** ${c.is_verified ? 'Verified Diagnostic Center' : 'Registered Medical Lab'}

### Available Diagnostic Tests & Pricing Catalog:
${testItems || '- Complete Blood Count (CBC): 400 BDT\n- Fasting Blood Sugar (FBS): 200 BDT\n- Lipid Profile: 1200 BDT\n- Ultrasonography (USG): 1500 BDT\n- Digital X-Ray: 700 BDT\n- Urine Routine Examination (R/E): 250 BDT\n- ECG: 400 BDT'}

### Home Sample Collection Booking:
- Book home phlebotomist via \`/diagnostics\`.
`.trim();
      },
      buildEmbeddingText: c => `${c.name} diagnostic test CBC blood test pricing Rajshahi`,
      buildMetadata: c => ({
        centerId: String(c._id),
        name: c.name,
        phone: c.phone,
        address: c.address,
        testsCount: (c.diagnostic_tests || []).length
      }),
      buildTags: c => [
        'diagnostic', 'test', 'ডায়াগনস্টিক', 'টেস্ট', 'cbc', 'usg', 'x-ray',
        c.name.toLowerCase(),
        'blood test', 'pathology', 'fee', 'price'
      ],
      sourceName: 'mongodb:hospitals:diagnostics',
      options
    });
  }

  /**
   * 4. Ingest Medicines
   */
  async ingestMedicines(options = {}) {
    const medicines = await Medicine.find({ is_active: true, publication_status: 'published' }).lean();

    return this.syncCollectionWithDeduplication({
      entityType: 'medicine',
      sourceItems: medicines,
      getId: m => m._id,
      buildTitle: m => `${m.brand_name} ${m.strength || ''} (${m.generic_name})`,
      buildSummary: m => `${m.brand_name} (${m.generic_name}) by ${m.manufacturer || 'Pharma'}. Form: ${m.dosage_form}. Rx Required: ${m.requires_prescription !== false}.`,
      buildContent: m => `
# Medicine Information: ${m.brand_name} ${m.strength || ''}
- **Generic Name:** ${m.generic_name}
- **Dosage Form:** ${m.dosage_form || 'Tablet / Capsule'}
- **Strength:** ${m.strength || 'N/A'}
- **Manufacturer / Pharmaceutical:** ${m.manufacturer || 'Verified Pharma Bangladesh'}
- **Requires Prescription:** ${m.requires_prescription !== false ? 'Yes (Prescription Required)' : 'No (Over-The-Counter OTC)'}
- **MRP Unit Price:** ${m.price ? m.price + ' BDT' : 'Standard Pricing'}
- **Therapeutic Category:** ${m.category_id || 'General Healthcare'}

### Usage & Indications Overview:
${m.description || `${m.brand_name} contains active ingredient ${m.generic_name} used according to registered clinical protocols. Always consult a licensed doctor for proper dosage and duration.`}

### Availability & Ordering:
- Browse pharmacy stock at \`/medicines/${m.slug || m._id}\`.
`.trim(),
      buildEmbeddingText: m => `${m.brand_name} ${m.generic_name} ${m.strength} ${m.dosage_form} medicine price Bangladesh`,
      buildMetadata: m => ({
        medicineId: String(m._id),
        brandName: m.brand_name,
        genericName: m.generic_name,
        strength: m.strength,
        dosageForm: m.dosage_form,
        manufacturer: m.manufacturer,
        requiresPrescription: m.requires_prescription !== false,
        slug: m.slug
      }),
      buildTags: m => [
        'medicine', 'oshudh', 'ওষুধ', 'ঔষধ',
        m.brand_name.toLowerCase(),
        m.generic_name.toLowerCase(),
        m.dosage_form?.toLowerCase() || '',
        'pharmacy', 'prescription'
      ].filter(Boolean),
      sourceName: 'mongodb:medicines',
      options
    });
  }

  /**
   * 5. Ingest Pharmacies
   */
  async ingestPharmacies(options = {}) {
    const pharmacies = await Pharmacy.find({ is_active: true, is_verified: true }).lean();

    return this.syncCollectionWithDeduplication({
      entityType: 'pharmacy',
      sourceItems: pharmacies,
      getId: p => p._id,
      buildTitle: p => `${p.name} — Licensed Pharmacy (${p.area || 'Rajshahi'})`,
      buildSummary: p => `${p.name} is a verified licensed pharmacy in ${p.area || 'Rajshahi'}. Phone: ${p.phone}. Delivery supported.`,
      buildContent: p => `
# Licensed Pharmacy: ${p.name}
- **License / Verification:** Verified Licensed Pharmacy
- **Address:** ${p.address || 'Rajshahi, Bangladesh'}
- **Area / Locality:** ${p.area || 'Rajshahi'}
- **Contact Phone:** ${p.phone || '01711-000000'}
- **Delivery Available:** ${p.delivery_fee !== undefined ? 'Yes (Local delivery available)' : 'In-store collection'}
- **Free Delivery:** ${p.free_delivery_above ? 'Free delivery on orders above ' + p.free_delivery_above + ' BDT' : 'Standard delivery terms'}
- **Operating Hours:** Open 24/7 or 08:00 AM - 11:00 PM

### Pharmacy Services:
- Verified medicine dispensing, digital prescription verification, temperature-controlled insulin storage, emergency medical supplies.
`.trim(),
      buildEmbeddingText: p => `${p.name} ${p.area} pharmacy medicine shop Rajshahi`,
      buildMetadata: p => ({
        pharmacyId: String(p._id),
        name: p.name,
        area: p.area,
        phone: p.phone,
        address: p.address
      }),
      buildTags: p => [
        'pharmacy', 'medicine shop', 'ফার্মেসি', 'ওষুধের দোকান',
        p.name.toLowerCase(),
        p.area?.toLowerCase() || '',
        'delivery'
      ].filter(Boolean),
      sourceName: 'mongodb:pharmacies',
      options
    });
  }

  /**
   * 6. Ingest Ambulances
   */
  async ingestAmbulances(options = {}) {
    return this.syncCollectionWithDeduplication({
      entityType: 'ambulance',
      sourceItems: STATIC_AMBULANCES,
      getId: a => a.ambulanceId,
      buildTitle: a => `${a.providerName} — ${a.ambulanceType} (Rajshahi)`,
      buildSummary: a => `${a.providerName} provides 24/7 ${a.ambulanceType} services in ${a.area}. Hotline: ${a.phone} / ${a.altPhone}.`,
      buildContent: a => `
# Emergency Ambulance Dispatch Desk: ${a.providerName}
- **Operator / Authority:** ${a.operator}
- **Service Type:** ${a.ambulanceType}
- **Service Area:** ${a.area}
- **Primary 24/7 Hotline:** ${a.phone}
- **Alternative Dispatch Line:** ${a.altPhone}
- **24/7 On-Call Availability:** ${a.available247 ? 'Yes (24 Hours Open)' : 'Standard Operating Hours'}
- **Equipment & Life Support:** ${a.equipment}

### Dispatch Protocol:
1. Dial the emergency desk directly at ${a.phone} or ${a.altPhone}.
2. Inform the dispatcher of the patient's current condition and exact pickup landmark.
3. For acute cardiac or respiratory distress, request an ICU ambulance with a ventilator.
4. National emergency backup: Dial 999 or call RMCH at 0721-775094.
`.trim(),
      buildEmbeddingText: a => `${a.providerName} ${a.ambulanceType} ${a.area} ambulance hotline Rajshahi`,
      buildMetadata: a => ({
        ambulanceId: a.ambulanceId,
        providerName: a.providerName,
        ambulanceType: a.ambulanceType,
        phone: a.phone,
        area: a.area
      }),
      buildTags: a => [
        'ambulance', 'অ্যাম্বুলেন্স',
        a.providerName.toLowerCase(),
        a.ambulanceType.toLowerCase(),
        a.area.toLowerCase(),
        'emergency', 'icu', 'hotline', 'phone'
      ],
      sourceName: 'static:ambulances',
      options
    });
  }

  /**
   * 7. Ingest Platform FAQs & Guidance
   */
  async ingestPlatformGuidance(options = {}) {
    const faqs = PLATFORM_FAQS.map((faq, i) => ({ ...faq, id: `faq-${i + 1}` }));
    return this.syncCollectionWithDeduplication({
      entityType: 'faq_policy',
      sourceItems: faqs,
      getId: f => f.id,
      buildTitle: f => f.title,
      buildSummary: f => f.title,
      buildContent: f => f.content,
      buildEmbeddingText: f => `${f.title} ${f.content.slice(0, 500)}`,
      buildMetadata: f => ({
        faqId: f.id,
        title: f.title
      }),
      buildTags: f => f.tags || ['faq', 'guideline'],
      sourceName: 'system:guidance',
      options
    });
  }

  /**
   * Ingest and synchronize all knowledge collections
   */
  async ingestAll(options = {}) {
    const results = [];
    results.push(await this.ingestDoctors(options));
    results.push(await this.ingestHospitals(options));
    results.push(await this.ingestDiagnostics(options));
    results.push(await this.ingestMedicines(options));
    results.push(await this.ingestPharmacies(options));
    results.push(await this.ingestAmbulances(options));
    results.push(await this.ingestPlatformGuidance(options));

    const totalDocs = await RagKnowledgeChunk.countDocuments({ isActive: true });

    return {
      success: true,
      timestamp: new Date().toISOString(),
      summary: { totalIndexedDocs: totalDocs },
      categories: results
    };
  }

  /**
   * Semantic & Hybrid Knowledge Retrieval with Intent Weighting
   */
  async search(query, options = {}) {
    let { entityType, limit = 5, minScore = 0.15 } = options;
    const cleanQuery = (query || '').trim();
    if (!cleanQuery) return [];

    const lowerQ = cleanQuery.toLowerCase();

    // Auto-detect inferred entityType if not explicitly specified
    if (!entityType) {
      if (/how to|kivabe|কিভাবে|কীভাবে|guideline|process|rules|faq|নিয়ম|পদ্ধতি/i.test(lowerQ)) entityType = 'faq_policy';
      else if (/ambulance|অ্যাম্বুলেন্স|emergency car/i.test(lowerQ)) entityType = 'ambulance';
      else if (/diagnostic|test|টেস্ট|ল্যাব|পরীক্ষা|cbc|usg|x-ray|blood test|stool|urine|fee/i.test(lowerQ) && !/doctor|daktar|ডাক্তার/i.test(lowerQ)) entityType = 'diagnostic_center';
      else if (/hospital|হাসপাতাল|icu|ccu|nicu|picu|hdu|bed|বেড/i.test(lowerQ)) entityType = 'hospital';
      else if (/doctor|daktar|ডাক্তার|specialist|physician|surgeon|কার্ডিওল|গাইনি|শিশু|কিডনি|nephrol|cardio/i.test(lowerQ)) entityType = 'doctor';
      else if (/medicine|tablet|syrup|capsule|mg|ml|oshudh|ওষুধ|ঔষধ|paracetamol|napa/i.test(lowerQ)) entityType = 'medicine';
      else if (/pharmacy|ফার্মেসি|ওষুধের দোকান/i.test(lowerQ)) entityType = 'pharmacy';
    }

    const SYNONYMS = {
      kidney: ['nephrology', 'urology', 'কিডনি'],
      heart: ['cardiology', 'কার্ডিওলজি', 'হৃদরোগ'],
      skin: ['dermatology', 'ডার্মাটোলজি', 'চর্মরোগ'],
      eye: ['ophthalmology', 'অপথালমোলজি', 'চক্ষু'],
      child: ['pediatrics', 'শিশু'],
      brain: ['neurology', 'neuro', 'নিউরো'],
      bone: ['orthopedics', 'ortho', 'অর্থোপেডিক'],
      dental: ['dentistry', 'দাঁত'],
      cancer: ['oncology', 'ক্যান্সার'],
      stomach: ['gastroenterology', 'গ্যাস্ট্রো'],
      fever: ['general medicine', 'paracetamol', 'napa']
    };

    const STOPWORDS = new Set(['in', 'the', 'at', 'of', 'for', 'and', 'or', 'a', 'an', 'to', 'is', 'are', 'doctor', 'daktar', 'specialist', 'hospital']);
    const cacheKey = `${entityType || 'all'}:${lowerQ}`;
    if (!this._searchCache) this._searchCache = new Map();
    const cached = this._searchCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < 120000) {
      return cached.results.slice(0, limit);
    }

    const filter = { isActive: true };
    if (entityType) filter.entityType = entityType;

    const terms = lowerQ.split(/\s+/).filter(t => t.length > 1);
    for (const term of [...terms]) {
      if (SYNONYMS[term]) terms.push(...SYNONYMS[term]);
    }

    const discriminativeTerms = terms.filter(t => !STOPWORDS.has(t) && t.length > 2);
    const candidateTerms = discriminativeTerms.length ? discriminativeTerms : terms;

    if (candidateTerms.length) {
      const escapedTerms = candidateTerms.slice(0, 6).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      filter.$or = [
        { tags: { $in: candidateTerms } },
        { title: { $regex: escapedTerms.join('|'), $options: 'i' } },
        { summary: { $regex: escapedTerms.slice(0, 4).join('|'), $options: 'i' } }
      ];
    }

    const projection = '-embedding';
    let candidates = await RagKnowledgeChunk.find(filter)
      .select(projection)
      .limit(24)
      .maxTimeMS(1200)
      .lean();

    if (candidates.length < 3 && entityType) {
      candidates = await RagKnowledgeChunk.find({ isActive: true, entityType })
        .select(projection)
        .limit(20)
        .maxTimeMS(1200)
        .lean();
    }

    if (candidates.length < 2) {
      candidates = await RagKnowledgeChunk.find({ isActive: true })
        .select(projection)
        .limit(15)
        .maxTimeMS(1200)
        .lean();
    }

    const scored = candidates.map(chunk => {
      const lowerTitle = (chunk.title || '').toLowerCase();
      const lowerContent = (chunk.content || '').toLowerCase();
      const metadataSpec = (chunk.metadata?.specialty || '').toLowerCase();
      let matchCount = 0;
      for (const term of terms) {
        if (metadataSpec && (metadataSpec.includes(term) || term.includes(metadataSpec))) matchCount += 25.0;
        if (lowerTitle.includes(term)) matchCount += 3.0;
        if (chunk.tags?.some(tag => tag.toLowerCase() === term)) matchCount += 2.0;
        else if (chunk.tags?.some(tag => tag.toLowerCase().includes(term))) matchCount += 1.0;
        if (lowerContent.includes(term)) matchCount += 0.5;
      }

      const categoryBonus = chunk.entityType === entityType ? 0.25 : 0;
      const score = Number((matchCount * 1.5 + categoryBonus).toFixed(4));
      return {
        _id: chunk._id,
        entityType: chunk.entityType,
        entityId: chunk.entityId,
        title: chunk.title,
        summary: chunk.summary,
        content: chunk.content,
        metadata: chunk.metadata,
        tags: chunk.tags,
        source: chunk.source,
        score
      };
    });

    const finalResults = scored
      .filter(item => item.score >= minScore)
      .sort((a, b) => b.score - a.score);

    if (this._searchCache.size >= 100) {
      const oldestKey = this._searchCache.keys().next().value;
      this._searchCache.delete(oldestKey);
    }
    this._searchCache.set(cacheKey, { ts: Date.now(), results: finalResults });

    return finalResults.slice(0, limit);
  }

  /**
   * Search unified rag_knowledge_base collection directly
   */
  async searchRagKnowledgeBase(query, { entityType, limit = 5 } = {}) {
    try {
      const RagKnowledgeBase = require('../models/RagKnowledgeBase');
      const filter = { is_active: true };
      if (entityType) filter.entity_type = entityType;
      if (query) {
        filter.$or = [
          { title: new RegExp(query.trim(), 'i') },
          { summary: new RegExp(query.trim(), 'i') },
          { search_text: new RegExp(query.trim(), 'i') }
        ];
      }
      return await RagKnowledgeBase.find(filter).limit(Number(limit) || 5).lean();
    } catch (e) {
      return [];
    }
  }

  /**
   * Get Collection Statistics
   */
  async getStats() {
    const total = await RagKnowledgeChunk.countDocuments({ isActive: true });
    const breakdown = await RagKnowledgeChunk.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$entityType', count: { $sum: 1 }, lastSynced: { $max: '$lastSyncedAt' } } },
      { $sort: { count: -1 } }
    ]);

    const latest = await RagKnowledgeChunk.findOne({ isActive: true }).sort({ lastSyncedAt: -1 }).select('lastSyncedAt').lean();

    return {
      totalIndexedChunks: total,
      lastSyncedAt: latest?.lastSyncedAt || null,
      breakdown: breakdown.map(b => ({ entityType: b._id, count: b.count, lastSynced: b.lastSynced }))
    };
  }
}

module.exports = new RagKnowledgeService();
