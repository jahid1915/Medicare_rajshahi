const express = require("express");
const router = express.Router();
const Doctor = require("../models/Doctor");
const Hospital = require("../models/Hospital");
const Pharmacy = require("../models/Pharmacy");
const { successResponse } = require("../utils/responseHelper");

// Fast in-memory TTL cache for homepage bundle
let homepageCache = {
  data: null,
  expires: 0
};
const CACHE_TTL_MS = 120000; // 2 minutes

/**
 * GET /api/public/homepage
 * High-performance aggregated public endpoint returning all required homepage data in one single round trip.
 */
router.get("/homepage", async (req, res, next) => {
  try {
    res.set("Cache-Control", "public, max-age=120, stale-while-revalidate=300");

    const now = Date.now();
    if (homepageCache.data && homepageCache.expires > now) {
      return successResponse(res, homepageCache.data, "Homepage data fetched from cache");
    }

    const [
      doctorCount,
      verifiedDoctorCount,
      specialtiesList,
      featuredDoctors,
      featuredHospitals,
      featuredPharmacies
    ] = await Promise.all([
      Doctor.countDocuments({ is_active: true }),
      Doctor.countDocuments({ is_active: true, verified: true }),
      Doctor.aggregate([
        { $match: { is_active: true, specialty: { $nin: [null, "", "Skip to content"] } } },
        { $group: { _id: "$specialty", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, specialty: "$_id", count: 1 } }
      ]),
      Doctor.find(
        { is_active: true },
        {
          name: 1, slug: 1, specialty: 1, qualifications: 1, degrees: 1,
          designation: 1, workplace: 1, rating: 1, reviewCount: 1,
          verified: 1, imageUrl: 1, chambers: { $slice: 1 }
        }
      )
        .sort({ verified: -1, rating: -1, reviewCount: -1 })
        .limit(6)
        .lean(),
      Hospital.find(
        { is_active: true },
        {
          name: 1, type: 1, area: 1, city: 1, is_verified: 1,
          has_emergency: 1, has_icu: 1, has_ambulance: 1, bed_count_approx: 1
        }
      )
        .sort({ is_verified: -1, name: 1 })
        .limit(4)
        .lean(),
      Pharmacy.find(
        { is_active: true },
        {
          name: 1, area: 1, city: 1, is_verified: 1,
          is_24_7: 1, delivery_available: 1, phone: 1
        }
      )
        .sort({ is_verified: -1, name: 1 })
        .limit(4)
        .lean()
    ]);

    const stats = {
      total: doctorCount,
      verified: verifiedDoctorCount,
      specialties: specialtiesList.length,
      workplaces: 80,
      chambers: 350,
      city: "Rajshahi"
    };

    const payload = {
      stats,
      specialties: specialtiesList,
      featuredDoctors,
      featuredHospitals,
      featuredPharmacies
    };

    homepageCache = {
      data: payload,
      expires: now + CACHE_TTL_MS
    };

    return successResponse(res, payload, "Homepage data fetched successfully");
  } catch (err) {
    next(err);
  }
});

const DoctorBranch = require("../models/DoctorBranch");
const { calculateDistanceKm, formatDistance, buildNavigationUrl, isValidCoordinate } = require("../utils/geoHelper");

/**
 * GET /api/public/map-locations
 * Unified healthcare map endpoint returning pharmacies, hospitals, and branches
 * with verified coordinates, contact details, distance calculation, and directions.
 */
router.get("/map-locations", async (req, res, next) => {
  try {
    const {
      type, // 'all' | 'pharmacies' | 'hospitals' | 'branches'
      search,
      area,
      lat,
      lng,
      userLat,
      userLng,
      radius,
      has_emergency,
      is_24_7
    } = req.query;

    const uLat = userLat !== undefined ? userLat : lat;
    const uLng = userLng !== undefined ? userLng : lng;
    const hasUserLoc = isValidCoordinate(uLat, uLng);

    const [pharmaciesRaw, hospitalsRaw, branchesRaw] = await Promise.all([
      type === "hospitals" || type === "branches" ? [] : Pharmacy.find({ is_active: true })
        .select("name address area phone email latitude longitude is_verified is_24_7 delivery_available rating")
        .lean(),
      type === "pharmacies" || type === "branches" ? [] : Hospital.find({ is_active: true })
        .select("name short_name type facility_type address area phone emergency_phone latitude longitude is_verified has_emergency has_icu has_ambulance")
        .lean(),
      type === "pharmacies" || type === "hospitals" ? [] : DoctorBranch.find({ active: true })
        .populate("doctorId", "name specialty degrees")
        .select("name address city phone roomNumber consultationFee latitude longitude doctorId")
        .lean()
    ]);

    const items = [];

    // Format Pharmacies
    pharmaciesRaw.forEach(p => {
      const hasCoord = isValidCoordinate(p.latitude, p.longitude);
      const dist = hasUserLoc && hasCoord ? calculateDistanceKm(uLat, uLng, p.latitude, p.longitude) : null;
      items.push({
        id: `pharmacy-${p._id}`,
        dbId: p._id,
        category: "pharmacy",
        categoryLabel: "Pharmacy",
        name: p.name,
        address: p.address,
        area: p.area || "Rajshahi",
        phone: p.phone,
        email: p.email,
        latitude: p.latitude || null,
        longitude: p.longitude || null,
        hasCoordinates: hasCoord,
        isVerified: !!p.is_verified,
        is247: !!p.is_24_7,
        deliveryAvailable: !!p.delivery_available,
        rating: p.rating || 4.8,
        distanceKm: dist,
        distanceLabel: formatDistance(dist),
        navigationUrl: hasCoord ? buildNavigationUrl(p.latitude, p.longitude, hasUserLoc ? uLat : null, hasUserLoc ? uLng : null) : null,
        link: `/pharmacies/${p._id}`
      });
    });

    // Format Hospitals
    hospitalsRaw.forEach(h => {
      const hasCoord = isValidCoordinate(h.latitude, h.longitude);
      const dist = hasUserLoc && hasCoord ? calculateDistanceKm(uLat, uLng, h.latitude, h.longitude) : null;
      items.push({
        id: `hospital-${h._id}`,
        dbId: h._id,
        category: h.facility_type === "diagnostic_center" ? "diagnostic" : "hospital",
        categoryLabel: h.facility_type === "diagnostic_center" ? "Diagnostic Center" : "Hospital",
        name: h.name,
        shortName: h.short_name,
        address: h.address || `${h.area || ""}, Rajshahi`,
        area: h.area || "Rajshahi",
        phone: h.emergency_phone || h.phone,
        emergencyPhone: h.emergency_phone,
        latitude: h.latitude || null,
        longitude: h.longitude || null,
        hasCoordinates: hasCoord,
        isVerified: !!h.is_verified,
        hasEmergency: !!h.has_emergency,
        hasIcu: !!h.has_icu,
        hasAmbulance: !!h.has_ambulance,
        distanceKm: dist,
        distanceLabel: formatDistance(dist),
        navigationUrl: hasCoord ? buildNavigationUrl(h.latitude, h.longitude, hasUserLoc ? uLat : null, hasUserLoc ? uLng : null) : null,
        link: "/hospitals"
      });
    });

    // Format Doctor Branches
    branchesRaw.forEach(b => {
      const hasCoord = isValidCoordinate(b.latitude, b.longitude);
      const dist = hasUserLoc && hasCoord ? calculateDistanceKm(uLat, uLng, b.latitude, b.longitude) : null;
      items.push({
        id: `branch-${b._id}`,
        dbId: b._id,
        category: "branch",
        categoryLabel: "Doctor Chamber",
        name: b.name,
        doctorName: b.doctorId ? b.doctorId.name : null,
        specialty: b.doctorId ? b.doctorId.specialty : null,
        address: b.address,
        area: b.city || "Rajshahi",
        phone: b.phone,
        latitude: b.latitude || null,
        longitude: b.longitude || null,
        hasCoordinates: hasCoord,
        isVerified: true,
        distanceKm: dist,
        distanceLabel: formatDistance(dist),
        navigationUrl: hasCoord ? buildNavigationUrl(b.latitude, b.longitude, hasUserLoc ? uLat : null, hasUserLoc ? uLng : null) : null,
        link: b.doctorId ? `/doctors/${b.doctorId._id || ""}` : "/doctors"
      });
    });

    let filtered = items;

    // Filters
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.address && i.address.toLowerCase().includes(q)) ||
        (i.area && i.area.toLowerCase().includes(q)) ||
        (i.categoryLabel && i.categoryLabel.toLowerCase().includes(q))
      );
    }

    if (area && area !== "all" && area !== "All Areas") {
      const a = area.toLowerCase();
      filtered = filtered.filter(i => (i.area && i.area.toLowerCase().includes(a)));
    }

    if (has_emergency === "true") {
      filtered = filtered.filter(i => i.hasEmergency || i.is247);
    }

    if (is_24_7 === "true") {
      filtered = filtered.filter(i => i.is247 || i.hasEmergency);
    }

    // Radius filter
    if (hasUserLoc && radius && !isNaN(parseFloat(radius))) {
      const maxRadius = parseFloat(radius);
      filtered = filtered.filter(i => i.distanceKm !== null && i.distanceKm <= maxRadius);
    }

    // Sort: Nearby-first if user location provided, otherwise verified first
    if (hasUserLoc) {
      filtered.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    } else {
      filtered.sort((a, b) => {
        if (a.hasCoordinates === b.hasCoordinates) {
          return (b.isVerified ? 1 : 0) - (a.isVerified ? 1 : 0);
        }
        return a.hasCoordinates ? -1 : 1;
      });
    }

    return successResponse(res, {
      total: filtered.length,
      userLocation: hasUserLoc ? { latitude: parseFloat(uLat), longitude: parseFloat(uLng) } : null,
      locations: filtered
    }, "Map locations retrieved successfully");
  } catch (err) {
    next(err);
  }
});

module.exports = router;
