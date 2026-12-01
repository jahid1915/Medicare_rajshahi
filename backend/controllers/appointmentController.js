const crypto = require("crypto");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const DoctorBranch = require("../models/DoctorBranch");
const Payment = require("../models/Payment");
const User = require("../models/User");
const OtpVerification = require("../models/OtpVerification");
const { generateAppointmentPdf } = require("../services/pdfService");
const { sendOtpEmail, sendAppointmentConfirmationEmail } = require("../services/emailService");
const { sendOtpWhatsApp, sendAppointmentConfirmationWhatsApp } = require("../services/whatsappService");
const { normalizePhoneNumber } = require("../services/smsService");
const { createAndInitiateAppointmentPayment } = require("./paymentController");

function buildPhoneCandidates(rawPhone) {
  if (!rawPhone) return { normalizedPhone: null, candidates: [] };
  const norm = normalizePhoneNumber(String(rawPhone).trim());
  if (!norm.isValid) return { normalizedPhone: null, candidates: [] };
  const local = norm.local; // 01XXXXXXXXX
  const intl = norm.international; // 8801XXXXXXXXX
  return {
    normalizedPhone: local,
    candidates: Array.from(new Set([local, intl, `+${intl}`, String(rawPhone).trim()].filter(Boolean)))
  };
}
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");

const hashAccessToken = (token) => crypto.createHash("sha256").update(String(token || "")).digest("hex");
const createPdfAccessToken = () => {
  const token = crypto.randomBytes(32).toString("base64url");
  return {
    token,
    hash: hashAccessToken(token),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000)
  };
};

const hasValidPdfAccessToken = (req, appointment) => {
  const supplied = req.get("x-appointment-access-token");
  if (!supplied || !appointment.pdfAccessTokenHash || !appointment.pdfAccessTokenExpiresAt) return false;
  if (new Date() > new Date(appointment.pdfAccessTokenExpiresAt)) return false;
  const actual = Buffer.from(hashAccessToken(supplied), "hex");
  const expected = Buffer.from(appointment.pdfAccessTokenHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

const getCurrentDoctorProfileIds = async (user) => {
  if (!["doctor", "specialist_doctor"].includes(user.role)) return [];
  const filters = [{ user_id: user._id || user.id }];
  if (user.doctor_id) filters.push({ _id: user.doctor_id });
  const profiles = await Doctor.find({ $or: filters }).select("_id").lean();
  return profiles.map((profile) => profile._id.toString());
};

const isAssignedDoctor = async (appointment, user) => {
  const doctorIds = await getCurrentDoctorProfileIds(user);
  const assigned = appointment.doctorId?._id || appointment.doctorId || appointment.doctor_id?._id || appointment.doctor_id;
  return !!assigned && doctorIds.includes(assigned.toString());
};

const isHospitalAdminForAppointment = async (appointment, user) => {
  if (user.role !== "hospital_admin" || !user.hospital_id) return false;
  const assigned = appointment.doctorId?._id || appointment.doctorId || appointment.doctor_id?._id || appointment.doctor_id;
  if (!assigned) return false;
  const doctor = await Doctor.findById(assigned).select("hospital_id").lean();
  return !!doctor?.hospital_id && doctor.hospital_id.toString() === user.hospital_id.toString();
};

/**
 * POST /api/appointments
 * Create a PENDING_PAYMENT appointment with temporary slot hold (15 mins)
 */
exports.createAppointment = async (req, res, next) => {
  try {
    const {
      doctorId,
      doctor_id,
      branchId,
      branch_id,
      appointmentDate,
      appointment_date,
      timeSlot,
      time_slot,
      consultationType,
      consultation_type,
      patientName,
      patientPhone,
      patientEmail,
      gender,
      age,
      address,
      emergencyContact,
      bloodGroup,
      consultationReason,
      symptoms,
      patientDetails
    } = req.body;

    const docId = doctorId || doctor_id;
    const brId = branchId || branch_id;
    const dateStr = appointmentDate || appointment_date;
    const slot = timeSlot || time_slot || req.body.startTime || req.body.time;

    const clientRequestKey = req.get("Idempotency-Key") || req.body.clientRequestKey || req.body.client_request_key || req.body.request_key;
    if (clientRequestKey) {
      const existing = await Appointment.findOne({ patientId: req.user.id, clientRequestKey })
        .populate("doctorId", "name specialty qualifications imageUrl designation")
        .populate("branchId", "name address phone consultationFee");
      if (existing) {
        return successResponse(res, {
          appointment: existing,
          holdExpiresAt: existing.holdExpiresAt,
          fee: existing.consultationFee,
          currency: existing.currency || "BDT",
          message: "Idempotent appointment retrieved"
        }, "Appointment already exists", 200);
      }
    }

    if (!docId || !dateStr || !slot) {
      return errorResponse(res, "Doctor, appointment date, and time slot are required", 422);
    }

    // Resolve Doctor
    let doctor = null;
    if (docId.match(/^[0-9a-fA-F]{24}$/)) {
      doctor = await Doctor.findById(docId);
    }
    if (!doctor) {
      doctor = await Doctor.findOne({ slug: docId.toLowerCase() });
    }
    if (!doctor) return errorResponse(res, "Doctor not found", 404);

    // Resolve Branch
    let branch = null;
    if (brId) {
      branch = await DoctorBranch.findById(brId);
    }
    if (!branch) {
      // Fallback: look for doctor's first active branch or create one
      branch = await DoctorBranch.findOne({ doctorId: doctor._id, active: true });
    }

    const startOfDay = new Date(dateStr);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(dateStr);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Check Slot Availability (Zero double booking)
    const existingBooking = await Appointment.findOne({
      $or: [
        { doctorId: doctor._id },
        { doctor_id: doctor._id }
      ],
      $and: [
        {
          $or: [
            { appointmentDate: { $gte: startOfDay, $lte: endOfDay } },
            { appointment_date: { $gte: startOfDay, $lte: endOfDay } }
          ]
        },
        {
          $or: [
            { time_slot: slot.trim() },
            { startTime: slot.trim() }
          ]
        },
        {
          status: {
            $in: ["CONFIRMED", "confirmed", "PENDING_PAYMENT", "awaiting_payment"]
          }
        }
      ]
    });

    const now = new Date();
    if (existingBooking) {
      // Check if temporary hold expired
      const isHold = existingBooking.status === "PENDING_PAYMENT" || existingBooking.status === "awaiting_payment";
      if (isHold && existingBooking.holdExpiresAt && now > new Date(existingBooking.holdExpiresAt)) {
        // Expired hold: release slot
        existingBooking.status = "EXPIRED";
        existingBooking.paymentStatus = "FAILED";
        await existingBooking.save();
      } else {
        return errorResponse(
          res,
          "The selected time slot has already been reserved or booked. Please choose another time slot.",
          409,
          "SLOT_UNAVAILABLE"
        );
      }
    }

    // Determine consultation fee from DB (Never trust frontend amount)
    const fee = (branch && branch.consultationFee) || doctor.consultation_fee || 800;

    // Temporary payment hold: 15 minutes
    const holdExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    let appointment;
    try {
      appointment = await Appointment.create({
        clientRequestKey: clientRequestKey || undefined,
        patientId: req.user.id,
        patient_id: req.user.id,
        doctorId: doctor._id,
        doctor_id: doctor._id,
        branchId: branch ? branch._id : undefined,
        branch_id: branch ? branch._id : undefined,
        appointmentDate: new Date(dateStr),
        appointment_date: new Date(dateStr),
        time_slot: slot.trim(),
        startTime: slot.trim(),
        appointmentType: req.body.appointmentType || consultationType || consultation_type || "Online Consultation",
        consultationFee: fee,
        consultation_fee: fee,
        currency: "BDT",
        status: "PENDING_PAYMENT",
        paymentStatus: "PENDING",
        holdExpiresAt,
        patientName: patientName || patientDetails?.fullName || patientDetails?.name || req.user.name,
        patientPhone: patientPhone || patientDetails?.phone || req.user.phone,
        patientEmail: patientEmail || patientDetails?.email || req.user.email,
        gender: gender || patientDetails?.gender || req.user.gender,
        age: age || patientDetails?.age || "",
        address: address || patientDetails?.address || req.user.address,
        emergencyContact: emergencyContact || patientDetails?.emergencyContact || req.user.emergency_contact,
        bloodGroup: bloodGroup || patientDetails?.bloodGroup || req.user.blood_group,
        consultationReason: consultationReason || symptoms || "",
        emailDeliveryStatus: "PENDING"
      });
    } catch (createErr) {
      if (createErr.code === 11000) {
        if (clientRequestKey) {
          const existing = await Appointment.findOne({ patientId: req.user.id, clientRequestKey })
            .populate("doctorId", "name specialty qualifications imageUrl designation")
            .populate("branchId", "name address phone consultationFee");
          if (existing) {
            return successResponse(res, {
              appointment: existing,
              holdExpiresAt: existing.holdExpiresAt,
              fee: existing.consultationFee,
              currency: existing.currency || "BDT",
              message: "Idempotent appointment retrieved"
            }, "Appointment already exists", 200);
          }
        }
        return errorResponse(
          res,
          "The selected time slot has already been reserved or booked. Please choose another time slot.",
          409,
          "SLOT_UNAVAILABLE"
        );
      }
      throw createErr;
    }

    const populated = await Appointment.findById(appointment._id)
      .populate("doctorId", "name specialty qualifications imageUrl designation")
      .populate("branchId", "name address phone consultationFee");

    return successResponse(res, {
      appointment: populated,
      holdExpiresAt,
      fee,
      currency: "BDT",
      message: "Pending appointment created. Slot held for 15 minutes. Proceed to payment."
    }, "Pending appointment created", 201);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/appointments/my
 * Patient views their own appointments with populated doctor, branch, and payment details
 */
exports.getMyAppointments = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, date, upcoming, doctorId } = req.query;
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;

    let filter = {};
    const isDoctor = ["doctor", "specialist_doctor"].includes(req.user.role);
    const isAdmin = ["super_admin", "hospital_admin"].includes(req.user.role);

    if (isDoctor) {
      const Doctor = require("../models/Doctor");
      const docQuery = [{ user_id: req.user._id || req.user.id }];
      if (req.user.doctor_id) docQuery.push({ _id: req.user.doctor_id });
      const docProfiles = await Doctor.find({ $or: docQuery }).select("_id");

      const doctorIds = [req.user._id || req.user.id, ...docProfiles.map(d => d._id)];
      if (doctorId && isAdmin) {
        doctorIds.push(doctorId);
      }

      filter = {
        $or: [
          { doctorId: { $in: doctorIds } },
          { doctor_id: { $in: doctorIds } }
        ]
      };
    } else if (isAdmin && doctorId) {
      if (req.user.role === "hospital_admin") {
        const belongsToHospital = await Doctor.exists({ _id: doctorId, hospital_id: req.user.hospital_id });
        if (!belongsToHospital) {
          return errorResponse(res, "You can only view appointments for doctors in your hospital.", 403, "WRONG_HOSPITAL");
        }
      }
      filter = {
        $or: [
          { doctorId: doctorId },
          { doctor_id: doctorId }
        ]
      };
    } else {
      filter = {
        $or: [
          { patientId: req.user.id },
          { patient_id: req.user.id }
        ]
      };

      if (req.user.email) {
        filter.$or.push({ patientEmail: req.user.email });
        filter.$or.push({ patientEmail: req.user.email.toLowerCase() });
      }
    }

    if (status && status !== "all") {
      filter.status = status;
    }

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      filter.appointmentDate = { $gte: startOfDay, $lte: endOfDay };
    } else if (upcoming === "true") {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      filter.appointmentDate = { $gte: now };
    }

    const total = await Appointment.countDocuments(filter);
    const appointments = await Appointment.find(filter)
      .populate("doctorId", "name specialty qualifications imageUrl designation workplace")
      .populate("doctor_id", "name specialty qualifications imageUrl designation workplace")
      .populate("branchId", "name address city phone roomNumber")
      .populate("branch_id", "name address city phone roomNumber")
      .populate("paymentId", "amount status transaction_id payment_number paid_at")
      .populate("patientId", "name phone email date_of_birth gender blood_group allergies existing_conditions medical_history emergency_contact_phone")
      .sort({ appointmentDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum);

    return paginatedResponse(res, appointments, total, pageNum, limitNum, "Appointments retrieved");
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/appointments/:id
 */
exports.getAppointment = async (req, res, next) => {
  try {
    const paramId = req.params.id;

    let apptQuery = null;
    if (paramId && paramId.match(/^[0-9a-fA-F]{24}$/)) {
      apptQuery = Appointment.findById(paramId);
    } else {
      apptQuery = Appointment.findOne({
        $or: [{ appointmentId: paramId }, { serialNumber: paramId }]
      });
    }

    const appt = await apptQuery
      .populate("doctorId", "name specialty qualifications imageUrl designation workplace bmdcRegistration")
      .populate("doctor_id", "name specialty qualifications imageUrl designation workplace bmdcRegistration")
      .populate("branchId", "name address city phone roomNumber")
      .populate("branch_id", "name address city phone roomNumber")
      .populate("paymentId")
      .populate("patientId", "name email phone");

    if (!appt) return errorResponse(res, "Appointment not found", 404);

    const isPatient = (appt.patientId && appt.patientId._id.toString() === req.user.id) ||
                      (appt.patient_id && appt.patient_id.toString() === req.user.id) ||
                      (appt.patientEmail && req.user.email && appt.patientEmail.toLowerCase() === req.user.email.toLowerCase());

    let isAuthorizedDoctor = false;
    if (["doctor", "specialist_doctor"].includes(req.user.role)) {
      const Doctor = require("../models/Doctor");
      const docQuery = [{ user_id: req.user._id || req.user.id }];
      if (req.user.doctor_id) docQuery.push({ _id: req.user.doctor_id });
      const docProfiles = await Doctor.find({ $or: docQuery }).select("_id");
      const validDocIds = [req.user.id.toString(), ...docProfiles.map(d => d._id.toString())];
      const apptDocId = (appt.doctorId?._id || appt.doctorId || appt.doctor_id?._id || appt.doctor_id)?.toString();
      if (apptDocId && validDocIds.includes(apptDocId)) {
        isAuthorizedDoctor = true;
      }
    }

    const isAdmin = req.user.role === "super_admin" || await isHospitalAdminForAppointment(appt, req.user);

    if (!isPatient && !isAuthorizedDoctor && !isAdmin) {
      return errorResponse(res, "Access denied. You are not authorized to view this appointment.", 403, "FORBIDDEN");
    }

    return successResponse(res, appt, "Appointment details fetched");
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/appointments/:id/pdf
 * Stream or download the official appointment confirmation voucher PDF
 * Authoritative record from MongoDB Atlas.
 */
exports.getAppointmentPdf = async (req, res, next) => {
  try {
    const paramId = req.params.id;

    let appt = null;
    if (paramId && paramId.match(/^[0-9a-fA-F]{24}$/)) {
      appt = await Appointment.findById(paramId).select("+pdfAccessTokenHash +pdfAccessTokenExpiresAt");
    } else {
      appt = await Appointment.findOne({
        $or: [{ appointmentId: paramId }, { serialNumber: paramId }]
      }).select("+pdfAccessTokenHash +pdfAccessTokenExpiresAt");
    }

    if (!appt) return errorResponse(res, "Appointment not found", 404);

    await appt.populate("doctorId");
    await appt.populate("doctor_id");
    await appt.populate("branchId");
    await appt.populate("branch_id");
    await appt.populate("paymentId");
    await appt.populate("patientId");

    const doctor = appt.doctorId || appt.doctor_id;
    const branch = appt.branchId || appt.branch_id;
    const patient = appt.patientId || { name: appt.patientName, email: appt.patientEmail, phone: appt.patientPhone };
    const payment = appt.paymentId;

    // Authorization Check: owning patient, assigned doctor/admin, or the short-lived
    // scoped token returned by the just-completed guest booking flow.
    let authorized = hasValidPdfAccessToken(req, appt);
    if (req.user) {
      const isPatient = (appt.patientId && (appt.patientId._id || appt.patientId).toString() === req.user.id) ||
                        (appt.patient_id && appt.patient_id.toString() === req.user.id) ||
                        (appt.patientEmail && req.user.email && appt.patientEmail.toLowerCase() === req.user.email.toLowerCase());

      let isAuthorizedDoctor = false;
      if (["doctor", "specialist_doctor"].includes(req.user.role)) {
        const Doctor = require("../models/Doctor");
        const docQuery = [{ user_id: req.user._id || req.user.id }];
        if (req.user.doctor_id) docQuery.push({ _id: req.user.doctor_id });
        const docProfiles = await Doctor.find({ $or: docQuery }).select("_id");
        const validDocIds = [req.user.id.toString(), ...docProfiles.map(d => d._id.toString())];
        const apptDocId = (appt.doctorId?._id || appt.doctorId || appt.doctor_id?._id || appt.doctor_id)?.toString();
        if (apptDocId && validDocIds.includes(apptDocId)) {
          isAuthorizedDoctor = true;
        }
      }

      const isAdmin = req.user.role === "super_admin" || await isHospitalAdminForAppointment(appt, req.user);

      authorized = authorized || isPatient || isAuthorizedDoctor || isAdmin;
    }
    if (!authorized) {
      return errorResponse(res, "Access denied. You are not authorized to download this appointment voucher.", 403, "FORBIDDEN");
    }

    const pdfBuffer = await generateAppointmentPdf({
      appointment: appt,
      doctor: doctor || { name: "Specialist Physician", specialty: "Specialist" },
      branch: branch || { name: "Chamber", address: "Rajshahi" },
      patient: patient || { name: appt.patientName || "Patient" },
      payment
    });

    const serial = appt.serialNumber || appt.appointmentId || "Voucher";
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="Niramoy-Appointment-${serial}.pdf"`);
    res.setHeader("Content-Length", pdfBuffer.length);

    return res.end(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/appointments/:id/resend-email
 */
exports.resendConfirmationEmail = async (req, res, next) => {
  try {
    const appt = await Appointment.findById(req.params.id)
      .populate("doctorId")
      .populate("doctor_id")
      .populate("branchId")
      .populate("branch_id")
      .populate("paymentId")
      .populate("patientId");

    if (!appt) return errorResponse(res, "Appointment not found", 404);

    const isPatient = (appt.patientId && appt.patientId._id.toString() === req.user.id) ||
                      (appt.patient_id && appt.patient_id.toString() === req.user.id);
    const isStaff = req.user.role === "super_admin" ||
      await isAssignedDoctor(appt, req.user) ||
      await isHospitalAdminForAppointment(appt, req.user);

    if (!isPatient && !isStaff) {
      return errorResponse(res, "Access denied", 403);
    }

    const doctor = appt.doctorId || appt.doctor_id;
    const branch = appt.branchId || appt.branch_id;
    const patient = appt.patientId || { name: appt.patientName, email: appt.patientEmail, phone: appt.patientPhone };
    const payment = appt.paymentId;

    const pdfBuffer = await generateAppointmentPdf({
      appointment: appt,
      doctor,
      branch,
      patient,
      payment
    });

    const sendResult = await sendAppointmentConfirmationEmail({
      appointment: appt,
      payment,
      pdfBuffer
    });

    if (sendResult.success) {
      appt.emailDeliveryStatus = "SENT";
      await appt.save();
      return successResponse(res, { emailSent: true }, "Confirmation email re-dispatched successfully");
    } else {
      appt.emailDeliveryStatus = "FAILED";
      await appt.save();
      return successResponse(res, { emailSent: false, error: sendResult.error }, "Email delivery logged");
    }
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/appointments/:id/cancel
 */
exports.cancelAppointment = async (req, res, next) => {
  try {
    const { cancel_reason } = req.body;
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return errorResponse(res, "Appointment not found", 404);

    const isPatient = (appt.patientId && appt.patientId.toString() === req.user.id) ||
                      (appt.patient_id && appt.patient_id.toString() === req.user.id);
    const isStaff = req.user.role === "super_admin" ||
      await isAssignedDoctor(appt, req.user) ||
      await isHospitalAdminForAppointment(appt, req.user);

    if (!isPatient && !isStaff) return errorResponse(res, "Access denied", 403);
    if (["PAID", "paid"].includes(appt.paymentStatus)) {
      return errorResponse(res, "Paid appointments require the refund workflow before cancellation.", 409, "REFUND_REQUIRED");
    }
    if (["COMPLETED", "completed", "CANCELLED", "cancelled"].includes(appt.status)) {
      return errorResponse(res, `Cannot cancel an appointment that is already ${appt.status}.`, 409, "INVALID_STATUS_TRANSITION");
    }

    appt.status = "CANCELLED";
    appt.cancelled_at = new Date();
    appt.cancel_reason = cancel_reason || "Cancelled by patient";
    await appt.save();

    return successResponse(res, appt, "Appointment cancelled successfully. Time slot released.");
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/appointments/:id/status
 * Doctor or Admin updates appointment status, notes, or marks completed
 */
exports.updateAppointmentStatus = async (req, res, next) => {
  try {
    const { status, doctor_notes, symptoms, ai_triage_summary } = req.body;
    const appt = await Appointment.findById(req.params.id);
    if (!appt) return errorResponse(res, "Appointment not found", 404);

    const isDoctor = await isAssignedDoctor(appt, req.user);
    const isAdmin = req.user.role === "super_admin" || await isHospitalAdminForAppointment(appt, req.user);

    if (!isDoctor && !isAdmin) {
      return errorResponse(res, "Access denied. Only attending physicians or administrators can update appointment clinical state.", 403);
    }

    if (status) {
      const allowedStatuses = ["WAITING", "IN_PROGRESS", "COMPLETED", "NO_SHOW", "CANCELLED"];
      if (!allowedStatuses.includes(status)) {
        return errorResponse(res, "Invalid appointment status transition", 422, "INVALID_STATUS");
      }
      if (appt.paymentStatus === "PAID" && status === "CANCELLED") {
        return errorResponse(res, "Paid appointments require the refund workflow before cancellation.", 409, "REFUND_REQUIRED");
      }
      appt.status = status;
      if (status === "COMPLETED") {
        appt.completed_at = new Date();
      }
    }
    if (doctor_notes !== undefined) appt.doctor_notes = doctor_notes;
    if (symptoms !== undefined) appt.symptoms = symptoms;
    if (ai_triage_summary !== undefined) appt.ai_triage_summary = ai_triage_summary;

    await appt.save();

    return successResponse(res, appt, "Appointment status and clinical record updated successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/appointments/request-otp (and alias /request-email-otp)
 * Dispatches 6-digit cryptographic Email OR WhatsApp OTP stored in MongoDB OtpVerification collection
 * Enforces 10-minute expiry, 60s resend cooldown per channel, automatic backup failover, and honest error reporting
 */
exports.requestBookingEmailOtp = async (req, res, next) => {
  try {
    const {
      email,
      patientEmail,
      patient_email,
      phone,
      patientPhone,
      patient_phone,
      whatsappNumber,
      channel,
      doctorId,
      doctor_id,
      branchId,
      branch_id,
      appointmentDate,
      appointment_date,
      timeSlot,
      time_slot,
      patientName,
      patient_name
    } = req.body;

    const cleanEmailRaw = (email || patientEmail || patient_email || "").trim().toLowerCase();
    const hasValidEmail = Boolean(cleanEmailRaw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmailRaw));
    const cleanEmail = hasValidEmail ? cleanEmailRaw : null;

    const rawPhone = phone || patientPhone || patient_phone || whatsappNumber || "";
    const phoneInfo = buildPhoneCandidates(rawPhone);
    const normalizedPhone = phoneInfo.normalizedPhone;

    const requestedChannelRaw = String(channel || "").trim().toLowerCase();
    const targetChannel = requestedChannelRaw === "whatsapp" || requestedChannelRaw === "phone"
      ? "whatsapp"
      : (requestedChannelRaw === "email" ? "email" : (normalizedPhone && !cleanEmail ? "whatsapp" : "email"));

    const effectivePatientName = (patientName || patient_name || "Patient").trim();

    if (targetChannel === "email" && !cleanEmail) {
      return errorResponse(res, "A valid email address is required to receive your verification code.", 422, "INVALID_EMAIL");
    }
    if (targetChannel === "whatsapp" && !normalizedPhone) {
      return errorResponse(res, "Please enter a valid 11-digit Bangladeshi WhatsApp number (e.g. 017XXXXXXXX).", 422, "INVALID_PHONE");
    }

    const docId = doctorId || doctor_id;
    const brId = branchId || branch_id;
    const dateStr = appointmentDate || appointment_date;
    const slot = timeSlot || time_slot;

    // Rate-limit scoped to selected channel & target so users can immediately switch Email <-> WhatsApp
    const channelTargetFilter = targetChannel === "whatsapp"
      ? { phone: { $in: phoneInfo.candidates } }
      : { email: cleanEmail };

    const recentOtp = await OtpVerification.findOne({
      ...channelTargetFilter,
      purpose: "APPOINTMENT_BOOKING",
      $or: [
        { "metadata.channel": targetChannel },
        ...(targetChannel === "email" ? [{ "metadata.channel": { $exists: false } }] : [])
      ]
    }).sort({ createdAt: -1 });

    if (recentOtp) {
      const lastSent = new Date(recentOtp.last_resend_at || recentOtp.createdAt).getTime();
      const diffSeconds = Math.floor((Date.now() - lastSent) / 1000);
      if (diffSeconds < 60) {
        const waitSec = 60 - diffSeconds;
        return errorResponse(
          res,
          `Please wait ${waitSec} second${waitSec === 1 ? "" : "s"} before requesting a new verification code.`,
          429,
          "RATE_LIMITED"
        );
      }
    }

    // Invalidate previous unverified appointment OTPs for this patient contact(s)
    const invalidateOr = [];
    if (cleanEmail) invalidateOr.push({ email: cleanEmail });
    if (phoneInfo.candidates.length > 0) invalidateOr.push({ phone: { $in: phoneInfo.candidates } });
    if (invalidateOr.length > 0) {
      await OtpVerification.updateMany(
        { $or: invalidateOr, purpose: "APPOINTMENT_BOOKING", verified: false },
        { verified: true }
      );
    }

    // Generate secure 6-digit cryptographic OTP (100000 - 999999)
    const otp = crypto.randomInt(100000, 999999).toString();
    const otp_hash = crypto.createHash("sha256").update(otp).digest("hex");
    const expires_at = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes TTL

    const otpDoc = await OtpVerification.create({
      email: cleanEmail || undefined,
      phone: normalizedPhone || undefined,
      otp_hash,
      purpose: "APPOINTMENT_BOOKING",
      expires_at,
      attempt_count: 0,
      resend_count: recentOtp ? (recentOtp.resend_count || 0) + 1 : 0,
      last_resend_at: new Date(),
      verified: false,
      metadata: {
        channel: targetChannel,
        doctorId: docId,
        branchId: brId,
        appointmentDate: dateStr,
        timeSlot: slot,
        patientName: effectivePatientName
      }
    });

    const isDev = process.env.NODE_ENV !== "production";
    const allowFallback = req.body.allowFallback !== false;
    let effectiveChannel = targetChannel;
    let fallbackUsed = false;
    let fallbackReason = null;
    let dispatchResult = null;

    const tryEmail = () => sendOtpEmail({
      email: cleanEmail,
      otp,
      purpose: `Doctor Appointment Verification (${effectivePatientName})`,
      expiryMinutes: 10
    });
    const tryWhatsApp = () => sendOtpWhatsApp({
      phone: normalizedPhone,
      otp,
      expiryMinutes: 10
    });

    if (targetChannel === "whatsapp") {
      dispatchResult = await tryWhatsApp();
      if (!dispatchResult?.success && allowFallback && cleanEmail) {
        const primaryErr = dispatchResult?.error || "WhatsApp gateway failed";
        const emailFallback = await tryEmail();
        if (emailFallback?.success) {
          dispatchResult = emailFallback;
          effectiveChannel = "email";
          fallbackUsed = true;
          fallbackReason = primaryErr;
        }
      }
    } else {
      dispatchResult = await tryEmail();
      if (!dispatchResult?.success && allowFallback && normalizedPhone) {
        const primaryErr = dispatchResult?.error || "Email gateway failed";
        const waFallback = await tryWhatsApp();
        if (waFallback?.success) {
          dispatchResult = waFallback;
          effectiveChannel = "whatsapp";
          fallbackUsed = true;
          fallbackReason = primaryErr;
        }
      }
    }

    if (!dispatchResult?.success && !isDev) {
      await OtpVerification.deleteOne({ _id: otpDoc._id }).catch(() => {});
      const detail = dispatchResult?.error ? ` (${dispatchResult.error})` : "";
      return errorResponse(
        res,
        effectiveChannel === "email"
          ? `Unable to send verification email right now${detail}. Please try WhatsApp OTP or verify your domain/SMTP settings.`
          : `Unable to send WhatsApp verification code right now${detail}. Please try Email OTP or double-check your mobile number.`,
        503,
        "GATEWAY_UNAVAILABLE"
      );
    }

    const maskedDestination = effectiveChannel === "whatsapp"
      ? `${normalizedPhone.slice(0, 3)}****${normalizedPhone.slice(-3)}`
      : cleanEmail.replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + "***" + c);

    return successResponse(
      res,
      {
        email: cleanEmail,
        phone: normalizedPhone,
        channel: effectiveChannel,
        requestedChannel: targetChannel,
        fallbackUsed,
        fallbackReason,
        maskedDestination,
        expires_in_seconds: 600,
        resend_cooldown_seconds: 60,
        emailSent: effectiveChannel === "email" && Boolean(dispatchResult?.success),
        whatsappSent: effectiveChannel === "whatsapp" && Boolean(dispatchResult?.success),
        message: effectiveChannel === "whatsapp"
          ? `Verification code sent to WhatsApp (${normalizedPhone})`
          : `Verification code sent to ${cleanEmail}`
      },
      effectiveChannel === "whatsapp"
        ? "Verification code sent to your WhatsApp number"
        : "Verification code sent to your email"
    );
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/appointments/confirm-with-otp (and alias /confirm-with-email-otp)
 * Strict Server-Side Verification across Email or WhatsApp OTP
 */
exports.confirmBookingWithEmailOtp = async (req, res, next) => {
  try {
    const {
      email,
      patientEmail,
      patient_email,
      phone,
      patientPhone,
      patient_phone,
      whatsappNumber,
      channel,
      otp,
      doctorId,
      doctor_id,
      branchId,
      branch_id,
      appointmentDate,
      appointment_date,
      timeSlot,
      time_slot,
      consultationType,
      consultation_type,
      patientName,
      patient_name,
      gender,
      age,
      address,
      emergencyContact,
      bloodGroup,
      consultationReason,
      symptoms,
      paymentMethod,
      payment_method
    } = req.body;

    const rawEmail = (email || patientEmail || patient_email || "").trim().toLowerCase();
    const hasValidEmail = Boolean(rawEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail));
    const cleanEmail = hasValidEmail ? rawEmail : null;

    const rawPhone = patientPhone || patient_phone || phone || whatsappNumber || "";
    const phoneInfo = buildPhoneCandidates(rawPhone);
    const normalizedPhone = phoneInfo.normalizedPhone;

    const cleanOtp = String(otp || "").trim();
    const docId = doctorId || doctor_id;
    const brId = branchId || branch_id;
    const dateStr = appointmentDate || appointment_date;
    const slot = (timeSlot || time_slot || "").trim();
    const effectivePatientName = (patientName || patient_name || "Patient").trim();
    const effectivePatientPhone = normalizedPhone || rawPhone.trim();

    if (!cleanEmail && !normalizedPhone) {
      return errorResponse(res, "A valid email address or Bangladeshi WhatsApp number is required.", 422);
    }
    if (channel === "email" && !cleanEmail) {
      return errorResponse(res, "A valid email address is required.", 422);
    }
    if (channel === "whatsapp" && !normalizedPhone) {
      return errorResponse(res, "A valid WhatsApp mobile number is required.", 422);
    }
    if (!cleanOtp || !/^\d{6}$/.test(cleanOtp)) {
      return errorResponse(res, "Please provide the valid 6-digit verification code.", 422, "INVALID_FORMAT");
    }
    if (!docId || !dateStr || !slot) {
      return errorResponse(res, "Doctor, appointment date, and time slot are required.", 422);
    }
    if (!effectivePatientName) {
      return errorResponse(res, "Patient name is required.", 422);
    }

    // ── 1. VERIFY OTP AGAINST MONGODB ────────────────────────────────────
    const otpTargetOr = [];
    if (cleanEmail) otpTargetOr.push({ email: cleanEmail });
    if (phoneInfo.candidates.length > 0) otpTargetOr.push({ phone: { $in: phoneInfo.candidates } });

    const otpRecord = await OtpVerification.findOne({
      $or: otpTargetOr,
      purpose: "APPOINTMENT_BOOKING",
      verified: false
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return errorResponse(res, "No active verification code found. Please request a new code.", 400, "NO_ACTIVE_OTP");
    }

    // Check expiration (10 minutes)
    if (new Date() > new Date(otpRecord.expires_at)) {
      return errorResponse(res, "Verification code has expired. Please request a new code.", 400, "EXPIRED_OTP");
    }

    // Check attempt limits (max 5)
    if (otpRecord.attempt_count >= 5) {
      return errorResponse(res, "Maximum verification attempts exceeded. Please request a fresh code.", 429, "MAX_ATTEMPTS_EXCEEDED");
    }

    const challenge = otpRecord.metadata || {};
    const sameBooking = String(challenge.doctorId || "") === String(docId) &&
      String(challenge.branchId || "") === String(brId || "") &&
      String(challenge.appointmentDate || "") === String(dateStr) &&
      String(challenge.timeSlot || "").trim() === slot;
    if (!sameBooking) {
      return errorResponse(res, "Verification code does not match this booking request.", 400, "OTP_SCOPE_MISMATCH");
    }

    // Validate SHA-256 hash server-side
    const inputHash = crypto.createHash("sha256").update(cleanOtp).digest("hex");
    if (inputHash !== otpRecord.otp_hash) {
      const updated = await OtpVerification.findOneAndUpdate(
        { _id: otpRecord._id, verified: false, attempt_count: { $lt: 5 } },
        { $inc: { attempt_count: 1 } },
        { new: true }
      );
      const remaining = Math.max(0, 5 - (updated?.attempt_count || 5));
      return errorResponse(
        res,
        `Incorrect verification code. ${remaining > 0 ? remaining : 0} attempt${remaining === 1 ? "" : "s"} remaining.`,
        400,
        "INVALID_OTP"
      );
    }

    const consumedOtp = await OtpVerification.findOneAndUpdate(
      { _id: otpRecord._id, verified: false, expires_at: { $gt: new Date() }, attempt_count: { $lt: 5 } },
      { $set: { verified: true } },
      { new: true }
    );
    if (!consumedOtp) {
      return errorResponse(res, "Verification code has already been used or expired.", 409, "OTP_ALREADY_USED");
    }

    // ── 2. RESOLVE DOCTOR & BRANCH IN MONGODB ────────────────────────────
    let doctor = null;
    if (docId && docId.match(/^[0-9a-fA-F]{24}$/)) {
      doctor = await Doctor.findById(docId);
    }
    if (!doctor && docId) {
      doctor = await Doctor.findOne({ slug: docId.toLowerCase() });
    }
    if (!doctor) {
      return errorResponse(res, "Doctor not found in database", 404);
    }

    let branch = null;
    if (brId && brId.match(/^[0-9a-fA-F]{24}$/)) {
      branch = await DoctorBranch.findById(brId);
    }
    if (!branch) {
      branch = await DoctorBranch.findOne({ doctorId: doctor._id, active: true });
    }

    // ── 3. IDEMPOTENCY CHECK ─────────────────────────────────────────────
    const apptDateObj = new Date(dateStr);
    const startOfDay = new Date(dateStr);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(dateStr);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const idempContactOr = [];
    if (cleanEmail) idempContactOr.push({ patientEmail: cleanEmail });
    if (phoneInfo.candidates.length > 0) idempContactOr.push({ patientPhone: { $in: phoneInfo.candidates } });

    const existingAppt = idempContactOr.length > 0
      ? await Appointment.findOne({
          doctorId: doctor._id,
          appointmentDate: { $gte: startOfDay, $lte: endOfDay },
          $or: idempContactOr,
          status: { $in: ["CONFIRMED", "confirmed"] }
        }).sort({ createdAt: -1 })
      : null;

    if (existingAppt) {
      const timeDiffMinutes = (Date.now() - new Date(existingAppt.createdAt).getTime()) / (1000 * 60);
      if (timeDiffMinutes < 10) {
        const pdfAccess = createPdfAccessToken();
        existingAppt.pdfAccessTokenHash = pdfAccess.hash;
        existingAppt.pdfAccessTokenExpiresAt = pdfAccess.expiresAt;
        await existingAppt.save();
        return successResponse(
          res,
          {
            appointment: existingAppt,
            serialNumber: existingAppt.serialNumber,
            pdfDownloadUrl: `/api/appointments/${existingAppt._id}/pdf`,
            pdfAccessToken: pdfAccess.token,
            status: "CONFIRMED",
            idempotentReplay: true
          },
          "Appointment confirmed"
        );
      }
    }

    const rawPayMethod = String(paymentMethod || payment_method || "").trim().toLowerCase();
    const wantsOnlinePayment = ["sslcommerz", "online", "card", "bkash", "nagad"].includes(rawPayMethod);

    // ── 4. EXPIRE STALE HOLDS & ATOMIC SLOT AVAILABILITY CHECK ─────────────
    await Appointment.updateMany(
      {
        doctorId: doctor._id,
        appointmentDate: { $gte: startOfDay, $lte: endOfDay },
        status: "PENDING_PAYMENT",
        holdExpiresAt: { $lte: new Date() }
      },
      { $set: { status: "EXPIRED", paymentStatus: "FAILED" } }
    ).catch(() => {});

    const slotConflict = await Appointment.findOne({
      doctorId: doctor._id,
      appointmentDate: { $gte: startOfDay, $lte: endOfDay },
      $or: [{ time_slot: slot }, { startTime: slot }],
      status: { $in: ["CONFIRMED", "confirmed", "PENDING_PAYMENT", "awaiting_payment"] }
    });

    if (slotConflict) {
      return errorResponse(
        res,
        "This appointment slot was just booked by another patient.\n\nPlease select another available time.",
        409,
        "SLOT_ALREADY_BOOKED"
      );
    }

    // ── 5. RESOLVE PATIENT IN MONGODB ────────────────────────────────────
    let patientId = req.user?._id || req.user?.id;
    let resolvedPatientEmail = cleanEmail || req.user?.email || null;
    if (!patientId) {
      const userOr = [];
      if (cleanEmail) userOr.push({ email: cleanEmail });
      if (phoneInfo.candidates.length > 0) userOr.push({ phone: { $in: phoneInfo.candidates } });
      let patientUser = userOr.length > 0 ? await User.findOne({ $or: userOr }) : null;
      if (!patientUser) {
        patientUser = await User.create({
          name: effectivePatientName,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          phone: effectivePatientPhone || `017${Math.floor(10000000 + Math.random() * 90000000)}`,
          role: "patient",
          gender: gender || "male",
          ...(bloodGroup ? { blood_group: bloodGroup } : {}),
          ...(address ? { address } : {})
        });
      }
      patientId = patientUser._id;
      resolvedPatientEmail = resolvedPatientEmail || patientUser.email || null;
    }

    // ── 6. CREATE APPOINTMENT (HOLD IF ONLINE PAYMENT, CONFIRMED IF PAY AT CHAMBER) ──
    const appointmentId = `APT-${Date.now()}`;
    const fee = Number(branch?.consultationFee || doctor.consultation_fee || 800);
    if (wantsOnlinePayment && (!Number.isFinite(fee) || fee <= 0)) {
      return errorResponse(res, "Appointment has no valid server-priced consultation fee for online payment.", 422);
    }

    const serialNumber = wantsOnlinePayment
      ? undefined
      : `NRM-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const pdfAccess = createPdfAccessToken();
    let insertedAppt;
    try {
      insertedAppt = await Appointment.create({
        appointmentId,
        ...(serialNumber ? { serialNumber } : {}),
        patientId,
        doctorId: doctor._id,
        branchId: branch?._id || null,
        appointmentDate: apptDateObj,
        time_slot: slot,
        startTime: slot,
        appointmentType: "chamber",
        consultationType: consultationType || consultation_type || "In-person Consultation",
        consultationFee: fee,
        currency: "BDT",
        status: wantsOnlinePayment ? "PENDING_PAYMENT" : "CONFIRMED",
        paymentStatus: wantsOnlinePayment ? "PENDING" : "UNPAID",
        ...(wantsOnlinePayment ? { holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000) } : {}),
        patientName: effectivePatientName,
        patientEmail: resolvedPatientEmail,
        patientPhone: effectivePatientPhone || null,
        gender: gender || "male",
        age: age ? String(age) : null,
        address: address || "Rajshahi, Bangladesh",
        emergencyContact: emergencyContact || null,
        bloodGroup: bloodGroup || null,
        consultationReason: consultationReason || null,
        symptoms: symptoms || null,
        emailDeliveryStatus: "PENDING",
        pdfAccessTokenHash: pdfAccess.hash,
        pdfAccessTokenExpiresAt: pdfAccess.expiresAt
      });
    } catch (createErr) {
      if (createErr.code === 11000) {
        return errorResponse(
          res,
          "This appointment slot was just booked by another patient.\n\nPlease select another available time.",
          409,
          "SLOT_ALREADY_BOOKED"
        );
      }
      throw createErr;
    }

    // ── 6B. IF ONLINE PAYMENT SELECTED: INITIATE SSLCOMMERZ BEFORE CONFIRMING ──
    if (wantsOnlinePayment) {
      const paySession = await createAndInitiateAppointmentPayment({
        appointment: insertedAppt,
        customer: {
          id: patientId,
          name: effectivePatientName,
          email: resolvedPatientEmail,
          phone: effectivePatientPhone,
          address: address || "Rajshahi, Bangladesh"
        },
        doctor,
        branch,
        actor: req.user || { id: patientId, role: "patient", name: effectivePatientName }
      });

      if (!paySession.success || !paySession.gatewayPageUrl) {
        await Appointment.findByIdAndDelete(insertedAppt._id).catch(() => {});
        return errorResponse(
          res,
          paySession.reason || "Failed to connect to SSLCOMMERZ payment gateway. Please try again.",
          paySession.statusCode || 502,
          "PAYMENT_GATEWAY_UNAVAILABLE"
        );
      }

      const pendingPublic = insertedAppt.toObject();
      delete pendingPublic.pdfAccessTokenHash;
      delete pendingPublic.pdfAccessTokenExpiresAt;

      return successResponse(
        res,
        {
          requiresPayment: true,
          paymentMethod: "sslcommerz",
          gatewayPageUrl: paySession.gatewayPageUrl,
          paymentUrl: paySession.gatewayPageUrl,
          transactionId: paySession.transactionId,
          isSandbox: paySession.isSandbox,
          appointment: {
            ...pendingPublic,
            doctor: {
              name: doctor.name,
              specialty: doctor.specialty,
              designation: doctor.designation,
              workplace: doctor.workplace
            },
            branch
          },
          pdfDownloadUrl: `/api/appointments/${insertedAppt._id}/pdf`,
          pdfAccessToken: pdfAccess.token,
          status: "PENDING_PAYMENT"
        },
        "OTP verified. Redirecting to SSLCommerz payment gateway to complete booking.",
        201
      );
    }

    // ── 7. GENERATE PDF VOUCHER STRICTLY FROM CONFIRMED RECORD ───────────
    let pdfBuffer = null;
    try {
      pdfBuffer = await generateAppointmentPdf({
        appointment: insertedAppt,
        doctor,
        branch: branch || {
          name: doctor.workplace || "Rajshahi Medical Chamber",
          address: "Laxmipur, Rajshahi",
          phone: "01711223344"
        },
        patient: {
          name: insertedAppt.patientName,
          email: insertedAppt.patientEmail,
          phone: insertedAppt.patientPhone
        },
        payment: null
      });
    } catch (pdfErr) {
      console.error("[PDF Generation Warning]:", pdfErr.message);
    }

    // ── 8. EMAIL + WHATSAPP CONFIRMATION NOTIFICATIONS ───────────────────
    let emailSuccess = false;
    let whatsappSuccess = false;
    if (pdfBuffer && resolvedPatientEmail) {
      try {
        const sendResult = await sendAppointmentConfirmationEmail({
          appointment: {
            ...insertedAppt.toObject(),
            patientEmail: resolvedPatientEmail,
            serialNumber,
            appointmentId,
            doctorName: doctor.name,
            specialty: doctor.specialty,
            branchName: branch?.name || doctor.workplace || "Chamber",
            appointmentDate: dateStr,
            time_slot: slot,
            consultationFee: fee
          },
          payment: null,
          pdfBuffer
        });
        emailSuccess = sendResult.success;
      } catch (emErr) {
        console.error("[Email Dispatch Warning]:", emErr.message);
      }

      await Appointment.findByIdAndUpdate(insertedAppt._id, {
        emailDeliveryStatus: emailSuccess ? "SENT" : "FAILED",
        pdfUrl: `/api/appointments/${insertedAppt._id}/pdf`
      });
    } else if (pdfBuffer) {
      await Appointment.findByIdAndUpdate(insertedAppt._id, {
        pdfUrl: `/api/appointments/${insertedAppt._id}/pdf`
      });
    }

    if (normalizedPhone) {
      try {
        const waConfirm = await sendAppointmentConfirmationWhatsApp({
          phone: normalizedPhone,
          doctorName: doctor.name,
          date: `${dateStr} (${slot})`,
          serialNumber,
          hospitalName: branch?.name || doctor.workplace || "Chamber"
        });
        whatsappSuccess = Boolean(waConfirm?.success);
      } catch (waErr) {
        console.warn("[WhatsApp Confirmation Warning]:", waErr.message);
      }
    }

    const publicAppointment = insertedAppt.toObject();
    delete publicAppointment.pdfAccessTokenHash;
    delete publicAppointment.pdfAccessTokenExpiresAt;

    return successResponse(
      res,
      {
        appointment: {
          ...publicAppointment,
          doctor: {
            name: doctor.name,
            specialty: doctor.specialty,
            designation: doctor.designation,
            workplace: doctor.workplace
          },
          branch
        },
        serialNumber,
        pdfDownloadUrl: `/api/appointments/${insertedAppt._id}/pdf`,
        pdfAccessToken: pdfAccess.token,
        emailDelivered: emailSuccess,
        whatsappDelivered: whatsappSuccess,
        requiresPayment: false,
        paymentMethod: "pay_at_chamber",
        status: "CONFIRMED"
      },
      "Appointment confirmed successfully!",
      201
    );
  } catch (err) {
    next(err);
  }
};
