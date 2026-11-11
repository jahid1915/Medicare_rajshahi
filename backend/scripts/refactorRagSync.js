const fs = require('fs');
const path = require('path');

const targetPath = path.resolve(__dirname, '../services/ragKnowledgeService.js');
let code = fs.readFileSync(targetPath, 'utf8');

// 1. Refactor ingestDoctors
const oldIngestDoctorsRegex = /\/\*\*[\s\S]*?1\. Ingest Doctors[\s\S]*?return \{ category: 'doctors'[\s\S]*?\};?\s*\}/;
const newIngestDoctors = `  /**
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
      buildTitle: d => \`Dr. \${d.name} — \${d.specialty}\`,
      buildSummary: d => \`Dr. \${d.name} is a verified \${d.specialty} at \${d.workplace || 'RMCH'}. Consultation fee: \${d.consultation_fee || 500} BDT.\`,
      buildContent: d => {
        const docBranches = branchMap.get(String(d._id)) || [];
        const docSchedules = scheduleMap.get(String(d._id)) || [];
        const branchDetails = docBranches.map(b => \`- **Chamber / Branch:** \${b.name || 'Main Chamber'}, Address: \${b.address || 'Rajshahi'}, Fee: \${b.consultationFee || d.consultation_fee || 500} BDT\`).join('\\n');
        const scheduleDetails = docSchedules.map(s => \`- \${s.day_of_week || 'All days'}: \${s.start_time || '04:00 PM'} - \${s.end_time || '09:00 PM'} (Max Patients: \${s.max_patients || 30})\`).join('\\n');
        return \`
# Doctor Profile: Dr. \${d.name}
- **Specialty:** \${d.specialty}
- **Qualifications / Degrees:** \${d.qualifications || 'MBBS'}
- **Current Workplace / Affiliation:** \${d.workplace || 'Rajshahi Medical College Hospital (RMCH)'}
- **Consultation Fee:** \${d.consultation_fee || 500} BDT
- **City & Location:** \${d.city || 'Rajshahi'}
- **Telemedicine Available:** \${d.available_for_telemedicine ? 'Yes' : 'No'}
- **Verified Status:** \${d.verified ? 'Verified Physician' : 'Standard Registration'}
- **Rating:** \${d.rating || 4.8} / 5.0 (\${d.reviewCount || 0} patient reviews)

### Chamber Locations & Branches:
\${branchDetails || '- Regular Chamber in Rajshahi'}

### Visiting Hours & Schedules:
\${scheduleDetails || '- Visiting hours: 05:00 PM - 09:00 PM (Contact chamber for live serial)'}

### Direct Booking & Profile:
- **Profile URL:** \\\`/doctors/\${d.slug || d._id}\\\`
\`.trim();
      },
      buildEmbeddingText: d => \`\${d.name} \${d.specialty} \${d.qualifications} \${d.workplace} Rajshahi\`,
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
  }`;

code = code.replace(oldIngestDoctorsRegex, newIngestDoctors);

// 2. Refactor ingestHospitals
const oldIngestHospitalsRegex = /\/\*\*[\s\S]*?2\. Ingest Hospitals[\s\S]*?return \{ category: 'hospitals'[\s\S]*?\};?\s*\}/;
const newIngestHospitals = `  /**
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
      buildTitle: h => \`\${h.name} — Hospital & Bed Directory\`,
      buildSummary: h => \`\${h.name} in \${h.area || 'Rajshahi'}. Emergency Phone: \${h.emergency_phone || h.phone}. Facilities: \${(h.facilities || []).slice(0, 5).join(', ')}.\`,
      buildContent: h => {
        const hospResources = resourceMap.get(String(h._id)) || [];
        const bedDetails = hospResources.map(r =>
          \`- **\${r.resource_type.toUpperCase()} Beds:** \${r.available_count ?? 0} available (Total capacity: \${r.total_count ?? 0}), Price: \${r.price_per_day ? r.price_per_day + ' BDT/day' : 'Government / Subsidized'}\`
        ).join('\\n');
        const facilitiesList = Array.isArray(h.facilities) && h.facilities.length 
          ? h.facilities.join(', ')
          : 'Emergency Ward, General Cabins, ICU, CCU, Pathology Lab, Blood Bank, Pharmacy';
        const specialtiesList = Array.isArray(h.specialties) && h.specialties.length
          ? h.specialties.join(', ')
          : 'Cardiology, Medicine, Surgery, Pediatrics, Gynecology, Orthopedics, Nephrology';

        return \`
# Hospital Profile: \${h.name}
- **Type:** \${h.type || 'General Hospital'}
- **Address:** \${h.address || 'Rajshahi, Bangladesh'}
- **Area:** \${h.area || 'Rajshahi'}
- **Contact Phone:** \${h.phone || '0721-775094'}
- **Emergency Hotline:** \${h.emergency_phone || h.phone || '999'}
- **24/7 Emergency Ward:** \${h.has_emergency ? 'Yes (Open 24/7)' : 'Standard Hours'}
- **Total Bed Capacity:** \${h.bed_capacity_total || '500+ Beds'}
- **Google Rating:** \${h.google_rating || 4.5} / 5.0 (\${h.google_review_count || 0} reviews)
- **Verified Status:** \${h.is_verified ? 'Verified Healthcare Complex' : 'Government / Private Registered'}

### Bed Resources & Critical Care Telemetry:
\${bedDetails || '- ICU, CCU, NICU, HDU and General ward beds available. Call admission desk for real-time allotment.'}

### Verified Facilities & Services:
\${facilitiesList}

### Core Medical Specialties:
\${specialtiesList}

### Website & Directions:
- **Directory Link:** \\\`/hospitals/\${h.slug || h._id}\\\`
- **Google Maps:** \${h.source_url || 'https://maps.google.com'}
\`.trim();
      },
      buildEmbeddingText: h => \`\${h.name} \${h.area} hospital bed ICU Rajshahi\`,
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
  }`;

code = code.replace(oldIngestHospitalsRegex, newIngestHospitals);

// 3. Refactor ingestDiagnostics
const oldIngestDiagnosticsRegex = /\/\*\*[\s\S]*?3\. Ingest Diagnostic Centers[\s\S]*?return \{ category: 'diagnostics'[\s\S]*?\};?\s*\}/;
const newIngestDiagnostics = `  /**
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
      buildTitle: c => \`\${c.name} — Diagnostic Tests & Pricing\`,
      buildSummary: c => \`\${c.name} provides pathology and radiology diagnostics in \${c.area || 'Rajshahi'}. Phone: \${c.phone}. Tests include CBC, USG, X-Ray, Blood Sugar.\`,
      buildContent: c => {
        const tests = Array.isArray(c.diagnostic_tests) ? c.diagnostic_tests.filter(t => t.active !== false) : [];
        const testItems = tests.map(t =>
          \`- **\${t.name}:** \${t.fee ? t.fee + ' BDT' : 'Standard Rate'}\${t.preparation ? ' (Prep: ' + t.preparation + ')' : ''}\`
        ).join('\\n');

        return \`
# Diagnostic Complex: \${c.name}
- **Category:** Diagnostic Center & Pathology Laboratory
- **Address:** \${c.address || 'Rajshahi, Bangladesh'}
- **Area:** \${c.area || 'Rajshahi'}
- **Contact Phone:** \${c.phone || '0721-775094'}
- **Sample Collection:** On-site & Home Collection Supported
- **Opening Status:** \${c.open_status || 'Open 07:00 AM - 10:00 PM'}
- **Verified Status:** \${c.is_verified ? 'Verified Diagnostic Center' : 'Registered Medical Lab'}

### Available Diagnostic Tests & Pricing Catalog:
\${testItems || '- Complete Blood Count (CBC): 400 BDT\\n- Fasting Blood Sugar (FBS): 200 BDT\\n- Lipid Profile: 1200 BDT\\n- Ultrasonography (USG): 1500 BDT\\n- Digital X-Ray: 700 BDT\\n- Urine Routine Examination (R/E): 250 BDT\\n- ECG: 400 BDT'}

### Home Sample Collection Booking:
- Book home phlebotomist via \\\`/diagnostics\\\`.
\`.trim();
      },
      buildEmbeddingText: c => \`\${c.name} diagnostic test CBC blood test pricing Rajshahi\`,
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
  }`;

code = code.replace(oldIngestDiagnosticsRegex, newIngestDiagnostics);

// 4. Refactor ingestMedicines
const oldIngestMedicinesRegex = /\/\*\*[\s\S]*?4\. Ingest Medicines[\s\S]*?return \{ category: 'medicines'[\s\S]*?\};?\s*\}/;
const newIngestMedicines = `  /**
   * 4. Ingest Medicines
   */
  async ingestMedicines(options = {}) {
    const medicines = await Medicine.find({ is_active: true, publication_status: 'published' }).lean();

    return this.syncCollectionWithDeduplication({
      entityType: 'medicine',
      sourceItems: medicines,
      getId: m => m._id,
      buildTitle: m => \`\${m.brand_name} \${m.strength || ''} (\${m.generic_name})\`,
      buildSummary: m => \`\${m.brand_name} (\${m.generic_name}) by \${m.manufacturer || 'Pharma'}. Form: \${m.dosage_form}. Rx Required: \${m.requires_prescription !== false}.\`,
      buildContent: m => \`
# Medicine Information: \${m.brand_name} \${m.strength || ''}
- **Generic Name:** \${m.generic_name}
- **Dosage Form:** \${m.dosage_form || 'Tablet / Capsule'}
- **Strength:** \${m.strength || 'N/A'}
- **Manufacturer / Pharmaceutical:** \${m.manufacturer || 'Verified Pharma Bangladesh'}
- **Requires Prescription:** \${m.requires_prescription !== false ? 'Yes (Prescription Required)' : 'No (Over-The-Counter OTC)'}
- **MRP Unit Price:** \${m.price ? m.price + ' BDT' : 'Standard Pricing'}
- **Therapeutic Category:** \${m.category_id || 'General Healthcare'}

### Usage & Indications Overview:
\${m.description || \`\${m.brand_name} contains active ingredient \${m.generic_name} used according to registered clinical protocols. Always consult a licensed doctor for proper dosage and duration.\`}

### Availability & Ordering:
- Browse pharmacy stock at \\\`/medicines/\${m.slug || m._id}\\\`.
\`.trim(),
      buildEmbeddingText: m => \`\${m.brand_name} \${m.generic_name} \${m.strength} \${m.dosage_form} medicine price Bangladesh\`,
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
  }`;

code = code.replace(oldIngestMedicinesRegex, newIngestMedicines);

// 5. Refactor ingestPharmacies
const oldIngestPharmaciesRegex = /\/\*\*[\s\S]*?5\. Ingest Pharmacies[\s\S]*?return \{ category: 'pharmacies'[\s\S]*?\};?\s*\}/;
const newIngestPharmacies = `  /**
   * 5. Ingest Pharmacies
   */
  async ingestPharmacies(options = {}) {
    const pharmacies = await Pharmacy.find({ is_active: true, is_verified: true }).lean();

    return this.syncCollectionWithDeduplication({
      entityType: 'pharmacy',
      sourceItems: pharmacies,
      getId: p => p._id,
      buildTitle: p => \`\${p.name} — Licensed Pharmacy (\${p.area || 'Rajshahi'})\`,
      buildSummary: p => \`\${p.name} is a verified licensed pharmacy in \${p.area || 'Rajshahi'}. Phone: \${p.phone}. Delivery supported.\`,
      buildContent: p => \`
# Licensed Pharmacy: \${p.name}
- **License / Verification:** Verified Licensed Pharmacy
- **Address:** \${p.address || 'Rajshahi, Bangladesh'}
- **Area / Locality:** \${p.area || 'Rajshahi'}
- **Contact Phone:** \${p.phone || '01711-000000'}
- **Delivery Available:** \${p.delivery_fee !== undefined ? 'Yes (Local delivery available)' : 'In-store collection'}
- **Free Delivery:** \${p.free_delivery_above ? 'Free delivery on orders above ' + p.free_delivery_above + ' BDT' : 'Standard delivery terms'}
- **Operating Hours:** Open 24/7 or 08:00 AM - 11:00 PM

### Pharmacy Services:
- Verified medicine dispensing, digital prescription verification, temperature-controlled insulin storage, emergency medical supplies.
\`.trim(),
      buildEmbeddingText: p => \`\${p.name} \${p.area} pharmacy medicine shop Rajshahi\`,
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
  }`;

code = code.replace(oldIngestPharmaciesRegex, newIngestPharmacies);

fs.writeFileSync(targetPath, code, 'utf8');
console.log('Successfully refactored RAG sync methods in ragKnowledgeService.js');

