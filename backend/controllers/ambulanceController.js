const AmbulanceTracking = require("../models/AmbulanceTracking");
const AmbulanceTrip = require('../models/AmbulanceTrip');
const { successResponse, errorResponse } = require("../utils/responseHelper");
const { isValidCoordinate, calculateDistanceKm, formatDistance } = require("../utils/geoHelper");

// Stale threshold: 5 minutes (300,000 ms)
const STALE_THRESHOLD_MS = 5 * 60 * 1000;

/**
 * Driver updates current location & active status
 * POST /api/ambulance/location/update
 * Protected: ambulance_driver, super_admin
 */
exports.updateLocation = async (req, res, next) => {
  try {
    const { ambulanceId, latitude, longitude, status = "available", vehicleNumber, providerName, ambulanceType } = req.body;

    if (typeof ambulanceId !== 'string' || !/^[A-Za-z0-9_-]{3,100}$/.test(ambulanceId) || !['available','on_trip','offline'].includes(status)) {
      return errorResponse(res, "ambulanceId is required", 400);
    }

    if (!isValidCoordinate(latitude, longitude)) {
      return errorResponse(res, "Invalid coordinates provided. Latitude must be -90 to 90, longitude -180 to 180.", 400);
    }

    const driverId = req.user._id || req.user.id;
    const now = new Date();

    const existing = await AmbulanceTracking.findOne({ ambulanceId }).select('driverId activeTripId vehicleNumber providerName ambulanceType').lean();
    if (!existing) return errorResponse(res, 'Register the vehicle in your portal first', 409);
    if ((existing.activeTripId && status !== 'on_trip') || (!existing.activeTripId && status === 'on_trip')) return errorResponse(res, 'Tracking status must match the assigned trip', 409);
    if (existing && req.user.role !== "super_admin" && String(existing.driverId) !== String(driverId)) {
      return errorResponse(res, "You are not authorized to update this ambulance", 403, "FORBIDDEN");
    }

    const ownershipFilter = req.user.role === "super_admin"
      ? { ambulanceId }
      : { ambulanceId, driverId: req.user._id || req.user.id };
    const tracking = await AmbulanceTracking.findOneAndUpdate(
      ownershipFilter,
      {
        $set: {
          driverId: existing.driverId,
          vehicleNumber: existing.vehicleNumber,
          providerName: existing.providerName,
          ambulanceType: existing.ambulanceType,
          isTrackingActive: true,
          status: status || "available",
          currentLocation: {
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude)
          },
          lastUpdatedAt: now
        }
      },
      { new: true, runValidators: true }
    );

    return successResponse(res, {
      ambulanceId: tracking.ambulanceId,
      status: tracking.status,
      isTrackingActive: tracking.isTrackingActive,
      lastUpdatedAt: tracking.lastUpdatedAt,
      coordinates: tracking.currentLocation
    }, "Ambulance location updated successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * Driver explicitly stops location sharing
 * POST /api/ambulance/location/stop
 * Protected: ambulance_driver, super_admin
 */
exports.stopTracking = async (req, res, next) => {
  try {
    const { ambulanceId } = req.body;
    if (!ambulanceId) {
      return errorResponse(res, "ambulanceId is required", 400);
    }

    const tracking = await AmbulanceTracking.findOneAndUpdate(
      { ambulanceId, ...(req.user.role === 'super_admin' ? {} : { driverId: req.user._id }) },
      {
        $set: {
          isTrackingActive: false,
          lastUpdatedAt: new Date()
        }
      },
      { new: true }
    );

    if (!tracking) {
      return errorResponse(res, "Ambulance tracking record not found", 404);
    }

    return successResponse(res, {
      ambulanceId: tracking.ambulanceId,
      status: tracking.status,
      isTrackingActive: false
    }, "Ambulance location sharing stopped");
  } catch (err) {
    next(err);
  }
};

/**
 * Get active ambulance tracking status
 * GET /api/ambulance/tracking/:ambulanceId
 * Protected: patient, ambulance_driver, hospital_admin, super_admin
 */
exports.getTrackingStatus = async (req, res, next) => {
  try {
    const { ambulanceId } = req.params;
    const { userLat, userLng } = req.query;

    const tracking = await AmbulanceTracking.findOne({ ambulanceId }).lean();
    if (!tracking) {
      return errorResponse(res, "Ambulance tracking information unavailable", 404);
    }

    const now = Date.now();
    const owner = String(tracking.driverId) === String(req.user._id);
    const assigned = await AmbulanceTrip.exists({ ambulanceId, patient: req.user._id, status: { $in: ['accepted','arriving','picked_up'] } });
    if (!owner && !assigned) return errorResponse(res, 'Only the driver or assigned patient may view live tracking', 403, 'FORBIDDEN');
    const lastUpdateMs = tracking.lastUpdatedAt ? new Date(tracking.lastUpdatedAt).getTime() : 0;
    const isStale = (now - lastUpdateMs) > STALE_THRESHOLD_MS;
    const isActuallyOnline = tracking.isTrackingActive && !isStale;

    let distanceKm = null;
    let distanceLabel = null;
    if (isValidCoordinate(userLat, userLng) && isValidCoordinate(tracking.currentLocation?.latitude, tracking.currentLocation?.longitude)) {
      distanceKm = calculateDistanceKm(userLat, userLng, tracking.currentLocation.latitude, tracking.currentLocation.longitude);
      distanceLabel = formatDistance(distanceKm);
    }

    return successResponse(res, {
      ambulanceId: tracking.ambulanceId,
      providerName: tracking.providerName,
      ambulanceType: tracking.ambulanceType,
      vehicleNumber: tracking.vehicleNumber,
      status: isActuallyOnline ? tracking.status : "offline",
      isTrackingActive: isActuallyOnline,
      isStale,
      lastUpdatedAt: tracking.lastUpdatedAt,
      currentLocation: isActuallyOnline ? tracking.currentLocation : null,
      distanceKm,
      distanceLabel
    }, "Ambulance tracking status retrieved");
  } catch (err) {
    next(err);
  }
};

/**
 * List all ambulances currently broadcasting live GPS
 * GET /api/ambulance/live
 * Public or authenticated overview for emergency coordination
 */
exports.getLiveAmbulances = async (req, res, next) => {
  try {
    const { userLat, userLng } = req.query;
    const fiveMinutesAgo = new Date(Date.now() - STALE_THRESHOLD_MS);

    const activeList = await AmbulanceTracking.find({
      status: 'available'
    }).select('ambulanceId providerName ambulanceType vehicleNumber status lastUpdatedAt').limit(200).lean();

      const formatted = activeList.map(a => {
      let dist = null;
      let label = null;
      if (isValidCoordinate(userLat, userLng) && isValidCoordinate(a.currentLocation?.latitude, a.currentLocation?.longitude)) {
        dist = calculateDistanceKm(userLat, userLng, a.currentLocation.latitude, a.currentLocation.longitude);
        label = formatDistance(dist);
      }
      return {
        ambulanceId: a.ambulanceId,
        providerName: a.providerName,
        ambulanceType: a.ambulanceType,
        vehicleNumber: a.vehicleNumber,
        status: a.status,
        lastUpdatedAt: a.lastUpdatedAt,
        currentLocation: null,
        distanceKm: dist,
        distanceLabel: label
      };
    });

    return successResponse(res, {
      count: formatted.length,
      ambulances: formatted
    }, "Live broadcasting ambulances retrieved");
  } catch (err) {
    next(err);
  }
};
