const mongoose = require("mongoose");
const Hospital = require("../models/Hospital");
const HospitalResource = require("../models/HospitalResource");
const AuditLog = require("../models/AuditLog");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");

const { calculateDistanceKm, formatDistance, buildNavigationUrl, isValidCoordinate } = require("../utils/geoHelper");

// GET /api/hospitals & /api/diagnostics
exports.getHospitals = async (req, res, next) => {
  try {
    const isDiagnosticsRoute = req.baseUrl && req.baseUrl.includes("diagnostics");
    const {
      city,
      district,
      type,
      facility_type = isDiagnosticsRoute ? "diagnostic_center" : req.query.facility_type,
      has_icu,
      has_emergency,
      has_blood_bank,
      area,
      verified,
      search,
      lat,
      lng,
      userLat,
      userLng,
      radius,
      page = 1,
      limit = 24
    } = req.query;

    const uLat = userLat !== undefined ? userLat : lat;
    const uLng = userLng !== undefined ? userLng : lng;
    const hasUserLoc = isValidCoordinate(uLat, uLng);

    const filter = { is_active: true };

    if (facility_type && facility_type !== "all") {
      filter.facility_type = facility_type;
    } else if (!isDiagnosticsRoute && !req.query.facility_type) {
      filter.facility_type = "hospital";
    }

    if (city) filter.city = new RegExp(city, "i");
    if (district) filter.district = new RegExp(district, "i");
    if (type && type !== "all") filter.type = type;
    if (area && area !== "All Areas") filter.area = new RegExp(area, "i");
    if (has_icu === "true") filter.has_icu = true;
    if (req.query.has_ccu === "true") filter.has_ccu = true;
    if (req.query.has_nicu === "true") filter.has_nicu = true;
    if (req.query.has_picu === "true") filter.has_picu = true;
    if (req.query.has_hdu === "true") filter.has_hdu = true;
    if (has_emergency === "true") filter.has_emergency = true;
    if (has_blood_bank === "true") filter.has_blood_bank = true;
    if (req.query.has_dialysis === "true") filter.has_dialysis = true;
    if (req.query.has_ot === "true") filter.has_ot = true;
    if (req.query.has_maternity === "true") filter.has_maternity = true;
    if (req.query.has_ambulance === "true") filter.has_ambulance = true;
    if (verified === "true") filter.is_verified = true;
    if (req.query.specialty && req.query.specialty !== "all") {
      filter.specialties = new RegExp(req.query.specialty.trim(), "i");
    }
    if (req.query.min_beds && !isNaN(parseInt(req.query.min_beds))) {
      filter.bed_capacity_total = { $gte: parseInt(req.query.min_beds) };
    }
    if (req.query.data_quality_status) {
      filter.data_quality_status = req.query.data_quality_status;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { name: new RegExp(q, "i") },
        { area: new RegExp(q, "i") },
        { address: new RegExp(q, "i") },
        { specialties: new RegExp(q, "i") },
        { services: new RegExp(q, "i") }
      ];
    }

    let hospitals = await Hospital.find(filter)
      .select("-__v")
      .sort({ is_verified: -1, doctor_count: -1, name: 1 })
      .lean();

    // Attach distance, formatted label, and navigation URL
    hospitals = hospitals.map(h => {
      let dist = null;
      let label = null;
      if (hasUserLoc && isValidCoordinate(h.latitude, h.longitude)) {
        dist = calculateDistanceKm(uLat, uLng, h.latitude, h.longitude);
        label = formatDistance(dist);
      }
      return {
        ...h,
        distanceKm: dist,
        distanceLabel: label,
        navigationUrl: buildNavigationUrl(h.latitude, h.longitude, hasUserLoc ? uLat : null, hasUserLoc ? uLng : null)
      };
    });

    // If radius provided, filter by radius
    if (hasUserLoc && radius && !isNaN(parseFloat(radius))) {
      const maxRadius = parseFloat(radius);
      hospitals = hospitals.filter(h => h.distanceKm !== null && h.distanceKm <= maxRadius);
    }

    // Filter by open now if requested
    if (req.query.open_now === "true") {
      hospitals = hospitals.filter(h => h.open_status && /open/i.test(h.open_status));
    }

    // Flexible Sorting: rating, reviews, alpha, distance
    const sortBy = req.query.sort || req.query.sortBy;
    if (sortBy === "rating") {
      hospitals.sort((a, b) => (b.google_rating || 0) - (a.google_rating || 0) || (b.google_review_count || 0) - (a.google_review_count || 0));
    } else if (sortBy === "reviews") {
      hospitals.sort((a, b) => (b.google_review_count || 0) - (a.google_review_count || 0));
    } else if (sortBy === "alpha" || sortBy === "name") {
      hospitals.sort((a, b) => a.name.localeCompare(b.name));
    } else if (hasUserLoc || sortBy === "distance") {
      hospitals.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    const total = hospitals.length;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const paginated = hospitals.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return paginatedResponse(res, paginated, total, pageNum, limitNum, "Facilities fetched successfully");
  } catch (err) {
    next(err);
  }
};

// PATCH /api/hospitals/:id/coordinates
exports.updateHospitalCoordinates = async (req, res, next) => {
  try {
    const { latitude, longitude } = req.body;
    if (!isValidCoordinate(latitude, longitude)) {
      return errorResponse(res, "Invalid coordinates. Latitude must be -90 to 90 and longitude -180 to 180.", 400);
    }

    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) return errorResponse(res, "Hospital not found", 404);

    hospital.latitude = parseFloat(latitude);
    hospital.longitude = parseFloat(longitude);
    hospital.is_verified = true;
    await hospital.save();

    return successResponse(res, {
      _id: hospital._id,
      name: hospital.name,
      latitude: hospital.latitude,
      longitude: hospital.longitude,
      is_verified: hospital.is_verified
    }, "Hospital coordinates updated and verified successfully");
  } catch (err) {
    next(err);
  }
};

// GET /api/hospitals/departments
exports.getDepartments = async (req, res, next) => {
  try {
    const departments = await Hospital.distinct("specialties", { is_active: true });
    return successResponse(res, departments.filter(Boolean), "Hospital departments fetched");
  } catch (err) {
    next(err);
  }
};

// GET /api/hospitals/:id
exports.getHospitalById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : {
          $or: [
            { short_name: new RegExp(`^${id}$`, "i") },
            { google_place_id: id },
            { name: new RegExp(id.replace(/-/g, " "), "i") }
          ]
        };

    const hospital = await Hospital.findOne(query)
      .populate("doctor_ids", "name specialty qualifications degrees rating reviewCount verified avatar imageUrl designation workplace chambers")
      .select("-__v")
      .lean();
    if (!hospital) return errorResponse(res, "Hospital not found", 404, "NOT_FOUND");
    return successResponse(res, hospital, "Facility fetched");
  } catch (err) {
    next(err);
  }
};

// GET /api/hospitals/:hospitalId/resources
exports.getHospitalResources = async (req, res, next) => {
  try {
    const resources = await HospitalResource.find({ hospital_id: req.params.hospitalId }).select("-__v").lean();
    return successResponse(res, resources, "Resources fetched");
  } catch (err) {
    next(err);
  }
};

// PATCH /api/hospitals/:hospitalId/resources/:resourceId
exports.updateResourceAvailability = async (req, res, next) => {
  try {
    const { available_count, occupied_count, maintenance_count, notes } = req.body;
    const resource = await HospitalResource.findOne({
      _id: req.params.resourceId,
      hospital_id: req.params.hospitalId
    });
    if (!resource) return errorResponse(res, "Resource not found", 404);

    const oldAvailable = resource.available_count;

    if (available_count != null) resource.available_count = parseInt(available_count);
    if (occupied_count  != null) resource.occupied_count  = parseInt(occupied_count);
    if (maintenance_count != null) resource.maintenance_count = parseInt(maintenance_count);
    resource.last_updated = new Date();
    resource.updated_by = req.user?.id;
    resource.source = "hospital_admin";
    resource.verification_status = "hospital_verified";

    await resource.save(); // Pre-save hook calculates occupancy and status

    // Audit log
    await AuditLog.create({
      actor_id:   req.user?.id,
      actor_role: req.user?.role,
      action: "UPDATE_RESOURCE_AVAILABILITY",
      resource_type: "HospitalResource",
      resource_id: resource._id,
      old_value: oldAvailable,
      new_value: resource.available_count,
      detail: notes || `Updated ${resource.resource_name} availability`
    });

    return successResponse(res, resource, "Resource updated successfully");
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/hospitals/:id/verify (platform_admin only)
exports.verifyHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findByIdAndUpdate(
      req.params.id,
      { is_verified: true, verification_level: "verified", verified_at: new Date(), verified_by: req.user?.id },
      { new: true }
    );
    if (!hospital) return errorResponse(res, "Hospital not found", 404);
    return successResponse(res, hospital, "Hospital verified successfully");
  } catch (err) {
    next(err);
  }
};

// ==========================================
// DIAGNOSTIC TESTS CATALOG & CATEGORIES APIS
// ==========================================

const TEST_METADATA_MAP = {
  'complete blood count (cbc)': {
    category: 'Blood Tests & Hematology',
    categoryKey: 'blood',
    sampleType: 'Blood',
    preparation: 'No special fasting needed',
    turnaround: '4-6 Hours',
    synonyms: ['CBC', 'Hemoglobin', 'Blood Count', 'TC DC ESR', 'রক্ত পরীক্ষা']
  },
  'lipid profile (full)': {
    category: 'Liver & Lipid Profile',
    categoryKey: 'lipid',
    sampleType: 'Blood (Fasting)',
    preparation: '10-12 hours overnight fasting required',
    turnaround: '8-12 Hours',
    synonyms: ['Lipid', 'Cholesterol', 'Triglycerides', 'HDL LDL', 'লিপিড প্রোফাইল']
  },
  'hba1c (diabetes index)': {
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood',
    preparation: 'Can be done anytime, fasting not mandatory',
    turnaround: '4-6 Hours',
    synonyms: ['HbA1c', 'Glycated Hemoglobin', 'Diabetes 3 Month Average', 'ডায়াবেটিস']
  },
  'serum creatinine & electrolytes': {
    category: 'Kidney Function & Electrolytes',
    categoryKey: 'kidney',
    sampleType: 'Blood',
    preparation: 'Stay normally hydrated; avoid excessive red meat before test',
    turnaround: '4 Hours',
    synonyms: ['Creatinine', 'Kidney Function', 'KFT', 'Electrolytes', 'Na K Cl', 'কিডনি পরীক্ষা']
  },
  'digital chest x-ray (pa view)': {
    category: 'Digital X-Ray & Radiology',
    categoryKey: 'xray',
    sampleType: 'Imaging',
    preparation: 'Remove metal necklaces, pins, and jewelry before exposure',
    turnaround: '1-2 Hours',
    synonyms: ['Chest X-Ray', 'X-Ray', 'PA View', 'Radiology', 'বুকের এক্স-রে']
  },
  'ultrasonography (whole abdomen)': {
    category: 'Ultrasonography',
    categoryKey: 'usg',
    sampleType: 'Ultrasound',
    preparation: 'Full urinary bladder required; 4-6 hours fasting recommended',
    turnaround: '2-3 Hours',
    synonyms: ['USG', 'Ultrasound', 'Whole Abdomen', 'Abdominal Scan', 'আল্ট্রাসনোগ্রাফি']
  },
  'thyroid function test (tsh, ft4)': {
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood',
    preparation: 'Morning sample preferred before taking thyroid medication',
    turnaround: '8-12 Hours',
    synonyms: ['Thyroid', 'TSH', 'FT4', 'T3 T4 TSH', 'থাইরয়েড']
  },
  'urine routine & microscopic (r/e)': {
    category: 'Urine & Clinical Pathology',
    categoryKey: 'urine',
    sampleType: 'Urine',
    preparation: 'Clean-catch midstream urine sample collected in sterile container',
    turnaround: '2 Hours',
    synonyms: ['Urine RE', 'Urine Routine', 'Urine Microscopy', 'প্রস্রাব পরীক্ষা']
  },
  'fasting blood sugar (fbs)': {
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood (Fasting)',
    preparation: '8-10 hours overnight fasting required before sample',
    turnaround: '2-3 Hours',
    synonyms: ['FBS', 'Fasting Sugar', 'Blood Glucose Fasting', 'সুগার']
  },
  'liver function test (lft - sgpt, sgot, bilirubin)': {
    category: 'Liver & Lipid Profile',
    categoryKey: 'lipid',
    sampleType: 'Blood',
    preparation: 'Fasting preferred; avoid alcohol and fatty meals 24h prior',
    turnaround: '6-8 Hours',
    synonyms: ['LFT', 'SGPT', 'SGOT', 'Bilirubin', 'Liver Profile', 'লিভার পরীক্ষা']
  },
  '12-lead electrocardiogram (ecg)': {
    category: 'Cardiology & ECG',
    categoryKey: 'cardiac',
    sampleType: 'Electrophysiology',
    preparation: 'Wear comfortable loose clothing; relax 10 minutes prior',
    turnaround: '30 Minutes',
    synonyms: ['ECG', 'EKG', 'Electrocardiogram', 'Heart Trace', 'ইসিজি']
  },
  '2d echocardiogram with color doppler': {
    category: 'Cardiology & ECG',
    categoryKey: 'cardiac',
    sampleType: 'Ultrasound',
    preparation: 'No fasting required; bring previous heart reports if available',
    turnaround: '1-2 Hours',
    synonyms: ['ECHO', 'Echocardiogram', 'Color Doppler', 'Heart USG', 'ইকো']
  },
  'serum uric acid': {
    category: 'Kidney Function & Electrolytes',
    categoryKey: 'kidney',
    sampleType: 'Blood',
    preparation: 'Overnight fasting recommended; avoid high-purine foods',
    turnaround: '3-4 Hours',
    synonyms: ['Uric Acid', 'Gout Test', 'ইউরিক এসিড']
  },
  'serum calcium & vitamin d3 (25-oh)': {
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood',
    preparation: 'No special fasting needed',
    turnaround: '12-24 Hours',
    synonyms: ['Vitamin D', 'Vitamin D3', 'Serum Calcium', 'ভুটামিন ডি', 'ক্যালসিয়াম']
  },
  'dengue ns1 antigen & antibody': {
    category: 'Blood Tests & Hematology',
    categoryKey: 'blood',
    sampleType: 'Blood',
    preparation: 'Can be done at any time during fever',
    turnaround: '1-2 Hours',
    synonyms: ['Dengue', 'NS1', 'Dengue IgG IgM', 'ডেঙ্গু পরীক্ষা']
  },
  'c-reactive protein (crp) quantitative': {
    category: 'Blood Tests & Hematology',
    categoryKey: 'blood',
    sampleType: 'Blood',
    preparation: 'No fasting required',
    turnaround: '2-4 Hours',
    synonyms: ['CRP', 'C-Reactive Protein', 'Inflammation Marker']
  },
  'stool routine & occult blood': {
    category: 'Urine & Clinical Pathology',
    categoryKey: 'urine',
    sampleType: 'Stool',
    preparation: 'Collect fresh sample in clean dry container provided by lab',
    turnaround: '2-3 Hours',
    synonyms: ['Stool RE', 'Stool Routine', 'Occult Blood', 'মল পরীক্ষা']
  },
  'executive full body health checkup': {
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood + Urine',
    preparation: '10-12 hours overnight fasting mandatory; drink water only',
    turnaround: 'Same Day Digital',
    synonyms: ['Full Body', 'Health Package', 'Master Health Checkup', 'ফুল বডি চেকআপ']
  },
  'comprehensive diabetes wellness package': {
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood + Urine',
    preparation: 'Overnight 10 hours fasting required',
    turnaround: 'Same Day Digital',
    synonyms: ['Diabetes Package', 'Sugar Package', 'ডায়াবেটিস প্যাকেজ']
  },
  'heart health & screening package': {
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood + ECG',
    preparation: '10-12 hours fasting for lipid assay',
    turnaround: 'Same Day Digital',
    synonyms: ['Cardiac Package', 'Heart Package', 'হার্ট প্যাকেজ']
  },
  'women’s wellness & thyroid care package': {
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood',
    preparation: 'Morning sample preferred',
    turnaround: 'Same Day Digital',
    synonyms: ['Women Health', 'Thyroid Care', 'নারী স্বাস্থ্য প্যাকেজ']
  }
};

function resolveTestMetadata(testName = '') {
  const norm = testName.toLowerCase().trim();
  if (TEST_METADATA_MAP[norm]) return TEST_METADATA_MAP[norm];

  if (/x-?ray|radiology/i.test(norm)) {
    return {
      category: 'Digital X-Ray & Radiology',
      categoryKey: 'xray',
      sampleType: 'Imaging',
      preparation: 'Remove metal objects prior to test',
      turnaround: '2 Hours',
      synonyms: [testName]
    };
  }
  if (/ultra|usg|doppler/i.test(norm)) {
    return {
      category: 'Ultrasonography',
      categoryKey: 'usg',
      sampleType: 'Ultrasound',
      preparation: 'Drink 1 liter water 1 hour prior to scan',
      turnaround: '2-3 Hours',
      synonyms: [testName]
    };
  }
  if (/urine|stool/i.test(norm)) {
    return {
      category: 'Urine & Clinical Pathology',
      categoryKey: 'urine',
      sampleType: /urine/i.test(norm) ? 'Urine' : 'Stool',
      preparation: 'Fresh midstream sample in clean container',
      turnaround: '2 Hours',
      synonyms: [testName]
    };
  }
  if (/ct|mri/i.test(norm)) {
    return {
      category: 'Advanced Imaging & Scans',
      categoryKey: 'imaging',
      sampleType: 'Scan',
      preparation: 'Inform technician about implants or pacemakers',
      turnaround: '12-24 Hours',
      synonyms: [testName]
    };
  }
  if (/ecg|echo|cardiac/i.test(norm)) {
    return {
      category: 'Cardiac & ECG',
      categoryKey: 'cardiac',
      sampleType: 'Electrophysiology',
      preparation: 'Wear loose clothing; avoid caffeine before test',
      turnaround: '1 Hour',
      synonyms: [testName]
    };
  }
  return {
    category: 'General Pathology & Diagnostics',
    categoryKey: 'general',
    sampleType: 'Clinical Sample',
    preparation: 'Follow doctor instruction',
    turnaround: 'Same Day',
    synonyms: [testName]
  };
}

// GET /api/diagnostics/tests/catalog
exports.getDiagnosticTestCatalog = async (req, res, next) => {
  try {
    const { search, category, area, maxPrice, sort, userLat, userLng } = req.query;
    const hasUserLoc = isValidCoordinate(userLat, userLng);

    const filter = {
      is_active: true,
      facility_type: 'diagnostic_center',
      'diagnostic_tests.0': { $exists: true }
    };
    if (area && area !== 'All Areas') {
      filter.area = new RegExp(area.trim(), 'i');
    }

    const centers = await Hospital.find(filter)
      .select('name area address phone google_rating google_review_count latitude longitude open_status diagnostic_tests')
      .lean();

    const catalogMap = new Map();

    for (const c of centers) {
      const dist = hasUserLoc && isValidCoordinate(c.latitude, c.longitude)
        ? calculateDistanceKm(userLat, userLng, c.latitude, c.longitude)
        : null;

      for (const t of (c.diagnostic_tests || [])) {
        if (!t.active) continue;
        const norm = t.name.trim();
        if (!catalogMap.has(norm)) {
          const meta = resolveTestMetadata(norm);
          catalogMap.set(norm, {
            name: norm,
            category: meta.category,
            categoryKey: meta.categoryKey,
            sampleType: meta.sampleType,
            preparation: t.preparation || meta.preparation,
            turnaround: meta.turnaround,
            synonyms: meta.synonyms,
            fees: [],
            centers: []
          });
        }

        const entry = catalogMap.get(norm);
        const fee = Number(t.fee) || 0;
        entry.fees.push(fee);
        entry.centers.push({
          centerId: c._id,
          centerName: c.name,
          area: c.area || 'Rajshahi',
          address: c.address || `${c.area}, Rajshahi`,
          phone: c.phone,
          fee,
          google_rating: c.google_rating,
          google_review_count: c.google_review_count,
          distanceKm: dist,
          distanceLabel: formatDistance(dist),
          open_status: c.open_status,
          navigationUrl: buildNavigationUrl(c.latitude, c.longitude, hasUserLoc ? userLat : null, hasUserLoc ? userLng : null)
        });
      }
    }

    let results = [];
    for (const entry of catalogMap.values()) {
      const fees = entry.fees;
      const minFee = Math.min(...fees);
      const maxFee = Math.max(...fees);
      const avgFee = Math.round(fees.reduce((a, b) => a + b, 0) / fees.length);

      entry.centers.sort((a, b) => {
        if (hasUserLoc) {
          if (a.distanceKm === null && b.distanceKm === null) return 0;
          if (a.distanceKm === null) return 1;
          if (b.distanceKm === null) return -1;
          return a.distanceKm - b.distanceKm;
        }
        return a.fee - b.fee || (b.google_rating || 0) - (a.google_rating || 0);
      });

      results.push({
        name: entry.name,
        category: entry.category,
        categoryKey: entry.categoryKey,
        sampleType: entry.sampleType,
        preparation: entry.preparation,
        turnaround: entry.turnaround,
        synonyms: entry.synonyms,
        minFee,
        maxFee,
        avgFee,
        centersCount: entry.centers.length,
        centers: entry.centers
      });
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      results = results.filter(r =>
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.synonyms.some(s => s.toLowerCase().includes(q))
      );
    }

    if (category && category !== 'all' && category !== 'All Categories') {
      results = results.filter(r =>
        r.categoryKey === category.toLowerCase() ||
        r.category.toLowerCase().includes(category.toLowerCase())
      );
    }

    if (maxPrice && !isNaN(Number(maxPrice))) {
      results = results.filter(r => r.minFee <= Number(maxPrice));
    }

    if (sort === 'price_asc') {
      results.sort((a, b) => a.minFee - b.minFee);
    } else if (sort === 'price_desc') {
      results.sort((a, b) => b.minFee - a.minFee);
    } else if (sort === 'alpha' || sort === 'name') {
      results.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      results.sort((a, b) => b.centersCount - a.centersCount || a.name.localeCompare(b.name));
    }

    return successResponse(res, {
      total: results.length,
      tests: results
    }, 'Diagnostic tests catalog fetched successfully');
  } catch (err) {
    next(err);
  }
};

// GET /api/diagnostics/categories
exports.getDiagnosticCategories = async (req, res, next) => {
  try {
    const categories = [
      { key: 'all', name: 'All Categories', nameBn: 'সকল ক্যাটাগরি', icon: 'Layers' },
      { key: 'blood', name: 'Blood & Hematology', nameBn: 'রক্ত ও হেমাটোলজি', icon: 'Droplet' },
      { key: 'diabetes', name: 'Diabetes & Endocrinology', nameBn: 'ডায়াবেটিস ও হরমোন', icon: 'Activity' },
      { key: 'kidney', name: 'Kidney & Electrolytes', nameBn: 'কিডনি ও ইলেক্ট্রোলাইটস', icon: 'Shield' },
      { key: 'lipid', name: 'Lipid & Liver Profile', nameBn: 'লিপিড ও লিভার ফাংশন', icon: 'HeartPulse' },
      { key: 'xray', name: 'Digital X-Ray & Radiology', nameBn: 'ডিজিটাল এক্স-রে ও রেডিওলজি', icon: 'Scan' },
      { key: 'usg', name: 'Ultrasonography (USG)', nameBn: 'আল্ট্রাসনোগ্রাফি (USG)', icon: 'Radio' },
      { key: 'urine', name: 'Urine & Clinical Pathology', nameBn: 'প্রস্রাব ও ক্লিনিক্যাল প্যাথলজি', icon: 'TestTube2' },
      { key: 'cardiac', name: 'Cardiac & ECG', nameBn: 'কার্ডিয়াক ও ইসিজি', icon: 'Heart' }
    ];

    return successResponse(res, categories, 'Diagnostic categories fetched');
  } catch (err) {
    next(err);
  }
};

// PUT /api/diagnostics/:id/tests
exports.updateCenterDiagnosticTests = async (req, res, next) => {
  try {
    const { tests } = req.body;
    if (!Array.isArray(tests)) {
      return errorResponse(res, 'Tests must be an array of test items', 400);
    }

    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) return errorResponse(res, 'Diagnostic center not found', 404);

    const oldTestCount = hospital.diagnostic_tests?.length || 0;
    hospital.diagnostic_tests = tests.map(t => ({
      name: String(t.name).trim(),
      synonyms: Array.isArray(t.synonyms) ? t.synonyms : [],
      fee: Math.max(0, Number(t.fee) || 0),
      preparation: String(t.preparation || '').trim(),
      active: t.active !== false,
      verified_at: new Date()
    }));

    await hospital.save();

    await AuditLog.create({
      actor_id: req.user?._id || req.user?.id,
      actor_role: req.user?.role,
      action: 'UPDATE_DIAGNOSTIC_CATALOG',
      resource_type: 'Hospital',
      resource_id: hospital._id,
      old_value: oldTestCount,
      new_value: hospital.diagnostic_tests.length,
      detail: `Updated test catalog for ${hospital.name}: ${hospital.diagnostic_tests.length} tests`
    });

    return successResponse(res, hospital.diagnostic_tests, 'Diagnostic tests updated successfully');
  } catch (err) {
    next(err);
  }
};
