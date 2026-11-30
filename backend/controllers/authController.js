const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const Hospital = require("../models/Hospital");
const Pharmacy = require("../models/Pharmacy");
const Doctor = require("../models/Doctor");
const AuditLog = require("../models/AuditLog");
const OtpVerification = require("../models/OtpVerification");
const { sendOtpEmail, sendPasswordResetEmail } = require("../services/emailService");
const { successResponse, errorResponse } = require("../utils/responseHelper");
const { recordAccount, recordPasswordChange } = require("../services/accountInventoryService");
const { setAuthCookie, clearAuthCookie } = require("../utils/cookieHelper");
const sessionService = require("../services/sessionService");
const Session = require("../models/Session");

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      _id: user._id,
      role: user.role,
      name: user.name,
      email: user.email,
      hospital_id: user.hospital_id,
      pharmacy_id: user.pharmacy_id
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
};

// POST /api/auth/register
const VERIFIED_DEMO_ACCOUNTS = [
  {
    _id: "6ab035b9f599532db8aa4757",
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
    _id: "6ab035b9f599532db8aa475f",
    name: "Dr. Farhana Ahmed (RMCH Admin)",
    email: "hospital.admin@niramoy.health",
    phone: "+8801711000002",
    password: "Hospital@123456",
    role: "hospital_admin",
    is_active: true,
    is_verified: true,
    is_email_verified: true
  },
  {
    _id: "6ab035b9f599532db8aa4765",
    name: "Mahbubur Rahman (Pharmacy Owner)",
    email: "pharmacy.owner@niramoy.health",
    phone: "+8801711000003",
    password: "Pharmacy@123456",
    role: "pharmacy_owner",
    is_active: true,
    is_verified: true,
    is_email_verified: true
  },
  {
    _id: "6ab035baf599532db8aa476c",
    name: "Prof. Dr. Md. Jahangir Kabir",
    email: "doctor@niramoy.health",
    phone: "+8801711000004",
    password: "Doctor@123456",
    role: "doctor",
    is_active: true,
    is_verified: true,
    is_email_verified: true
  },
  {
    _id: "6ab035baf599532db8aa476f",
    name: "Tahmidur Rahman (Patient)",
    email: "patient@niramoy.health",
    phone: "+8801711000005",
    password: "Patient@123456",
    role: "patient",
    gender: "male",
    blood_group: "B+",
    address: "Kazihata, Rajshahi",
    patient_id: "NIR-RAJ-2026-84729",
    is_active: true,
    is_verified: true,
    is_email_verified: true
  },
  {
    _id: "6ad282f74f79d425c7559586",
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

// POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    const {
      name, email, phone, password, role,
      date_of_birth, gender, address, blood_group,
      // Hospital Authority fields
      hospital_id, hospital_name, hospital_type, hospital_address, hospital_department,
      // Pharmacy Owner fields
      pharmacy_id, pharmacy_name, pharmacy_address, pharmacy_area, pharmacy_license,
      // Doctor fields
      specialization, qualifications, bmdc_number
    } = req.body;

    if (!name || !email || !password) {
      return errorResponse(res, "Name, email and password are required", 422);
    }

    // Privileged healthcare/provider accounts require identity and organization
    // verification. Never let a public registration claim an existing tenant.
    const requestedRole = role || "patient";
    if (requestedRole !== "patient") {
      return errorResponse(
        res,
        "Professional accounts require administrator verification. Please contact Niramoy support.",
        403,
        "ROLE_REQUIRES_APPROVAL"
      );
    }
    const assignedRole = "patient";

    const existing = await User.findOne({ email });
    if (existing) return errorResponse(res, "Email already registered", 409, "DUPLICATE_EMAIL");

    const userData = { name, email, phone, password, role: assignedRole };

    // Patient profile fields
    if (date_of_birth) userData.date_of_birth = new Date(date_of_birth);
    if (gender) userData.gender = gender;
    if (address) userData.address = address;
    if (blood_group) userData.blood_group = blood_group;

    // Hospital Authority according to each hospital
    if (assignedRole === "hospital_admin") {
      let matchedHospital = null;
      if (hospital_id) {
        matchedHospital = await Hospital.findById(hospital_id);
      }
      if (!matchedHospital && hospital_name) {
        matchedHospital = await Hospital.findOne({ name: new RegExp(`^${hospital_name.trim()}$`, "i") });
        if (!matchedHospital) {
          // Create new hospital entry for Rajshahi
          matchedHospital = await Hospital.create({
            name: hospital_name.trim(),
            type: hospital_type || "private",
            city: "Rajshahi",
            district: "Rajshahi",
            division: "Rajshahi",
            address: hospital_address || "Rajshahi",
            phone: phone || null,
            email: email,
            is_verified: true,
            verification_level: "hospital_verified"
          });
        }
      }

      if (matchedHospital) {
        userData.hospital_id = matchedHospital._id;
      }
    }

    // Pharmacy Owner
    if (assignedRole === "pharmacy_owner") {
      let matchedPharmacy = null;
      if (pharmacy_id) {
        matchedPharmacy = await Pharmacy.findById(pharmacy_id);
      }
      if (!matchedPharmacy && pharmacy_name) {
        matchedPharmacy = await Pharmacy.findOne({ name: new RegExp(`^${pharmacy_name.trim()}$`, "i") });
        if (!matchedPharmacy) {
          matchedPharmacy = await Pharmacy.create({
            name: pharmacy_name.trim(),
            phone: phone || "01700000000",
            email: email,
            address: pharmacy_address || "Rajshahi",
            area: pharmacy_area || "Laxmipur",
            city: "Rajshahi",
            license_number: pharmacy_license || `TRADE-RAJ-${Math.floor(10000 + Math.random() * 90000)}`,
            is_verified: true,
            is_active: true
          });
        }
      }

      if (matchedPharmacy) {
        userData.pharmacy_id = matchedPharmacy._id;
      }
    }

    const user = await User.create(userData);

    // If pharmacy owner was created, update pharmacy owner_id reference
    if (assignedRole === "pharmacy_owner" && userData.pharmacy_id) {
      await Pharmacy.findByIdAndUpdate(userData.pharmacy_id, { owner_id: user._id });
    }

    const sessionData = await sessionService.createSession({
      userId: user._id,
      role: user.role,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
      isAdmin: false
    });
    const token = sessionData.accessToken;

    // Populate organization details before returning
    const populatedUser = await User.findById(user._id)
      .populate("hospital_id", "name short_name area address type")
      .populate("pharmacy_id", "name area address phone");

    await AuditLog.create({
      actor_id: user._id,
      actor_name: name,
      actor_role: assignedRole,
      action: "USER_REGISTERED",
      detail: `New ${assignedRole} account created.${userData.hospital_id ? ` Linked to hospital: ${userData.hospital_id}` : ""}${userData.pharmacy_id ? ` Linked to pharmacy: ${userData.pharmacy_id}` : ""}`
    });

    await recordAccount({
      user,
      event: "USER_REGISTERED",
      actorRole: assignedRole,
      detail: `Standard registration completed (${assignedRole})`
    });

    setAuthCookie(res, token);
    return successResponse(res, {
      user: populatedUser,
      token,
      refreshToken: sessionData.refreshToken,
      sessionId: sessionData.sessionId
    }, "Registration successful", 201);
  } catch (err) {
    next(err);
  }
};

const { normalizePhoneNumber, sendOtpSms } = require("../services/smsService");
const { sendOtpWhatsApp, sendFollowupHealthTipWhatsApp, getWhatsAppDirectLink } = require("../services/whatsappService");

// Helper: SHA-256 hash of OTP
const hashOtp = (otp) => crypto.createHash("sha256").update(String(otp).trim()).digest("hex");

// Helper: Build all possible phone format variants in DB (01..., +8801..., 8801..., raw)
function buildPhoneCandidates(rawPhone) {
  const raw = String(rawPhone || "").trim();
  const norm = normalizePhoneNumber(raw);
  const candidates = new Set();
  const rawDigits = raw.replace(/[\s\-\(\)\+]/g, "");
  if (norm.isValid) {
    candidates.add(norm.local);
    candidates.add(`+${norm.international}`);
    candidates.add(norm.international);
  }
  if (rawDigits) candidates.add(rawDigits);
  if (raw) candidates.add(raw);
  return {
    norm,
    normalizedPhone: norm.isValid ? norm.local : null,
    candidates: Array.from(candidates)
  };
}

/**
 * POST /api/auth/send-otp (and alias /patient/request-otp, /patient/resend-otp)
 * Multi-role OTP generation across WhatsApp, Email, and SMS:
 * 1. Validates phone number (Bangladeshi 01XXXXXXXXX) or email (or identifier)
 * 2. Matches existing user across ANY role (patient, doctor, pharmacy_owner, hospital_admin, ambulance_op, super_admin)
 * 3. Enforces 60-second cooldown & invalidates previous active OTPs
 * 4. Stores SHA-256 hash with 5-minute TTL
 * 5. Dispatches WhatsApp / Email / SMS with honest delivery checks & automatic fallback
 */
exports.sendOtp = async (req, res, next) => {
  try {
    const { identifier, channel } = req.body;
    let { phone, email } = req.body;
    const purpose = "PATIENT_AUTH";

    if (identifier && !phone && !email) {
      const trimmedId = String(identifier).trim();
      if (trimmedId.includes("@")) {
        email = trimmedId;
      } else {
        phone = trimmedId;
      }
    }

    if (!phone && !email) {
      return errorResponse(res, "Mobile phone number or email is required to receive verification code", 422);
    }

    const isDev = process.env.NODE_ENV !== "production";
    let normalizedPhone = null;
    let phoneCandidates = [];
    let cleanEmail = null;

    if (phone) {
      const built = buildPhoneCandidates(phone);
      if (built.normalizedPhone) {
        normalizedPhone = built.normalizedPhone;
        phoneCandidates = built.candidates;
      } else if (!email || channel !== "email") {
        return errorResponse(res, "Please provide a valid 11-digit Bangladeshi mobile number (e.g., 017XXXXXXXX)", 422, "INVALID_PHONE");
      }
    }

    if (email) {
      cleanEmail = String(email).trim().toLowerCase();
    }

    // Lookup existing account across ALL roles so staff/doctors/pharmacy owners can verify via Email OR WhatsApp
    const userSearch = [];
    if (cleanEmail) userSearch.push({ email: cleanEmail });
    if (phoneCandidates.length > 0) userSearch.push({ phone: { $in: phoneCandidates } });
    const existingUsers = userSearch.length > 0 ? await User.find({ $or: userSearch }) : [];
    const existingUser = existingUsers[0] || null;

    if (existingUser && !existingUser.is_active) {
      return errorResponse(res, "This account has been deactivated", 403, "ACCOUNT_DISABLED");
    }

    // Cross-populate alternate contact from existing account to support channel switching & fallback
    if (existingUser) {
      if (!cleanEmail && existingUser.email) {
        cleanEmail = String(existingUser.email).trim().toLowerCase();
      }
      if (!normalizedPhone && existingUser.phone) {
        const userPhone = buildPhoneCandidates(existingUser.phone);
        if (userPhone.normalizedPhone) {
          normalizedPhone = userPhone.normalizedPhone;
          phoneCandidates = userPhone.candidates;
        }
      }
    }

    const normalizedChannel = channel === "phone" ? "whatsapp" : channel;
    const useEmail = normalizedChannel === "email" || (!normalizedPhone && Boolean(cleanEmail));

    if (useEmail && !cleanEmail) {
      return errorResponse(res, "A valid email address is required for email verification.", 422, "EMAIL_REQUIRED");
    }
    if (!useEmail && !normalizedPhone) {
      return errorResponse(res, "Please provide a valid 11-digit Bangladeshi mobile number (e.g., 017XXXXXXXX)", 422, "INVALID_PHONE");
    }

    const targetChannel = useEmail ? "email" : (normalizedChannel === "sms" ? "sms" : "whatsapp");

    // Rate-limiting check: enforce 60s cooldown on the requested channel (allows seamless WhatsApp <-> Email fallback/switching)
    const otpLookupOr = [];
    if (cleanEmail) otpLookupOr.push({ email: cleanEmail });
    if (normalizedPhone) otpLookupOr.push({ phone: normalizedPhone });
    const baseRateTarget = useEmail && cleanEmail ? { email: cleanEmail } : { phone: normalizedPhone };
    const rateFilter = {
      ...baseRateTarget,
      purpose,
      $or: [
        { "metadata.channel": targetChannel },
        { "metadata.channel": { $exists: false } }
      ]
    };
    const latestOtp = await OtpVerification.findOne(rateFilter).sort({ createdAt: -1 });

    if (latestOtp && latestOtp.last_resend_at) {
      const elapsedMs = Date.now() - new Date(latestOtp.last_resend_at).getTime();
      if (elapsedMs < 60000) {
        const remainingSecs = Math.ceil((60000 - elapsedMs) / 1000);
        return errorResponse(
          res,
          `Please wait ${remainingSecs} seconds before requesting a new verification code.`,
          429,
          "RATE_LIMITED"
        );
      }
    }

    // Invalidate any existing unused OTPs for this phone/email to prevent replay
    const invalidateFilter = otpLookupOr.length > 1
      ? { $or: otpLookupOr, purpose, verified: false }
      : { ...baseRateTarget, purpose, verified: false };
    await OtpVerification.updateMany(invalidateFilter, { $set: { verified: true } });

    // Generate secure 6-digit cryptographic OTP (100000 - 999999)
    const otp = crypto.randomInt(100000, 999999).toString();
    const otp_hash = hashOtp(otp);
    const expires_at = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes TTL

    const otpRecord = await OtpVerification.create({
      phone: normalizedPhone || undefined,
      email: cleanEmail || undefined,
      otp_hash,
      purpose,
      expires_at,
      attempt_count: 0,
      resend_count: latestOtp ? (latestOtp.resend_count || 0) + 1 : 0,
      last_resend_at: new Date(),
      verified: false,
      metadata: { channel: targetChannel }
    });

    let effectiveChannel = targetChannel;
    let dispatchResult = null;
    let fallbackUsed = false;

    const tryWhatsApp = async () => sendOtpWhatsApp({ phone: normalizedPhone, otp, expiryMinutes: 5 });
    const tryEmail = async () => sendOtpEmail({
      email: cleanEmail,
      otp,
      purpose: "Niramoy Healthcare Authentication"
    });

    if (effectiveChannel === "email") {
      dispatchResult = await tryEmail();
      if (!dispatchResult?.success && normalizedPhone) {
        const waFallback = await tryWhatsApp();
        if (waFallback?.success) {
          dispatchResult = waFallback;
          effectiveChannel = "whatsapp";
          fallbackUsed = true;
        }
      }
    } else if (effectiveChannel === "sms") {
      dispatchResult = await sendOtpSms({ phone: normalizedPhone, otp, expiryMinutes: 5 });
      if (!dispatchResult?.success && !isDev) {
        const waFallback = await tryWhatsApp();
        if (waFallback?.success) {
          dispatchResult = waFallback;
          effectiveChannel = "whatsapp";
          fallbackUsed = true;
        } else if (cleanEmail) {
          const emailFallback = await tryEmail();
          if (emailFallback?.success) {
            dispatchResult = emailFallback;
            effectiveChannel = "email";
            fallbackUsed = true;
          }
        }
      }
    } else {
      // Primary WhatsApp dispatch
      dispatchResult = await tryWhatsApp();
      if (!dispatchResult?.success && cleanEmail) {
        const emailFallback = await tryEmail();
        if (emailFallback?.success) {
          dispatchResult = emailFallback;
          effectiveChannel = "email";
          fallbackUsed = true;
        }
      }

      // Backup SMS dispatch if valid SMS API key configured
      if (dispatchResult?.success && process.env.MIM_SMS_API_KEY && process.env.MIM_SMS_API_KEY !== "your_mim_sms_api_key_here") {
        sendOtpSms({ phone: normalizedPhone, otp, expiryMinutes: 5 }).catch(err => {
          console.warn("[SMS Fallback Log] SMS error:", err.message);
        });
      }
    }

    if (!dispatchResult?.success && !isDev) {
      await OtpVerification.deleteOne({ _id: otpRecord._id }).catch(() => {});
      return errorResponse(
        res,
        effectiveChannel === "email"
          ? "Email OTP delivery failed and no backup WhatsApp gateway succeeded. Please try WhatsApp OTP or contact support."
          : "WhatsApp OTP gateway is currently unavailable. Please try Email OTP or try again shortly.",
        503,
        "GATEWAY_UNAVAILABLE"
      );
    }

    const finalIsEmail = effectiveChannel === "email";
    const maskedDest = finalIsEmail
      ? cleanEmail.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + "***" + c)
      : `${normalizedPhone.slice(0, 3)}****${normalizedPhone.slice(-3)}`;

    return successResponse(res, {
      destination: finalIsEmail ? cleanEmail : normalizedPhone,
      channel: effectiveChannel,
      gateway: dispatchResult?.gateway || (finalIsEmail ? "SMTP" : "ULTRAMSG"),
      fallbackUsed,
      accountRole: existingUser?.role || null,
      expires_in_seconds: 300,
      resend_available_in_seconds: 60,
      message: effectiveChannel === "whatsapp"
        ? `Verification code dispatched to your WhatsApp (+88${normalizedPhone})`
        : effectiveChannel === "email"
          ? `Verification code sent to your email (${maskedDest})`
          : `Verification code sent via SMS to ${maskedDest}`
    }, "Verification code dispatched successfully");
  } catch (err) {
    next(err);
  }
};

exports.requestPatientOtp = exports.sendOtp;
exports.resendPatientOtp = exports.sendOtp;

/**
 * POST /api/auth/verify-otp (and alias /patient/verify-otp)
 * Phone-first OTP verification:
 * 1. Checks 6-digit format
 * 2. Checks active record, expiry, max 5 attempts
 * 3. Compares SHA-256 hash server-side
 * 4. Marks OTP used
 * 5. Finds or creates minimal Patient account (phone, role, ID, timestamps)
 * 6. Returns JWT and authenticated user (without password)
 */
exports.verifyOtp = async (req, res, next) => {
  try {
    const { identifier, otp, channel } = req.body;
    let { phone, email } = req.body;

    if (identifier && !phone && !email) {
      const trimmedId = String(identifier).trim();
      if (trimmedId.includes("@")) {
        email = trimmedId;
      } else {
        phone = trimmedId;
      }
    }

    if (!otp) {
      return errorResponse(res, "Verification code is required", 422);
    }

    const cleanOtp = String(otp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return errorResponse(res, "Verification code must be exactly 6 digits", 422, "INVALID_FORMAT");
    }

    let normalizedPhone = null;
    let phoneCandidates = [];
    const cleanEmail = email ? String(email).trim().toLowerCase() : null;

    if (phone) {
      const built = buildPhoneCandidates(phone);
      if (built.normalizedPhone) {
        normalizedPhone = built.normalizedPhone;
        phoneCandidates = built.candidates;
      } else if (!cleanEmail || channel !== "email") {
        return errorResponse(res, "Invalid mobile phone number", 422, "INVALID_PHONE");
      }
    }

    const useEmail = channel === "email" || (!normalizedPhone && Boolean(cleanEmail));

    // Also inspect existing account across all roles so channel switching/fallback resolves cleanly
    const identityQueries = [];
    if (cleanEmail) identityQueries.push({ email: cleanEmail });
    if (phoneCandidates.length > 0) identityQueries.push({ phone: { $in: phoneCandidates } });

    if (identityQueries.length === 0) {
      return errorResponse(res, "Mobile phone number or email is required", 422);
    }

    const matchedUsers = await User.find({ $or: identityQueries });
    const existingAccount = matchedUsers[0] || null;
    const effectivePhone = normalizedPhone || (existingAccount?.phone ? buildPhoneCandidates(existingAccount.phone).normalizedPhone : null);
    const effectiveEmail = cleanEmail || existingAccount?.email?.toLowerCase() || null;

    const otpSearchOr = [];
    if (cleanEmail) otpSearchOr.push({ email: cleanEmail });
    if (normalizedPhone) otpSearchOr.push({ phone: normalizedPhone });
    if (effectiveEmail && effectiveEmail !== cleanEmail) otpSearchOr.push({ email: effectiveEmail });
    if (effectivePhone && effectivePhone !== normalizedPhone) otpSearchOr.push({ phone: effectivePhone });

    const searchFilter = otpSearchOr.length === 1
      ? { ...otpSearchOr[0], purpose: "PATIENT_AUTH", verified: false }
      : { $or: otpSearchOr, purpose: "PATIENT_AUTH", verified: false };

    // Lookup latest active OTP record
    const record = await OtpVerification.findOne(searchFilter).sort({ createdAt: -1 });

    if (!record) {
      return errorResponse(res, "No active verification code found. Please request a new code.", 400, "NO_ACTIVE_OTP");
    }

    // Check expiration (5 minutes TTL)
    if (new Date() > new Date(record.expires_at)) {
      return errorResponse(res, "Verification code has expired. Please request a new code.", 400, "EXPIRED_OTP");
    }

    // Check attempt count (max 5 attempts)
    if (record.attempt_count >= 5) {
      return errorResponse(res, "Maximum verification attempts exceeded. Please request a fresh code.", 429, "MAX_ATTEMPTS_EXCEEDED");
    }

    // Validate hash server-side
    const inputHash = hashOtp(cleanOtp);
    const isMatch = inputHash === record.otp_hash;

    if (!isMatch) {
      const updated = await OtpVerification.findOneAndUpdate(
        { _id: record._id, verified: false, attempt_count: { $lt: 5 } },
        { $inc: { attempt_count: 1 } },
        { new: true }
      );
      const remaining = Math.max(0, 5 - (updated?.attempt_count || 5));
      return errorResponse(
        res,
        `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
        400,
        "INVALID_OTP"
      );
    }

    // Atomically consume the OTP so parallel requests cannot reuse it.
    const consumed = await OtpVerification.findOneAndUpdate(
      { _id: record._id, verified: false, expires_at: { $gt: new Date() }, attempt_count: { $lt: 5 } },
      { $set: { verified: true } },
      { new: true }
    );
    if (!consumed) {
      return errorResponse(res, "Verification code has already been used or expired.", 409, "OTP_ALREADY_USED");
    }

    // Find existing user across ALL roles (supporting 01..., +8801..., 8801..., or email) or create patient
    const lookupQueries = [];
    if (useEmail) {
      if (cleanEmail) lookupQueries.push({ email: cleanEmail });
      if (phoneCandidates.length > 0) lookupQueries.push({ phone: { $in: phoneCandidates } });
    } else {
      if (phoneCandidates.length > 0) lookupQueries.push({ phone: { $in: phoneCandidates } });
      if (cleanEmail) lookupQueries.push({ email: cleanEmail });
    }
    let user = lookupQueries.length > 0 ? await User.findOne({ $or: lookupQueries }) : null;
    let isNewUser = false;

    if (!user) {
      // Verified patient creation: phone, email, password, role: 'patient'
      const newUserData = {
        name: req.body.name ? req.body.name.trim() : "Patient",
        phone: normalizedPhone || undefined,
        email: cleanEmail || undefined,
        role: "patient",
        is_verified: true,
        is_email_verified: Boolean(useEmail && cleanEmail),
        is_active: true
      };
      if (req.body.password) {
        newUserData.password = req.body.password;
      }
      user = await User.create(newUserData);
      isNewUser = true;
    } else {
      if (!user.is_active) {
        return errorResponse(res, "This account has been deactivated", 403, "ACCOUNT_DISABLED");
      }
      user.is_verified = true;
      if (useEmail) user.is_email_verified = true;
      user.last_login = new Date();
      if (req.body.name && (user.name === "Patient" || !user.name)) {
        user.name = req.body.name.trim();
      }
      if (req.body.password && !user.password) {
        user.password = req.body.password;
      }
      await user.save();
    if (['doctor', 'specialist_doctor'].includes(user.role)) {
      try {
        const Doctor = require('../models/Doctor');
        await Doctor.findOneAndUpdate(
          { $or: [{ user_id: user._id }, { email: user.email }] },
          { 
            $set: { 
              name: user.name, 
              imageUrl: user.avatar || user.profile_picture,
              ...(user.phone ? { 'chambers.0.appointment': user.phone } : {})
            } 
          }
        );
      } catch (err) {
        console.warn('Doctor sync in updateProfile:', err.message);
      }
    }
    }

    const sessionData = await sessionService.createSession({
      userId: user._id,
      role: user.role,
      ipAddress: req.ip,
      userAgent: req.get("user-agent"),
      isAdmin: false
    });
    const token = sessionData.accessToken;

    const auditEvent = isNewUser
      ? "PATIENT_SIGNUP_PHONE_OTP"
      : user.role === "patient"
        ? "PATIENT_LOGIN_PHONE_OTP"
        : `${String(user.role).toUpperCase()}_LOGIN_${useEmail ? "EMAIL" : "WHATSAPP"}_OTP`;

    await AuditLog.create({
      actor_id: user._id,
      actor_name: user.name || "User",
      actor_role: user.role,
      action: auditEvent,
      detail: `${user.role} authenticated via ${useEmail ? "Email" : "WhatsApp/Phone"} OTP (${user.phone || user.email})`
    });

    await recordAccount({
      user,
      event: auditEvent,
      actorRole: user.role,
      detail: isNewUser ? "Patient account created via Phone OTP" : `${user.role} authenticated via ${useEmail ? "Email" : "WhatsApp/Phone"} OTP`
    });

    setAuthCookie(res, token);
    const populatedUser = await User.findById(user._id);

    // Dispatch 1 non-blocking follow-up health tips message via WhatsApp after phone OTP verification
    const followupPhone = normalizedPhone || effectivePhone;
    const shouldSendFollowup =
      !useEmail &&
      followupPhone &&
      req.body.sendFollowupTip !== false &&
      (process.env.NODE_ENV !== "test" || req.body.sendFollowupTip === true);

    if (shouldSendFollowup) {
      const delayMs = process.env.NODE_ENV === "test" ? 10 : 4000;
      const timer = setTimeout(() => {
        sendFollowupHealthTipWhatsApp({
          phone: followupPhone,
          name: populatedUser?.name || user.name || "User"
        }).catch((err) => {
          console.warn("[WhatsApp Follow-up Tip Warning]:", err.message);
        });
      }, delayMs);
      if (typeof timer.unref === "function") timer.unref();
    }

    return successResponse(res, {
      user: populatedUser,
      token,
      refreshToken: sessionData.refreshToken,
      sessionId: sessionData.sessionId,
      isNewUser,
      followupHealthTipScheduled: Boolean(shouldSendFollowup),
      profileCompletion: populatedUser.calculateProfileCompletion ? populatedUser.calculateProfileCompletion() : null
    }, isNewUser ? "Patient account created successfully" : "Logged in successfully", isNewUser ? 201 : 200);
  } catch (err) {
    next(err);
  }
};

exports.verifyPatientOtp = exports.verifyOtp;
exports.verifyPatientCheckout = exports.verifyOtp;

/**
 * GET /api/auth/profile
 * Returns authenticated user profile with completion percentage and missing fields
 */
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
      .populate("hospital_id", "name short_name area address type")
      .populate("pharmacy_id", "name area address phone");

    if (!user) return errorResponse(res, "User not found", 404);

    const completion = user.calculateProfileCompletion ? user.calculateProfileCompletion() : null;

    return successResponse(res, {
      user,
      profileCompletion: completion
    }, "Profile retrieved successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/auth/profile
 * Updates patient profile fields without blocking basic healthcare browsing
 */
exports.updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return errorResponse(res, "User not found", 404);

    const {
      name,
      date_of_birth,
      gender,
      blood_group,
      address,
      profile_picture,
      preferred_language,
      // Emergency Info
      emergency_contact,
      emergency_contact_name,
      emergency_contact_relation,
      emergency_contact_phone,
      // Medical Info
      allergies,
      existing_conditions,
      previous_surgeries,
      current_medications,
      medical_history,
      // Optional
      email
    } = req.body;

    if (name !== undefined) user.name = name.trim();
    if (date_of_birth !== undefined) user.date_of_birth = date_of_birth ? new Date(date_of_birth) : undefined;
    if (gender !== undefined) user.gender = gender;
    if (blood_group !== undefined) user.blood_group = blood_group.trim();
    if (address !== undefined) user.address = address.trim();
    const pic = req.body.avatar !== undefined ? req.body.avatar : req.body.profile_picture;
    if (pic !== undefined) {
      user.profile_picture = pic;
      user.avatar = pic;
    }
    if (req.body.phone !== undefined) user.phone = req.body.phone.trim();
    if (preferred_language !== undefined) user.preferred_language = preferred_language;

    // Emergency details
    if (emergency_contact_name !== undefined) user.emergency_contact_name = emergency_contact_name.trim();
    if (emergency_contact_relation !== undefined) user.emergency_contact_relation = emergency_contact_relation.trim();
    if (emergency_contact_phone !== undefined) user.emergency_contact_phone = emergency_contact_phone.trim();
    if (emergency_contact !== undefined) user.emergency_contact = emergency_contact.trim();

    // Medical details
    if (allergies !== undefined) user.allergies = typeof allergies === "string" ? allergies.trim() : JSON.stringify(allergies);
    if (existing_conditions !== undefined) user.existing_conditions = typeof existing_conditions === "string" ? existing_conditions.trim() : JSON.stringify(existing_conditions);
    if (previous_surgeries !== undefined) user.previous_surgeries = typeof previous_surgeries === "string" ? previous_surgeries.trim() : JSON.stringify(previous_surgeries);
    if (current_medications !== undefined) user.current_medications = typeof current_medications === "string" ? current_medications.trim() : JSON.stringify(current_medications);
    if (medical_history !== undefined) user.medical_history = typeof medical_history === "string" ? medical_history.trim() : JSON.stringify(medical_history);

    // Optional email update (check duplication)
    if (email && email.trim() && email.trim().toLowerCase() !== user.email) {
      const cleanEmail = email.trim().toLowerCase();
      const existing = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
      if (existing) {
        return errorResponse(res, "This email is already in use by another account", 409, "DUPLICATE_EMAIL");
      }
      user.email = cleanEmail;
    }

    await user.save();

    const completion = user.calculateProfileCompletion ? user.calculateProfileCompletion() : null;

    return successResponse(res, {
      user,
      profileCompletion: completion
    }, "Profile updated successfully");
  } catch (err) {
    next(err);
  }
};


// POST /api/auth/login - Unified Email & WhatsApp Phone Login
exports.login = async (req, res, next) => {
  try {
    const { email, phone, identifier, password } = req.body;
    const loginId = (identifier || phone || email || "").trim();

    if (!loginId || !password) {
      return errorResponse(res, "Email address or WhatsApp phone number, and password are required", 422);
    }

    const isEmail = loginId.includes("@");
    const cleanIdLower = loginId.toLowerCase();
    const cleanDigits = loginId.replace(/[\s\-\(\)\+]/g, "");

// Authenticate directly from MongoDB Atlas

    let searchConditions = [];

    if (isEmail) {
      searchConditions.push({ email: loginId.toLowerCase() });
    } else {
      // Normalize phone number (E.164, local 11-digit, +880...)
      const norm = normalizePhoneNumber(loginId);
      const candidates = new Set();
      const rawDigits = loginId.replace(/[\s\-\(\)\+]/g, "");

      if (norm.isValid) {
        candidates.add(norm.local);                 // '017XXXXXXXX'
        candidates.add(`+${norm.international}`);    // '+88017XXXXXXXX'
        candidates.add(norm.international);         // '88017XXXXXXXX'
      }
      if (rawDigits) candidates.add(rawDigits);
      candidates.add(loginId);

      searchConditions.push({ phone: { $in: Array.from(candidates) } });
      searchConditions.push({ admin_username: loginId.toUpperCase() });
    }

    // Lookup users matching identifier with resilient fast-fallback
    let matchedUsers = [];
    let dbLookupError = null;

    try {
      matchedUsers = await User.find({ $or: searchConditions })
        .select("+password")
        .populate("hospital_id", "name short_name area address type")
        .populate("pharmacy_id", "name area address phone")
        .maxTimeMS(4000);
    } catch (dbErr) {
      dbLookupError = dbErr;
      console.warn("⚠️ Database query timed out or failed in authController:", dbErr.message);
    }

    // If database returned users normally
    if (matchedUsers && matchedUsers.length > 0) {
      // Safety: prevent ambiguous logins if multiple accounts match
      if (matchedUsers.length > 1) {
        return errorResponse(
          res,
          "Multiple accounts match this identifier. Please sign in using your specific registered email address.",
          409,
          "AMBIGUOUS_IDENTIFIER"
        );
      }

      const user = matchedUsers[0];

      // Password comparison
      if (!user.password || !(await user.comparePassword(password))) {
        return errorResponse(res, "Invalid email/phone or password", 401, "INVALID_CREDENTIALS");
      }

      // Account active check
      if (!user.is_active) {
        return errorResponse(res, "Your account has been deactivated. Please contact support.", 403, "ACCOUNT_DISABLED");
      }

      user.last_login = new Date();
      user.save({ validateBeforeSave: false }).catch(() => {});

      const sessionData = await sessionService.createSession({
        userId: user._id,
        role: user.role,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
        isAdmin: false
      });
      const token = sessionData.accessToken;

      AuditLog.create({
        actor_id: user._id,
        actor_name: user.name,
        actor_role: user.role,
        action: "USER_LOGIN",
        detail: `User logged in via ${isEmail ? "email" : "phone"} (${isEmail ? user.email : user.phone})`,
        ip_address: req.ip
      }).catch(() => {});

      setAuthCookie(res, token);
      return successResponse(res, {
        user,
        token,
        refreshToken: sessionData.refreshToken,
        sessionId: sessionData.sessionId
      }, "Login successful");
    }

    if (dbLookupError) {
      return errorResponse(res, "Database service is momentarily reconnecting. Please retry in a few moments.", 503, "DATABASE_UNAVAILABLE");
    }

    return errorResponse(res, "Invalid email/phone or password", 401, "INVALID_CREDENTIALS");
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id)
      .populate("hospital_id", "name short_name area address type")
      .populate("pharmacy_id", "name area address phone");

    if (!user) return errorResponse(res, "User not found", 404);
    return successResponse(res, user, "Profile fetched");
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password - Email & WhatsApp Recovery
exports.forgotPassword = async (req, res, next) => {
  try {
    const { identifier, email, phone, channel: requestedChannel } = req.body;
    const target = (identifier || email || phone || "").trim();
    if (!target) {
      return errorResponse(res, "Email address or WhatsApp phone number is required", 422, "IDENTIFIER_REQUIRED");
    }

    const isEmail = target.includes("@");
    const searchConditions = [];
    if (isEmail) {
      searchConditions.push({ email: target.toLowerCase() });
    } else {
      const built = buildPhoneCandidates(target);
      searchConditions.push({ phone: { $in: built.candidates } });
    }

    const matchedUsers = await User.find({ $or: searchConditions });

    if (matchedUsers.length > 1) {
      return errorResponse(
        res,
        "Multiple accounts match this contact. Please enter your specific registered email address.",
        409,
        "AMBIGUOUS_IDENTIFIER"
      );
    }

    // Identify user securely without leaking existence
    const user = matchedUsers[0] || null;

    if (user && !user.is_active) {
      return errorResponse(res, "This account is deactivated. Contact support.", 403, "ACCOUNT_DISABLED");
    }

    const recoveryEmail = (user?.email || (isEmail ? target : "")).trim().toLowerCase() || null;
    const rawRecoveryPhone = user?.phone || (!isEmail ? target : null);
    const phoneInfo = rawRecoveryPhone ? buildPhoneCandidates(rawRecoveryPhone) : { normalizedPhone: null };
    const recoveryPhone = phoneInfo.normalizedPhone || rawRecoveryPhone || null;

    // Respect explicit channel or default to input type (phone input -> WhatsApp, email input -> Email)
    let preferredChannel = requestedChannel === "whatsapp" || requestedChannel === "email"
      ? requestedChannel
      : isEmail
        ? "email"
        : "whatsapp";
    if (preferredChannel === "whatsapp" && !phoneInfo.normalizedPhone && recoveryEmail) {
      preferredChannel = "email";
    } else if (preferredChannel === "email" && !recoveryEmail && phoneInfo.normalizedPhone) {
      preferredChannel = "whatsapp";
    }

    const rateOr = [];
    if (recoveryEmail) rateOr.push({ email: recoveryEmail });
    if (recoveryPhone) rateOr.push({ phone: recoveryPhone });
    const rateFilter = rateOr.length > 1 ? { $or: rateOr } : (rateOr[0] || { phone: target });

    const latestOtp = await OtpVerification.findOne({ ...rateFilter, purpose: "PASSWORD_RESET", verified: false }).sort({ createdAt: -1 });
    if (latestOtp && latestOtp.last_resend_at) {
      const elapsedMs = Date.now() - new Date(latestOtp.last_resend_at).getTime();
      if (elapsedMs < 60000) {
        const remainingSecs = Math.ceil((60000 - elapsedMs) / 1000);
        return errorResponse(res, `Please wait ${remainingSecs} seconds before requesting another reset code.`, 429, "RATE_LIMITED");
      }
    }

    let effectiveChannel = preferredChannel;
    const isDev = process.env.NODE_ENV !== "production";

    if (user && (recoveryEmail || recoveryPhone)) {
      await OtpVerification.updateMany(
        { ...rateFilter, purpose: "PASSWORD_RESET", verified: false },
        { $set: { verified: true } }
      );

      const otp = crypto.randomInt(100000, 999999).toString();
      const otp_hash = hashOtp(otp);
      const expires_at = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      const otpRecord = await OtpVerification.create({
        email: recoveryEmail || undefined,
        phone: recoveryPhone || undefined,
        otp_hash,
        purpose: "PASSWORD_RESET",
        expires_at,
        attempt_count: 0,
        last_resend_at: new Date(),
        verified: false
      });

      const sendViaEmail = () => recoveryEmail
        ? sendPasswordResetEmail({ email: recoveryEmail, otp, name: user.name || "User" })
        : Promise.resolve({ success: false });
      const sendViaWhatsApp = () => phoneInfo.normalizedPhone
        ? sendOtpWhatsApp({ phone: phoneInfo.normalizedPhone, otp, expiryMinutes: 10 })
        : Promise.resolve({ success: false });

      let sendResult = preferredChannel === "whatsapp" ? await sendViaWhatsApp() : await sendViaEmail();
      if (!sendResult?.success) {
        const backupResult = preferredChannel === "whatsapp" ? await sendViaEmail() : await sendViaWhatsApp();
        if (backupResult?.success) {
          sendResult = backupResult;
          effectiveChannel = preferredChannel === "whatsapp" ? "email" : "whatsapp";
        }
      }

      if (!sendResult?.success && !isDev) {
        await OtpVerification.deleteOne({ _id: otpRecord._id }).catch(() => {});
        return errorResponse(
          res,
          "Verification delivery service is temporarily unavailable on server. Please try again or switch between Email and WhatsApp.",
          503,
          "GATEWAY_UNAVAILABLE"
        );
      }
    }

    const maskedTarget = effectiveChannel === "email" && recoveryEmail
      ? recoveryEmail.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + "***" + c)
      : recoveryPhone
        ? recoveryPhone.replace(/(\d{3})\d+(\d{3})/, "$1****$2")
        : target;

    return successResponse(
      res,
      {
        identifier: maskedTarget,
        channel: effectiveChannel,
        expires_in_seconds: 600,
        resend_available_in_seconds: 60
      },
      "If an account is associated with this contact, a verification code has been dispatched."
    );
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/verify-forgot-otp
exports.verifyForgotOtp = async (req, res, next) => {
  try {
    const { identifier, email, phone, otp } = req.body;
    const target = (identifier || email || phone || "").trim();
    if (!target || !otp) {
      return errorResponse(res, "Contact identifier and 6-digit verification code are required", 422);
    }

    const cleanOtp = String(otp).trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return errorResponse(res, "Verification code must be exactly 6 digits", 422, "INVALID_FORMAT");
    }
    if (req.body.password && (req.body.password.length < 8 || req.body.password.length > 128)) {
      return errorResponse(res, "Password must be between 8 and 128 characters", 422, "INVALID_PASSWORD_LENGTH");
    }
    const isEmail = target.includes("@");
    let searchConditions = [];
    if (isEmail) {
      searchConditions.push({ email: target.toLowerCase() });
    } else {
      const norm = normalizePhoneNumber(target);
      const candidates = new Set();
      const rawDigits = target.replace(/[\s\-\(\)\+]/g, "");
      if (norm.isValid) {
        candidates.add(norm.local);
        candidates.add(`+${norm.international}`);
        candidates.add(norm.international);
      }
      if (rawDigits) candidates.add(rawDigits);
      candidates.add(target);
      searchConditions.push({ phone: { $in: Array.from(candidates) } });
    }

    const user = await User.findOne({ $or: searchConditions });
    if (!user) {
      return errorResponse(res, "No active reset request found for this contact. Please request a new code.", 400, "NO_ACTIVE_OTP");
    }

    const otpFilter = [];
    if (user.email) otpFilter.push({ email: user.email });
    if (user.phone) otpFilter.push({ phone: user.phone });
    if (isEmail) otpFilter.push({ email: target.toLowerCase() });

    const record = await OtpVerification.findOne({
      $or: otpFilter,
      purpose: "PASSWORD_RESET",
      verified: false
    }).sort({ createdAt: -1 });

    if (!record) {
      return errorResponse(res, "No active reset code found. Please request a new one.", 400, "NO_ACTIVE_OTP");
    }

    if (new Date() > new Date(record.expires_at)) {
      return errorResponse(res, "Reset code expired. Please request a new code.", 400, "EXPIRED_OTP");
    }

    if (record.attempt_count >= 5) {
      return errorResponse(res, "Too many incorrect attempts. Please request a fresh code.", 429, "MAX_ATTEMPTS_EXCEEDED");
    }

    const inputHash = hashOtp(cleanOtp);
    if (inputHash !== record.otp_hash) {
      const updated = await OtpVerification.findOneAndUpdate(
        { _id: record._id, verified: false, attempt_count: { $lt: 5 } },
        { $inc: { attempt_count: 1 } },
        { new: true }
      );
      const remaining = Math.max(0, 5 - (updated?.attempt_count || 5));
      return errorResponse(res, `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`, 400, "INVALID_OTP");
    }

    const resetNonce = crypto.randomBytes(24).toString("hex");
    const consumed = await OtpVerification.findOneAndUpdate(
      { _id: record._id, verified: false, expires_at: { $gt: new Date() }, attempt_count: { $lt: 5 } },
      { $set: { verified: true, "metadata.reset_nonce": resetNonce } },
      { new: true }
    );
    if (!consumed) {
      return errorResponse(res, "Verification code has already been used or expired.", 409, "OTP_ALREADY_USED");
    }

    const reset_token = jwt.sign(
      { id: user._id, otp_id: consumed._id, reset_nonce: resetNonce, purpose: "PASSWORD_RESET" },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    return successResponse(res, { reset_token }, "Code verified. Please set your new password.");
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password
exports.resetPassword = async (req, res, next) => {
  try {
    const { reset_token, new_password, confirm_password } = req.body;
    if (!reset_token || !new_password) {
      return errorResponse(res, "Reset token and new password are required", 422);
    }
    if (new_password.length < 8 || new_password.length > 128) {
      return errorResponse(res, "Password must be between 8 and 128 characters", 422, "INVALID_PASSWORD_LENGTH");
    }
    if (confirm_password && new_password !== confirm_password) {
      return errorResponse(res, "Passwords do not match", 422, "PASSWORD_MISMATCH");
    }

    let decoded;
    try {
      decoded = jwt.verify(reset_token, process.env.JWT_SECRET);
    } catch {
      return errorResponse(res, "Reset session has expired or is invalid. Please start over.", 400, "INVALID_RESET_TOKEN");
    }

    if (decoded.purpose !== "PASSWORD_RESET") {
      return errorResponse(res, "Invalid reset token", 400, "INVALID_RESET_TOKEN");
    }

    const resetChallenge = await OtpVerification.findOneAndUpdate(
      {
        _id: decoded.otp_id,
        purpose: "PASSWORD_RESET",
        verified: true,
        "metadata.reset_nonce": decoded.reset_nonce,
        "metadata.reset_used_at": { $exists: false },
        expires_at: { $gt: new Date() }
      },
      { $set: { "metadata.reset_used_at": new Date() } },
      { new: true }
    );
    if (!resetChallenge) {
      return errorResponse(res, "Reset session has already been used or expired.", 400, "INVALID_RESET_TOKEN");
    }

    const user = await User.findById(decoded.id).select("+password");
    if (!user) return errorResponse(res, "Account not found", 404);

    user.password = new_password;
    await user.save();

    await AuditLog.create({
      actor_id: user._id,
      actor_name: user.name,
      actor_role: user.role,
      action: "PASSWORD_RESET",
      detail: `Password reset successfully via verified OTP for ${user.email || user.phone}`,
      ip_address: req.ip
    });

    // Record password change event in account inventory without credentials
    await recordPasswordChange({
      userId: user._id,
      event: "PASSWORD_RESET",
      actorRole: user.role,
      detail: "Password reset completed via verified OTP"
    });

    return successResponse(res, {}, "Password reset successful. You can now sign in with your new password.");
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const current_password = req.body.current_password ?? req.body.currentPassword;
    const new_password = req.body.new_password ?? req.body.newPassword;
    const confirm_password = req.body.confirm_password;
    if (!current_password || !new_password) return errorResponse(res, "Current password and new password are required", 422);
    if (typeof current_password !== 'string' || typeof new_password !== 'string' || new_password.length < 6 || Buffer.byteLength(new_password) > 72) return errorResponse(res, 'Use a new password of at least 6 characters and at most 72 UTF-8 bytes', 422, 'INVALID_PASSWORD');
    if (confirm_password && new_password !== confirm_password) return errorResponse(res, "Passwords do not match", 422, "PASSWORD_MISMATCH");
    const user = await User.findById(req.user.id).select("+password");
    if (!user) return errorResponse(res, "User not found", 404);
    if (!user.password) return errorResponse(res, "No password set on this account. Use Forgot Password to set one.", 400, "NO_PASSWORD");
    const isMatch = await user.comparePassword(current_password);
    if (!isMatch) return errorResponse(res, "Current password is incorrect", 401, "WRONG_PASSWORD");
    user.password = new_password; await user.save();
    await AuditLog.create({ actor_id: user._id, actor_name: user.name, actor_role: user.role, action: "PASSWORD_CHANGED", detail: "Password changed by authenticated user " + user.email, ip_address: req.ip });
    await recordPasswordChange({ userId: user._id, event: "PASSWORD_CHANGED", actorRole: user.role, detail: "Password changed by authenticated user" });
    return successResponse(res, {}, "Password changed successfully.");
  } catch (err) { next(err); }
};

exports.logout = async (req, res, next) => {
  try {
    const sessionId = req.body?.sessionId || (req.headers && req.headers['x-session-id']) || req.auth?.sessionId;
    if (sessionId) {
      await sessionService.revokeSession(sessionId, "USER_LOGOUT");
    }
    clearAuthCookie(res);
    return successResponse(res, null, "Logged out successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/auth/refresh
 * Rotates refresh token & issues new short-lived access token for this specific tab session
 */
exports.refresh = async (req, res, next) => {
  try {
    const sessionId = req.body?.sessionId || (req.headers && req.headers['x-session-id']);
    const refreshToken = req.body?.refreshToken || req.body?.refresh_token;

    if (!sessionId || !refreshToken) {
      return errorResponse(res, "Session ID and Refresh Token are required", 422, "MISSING_SESSION_CREDENTIALS");
    }

    const refreshResult = await sessionService.verifyAndRefreshSession({
      sessionId,
      refreshToken,
      ipAddress: req.ip,
      userAgent: req.get("user-agent")
    });

    setAuthCookie(res, refreshResult.accessToken);
    return successResponse(res, {
      token: refreshResult.accessToken,
      refreshToken: refreshResult.refreshToken,
      sessionId: refreshResult.sessionId
    }, "Token refreshed successfully");
  } catch (err) {
    if (err.statusCode) {
      return errorResponse(res, err.message, err.statusCode, err.code);
    }
    next(err);
  }
};

/**
 * GET /api/auth/sessions
 * Returns all active sessions for the current user
 */
exports.getSessions = async (req, res, next) => {
  try {
    const currentSessionId = req.auth?.sessionId || (req.headers && req.headers['x-session-id']);
    const sessions = await sessionService.getUserActiveSessions(req.user._id || req.user.id);
    const sanitized = sessions.map(s => ({
      sessionId: s.session_id,
      role: s.role,
      ipAddress: s.ip_address,
      userAgent: s.user_agent,
      createdAt: s.createdAt,
      lastActivityAt: s.last_activity_at,
      expiresAt: s.expires_at,
      isCurrent: s.session_id === currentSessionId
    }));
    return successResponse(res, sanitized, "Active sessions retrieved");
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/auth/sessions/:sessionId
 * Explicitly revokes a specific session
 */
exports.deleteSession = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const session = await Session.findOne({ session_id: sessionId, user_id: req.user._id || req.user.id });
    if (!session) {
      return errorResponse(res, "Session not found", 404, "SESSION_NOT_FOUND");
    }
    await sessionService.revokeSession(sessionId, "USER_REMOTE_LOGOUT");
    return successResponse(res, null, "Session revoked successfully");
  } catch (err) {
    next(err);
  }
};
