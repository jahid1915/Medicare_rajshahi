const crypto = require("crypto");
const Medicine = require("../models/Medicine");
const MedicineImage = require("../models/MedicineImage");
const PharmacyInventory = require("../models/PharmacyInventory");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");
const { paging, escaped, text } = require('../utils/portal');
const { serialize, publicMedicine, verifiedAlternatives } = require('../services/medicineSerializer');
const { getDefaultStorage, LocalStorageProvider } = require('../services/storage');

let localFallbackStorage = null;
const getLocalFallbackStorage = () => {
  if (!localFallbackStorage) {
    localFallbackStorage = new LocalStorageProvider();
  }
  return localFallbackStorage;
};
const identify = value => {
  const safe = text(value, 200, true);
  if (/^[a-f\d]{24}$/i.test(safe)) return { _id: safe };
  return { $or: [{ slug: safe }, { source_id: safe }] };
};

// GET /api/medicines
exports.getMedicines = async (req, res, next) => {
  try {
    const {
      search = req.query.q,
      category,
      generic,
      manufacturer,
      requires_prescription,
      dosage_form = req.query.form,
      page = 1,
      limit = 24
    } = req.query;

    const { page: pageNum, limit: limitNum, skip } = paging(req.query);
    const filter = { is_active: true };
    if (req.query.source) filter.source_key = text(req.query.source, 100, true);

    if (category && category !== "All") {
      filter.$and = [{ $or: [{ category: text(category, 100) }, { categories: text(category, 100) }] }];
    }
    if (dosage_form && dosage_form !== "All") {
      filter.dosage_form = new RegExp(escaped(dosage_form), "i");
    }
    if (generic) {
      filter.generic_name = new RegExp(escaped(generic), "i");
    }
    if (manufacturer && manufacturer !== "All") {
      filter.manufacturer = new RegExp(escaped(manufacturer), "i");
    }
    if (requires_prescription !== undefined) {
      filter.requires_prescription = requires_prescription === "true";
    }

    if (search) {
      const regex = new RegExp(escaped(search), "i");
      filter.$or = [
        { brand_name: regex },
        { generic_name: regex },
        { manufacturer: regex },
        { category: regex },
        { categories: regex }
      ];
    }

    const [total, catalogTotal] = await Promise.all([Medicine.countDocuments(filter), Medicine.countDocuments({ is_active: true })]);
    const medicines = await Medicine.find(filter)
      .select('+overview +medical_description +safety_advices')
      .sort(
        req.query.sort === 'name_desc' ? { brand_name: -1, _id: -1 } :
        req.query.sort === 'price_asc' ? { unit_price: 1, _id: 1 } :
        req.query.sort === 'price_desc' ? { unit_price: -1, _id: 1 } :
        req.query.sort === 'updated' ? { last_updated: -1, _id: 1 } :
        { brand_name: 1, _id: 1 }
      )
      .skip(skip)
      .limit(limitNum)
      .lean();

    return res.json({ success: true, message: 'Medicines retrieved successfully', data: medicines.map(req.query.format === 'nested' ? serialize : publicMedicine), pagination: { total, catalogTotal, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) } });
  } catch (err) {
    next(err);
  }
};

// GET /api/medicines/:id
exports.getMedicineById = async (req, res, next) => {
  try {
    const medicine = await Medicine.findOne({ ...identify(req.params.id), is_active: true }).select('+overview +medical_description +safety_advices').lean();
    if (!medicine) return errorResponse(res, "Medicine not found", 404, "NOT_FOUND");

    // Also find all pharmacies in Rajshahi stocking this medicine
    const availablePharmacies = await PharmacyInventory.find({
      medicine_id: medicine._id,
      is_active: true,
      in_stock: true,
      $expr: { $gt: [{ $subtract: ['$stock_quantity','$reserved_quantity'] }, 0] },
      $or: [{ expiry_date: null }, { expiry_date: { $gt: new Date() } }]
    })
      .populate({ path: 'pharmacy_id', match: { is_active: true, active: { $ne: false } }, select: 'name address area city phone rating is_24_7 delivery_available delivery_fee delivery_eta_mins' })
      .sort({ unit_price: 1 })
      .limit(10)
      .lean();

    if (req.query.format === 'nested') return successResponse(res, serialize(medicine));

    // Also find alternative brands sharing the same generic_name
    let alternatives = [];
    if (medicine.generic_name) {
      const altDocs = await Medicine.find({
        generic_name: medicine.generic_name,
        _id: { $ne: medicine._id },
        is_active: true
      })
        .select('brand_name generic_name dosage_form strength manufacturer external_mrp external_selling_price unit_price images image_url slug')
        .limit(12)
        .lean();

      alternatives = altDocs.map(alt => {
        const altPrice = alt.external_selling_price ?? alt.unit_price;
        const curPrice = medicine.external_selling_price ?? medicine.unit_price;
        let diffLabel = 'same price';
        if (altPrice && curPrice) {
          const diff = Math.round(((altPrice - curPrice) / curPrice) * 100);
          if (diff > 0) diffLabel = `${diff}% costlier`;
          else if (diff < 0) diffLabel = `Save ${Math.abs(diff)}%`;
        }
        return {
          _id: alt._id,
          name: alt.brand_name,
          slug: alt.slug,
          form: alt.dosage_form,
          strength: alt.strength,
          manufacturer: alt.manufacturer,
          price: altPrice,
          mrp: alt.external_mrp,
          diffLabel,
          image: alt.images?.thumbnailUrl || alt.images?.primary?.url || alt.image_url
        };
      });
    }

    return successResponse(res, { 
      medicine: publicMedicine(medicine), 
      availablePharmacies: availablePharmacies.filter(row => row.pharmacy_id),
      alternatives
    }, "Medicine details with pharmacy availability");
  } catch (err) {
    next(err);
  }
};

let categoriesCache = {
  data: null,
  expires: 0
};

// GET /api/medicines/meta/categories
exports.getCategories = async (req, res, next) => {
  try {
    res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    const now = Date.now();
    if (categoriesCache.data && categoriesCache.expires > now) {
      return successResponse(res, categoriesCache.data, "Metadata retrieved from cache");
    }

    const rawCategories = await Medicine.distinct('category', { is_active: true });
    const rawCategoriesList = await Medicine.distinct('categories', { is_active: true });
    const categories = [...new Set([...rawCategories, ...rawCategoriesList])].filter(Boolean).sort();
    
    // Quick count per category
    const categoryCounts = {};
    await Promise.all(categories.map(async cat => {
      categoryCounts[cat] = await Medicine.countDocuments({ is_active: true, $or: [{ category: cat }, { categories: cat }] });
    }));

    const manufacturers = (await Medicine.distinct("manufacturer", { is_active: true })).filter(Boolean);
    const result = { categories, categoryCounts, manufacturers };
    categoriesCache = { data: result, expires: now + 10 * 60 * 1000 };
    return successResponse(res, result, "Metadata retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getAlternatives = async (req,res,next) => {
  try {
    const medicine = await Medicine.findOne({ ...identify(req.params.id), is_active: true }).lean();
    if (!medicine) return errorResponse(res, 'Medicine not found',404,'NOT_FOUND');
    return successResponse(res, verifiedAlternatives(medicine));
  } catch (e) { next(e); }
};

// POST /api/medicines
exports.createMedicine = async (req, res, next) => {
  try {
    const data = {};
    for (const field of ['brand_name','generic_name','category','manufacturer','dosage_form','strength']) data[field] = text(req.body[field],300,true);
    for (const field of ['brand_name','generic_name','category','manufacturer','dosage_form','strength','unit']) if (req.body[field] !== undefined) data[field] = text(req.body[field], 300, true);
    if (typeof req.body.requires_prescription !== 'boolean') return errorResponse(res, 'Explicit prescription status is required', 422);
    data.requires_prescription = req.body.requires_prescription;
    data.is_otc = !data.requires_prescription;
    data.unit_price = 0;
    data.description_status = 'unverified';
    const medicine = await Medicine.create(data);
    return successResponse(res, medicine, "Medicine created successfully", 201);
  } catch (err) {
    next(err);
  }
};

// GET /api/medicines/storage/* and /api/medicines/images/:categorySlug/:medicineSlug/:filename
exports.serveMedicineImage = async (req, res, next) => {
  try {
    const primaryStorage = getDefaultStorage();
    const localFallback = getLocalFallbackStorage();
    let storageKey = req.params[0] || '';
    if (!storageKey && req.params.categorySlug && req.params.medicineSlug && req.params.filename) {
      storageKey = `medicines/${req.params.categorySlug}/${req.params.medicineSlug}/${req.params.filename}`;
    }
    storageKey = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');

    // Check GridFS/S3 primary first, then fall back to bundled static packaging files on disk
    const resolveProviderForKey = async (key) => {
      if (await primaryStorage.exists(key)) return primaryStorage;
      if (!(primaryStorage instanceof LocalStorageProvider) && (await localFallback.exists(key))) {
        return localFallback;
      }
      return null;
    };

    let activeStorage = await resolveProviderForKey(storageKey);
    if (!activeStorage) {
      // Look up in MedicineImage collection by medicine_slug or partial key
      const parts = storageKey.split('/');
      const lastPart = parts[parts.length - 1];
      const imageDoc = await MedicineImage.findOne({
        $or: [
          { storage_key: storageKey },
          { storage_key: new RegExp(escaped(lastPart) + '$') }
        ]
      }).lean();

      if (imageDoc) {
        const docStorage = await resolveProviderForKey(imageDoc.storage_key);
        if (docStorage) {
          storageKey = imageDoc.storage_key;
          activeStorage = docStorage;
        }
      }
    }

    if (!activeStorage) {
      return res.status(404).json({
        success: false,
        message: 'Medicine packaging image not found in permanent storage',
        code: 'IMAGE_NOT_FOUND'
      });
    }

    const buffer = await activeStorage.get(storageKey);
    const meta = await activeStorage.getMetadata(storageKey).catch(() => ({}));
    const etag = `"${crypto.createHash('md5').update(buffer).digest('hex')}"`;

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    res.set({
      'Content-Type': meta.mimeType || 'image/webp',
      'Content-Length': buffer.length,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*',
      'ETag': etag
    });
    return res.end(buffer);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/medicines/safety-check
 * Evaluates duplicate active ingredients, known drug interactions, and Rx requirements
 */
exports.checkMedicineSafety = async (req, res, next) => {
  try {
    const { items = [], medicineIds = [] } = req.body;

    const ids = Array.isArray(items) && items.length > 0
      ? items.map(item => item.medicineId || item.medicine_id || item._id || item.id).filter(Boolean)
      : (Array.isArray(medicineIds) ? medicineIds.filter(Boolean) : []);

    if (ids.length === 0) {
      return successResponse(res, {
        status: "SAFE",
        warnings: [],
        duplicates: [],
        interactions: [],
        prescriptionRequired: [],
        message: "No medicines provided for safety review"
      });
    }

    const medicines = await Medicine.find({ _id: { $in: ids }, is_active: true })
      .select("brand_name generic_name dosage_form strength requires_prescription category")
      .lean();

    const medMap = new Map();
    medicines.forEach(m => medMap.set(String(m._id), m));

    const genericMap = new Map();
    const duplicates = [];
    const prescriptionRequired = [];
    const warnings = [];
    const interactions = [];

    // Group all user cart entries by generic
    const rawList = Array.isArray(items) && items.length > 0 ? items : ids.map(id => ({ medicineId: id }));
    rawList.forEach(item => {
      const id = String(item.medicineId || item.medicine_id || item._id || item.id || "");
      const med = medMap.get(id);
      if (!med) return;
      const gName = (med.generic_name || "").trim().toLowerCase();
      if (!gName) return;

      if (!genericMap.has(gName)) {
        genericMap.set(gName, [med]);
      } else {
        genericMap.get(gName).push(med);
      }
    });

    medicines.forEach(med => {
      if (med.requires_prescription) {
        prescriptionRequired.push({
          id: med._id,
          name: med.brand_name,
          generic: med.generic_name
        });
      }
    });

    // 1. Detect duplicate active ingredients
    genericMap.forEach((medList, gName) => {
      if (medList.length > 1) {
        const brandNames = medList.map(m => m.brand_name).join(", ");
        duplicates.push({
          generic: gName,
          brands: medList.map(m => ({ id: m._id, name: m.brand_name, strength: m.strength })),
          risk: "HIGH",
          message: `Duplicate active ingredient (${gName.toUpperCase()}): Found in ${brandNames}. Taking multiple products with the same generic active ingredient can lead to accidental overdose.`,
          message_bn: `একই সক্রিয় উপাদান (${gName.toUpperCase()}): ${brandNames} এ পাওয়া গেছে। একই জেনেরিক একাধিক ওষুধ গ্রহণ করলে ওভারডোজের ঝুঁকি থাকে।`
        });
        warnings.push({
          type: "DUPLICATE_ACTIVE_INGREDIENT",
          severity: "HIGH",
          title: `Duplicate ${gName.toUpperCase()} Detected`,
          details: `Products: ${brandNames}`
        });
      }
    });

    // 2. Known clinically significant interaction pairs
    const lowerGenerics = medicines.map(m => (m.generic_name || "").toLowerCase());
    const isNSAID = g => /paracetamol\s*\+\s*caffeine|ibuprofen|diclofenac|naproxen|ketorolac|meloxicam|aceclofenac|indomethacin/i.test(g);
    const isAspirinOrBloodThinner = g => /aspirin|clopidogrel|warfarin|rivaroxaban|apixaban|heparin/i.test(g);
    const isQuinolone = g => /ciprofloxacin|levofloxacin|moxifloxacin|ofloxacin/i.test(g);
    const isAntacidOrMineral = g => /antacid|aluminum|magnesium|calcium|ferrous|iron/i.test(g);
    const isSedative = g => /clonazepam|diazepam|lorazepam|alprazolam|midazolam|bromazepam/i.test(g);
    const isSedatingAntihistamine = g => /chlorpheniramine|hydroxyzine|promethazine|diphenhydramine/i.test(g);

    // NSAID + Blood thinner / Dual NSAID
    const nsaids = medicines.filter(m => isNSAID(m.generic_name));
    const bloodThinners = medicines.filter(m => isAspirinOrBloodThinner(m.generic_name));
    if (nsaids.length > 0 && bloodThinners.length > 0) {
      interactions.push({
        type: "BLEEDING_RISK",
        severity: "CRITICAL",
        medicines: [...nsaids.map(m => m.brand_name), ...bloodThinners.map(m => m.brand_name)],
        explanation: "Combining NSAID pain relievers with blood thinners or antiplatelet agents significantly raises gastrointestinal ulceration and bleeding risks.",
        explanation_bn: "ব্যথানাশক (NSAID) এবং রক্ত পাতলা করার ওষুধ একসাথে খেলে পাকস্থলীতে রক্তপাতের ঝুঁকি বাড়ে।"
      });
      warnings.push({
        type: "DRUG_INTERACTION",
        severity: "CRITICAL",
        title: "High Bleeding Risk Interaction",
        details: "NSAID pain reliever + Anticoagulant/Antiplatelet combination"
      });
    }

    // Quinolone antibiotic + Antacid/Mineral chelation
    const quinolones = medicines.filter(m => isQuinolone(m.generic_name));
    const antacids = medicines.filter(m => isAntacidOrMineral(m.generic_name));
    if (quinolones.length > 0 && antacids.length > 0) {
      interactions.push({
        type: "ABSORPTION_CHELATION",
        severity: "MEDIUM",
        medicines: [...quinolones.map(m => m.brand_name), ...antacids.map(m => m.brand_name)],
        explanation: "Antacids and mineral supplements bind to fluoroquinolone antibiotics, greatly decreasing antibiotic absorption. Take at least 2 hours apart.",
        explanation_bn: "অ্যান্টাসিড বা মিনারেল ফ্লুরোকুইনোলোন অ্যান্টিবায়োটিকের কার্যকারিতা কমিয়ে দেয়। অন্তত ২ ঘণ্টার ব্যবধানে সেবন করুন।"
      });
      warnings.push({
        type: "TIMING_PRECAUTION",
        severity: "MEDIUM",
        title: "Separate Dosing Required (2 Hours)",
        details: "Quinolone Antibiotic + Antacid/Mineral interaction"
      });
    }

    // Sedative + Sedative
    const sedatives = medicines.filter(m => isSedative(m.generic_name));
    const sedatingAnti = medicines.filter(m => isSedatingAntihistamine(m.generic_name));
    if (sedatives.length > 0 && (sedatingAnti.length > 0 || sedatives.length > 1)) {
      interactions.push({
        type: "CENTRAL_NERVOUS_SYSTEM_DEPRESSION",
        severity: "HIGH",
        medicines: [...sedatives.map(m => m.brand_name), ...sedatingAnti.map(m => m.brand_name)],
        explanation: "Multiple sedative or drowsy medications can cause excessive central nervous system depression, extreme dizziness, or impaired motor control.",
        explanation_bn: "একাধিক ঘুমের ওষুধ বা তন্দ্রা সৃষ্টিকারী ওষুধ অতিরিক্ত ঘুম ও মাথা ঘোরার কারণ হতে পারে।"
      });
      warnings.push({
        type: "CNS_DEPRESSION",
        severity: "HIGH",
        title: "Excessive Sedation Warning",
        details: "Combined sedative / drowsy agents"
      });
    }

    let overallStatus = "SAFE";
    if (warnings.some(w => w.severity === "CRITICAL")) {
      overallStatus = "CRITICAL_WARNING";
    } else if (warnings.some(w => w.severity === "HIGH") || duplicates.length > 0) {
      overallStatus = "WARNING";
    } else if (warnings.length > 0 || prescriptionRequired.length > 0) {
      overallStatus = "CAUTION";
    }

    return successResponse(res, {
      status: overallStatus,
      safe: overallStatus === "SAFE",
      totalMedicinesChecked: medicines.length,
      duplicates,
      interactions,
      prescriptionRequired,
      warnings,
      guidance: overallStatus === "SAFE"
        ? "No major duplicate active ingredients or severe adverse drug interactions detected."
        : "Please review the safety warnings above with a registered physician or pharmacist before consumption."
    }, "Medicine safety analysis completed");
  } catch (err) {
    next(err);
  }
};

