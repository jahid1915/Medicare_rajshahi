const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getMe,
  sendOtp,
  verifyOtp,
  getProfile,
  updateProfile,
  verifyPatientCheckout,
  requestPatientOtp,
  verifyPatientOtp,
  resendPatientOtp,
  forgotPassword,
  verifyForgotOtp,
  resetPassword,
  changePassword,
  logout,
  refresh,
  getSessions,
  deleteSession
} = require("../controllers/authController");
const { protect } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiter");

// Primary Phone OTP Authentication
router.post("/send-otp",   authLimiter, sendOtp);
router.post("/verify-otp", authLimiter, verifyOtp);

// Profile Management
router.get("/profile",  protect, getProfile);
router.put("/profile",  protect, updateProfile);

// Legacy / Compatibility OTP endpoints
router.post("/patient/request-otp", authLimiter, requestPatientOtp);
router.post("/patient/verify-otp",  authLimiter, verifyPatientOtp);
router.post("/patient/resend-otp",  authLimiter, resendPatientOtp);
router.post("/verify-patient-checkout", authLimiter, verifyPatientCheckout);

// Standard Staff Auth
router.post("/register", authLimiter, register);
router.post("/login",    authLimiter, login);
router.post("/refresh",  authLimiter, refresh);
router.post("/logout",   protect, logout);
router.get("/me",        protect, getMe);
router.get("/sessions",  protect, getSessions);
router.delete("/sessions/:sessionId", protect, deleteSession);

// Password Reset Flow (email OTP — 3 steps)
router.post("/forgot-password",    authLimiter, forgotPassword);
router.post("/verify-forgot-otp",  authLimiter, verifyForgotOtp);
router.post("/reset-password",     authLimiter, resetPassword);

// Authenticated Password Change
router.put("/change-password", protect, changePassword);

// Seed & Verify Demo Accounts Endpoint
router.get("/seed-demo-users", async (req, res) => {
  try {
    const User = require("../models/User");
    const Hospital = require("../models/Hospital");
    const Pharmacy = require("../models/Pharmacy");

    const rmch = await Hospital.findOne({ name: /Rajshahi Medical College Hospital/i }) || await Hospital.findOne({});
    const pharmacy = await Pharmacy.findOne({ area: /Laxmipur/i }) || await Pharmacy.findOne({});

    const demoUsers = [
      {
        name: "Platform Super Admin",
        email: "admin@niramoy.health",
        phone: "+8801711000001",
        admin_username: "ADMIN",
        password: "Admin@123456",
        role: "super_admin",
        is_active: true,
        is_verified: true,
        is_email_verified: true
      },
      {
        name: "Dr. Farhana Ahmed (RMCH Admin)",
        email: "hospital.admin@niramoy.health",
        phone: "+8801711000002",
        password: "Hospital@123456",
        role: "hospital_admin",
        hospital_id: rmch ? rmch._id : null,
        is_active: true,
        is_verified: true,
        is_email_verified: true
      },
      {
        name: "Mahbubur Rahman (Pharmacy Owner)",
        email: "pharmacy.owner@niramoy.health",
        phone: "+8801711000003",
        password: "Pharmacy@123456",
        role: "pharmacy_owner",
        pharmacy_id: pharmacy ? pharmacy._id : null,
        is_active: true,
        is_verified: true,
        is_email_verified: true
      },
      {
        name: "Prof. Dr. Md. Jahangir Kabir",
        email: "doctor@niramoy.health",
        phone: "+8801711000004",
        password: "Doctor@123456",
        role: "doctor",
        hospital_id: rmch ? rmch._id : null,
        is_active: true,
        is_verified: true,
        is_email_verified: true
      },
      {
        name: "Tahmidur Rahman (Patient)",
        email: "patient@niramoy.health",
        phone: "+8801711000005",
        password: "Patient@123456",
        role: "patient",
        gender: "male",
        blood_group: "B+",
        address: "Kazihata, Rajshahi",
        is_active: true,
        is_verified: true,
        is_email_verified: true
      },
      {
        name: "Rafiqul Islam (Ambulance Operator)",
        email: "ambulance@niramoy.health",
        phone: "+8801711000006",
        password: "Ambulance@123456",
        role: "ambulance_op",
        is_active: true,
        is_verified: true,
        is_email_verified: true
      }
    ];

    const results = [];
    for (const u of demoUsers) {
      let user = await User.findOne({ email: u.email });
      if (!user) {
        user = await User.create(u);
        results.push({ email: u.email, role: u.role, action: "created", id: user._id });
      } else {
        user.password = u.password; // Triggers bcrypt pre-save hook
        user.role = u.role;
        user.name = u.name;
        user.phone = u.phone;
        user.is_active = true;
        user.is_verified = true;
        user.is_email_verified = true;
        if (u.admin_username) user.admin_username = u.admin_username;
        if (u.hospital_id) user.hospital_id = u.hospital_id;
        if (u.pharmacy_id) user.pharmacy_id = u.pharmacy_id;
        if (u.blood_group) user.blood_group = u.blood_group;
        await user.save();
        results.push({ email: u.email, role: u.role, action: "updated", id: user._id });
      }

      if (u.role === "pharmacy_owner" && pharmacy) {
        await Pharmacy.findByIdAndUpdate(pharmacy._id, { owner_id: user._id });
      }
    }

    return res.status(200).json({ success: true, count: results.length, results });
  } catch (err) {
    console.error("Seed demo users error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;


