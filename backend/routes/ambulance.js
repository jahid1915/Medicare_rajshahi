const express = require("express");
const router = express.Router();
const {
  updateLocation,
  stopTracking,
  getTrackingStatus,
  getLiveAmbulances
} = require("../controllers/ambulanceController");
const { protect, authorize, optionalAuth } = require("../middleware/auth");

// Driver location sharing endpoints (Protected)
router.post(
  "/location/update",
  protect,
  authorize("ambulance_op", "super_admin", "hospital_admin"),
  updateLocation
);

router.post(
  "/location/stop",
  protect,
  authorize("ambulance_op", "super_admin", "hospital_admin"),
  stopTracking
);

// Authorized tracking retrieval
router.get(
  "/tracking/:ambulanceId",
  protect,
  authorize("patient", "ambulance_op", "hospital_admin", "super_admin"),
  getTrackingStatus
);

// Public / emergency overview of live ambulances
const Ambulance = require("../models/Ambulance");
router.get("/", async (req, res) => {
  try {
    const list = await Ambulance.find({ is_active: true }).sort({ base_fare: 1 }).lean();
    res.json({ success: true, count: list.length, data: list });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.get("/live", optionalAuth, getLiveAmbulances);

module.exports = router;
