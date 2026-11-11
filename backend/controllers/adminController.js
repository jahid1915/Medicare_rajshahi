const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Hospital = require("../models/Hospital");
const Appointment = require("../models/Appointment");
const Payment = require("../models/Payment");
const Pharmacy = require("../models/Pharmacy");
const PharmacyInventory = require("../models/PharmacyInventory");
const PharmacyOrder = require("../models/PharmacyOrder");
const Medicine = require("../models/Medicine");
const AuditLog = require("../models/AuditLog");
const OtpVerification = require("../models/OtpVerification");
const Notification = require("../models/Notification");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");
const { recordAccount, recordStatusChange } = require("../services/accountInventoryService");

// ── Helper: build paginated query ──────────────────────────────────────────
function getPagination(query) {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function buildDateFilter(query, field = "createdAt") {
  const filter = {};
  if (query.startDate) filter[field] = { $gte: new Date(query.startDate) };
  if (query.endDate) {
    filter[field] = { ...filter[field], $lte: new Date(query.endDate + "T23:59:59.999Z") };
  }
  return filter;
}

// ═══════════════════════════════════════════════════════════════════════════
// DASHBOARD OVERVIEW
// ═══════════════════════════════════════════════════════════════════════════

exports.getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalPatients,
      totalDoctors,
      totalHospitals,
      totalPharmacies,
      totalMedicines,
      totalAppointments,
      totalPayments,
      activeUsers,
      recentUsers,
      pendingAppointments,
      confirmedAppointments,
      completedAppointments,
      cancelledAppointments,
      successfulPayments,
      pendingPayments,
      failedPayments
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "patient" }),
      Doctor.countDocuments(),
      Hospital.countDocuments(),
      Pharmacy.countDocuments(),
      Medicine.countDocuments(),
      Appointment.countDocuments(),
      Payment.countDocuments(),
      User.countDocuments({ is_active: true }),
      User.countDocuments({ createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }),
      Appointment.countDocuments({ status: { $in: ["PENDING_PAYMENT", "pending", "awaiting_payment"] } }),
      Appointment.countDocuments({ status: { $in: ["CONFIRMED", "confirmed"] } }),
      Appointment.countDocuments({ status: { $in: ["COMPLETED", "completed"] } }),
      Appointment.countDocuments({ status: { $in: ["CANCELLED", "cancelled"] } }),
      Payment.countDocuments({ status: { $in: ["successful", "PAID"] } }),
      Payment.countDocuments({ status: { $in: ["pending", "PENDING", "initiated", "processing"] } }),
      Payment.countDocuments({ status: { $in: ["failed", "FAILED"] } })
    ]);

    // Revenue calculation — only verified successful payments
    const revenueAgg = await Payment.aggregate([
      { $match: { status: { $in: ["successful", "PAID"] } } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const totalRevenue = revenueAgg[0]?.total || 0;

    // Monthly revenue trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const monthlyRevenue = await Payment.aggregate([
      { $match: { status: { $in: ["successful", "PAID"] }, createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          total: { $sum: "$amount" },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Daily registrations (last 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const dailyRegistrations = await User.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Role distribution
    const roleDistribution = await User.aggregate([
      { $group: { _id: "$role", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Recent activity (last 10 audit logs)
    const recentActivity = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return successResponse(res, {
      overview: {
        totalUsers,
        totalPatients,
        totalDoctors,
        totalHospitals,
        totalPharmacies,
        totalMedicines,
        totalAppointments,
        totalPayments,
        activeUsers,
        recentUsers
      },
      appointments: {
        pending: pendingAppointments,
        confirmed: confirmedAppointments,
        completed: completedAppointments,
        cancelled: cancelledAppointments,
        total: totalAppointments
      },
      payments: {
        successful: successfulPayments,
        pending: pendingPayments,
        failed: failedPayments,
        totalRevenue,
        currency: "BDT"
      },
      charts: {
        monthlyRevenue,
        dailyRegistrations,
        roleDistribution
      },
      recentActivity
    }, "Dashboard stats retrieved");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// USER MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, role, status } = req.query;

    const filter = {};
    if (role) filter.role = role;
    if (status === "active") filter.is_active = true;
    if (status === "inactive") filter.is_active = false;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { phone: { $regex: search, $options: "i" } }
      ];
    }
    Object.assign(filter, buildDateFilter(req.query));

    const [users, total] = await Promise.all([
      User.find(filter).select('name email phone role is_active is_verified createdAt').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter)
    ]);

    return paginatedResponse(res, users, total, page, limit, "Users retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .select('name email phone role is_active is_verified createdAt hospital_id pharmacy_id')
      .populate("hospital_id", "name area address type")
      .populate("pharmacy_id", "name area address phone")
      .lean();
    if (!user) return errorResponse(res, "User not found", 404);

    // Get related stats
    const [appointmentCount, paymentCount] = await Promise.all([
      Appointment.countDocuments({ $or: [{ patientId: user._id }, { patient_id: user._id }] }),
      Payment.countDocuments({ $or: [{ patient_id: user._id }, { patientId: user._id }] })
    ]);

    return successResponse(res, { ...user, appointmentCount, paymentCount }, "User details retrieved");
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const { name, email, phone, role, is_active, is_verified } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return errorResponse(res, "User not found", 404);

    const oldValues = { name: user.name, email: user.email, role: user.role, is_active: user.is_active };

    if (name !== undefined) user.name = name.trim();
    if (email !== undefined) {
      const cleanEmail = email.trim().toLowerCase();
      const dup = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
      if (dup) return errorResponse(res, "Email already in use", 409);
      user.email = cleanEmail;
    }
    if (phone !== undefined) user.phone = phone.trim();
    if (role !== undefined) user.role = role;
    if (is_active !== undefined) user.is_active = is_active;
    if (is_verified !== undefined) user.is_verified = is_verified;

    await user.save();

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_UPDATE_USER",
      resource_type: "User",
      resource_id: user._id,
      old_value: oldValues,
      new_value: { name: user.name, email: user.email, role: user.role, is_active: user.is_active },
      ip_address: req.ip
    });

    // ADMIN_UPDATE_USER inventory record
    await recordAccount({ user, event: "ADMIN_UPDATE_USER", actorRole: req.user.role, detail: "User updated by administrator" });

    return successResponse(res, user, "User updated successfully");
  } catch (err) {
    next(err);
  }
};

exports.toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return errorResponse(res, "User not found", 404);

    user.is_active = !user.is_active;
    await user.save({ validateBeforeSave: false });

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: user.is_active ? "ADMIN_ACTIVATE_USER" : "ADMIN_DEACTIVATE_USER",
      resource_type: "User",
      resource_id: user._id,
      ip_address: req.ip
    });

    // toggleUserStatus inventory record
    await recordStatusChange({ userId: user._id, isActive: user.is_active, actorRole: req.user.role, detail: user.is_active ? "Admin activated user" : "Admin deactivated user" });

    return successResponse(res, { _id: user._id, is_active: user.is_active }, `User ${user.is_active ? "activated" : "deactivated"}`);
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// DOCTOR MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getDoctors = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, specialty, verified, status } = req.query;

    const filter = {};
    if (specialty) filter.specialty = { $regex: specialty, $options: "i" };
    if (verified === "true") filter.verified = true;
    if (verified === "false") filter.verified = false;
    if (status === "active") filter.is_active = true;
    if (status === "inactive") filter.is_active = false;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { specialty: { $regex: search, $options: "i" } },
        { qualifications: { $regex: search, $options: "i" } },
        { workplace: { $regex: search, $options: "i" } }
      ];
    }

    const [doctors, total] = await Promise.all([
      Doctor.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("hospital_id", "name area")
        .lean(),
      Doctor.countDocuments(filter)
    ]);

    return paginatedResponse(res, doctors, total, page, limit, "Doctors retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getDoctorById = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id)
      .populate("hospital_id", "name area address type")
      .populate("user_id", "name email phone")
      .lean();
    if (!doctor) return errorResponse(res, "Doctor not found", 404);

    const appointmentCount = await Appointment.countDocuments({
      $or: [{ doctorId: doctor._id }, { doctor_id: doctor._id }]
    });

    return successResponse(res, { ...doctor, appointmentCount }, "Doctor details retrieved");
  } catch (err) {
    next(err);
  }
};

exports.createDoctor = async (req, res, next) => {
  try {
    const {
      name, specialty, specialties, qualifications, degrees, designation, workplace,
      experience, biography, imageUrl, city, consultation_fee, hospital_id,
      bmdcRegistration, chambers, available_for_telemedicine
    } = req.body;

    if (!name) return errorResponse(res, "Doctor name is required", 422);

    // Generate slug
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") +
      "-" + Math.random().toString(36).substring(2, 6);

    const doctor = await Doctor.create({
      name: name.trim(),
      slug,
      normalized_name: name.trim().toLowerCase(),
      specialty: specialty || "General Practice",
      specialties: specialties || [],
      qualifications: qualifications || "",
      degrees: degrees || [],
      designation: designation || "",
      workplace: workplace || "",
      experience: experience || "",
      biography: biography || "",
      imageUrl: imageUrl || null,
      city: city || "Rajshahi",
      consultation_fee: consultation_fee || null,
      hospital_id: hospital_id || null,
      bmdcRegistration: bmdcRegistration || "",
      chambers: chambers || [],
      available_for_telemedicine: available_for_telemedicine || false,
      verified: true,
      is_active: true,
      source: "AdminPanel"
    });

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_CREATE_DOCTOR",
      resource_type: "Doctor",
      resource_id: doctor._id,
      new_value: { name: doctor.name, specialty: doctor.specialty },
      ip_address: req.ip
    });

    return successResponse(res, doctor, "Doctor created successfully", 201);
  } catch (err) {
    next(err);
  }
};

exports.updateDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return errorResponse(res, "Doctor not found", 404);

    const oldValues = { name: doctor.name, specialty: doctor.specialty, is_active: doctor.is_active };

    const allowedFields = [
      "name", "specialty", "specialties", "qualifications", "degrees", "designation",
      "workplace", "experience", "biography", "imageUrl", "city", "consultation_fee",
      "hospital_id", "bmdcRegistration", "chambers", "available_for_telemedicine",
      "verified", "is_active", "fellowships", "training", "education_training", "medical_focus"
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        doctor[field] = req.body[field];
      }
    }

    await doctor.save();

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_UPDATE_DOCTOR",
      resource_type: "Doctor",
      resource_id: doctor._id,
      old_value: oldValues,
      new_value: { name: doctor.name, specialty: doctor.specialty, is_active: doctor.is_active },
      ip_address: req.ip
    });

    return successResponse(res, doctor, "Doctor updated successfully");
  } catch (err) {
    next(err);
  }
};

exports.toggleDoctorStatus = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return errorResponse(res, "Doctor not found", 404);

    doctor.is_active = !doctor.is_active;
    await doctor.save();

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: doctor.is_active ? "ADMIN_ACTIVATE_DOCTOR" : "ADMIN_DEACTIVATE_DOCTOR",
      resource_type: "Doctor",
      resource_id: doctor._id,
      ip_address: req.ip
    });

    return successResponse(res, { _id: doctor._id, is_active: doctor.is_active }, `Doctor ${doctor.is_active ? "activated" : "deactivated"}`);
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// HOSPITAL MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getHospitals = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, type, verified } = req.query;

    const filter = {};
    if (type) filter.type = type;
    if (verified === "true") filter.is_verified = true;
    if (verified === "false") filter.is_verified = false;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { area: { $regex: search, $options: "i" } },
        { address: { $regex: search, $options: "i" } }
      ];
    }

    const [hospitals, total] = await Promise.all([
      Hospital.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Hospital.countDocuments(filter)
    ]);

    return paginatedResponse(res, hospitals, total, page, limit, "Hospitals retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getHospitalById = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id)
      .populate("admin_user_id", "name email phone")
      .populate("verified_by", "name email")
      .lean();
    if (!hospital) return errorResponse(res, "Hospital not found", 404);

    const [doctorCount, appointmentCount] = await Promise.all([
      Doctor.countDocuments({ hospital_id: hospital._id }),
      Appointment.countDocuments({ facility_id: hospital._id })
    ]);

    return successResponse(res, { ...hospital, doctorCount, appointmentCount }, "Hospital details retrieved");
  } catch (err) {
    next(err);
  }
};

exports.createHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.create({
      ...req.body,
      is_verified: true,
      verification_level: "admin_verified",
      verified_by: req.user.id,
      verified_at: new Date()
    });

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_CREATE_HOSPITAL",
      resource_type: "Hospital",
      resource_id: hospital._id,
      new_value: { name: hospital.name, type: hospital.type },
      ip_address: req.ip
    });

    return successResponse(res, hospital, "Hospital created successfully", 201);
  } catch (err) {
    next(err);
  }
};

exports.updateHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) return errorResponse(res, "Hospital not found", 404);

    const oldValues = { name: hospital.name, is_active: hospital.is_active };

    const allowedFields = [
      "name", "short_name", "type", "city", "district", "division", "area", "address",
      "latitude", "longitude", "phone", "emergency_phone", "email", "website",
      "is_verified", "verification_level", "has_icu", "has_ccu", "has_nicu", "has_picu",
      "has_emergency", "has_blood_bank", "has_pharmacy", "has_diagnostic", "has_ambulance",
      "has_dialysis", "bed_count_approx", "services", "description", "is_active"
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        hospital[field] = req.body[field];
      }
    }

    await hospital.save();

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_UPDATE_HOSPITAL",
      resource_type: "Hospital",
      resource_id: hospital._id,
      old_value: oldValues,
      ip_address: req.ip
    });

    return successResponse(res, hospital, "Hospital updated successfully");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// PHARMACY MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getPharmacies = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, verified, status } = req.query;

    const filter = {};
    if (verified === "true") filter.is_verified = true;
    if (verified === "false") filter.is_verified = false;
    if (status === "active") filter.is_active = true;
    if (status === "inactive") filter.is_active = false;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { area: { $regex: search, $options: "i" } },
        { address: { $regex: search, $options: "i" } }
      ];
    }

    const [pharmacies, total] = await Promise.all([
      Pharmacy.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("owner_id", "name email phone")
        .lean(),
      Pharmacy.countDocuments(filter)
    ]);

    return paginatedResponse(res, pharmacies, total, page, limit, "Pharmacies retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getPharmacyById = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id)
      .populate("owner_id", "name email phone")
      .lean();
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404);

    const [inventoryCount, orderCount] = await Promise.all([
      PharmacyInventory.countDocuments({ pharmacy_id: pharmacy._id }),
      PharmacyOrder.countDocuments({ pharmacy_id: pharmacy._id })
    ]);

    return successResponse(res, { ...pharmacy, inventoryCount, orderCount }, "Pharmacy details retrieved");
  } catch (err) {
    next(err);
  }
};

exports.createPharmacy = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.create({
      ...req.body,
      is_verified: true,
      is_active: true
    });

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_CREATE_PHARMACY",
      resource_type: "Pharmacy",
      resource_id: pharmacy._id,
      ip_address: req.ip
    });

    return successResponse(res, pharmacy, "Pharmacy created successfully", 201);
  } catch (err) {
    next(err);
  }
};

exports.updatePharmacy = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id);
    if (!pharmacy) return errorResponse(res, "Pharmacy not found", 404);

    const allowedFields = [
      "name", "license_number", "phone", "email", "address", "area", "city",
      "latitude", "longitude", "is_verified", "is_active", "is_24_7",
      "delivery_available", "delivery_eta_mins", "delivery_fee", "free_delivery_above",
      "opening_hours", "accepted_payment_methods"
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        pharmacy[field] = req.body[field];
      }
    }

    await pharmacy.save();

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_UPDATE_PHARMACY",
      resource_type: "Pharmacy",
      resource_id: pharmacy._id,
      ip_address: req.ip
    });

    return successResponse(res, pharmacy, "Pharmacy updated successfully");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// MEDICINE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getMedicines = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, category, dosage_form } = req.query;

    const filter = {};
    if (category) filter.category = category;
    if (dosage_form) filter.dosage_form = dosage_form;
    if (search) {
      filter.$or = [
        { brand_name: { $regex: search, $options: "i" } },
        { generic_name: { $regex: search, $options: "i" } },
        { manufacturer: { $regex: search, $options: "i" } }
      ];
    }

    const [medicines, total] = await Promise.all([
      Medicine.find(filter).sort({ brand_name: 1 }).skip(skip).limit(limit).lean(),
      Medicine.countDocuments(filter)
    ]);

    return paginatedResponse(res, medicines, total, page, limit, "Medicines retrieved");
  } catch (err) {
    next(err);
  }
};

exports.createMedicine = async (req, res, next) => {
  try {
    const medicine = await Medicine.create(req.body);

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_CREATE_MEDICINE",
      resource_type: "Medicine",
      resource_id: medicine._id,
      ip_address: req.ip
    });

    return successResponse(res, medicine, "Medicine created successfully", 201);
  } catch (err) {
    next(err);
  }
};

exports.updateMedicine = async (req, res, next) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return errorResponse(res, "Medicine not found", 404);

    const allowedFields = [
      "brand_name", "generic_name", "category", "manufacturer", "dosage_form",
      "strength", "unit", "unit_price", "requires_prescription", "is_otc",
      "description", "indications", "dosage_guidelines", "side_effects",
      "precautions", "image_url", "is_active"
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        medicine[field] = req.body[field];
      }
    }

    await medicine.save();

    await AuditLog.create({
      actor_id: req.user.id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_UPDATE_MEDICINE",
      resource_type: "Medicine",
      resource_id: medicine._id,
      ip_address: req.ip
    });

    return successResponse(res, medicine, "Medicine updated successfully");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// APPOINTMENT MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getAppointments = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, status, paymentStatus } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    Object.assign(filter, buildDateFilter(req.query, "appointmentDate"));
    if (search) {
      filter.$or = [
        { patientName: { $regex: search, $options: "i" } },
        { patientEmail: { $regex: search, $options: "i" } },
        { patientPhone: { $regex: search, $options: "i" } },
        { appointmentId: { $regex: search, $options: "i" } },
        { serialNumber: { $regex: search, $options: "i" } }
      ];
    }

    const [appointments, total] = await Promise.all([
      Appointment.find(filter)
        .sort({ appointmentDate: -1 })
        .skip(skip)
        .limit(limit)
        .populate("doctorId", "name specialty imageUrl")
        .populate("patientId", "name email phone")
        .lean(),
      Appointment.countDocuments(filter)
    ]);

    return paginatedResponse(res, appointments, total, page, limit, "Appointments retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getAppointmentById = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate("doctorId", "name specialty imageUrl qualifications chambers")
      .populate("patientId", "name email phone gender blood_group address")
      .populate("paymentId")
      .lean();
    if (!appointment) return errorResponse(res, "Appointment not found", 404);
    return successResponse(res, appointment, "Appointment details retrieved");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// PAYMENT MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

exports.getPayments = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, status, service_type, gateway } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (service_type) filter.service_type = service_type;
    if (gateway) filter.gateway = gateway;
    Object.assign(filter, buildDateFilter(req.query));
    if (search) {
      filter.$or = [
        { payment_number: { $regex: search, $options: "i" } },
        { transaction_id: { $regex: search, $options: "i" } },
        { customer_name: { $regex: search, $options: "i" } },
        { customer_email: { $regex: search, $options: "i" } }
      ];
    }

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .select('-session_key -validation_id -gateway_response -raw_gateway_reference')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("patient_id", "name email phone")
        .populate("appointment_id", "appointmentId serialNumber status")
        .lean(),
      Payment.countDocuments(filter)
    ]);

    return paginatedResponse(res, payments, total, page, limit, "Payments retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getPaymentById = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .select('-session_key -validation_id -gateway_response -raw_gateway_reference')
      .populate("patient_id", "name email phone")
      .populate("appointment_id")
      .populate("hospital_id", "name")
      .populate("pharmacy_id", "name")
      .lean();
    if (!payment) return errorResponse(res, "Payment not found", 404);
    return successResponse(res, payment, "Payment details retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getPaymentStats = async (req, res, next) => {
  try {
    const dateFilter = buildDateFilter(req.query);

    const [statusAgg, serviceAgg, gatewayAgg] = await Promise.all([
      Payment.aggregate([
        { $match: dateFilter },
        { $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: "$amount" } } }
      ]),
      Payment.aggregate([
        { $match: { ...dateFilter, status: { $in: ["successful", "PAID"] } } },
        { $group: { _id: "$service_type", count: { $sum: 1 }, total: { $sum: "$amount" } } }
      ]),
      Payment.aggregate([
        { $match: { ...dateFilter, status: { $in: ["successful", "PAID"] } } },
        { $group: { _id: "$gateway", count: { $sum: 1 }, total: { $sum: "$amount" } } }
      ])
    ]);

    return successResponse(res, {
      byStatus: statusAgg,
      byService: serviceAgg,
      byGateway: gatewayAgg
    }, "Payment statistics retrieved");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// AUDIT LOGS
// ═══════════════════════════════════════════════════════════════════════════

exports.getAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { search, action, actor_role } = req.query;

    const filter = {};
    if (action) filter.action = { $regex: action, $options: "i" };
    if (actor_role) filter.actor_role = actor_role;
    Object.assign(filter, buildDateFilter(req.query));
    if (search) {
      filter.$or = [
        { actor_name: { $regex: search, $options: "i" } },
        { action: { $regex: search, $options: "i" } },
        { detail: { $regex: search, $options: "i" } }
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(filter)
    ]);

    return paginatedResponse(res, logs, total, page, limit, "Audit logs retrieved");
  } catch (err) {
    next(err);
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// NOTIFICATIONS & OTP LOGS
// ═══════════════════════════════════════════════════════════════════════════

exports.getNotifications = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const filter = {};
    Object.assign(filter, buildDateFilter(req.query));

    const [notifications, total] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter)
    ]);

    return paginatedResponse(res, notifications, total, page, limit, "Notifications retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getOtpLogs = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const filter = {};
    Object.assign(filter, buildDateFilter(req.query));

    // Never return OTP hash values
    const [logs, total] = await Promise.all([
      OtpVerification.find(filter, { otp_hash: 0 }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      OtpVerification.countDocuments(filter)
    ]);

    return paginatedResponse(res, logs, total, page, limit, "OTP logs retrieved");
  } catch (err) {
    next(err);
  }
};
