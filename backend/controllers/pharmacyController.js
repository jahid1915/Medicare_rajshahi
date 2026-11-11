const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const PharmacyOrder = require("../models/PharmacyOrder");
const PharmacyReview = require("../models/PharmacyReview");
const Medicine = require("../models/Medicine");
const Prescription = require("../models/Prescription");
const InventoryAudit = require("../models/InventoryAudit");
const pharmacyExcelService = require("../services/pharmacyExcelService");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");

// In-memory cache for validated import previews
const importBatchCache = new Map();

/**
 * Helper: Resolve authenticated pharmacy owner's pharmacy
 * Strictly derives identity from JWT req.user — never trusts client input
 */
async function resolveOwnerPharmacy(user) {
  if (!user) return null;
  const pId = user.pharmacy_id || user.pharmacyId;
  if (pId) {
    const p = await Pharmacy.findById(pId);
    if (p) return p;
  }
  const uId = user._id || user.id;
  let p = await Pharmacy.findOne({
    $or: [
      { owner_id: uId },
      { owner_user_id: uId },
      { ownerUserId: uId }
    ]
  });
  if (p) return p;
  if (user.role === "super_admin") {
    return Pharmacy.findOne({ $or: [{ is_active: true }, { active: true }] });
  }
  return null;
}

const { calculateDistanceKm, formatDistance, buildNavigationUrl, isValidCoordinate } = require("../utils/geoHelper");
const { calculatePharmacyLiveStatus } = require("../utils/pharmacyScheduleHelper");

// Bengali area name mapping
const BN_AREAS = {
  "Talaimari": "তালাইমারী",
  "Laxmipur": "লক্ষ্মীপুর",
  "Shaheb Bazar": "সাহেব বাজার",
  "Nowdapara": "নওদাপাড়া",
  "Sopura": "সোপুরা",
  "Sheroil": "শিরোইল",
  "Kazihata": "কাজীহাটা",
  "Raninagar": "রানীনগর",
  "Vodra": "ভদ্রা",
  "Kajla": "কাজলা",
  "Motihar": "মতিহার",
  "Malopara": "মালোপাড়া",
  "Baliapukur": "বালিয়াপুকুর",
  "Bornali": "বর্ণালী",
  "Kadirgonj": "কাদিরগঞ্জ",
  "Uposhohor": "উপশহর",
  "Cantonment": "সেনানিবাস",
  "Kumarpara": "কুমারপাড়া",
  "Fudkipara": "ফুদকিপাড়া",
  "Shalbagan": "শালবাগান",
  "Darshanpara": "দর্শনপাড়া",
  "Mohabbatpur": "মহব্বতপুর",
  "Bagha": "বাঘা",
  "Ranibazar": "রানীবাজার",
  "Alokar Mor": "আলোকার মোড়",
  "Koyerdara": "কোয়েরদাঁড়া",
  "Mohila College": "মহিলা কলেজ",
  "Greater Road": "গ্রেটার রোড",
  "Medical Road": "মেডিকেল রোড",
  "Court Station": "কোর্ট স্টেশন",
  "Area not verified": "অপ্রমাণিত এলাকা"
};

// GET /api/pharmacies/areas
exports.getPharmacyAreas = async (req, res, next) => {
  try {
    const verifiedFilter = {
      is_active: true,
      is_verified: true,
      latitude: { $ne: null },
      longitude: { $ne: null },
      area: { $nin: ["Area not verified", null, ""] }
    };

    const rawAreas = await Pharmacy.aggregate([
      { $match: verifiedFilter },
      { $group: { _id: "$area", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } }
    ]);

    const totalCount = await Pharmacy.countDocuments(verifiedFilter);

    const areas = [
      { id: "All Areas", en: "All Areas", bn: "সব এলাকা", count: totalCount },
      ...rawAreas.map(a => ({
        id: a._id,
        en: a._id,
        bn: BN_AREAS[a._id] || a._id,
        count: a.count
      }))
    ];

    return successResponse(res, { total: totalCount, areas }, "Pharmacy areas retrieved successfully");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacies/admin/directory-report
exports.getDirectoryReport = async (req, res, next) => {
  try {
    const total = await Pharmacy.countDocuments();
    const verifiedCoords = await Pharmacy.countDocuments({ coordinate_status: { $in: ["verified", "plus_code_resolved"] } });
    const unverifiedCoords = await Pharmacy.countDocuments({ $or: [{ coordinate_status: "unverified" }, { latitude: null }, { longitude: null }] });
    const verified24_7 = await Pharmacy.countDocuments({ is_24_7: true });
    const duplicates = await Pharmacy.countDocuments({ is_duplicate: true });
    const areaStats = await Pharmacy.aggregate([
      { $group: { _id: "$area", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    return successResponse(res, {
      total,
      verifiedCoords,
      unverifiedCoords,
      verified24_7,
      duplicates,
      areaStats
    }, "Directory report retrieved successfully");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacies
exports.getPharmacies = async (req, res, next) => {
  try {
    const {
      search,
      area,
      category,
      city = "Rajshahi",
      is_24_7,
      delivery_available,
      verified,
      open_now,
      sort,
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

    const filter = {
      is_active: true,
      is_verified: true,
      latitude: { $ne: null },
      longitude: { $ne: null },
      area: { $nin: ["Area not verified", null, ""] }
    };
    if (city && city !== "all") filter.city = new RegExp(city, "i");
    
    // Area filtering
    if (area && area !== "All Areas") {
      filter.area = new RegExp(`^${area.trim()}$`, "i");
    }

    // Category filtering
    if (category && category !== "all" && category !== "All Categories") {
      filter.category = new RegExp(category.trim(), "i");
    }

    if (is_24_7 === "true") filter.is_24_7 = true;
    if (delivery_available === "true") filter.delivery_available = true;
    if (verified === "true") filter.is_verified = true;

    if (search && search.trim()) {
      const q = search.trim();
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchOr = [
        { name: new RegExp(escaped, "i") },
        { address: new RegExp(escaped, "i") },
        { area: new RegExp(escaped, "i") },
        { category: new RegExp(escaped, "i") }
      ];

      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    let pharmacies = await Pharmacy.find(filter)
      .select("-__v")
      .lean();

    // Attach distance, formatted label, navigation URL, and live open/closed status
    pharmacies = pharmacies.map(p => {
      let dist = null;
      let label = null;
      const coordsValid = isValidCoordinate(p.latitude, p.longitude) && p.coordinate_status !== 'unverified';

      if (hasUserLoc && coordsValid) {
        dist = calculateDistanceKm(uLat, uLng, p.latitude, p.longitude);
        label = formatDistance(dist);
      }

      // Calculate live status according to Asia/Dhaka time
      const liveStatus = calculatePharmacyLiveStatus(p);

      return {
        ...p,
        distanceKm: dist,
        distanceLabel: label,
        hasVerifiedCoordinates: coordsValid,
        navigationUrl: coordsValid
          ? buildNavigationUrl(p.latitude, p.longitude, hasUserLoc ? uLat : null, hasUserLoc ? uLng : null)
          : null,
        liveStatus
      };
    });

    // Filter by open_now if requested
    if (open_now === "true") {
      pharmacies = pharmacies.filter(p => p.liveStatus?.isOpen);
    }

    // Radius filter
    if (hasUserLoc && radius && !isNaN(parseFloat(radius))) {
      const maxRadius = parseFloat(radius);
      pharmacies = pharmacies.filter(p => p.distanceKm !== null && p.distanceKm <= maxRadius);
    }

    // Sorting
    if (hasUserLoc || sort === "nearest") {
      pharmacies.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    } else if (sort === "name_asc") {
      pharmacies.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    } else if (sort === "name_desc") {
      pharmacies.sort((a, b) => (b.name || "").localeCompare(a.name || ""));
    } else if (sort === "rating") {
      pharmacies.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else {
      // Default: 24/7 first, then verified, then rating, then name
      pharmacies.sort((a, b) => {
        if (a.is_24_7 !== b.is_24_7) return b.is_24_7 ? 1 : -1;
        if (a.is_verified !== b.is_verified) return b.is_verified ? 1 : -1;
        if ((b.rating || 0) !== (a.rating || 0)) return (b.rating || 0) - (a.rating || 0);
        return (a.name || "").localeCompare(b.name || "");
      });
    }

    const total = pharmacies.length;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit) || 24));
    const paginated = pharmacies.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    return paginatedResponse(res, paginated, total, pageNum, limitNum, "Pharmacies retrieved successfully");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacies/:id
exports.getPharmacyById = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id).select("-__v").lean();
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404, "NOT_FOUND");

    const liveStatus = calculatePharmacyLiveStatus(pharmacy);
    const coordsValid = isValidCoordinate(pharmacy.latitude, pharmacy.longitude) && pharmacy.coordinate_status !== 'unverified';
    const navigationUrl = coordsValid
      ? buildNavigationUrl(pharmacy.latitude, pharmacy.longitude)
      : null;

    const enrichedPharmacy = {
      ...pharmacy,
      liveStatus,
      hasVerifiedCoordinates: coordsValid,
      navigationUrl
    };

    const inventory = await PharmacyInventory.find({
      pharmacy_id: pharmacy._id,
      is_active: true
    })
      .populate("medicine_id")
      .sort({ in_stock: -1, "medicine_id.brand_name": 1 })
      .limit(500)
      .lean();

    return successResponse(res, { pharmacy: enrichedPharmacy, inventory }, "Pharmacy details fetched");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacies/my-pharmacy
exports.getMyPharmacy = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnerPharmacy(req.user);
    if (!pharmacy) {
      return errorResponse(res, "No pharmacy found linked to your account", 404, "NO_PHARMACY");
    }

    const inventory = await PharmacyInventory.find({
      pharmacy_id: pharmacy._id,
      is_active: true
    })
      .populate("medicine_id")
      .sort({ updatedAt: -1 })
      .limit(500)
      .lean();

    return successResponse(res, { pharmacy, inventory }, "Your pharmacy retrieved successfully");
  } catch (err) {
    next(err);
  }
};

// POST /api/pharmacies
exports.createPharmacy = async (req, res, next) => {
  try {
    const data = { ...req.body };
    if (!data.owner_id && req.user) {
      data.owner_id = req.user._id || req.user.id;
    }
    const pharmacy = await Pharmacy.create(data);
    return successResponse(res, pharmacy, "Pharmacy registered successfully", 201);
  } catch (err) {
    next(err);
  }
};

// PUT/PATCH /api/pharmacies/:id
exports.updatePharmacy = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id);
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404);

    const isOwner = String(pharmacy.owner_id) === String(req.user._id || req.user.id);
    if (req.user.role !== "super_admin" && !isOwner) {
      return errorResponse(res, "You are not authorized to update this pharmacy", 403);
    }

    Object.assign(pharmacy, req.body);
    await pharmacy.save();

    return successResponse(res, pharmacy, "Pharmacy updated successfully");
  } catch (err) {
    next(err);
  }
};

// GET /api/pharmacies/:id/inventory
exports.getPharmacyInventory = async (req, res, next) => {
  try {
    const { in_stock, stock_status, category, search } = req.query;
    const filter = { pharmacy_id: req.params.id, is_active: true };

    if (in_stock === "true") filter.in_stock = true;
    if (stock_status && stock_status !== "all") filter.stock_status = stock_status;

    let inventory = await PharmacyInventory.find(filter)
      .populate("medicine_id")
      .sort({ in_stock: -1, updatedAt: -1 })
      .limit(500)
      .lean();

    if (category && category !== "All") {
      inventory = inventory.filter(
        item => item.medicine_id && item.medicine_id.category === category
      );
    }

    if (search) {
      const regex = new RegExp(search, "i");
      inventory = inventory.filter(
        item =>
          item.medicine_id &&
          (regex.test(item.medicine_id.brand_name) ||
            regex.test(item.medicine_id.generic_name) ||
            regex.test(item.medicine_id.manufacturer))
      );
    }

    return successResponse(res, inventory, "Inventory retrieved");
  } catch (err) {
    next(err);
  }
};

// POST /api/pharmacies/:id/inventory
exports.addInventoryItem = async (req, res, next) => {
  try {
    const {
      medicine_id,
      brand_name,
      generic_name,
      category,
      dosage_form,
      strength,
      manufacturer,
      stock_quantity,
      unit_price,
      batch_number,
      expiry_date,
      reorder_level
    } = req.body;

    const pharmacy = await Pharmacy.findById(req.params.id);
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404);

    const isOwner = String(pharmacy.owner_id) === String(req.user._id || req.user.id);
    if (req.user.role !== "super_admin" && !isOwner && req.user.role !== "pharmacist") {
      return errorResponse(res, "Not authorized to modify this inventory", 403);
    }

    let targetMedId = medicine_id;

    // If new medicine details passed without existing ID, find or create in master catalog
    if (!targetMedId && brand_name) {
      let med = await Medicine.findOne({
        brand_name: new RegExp(`^${brand_name.trim()}$`, "i"),
        strength: strength ? new RegExp(`^${strength.trim()}$`, "i") : undefined
      });

      if (!med) {
        med = await Medicine.create({
          brand_name: brand_name.trim(),
          generic_name: (generic_name || brand_name).trim(),
          category: category || "Analgesic & Antipyretic",
          dosage_form: dosage_form || "Tablet",
          strength: strength || "500mg",
          manufacturer: manufacturer || "General Pharma",
          unit_price: Number(unit_price) || 10,
          is_active: true
        });
      }
      targetMedId = med._id;
    }

    if (!targetMedId) {
      return errorResponse(res, "Medicine ID or Brand Name is required", 422);
    }

    const previousItem = await PharmacyInventory.findOne({ pharmacy_id: pharmacy._id, medicine_id: targetMedId });
    const prevQty = previousItem ? previousItem.stock_quantity : 0;
    const newQty = Number(stock_quantity) || 0;

    const item = await PharmacyInventory.findOneAndUpdate(
      { pharmacy_id: pharmacy._id, medicine_id: targetMedId },
      {
        stock_quantity: newQty,
        unit_price: Number(unit_price),
        batch_number: batch_number || "",
        expiry_date: expiry_date ? new Date(expiry_date) : null,
        reorder_level: Number(reorder_level) || 20,
        last_updated_by: req.user._id || req.user.id,
        is_active: true
      },
      { upsert: true, new: true, runValidators: true }
    ).populate("medicine_id");

    // Record stock audit
    await InventoryAudit.create({
      pharmacyId: pharmacy._id,
      medicineId: targetMedId,
      userId: req.user._id || req.user.id,
      action: previousItem ? "STOCK_UPDATED" : "STOCK_ADDED",
      previousQuantity: prevQty,
      newQuantity: newQty,
      batchNumber: batch_number || "",
      reason: previousItem ? "Manual inventory update" : "New medicine added to inventory"
    });

    return successResponse(res, item, "Inventory updated successfully");
  } catch (err) {
    next(err);
  }
};

// DELETE /api/pharmacies/:id/inventory/:itemId
exports.deleteInventoryItem = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id);
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404);

    const isOwner = String(pharmacy.owner_id) === String(req.user._id || req.user.id);
    if (req.user.role !== "super_admin" && !isOwner) {
      return errorResponse(res, "Not authorized to modify this inventory", 403);
    }

    const item = await PharmacyInventory.findById(req.params.itemId);
    if (item) {
      await InventoryAudit.create({
        pharmacyId: pharmacy._id,
        medicineId: item.medicine_id,
        userId: req.user._id || req.user.id,
        action: "STOCK_REMOVED",
        previousQuantity: item.stock_quantity,
        newQuantity: 0,
        reason: "Item removed from active pharmacy inventory"
      });

      item.is_active = false;
      item.in_stock = false;
      item.stock_quantity = 0;
      await item.save();
    }

    return successResponse(res, null, "Item removed from inventory");
  } catch (err) {
    next(err);
  }
};

// ─── Phase 11: Excel Import & Export ──────────────────────────────────────────

/**
 * POST /api/pharmacy/import/preview
 * Upload and parse Excel/CSV with row-by-row validation & error reporting
 */
exports.importExcelPreview = async (req, res, next) => {
  try {
    if (!req.file || !req.file.buffer) {
      return errorResponse(res, "No file uploaded. Please upload a .xlsx, .xls, or .csv spreadsheet.", 422);
    }

    const pharmacy = await resolveOwnerPharmacy(req.user);
    if (!pharmacy) {
      return errorResponse(res, "No pharmacy linked to your account", 403);
    }

    const result = await pharmacyExcelService.parseAndValidate(req.file.buffer, req.file.originalname);
    const importBatchId = `batch_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    for (const [key, batch] of importBatchCache) if (batch.expiresAt < Date.now()) importBatchCache.delete(key);
    if (importBatchCache.size >= 100) return errorResponse(res, 'Too many pending previews; try again later', 429);
    importBatchCache.set(importBatchId, { rows: result.validRows, owner: String(req.user._id), pharmacy: String(pharmacy._id), expiresAt: Date.now()+15*60000, running: false });
    result.importBatchId = importBatchId;
    return successResponse(res, result, "Spreadsheet validated. Review preview before confirmation.");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/pharmacy/import/confirm
 * Owner confirms import of validated rows
 */
exports.confirmExcelImport = async (req,res,next) => {
  let session,batch;
  const { fail, escaped } = require('../utils/portal');
  try {
    batch = importBatchCache.get(req.body.importBatchId);
    const pharmacy = await resolveOwnerPharmacy(req.user);
    if (!batch || !pharmacy || batch.owner !== String(req.user._id) || batch.pharmacy !== String(pharmacy._id) || batch.expiresAt < Date.now() || batch.running) throw fail('Request a fresh, owned import preview before confirmation',409);
    if (!batch.rows.length || batch.rows.length > 500) throw fail('Legacy stock imports support 1–500 reviewed rows per batch');
    batch.running=true;
    session=await require('mongoose').startSession();
    let insertedCount,updatedCount;
    await session.withTransaction(async()=>{
      insertedCount=0;updatedCount=0;
      for(const row of batch.rows){
        let med=await Medicine.findOne({brand_name:new RegExp('^'+escaped(row.brandName)+'$','i'),generic_name:row.genericName,strength:row.strength,manufacturer:row.manufacturer,dosage_form:row.dosageForm}).session(session);
        if(!med) [med]=await Medicine.create([{brand_name:row.brandName,generic_name:row.genericName,strength:row.strength,manufacturer:row.manufacturer,dosage_form:row.dosageForm,category:row.category,requires_prescription:row.requiresPrescription,is_otc:!row.requiresPrescription,unit_price:0}],{session});
        let item=await PharmacyInventory.findOne({pharmacy_id:pharmacy._id,medicine_id:med._id}).session(session);
        const previousQuantity=item?.stock_quantity||0;
        if(item)updatedCount++;else{insertedCount++;item=new PharmacyInventory({pharmacy_id:pharmacy._id,medicine_id:med._id});}
        if(row.quantity<(item.reserved_quantity||0))throw fail('Stock cannot be lower than reserved quantity',409);
        Object.assign(item,{stock_quantity:row.quantity,unit_price:row.unitPrice,batch_number:row.batchNumber,expiry_date:row.expiryDate||null,reorder_level:row.reorderLevel,last_updated_by:req.user._id,is_active:true});
        await item.save({session});
        await InventoryAudit.create([{pharmacyId:pharmacy._id,medicineId:med._id,userId:req.user._id,action:'EXCEL_IMPORT',previousQuantity,newQuantity:row.quantity,batchNumber:row.batchNumber,reason:'Confirmed owned spreadsheet preview'}],{session});
      }
    });
    importBatchCache.delete(req.body.importBatchId);
    return successResponse(res,{totalProcessed:batch.rows.length,insertedCount,updatedCount},'Reviewed inventory imported');
  }catch(error){if(batch)batch.running=false;next(error);}finally{if(session)await session.endSession();}
};

/**
 * GET /api/pharmacy/export
 * Download isolated Excel inventory (.xlsx)
 */
exports.exportExcel = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnerPharmacy(req.user);
    if (!pharmacy) return errorResponse(res, "No pharmacy linked to your account", 403);

    const { filter = "all", category } = req.query;
    const query = { pharmacy_id: pharmacy._id, is_active: true };

    const items = await PharmacyInventory.find(query).populate("medicine_id");

    const now = new Date();
    let filteredItems = items;

    if (filter === "in_stock") {
      filteredItems = items.filter(i => (i.stock_quantity - (i.reserved_quantity || 0)) > 0);
    } else if (filter === "low_stock") {
      filteredItems = items.filter(i => {
        const avail = i.stock_quantity - (i.reserved_quantity || 0);
        return avail > 0 && avail <= (i.reorder_level || 20);
      });
    } else if (filter === "out_of_stock") {
      filteredItems = items.filter(i => (i.stock_quantity - (i.reserved_quantity || 0)) <= 0);
    } else if (filter === "expiring_soon") {
      const in90Days = new Date(Date.now() + 90 * 86400000);
      filteredItems = items.filter(i => i.expiry_date && new Date(i.expiry_date) <= in90Days);
    }

    if (category && category !== "All") {
      filteredItems = filteredItems.filter(i => i.medicine_id && i.medicine_id.category === category);
    }

    const excelBuffer = pharmacyExcelService.exportInventoryToExcel(filteredItems, pharmacy.name);
    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `pharmacy-inventory-${dateTag}.xlsx`;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", excelBuffer.length);

    return res.end(excelBuffer);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/pharmacy/inventory/bulk-update
 */
exports.bulkUpdateStock = async (req, res, next) => {
  try {
    const { updates } = req.body; // Array of { inventoryId, quantity, unitPrice, reason }
    if (!Array.isArray(updates) || updates.length === 0) {
      return errorResponse(res, "Updates array is required", 422);
    }

    const pharmacy = await resolveOwnerPharmacy(req.user);
    if (!pharmacy) return errorResponse(res, "No pharmacy linked to your account", 403);

    let updatedCount = 0;
    for (const up of updates) {
      const item = await PharmacyInventory.findOne({ _id: up.inventoryId, pharmacy_id: pharmacy._id });
      if (item) {
        const prevQty = item.stock_quantity;
        const newQty = up.quantity !== undefined ? Number(up.quantity) : prevQty;

        if (up.quantity !== undefined) item.stock_quantity = newQty;
        if (up.unitPrice !== undefined) item.unit_price = Number(up.unitPrice);
        item.last_updated_by = req.user._id || req.user.id;
        await item.save();

        await InventoryAudit.create({
          pharmacyId: pharmacy._id,
          medicineId: item.medicine_id,
          userId: req.user._id || req.user.id,
          action: "STOCK_UPDATED",
          previousQuantity: prevQty,
          newQuantity: newQty,
          reason: up.reason || "Bulk Stock Update"
        });

        updatedCount++;
      }
    }

    return successResponse(res, { updatedCount }, `Bulk stock updated for ${updatedCount} medicines`);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/pharmacy/analytics
 * Owner Dashboard Analytics with Expiry, Low Stock, and Orders Breakdown
 */
exports.getPharmacyAnalytics = async (req, res, next) => {
  try {
    const pharmacy = await resolveOwnerPharmacy(req.user);
    if (!pharmacy) return errorResponse(res, "No pharmacy linked to your account", 403);

    const inventory = await PharmacyInventory.find({ pharmacy_id: pharmacy._id, is_active: true }).populate("medicine_id");

    const now = new Date();
    const in7Days = new Date(Date.now() + 7 * 86400000);
    const in30Days = new Date(Date.now() + 30 * 86400000);
    const in90Days = new Date(Date.now() + 90 * 86400000);

    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let expired = 0;
    let expires7Days = 0;
    let expires30Days = 0;
    let expires90Days = 0;

    const categoryMap = {};

    for (const item of inventory) {
      const avail = Math.max(0, item.stock_quantity - (item.reserved_quantity || 0));
      const exp = item.expiry_date ? new Date(item.expiry_date) : null;

      if (exp && exp < now) {
        expired++;
      } else if (avail <= 0) {
        outOfStock++;
      } else if (avail <= (item.reorder_level || 20)) {
        lowStock++;
        inStock++;
      } else {
        inStock++;
      }

      if (exp && exp >= now) {
        if (exp <= in7Days) expires7Days++;
        if (exp <= in30Days) expires30Days++;
        if (exp <= in90Days) expires90Days++;
      }

      const cat = item.medicine_id?.category || "Other";
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    }

    // Orders summary
    const orders = await PharmacyOrder.find({ pharmacy_id: pharmacy._id });
    const pendingOrders = orders.filter(o => o.status === "pending").length;
    const confirmedOrders = orders.filter(o => o.status === "confirmed" || o.status === "preparing").length;
    const completedOrders = orders.filter(o => o.status === "delivered").length;
    const totalRevenue = orders.filter(o => o.payment_status === "paid").reduce((sum, o) => sum + (o.total_amount || 0), 0);

    return successResponse(res, {
      pharmacy: {
        _id: pharmacy._id,
        name: pharmacy.name,
        area: pharmacy.area,
        address: pharmacy.address,
        is_24_7: pharmacy.is_24_7,
        delivery_available: pharmacy.delivery_available
      },
      stats: {
        totalMedicines: inventory.length,
        inStock,
        lowStock,
        outOfStock,
        expired,
        expires7Days,
        expires30Days,
        expires90Days,
        totalOrders: orders.length,
        pendingOrders,
        confirmedOrders,
        completedOrders,
        totalRevenue
      },
      categoryDistribution: Object.entries(categoryMap).map(([name, count]) => ({ name, count }))
    }, "Pharmacy analytics fetched");
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/pharmacies/availability/by-prescription/:id
 * Connects doctor prescription with real pharmacy stock in Rajshahi
 */
exports.checkPrescriptionAvailability = async (req, res, next) => {
  try {
    let prescription = null;
    if (req.params.id && req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
      prescription = await Prescription.findById(req.params.id).lean();
    }
    if (!prescription && req.params.id) {
      prescription = await Prescription.findOne({ prescription_number: req.params.id }).lean();
    }
    if (!prescription) {
      return errorResponse(res, "Prescription not found", 404, "NOT_FOUND");
    }
    if (req.user.role !== "super_admin" && String(prescription.patient_id) !== String(req.user._id)) {
      return errorResponse(res, "You are not authorized to check this prescription", 403, "FORBIDDEN");
    }

    const medNames = (prescription.medicines || []).map(m => (m.medicine_name || m.name || "").trim().toLowerCase());
    if (medNames.length === 0) {
      return successResponse(res, { matches: [], pharmacies: [] }, "No medicines found on prescription");
    }

    // Find all medicines matching the names
    const regexps = medNames.map(name => new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), 'i'));
    const matchedMedicines = await Medicine.find({
      $or: [
        { brand_name: { $in: regexps } },
        { generic_name: { $in: regexps } }
      ]
    }).select('_id brand_name generic_name').lean();

    const matchedMedicineIds = matchedMedicines.map(m => m._id);

    // Find inventory for these specific medicines only
    const inventoryItems = await PharmacyInventory.find({
      medicine_id: { $in: matchedMedicineIds },
      $or: [{ in_stock: true }, { stock_quantity: { $gt: 0 } }],
      is_active: true
    }).populate('pharmacy_id').populate('medicine_id').lean();

    const pharmacyMap = new Map();

    for (const inv of inventoryItems) {
      const ph = inv.pharmacy_id;
      if (!ph || (!ph.is_active && !ph.active)) continue;
      
      const phId = ph._id.toString();
      if (!pharmacyMap.has(phId)) {
        pharmacyMap.set(phId, {
          pharmacy: ph,
          availableItems: []
        });
      }
      
      const pData = pharmacyMap.get(phId);
      
      // Check which prescribed medicine this matches
      const medNameLower = inv.medicine_id.brand_name.toLowerCase();
      const rxMed = prescription.medicines.find(rm => 
        medNameLower.includes((rm.medicine_name || '').toLowerCase()) || 
        ((rm.medicine_name || '').toLowerCase()).includes(medNameLower)
      );

      if (rxMed) {
        // Prevent duplicate push for same medicine in same pharmacy
        if (!pData.availableItems.find(i => i.prescribedName === rxMed.medicine_name)) {
          pData.availableItems.push({
            prescribedName: rxMed.medicine_name,
            matchedBrand: inv.medicine_id.brand_name,
            unitPrice: inv.unit_price,
            availableStock: inv.stock_quantity
          });
        }
      }
    }

    const matches = [];
    for (const [phId, data] of pharmacyMap.entries()) {
      const missingItems = prescription.medicines
        .map(rm => rm.medicine_name)
        .filter(name => !data.availableItems.find(i => i.prescribedName === name));
        
      const matchRatio = data.availableItems.length / prescription.medicines.length;
      
      matches.push({
        pharmacy: {
          _id: data.pharmacy._id,
          name: data.pharmacy.name,
          area: data.pharmacy.area,
          address: data.pharmacy.address,
          phone: data.pharmacy.phone,
          rating: data.pharmacy.rating,
          is_24_7: data.pharmacy.is_24_7,
          delivery_available: data.pharmacy.delivery_available,
          delivery_fee: data.pharmacy.delivery_fee,
          delivery_eta_mins: data.pharmacy.delivery_eta_mins
        },
        matchRatio,
        matchPercentage: Math.round(matchRatio * 100),
        availableCount: data.availableItems.length,
        totalPrescribed: prescription.medicines.length,
        availableItems: data.availableItems,
        missingItems
      });
    }

    // Sort by match percentage desc, delivery availability, rating desc
    matches.sort((a, b) => b.matchPercentage - a.matchPercentage || (b.pharmacy.delivery_available ? 1 : 0) - (a.pharmacy.delivery_available ? 1 : 0));

    return successResponse(res, {
      prescriptionId: prescription._id,
      prescriptionNumber: prescription.prescription_number,
      totalPrescribed: prescription.medicines.length,
      matchingPharmaciesCount: matches.length,
      pharmacies: matches
    }, "Prescription availability computed across Rajshahi");
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/pharmacies/:id/reviews
 * Fetch approved customer reviews and rating metrics for a pharmacy
 */
exports.getPharmacyReviews = async (req, res, next) => {
  try {
    const pharmacyId = req.params.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));
    const skip = (page - 1) * limit;

    const [reviews, totalCount, stats] = await Promise.all([
      PharmacyReview.find({ pharmacy_id: pharmacyId, status: "approved" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      PharmacyReview.countDocuments({ pharmacy_id: pharmacyId, status: "approved" }),
      PharmacyReview.aggregate([
        { $match: { pharmacy_id: new (require("mongoose").Types.ObjectId)(pharmacyId), status: "approved" } },
        {
          $group: {
            _id: null,
            avgRating: { $avg: "$rating" },
            avgDelivery: { $avg: "$delivery_rating" },
            avgProduct: { $avg: "$product_availability_rating" },
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    const summary = stats.length > 0 ? {
      averageRating: Math.round(stats[0].avgRating * 10) / 10,
      deliveryRating: Math.round(stats[0].avgDelivery * 10) / 10,
      productAvailabilityRating: Math.round(stats[0].avgProduct * 10) / 10,
      totalReviews: stats[0].count
    } : {
      averageRating: 4.8,
      deliveryRating: 4.9,
      productAvailabilityRating: 4.8,
      totalReviews: 0
    };

    return successResponse(res, {
      reviews,
      summary,
      pagination: {
        page,
        limit,
        total: totalCount,
        pages: Math.ceil(totalCount / limit) || 1
      }
    }, "Pharmacy reviews retrieved successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/pharmacies/:id/reviews
 * Submit a verified customer review for a pharmacy
 */
exports.createPharmacyReview = async (req, res, next) => {
  try {
    const pharmacyId = req.params.id;
    const { order_id, rating, review_text, delivery_rating, product_availability_rating } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return errorResponse(res, "Please provide a valid star rating between 1 and 5", 400);
    }

    const pharmacy = await Pharmacy.findById(pharmacyId);
    if (!pharmacy) {
      return errorResponse(res, "Pharmacy not found", 404);
    }

    // Verify order if provided
    let verifiedPurchase = false;
    let verifiedOrderId = null;

    if (order_id) {
      const existingOrder = await PharmacyOrder.findOne({
        _id: order_id,
        user_id: req.user._id,
        pharmacy_id: pharmacyId
      });
      if (!existingOrder) {
        return errorResponse(res, "Order does not match this pharmacy or user account", 403);
      }
      verifiedPurchase = true;
      verifiedOrderId = existingOrder._id;

      // Prevent duplicate review for the same order
      const existingReview = await PharmacyReview.findOne({
        pharmacy_id: pharmacyId,
        order_id: verifiedOrderId
      });
      if (existingReview) {
        return errorResponse(res, "You have already reviewed this pharmacy order", 409);
      }
    } else {
      // Check if user has ANY delivered order from this pharmacy
      const priorOrder = await PharmacyOrder.findOne({
        user_id: req.user._id,
        pharmacy_id: pharmacyId,
        status: { $in: ["delivered", "completed", "confirmed"] }
      });
      if (priorOrder) {
        verifiedPurchase = true;
        verifiedOrderId = priorOrder._id;
      }
    }

    const patientName = req.user.name || req.user.fullName || "Verified Patient";

    const review = await PharmacyReview.create({
      pharmacy_id: pharmacyId,
      patient_id: req.user._id,
      order_id: verifiedOrderId,
      patient_name: patientName,
      rating: Number(rating),
      review_text: (review_text || "").trim(),
      delivery_rating: Math.min(5, Math.max(1, Number(delivery_rating) || Number(rating))),
      product_availability_rating: Math.min(5, Math.max(1, Number(product_availability_rating) || Number(rating))),
      is_verified_purchase: verifiedPurchase,
      status: "approved"
    });

    // Update pharmacy aggregate rating
    const aggregateData = await PharmacyReview.aggregate([
      { $match: { pharmacy_id: pharmacy._id, status: "approved" } },
      { $group: { _id: null, avgRating: { $avg: "$rating" }, count: { $sum: 1 } } }
    ]);

    if (aggregateData.length > 0) {
      pharmacy.rating = Math.round(aggregateData[0].avgRating * 10) / 10;
      pharmacy.review_count = aggregateData[0].count;
      await pharmacy.save();
    }

    return successResponse(res, review, "Thank you! Your verified review has been submitted.", 201);
  } catch (err) {
    if (err.code === 11000) {
      return errorResponse(res, "A review for this order has already been recorded", 409);
    }
    next(err);
  }
};
