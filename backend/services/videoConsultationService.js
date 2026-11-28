const jwt = require("jsonwebtoken");
const VideoConsultation = require("../models/VideoConsultation");
const PatientVideoConsultationBenefit = require("../models/PatientVideoConsultationBenefit");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const User = require("../models/User");
const FeePolicy = require("../models/FeePolicy");
const { sendVideoConsultationConfirmationEmail } = require("./emailService");

const JWT_SECRET = process.env.JWT_SECRET || "niramoy_telemedicine_jwt_secret_key_2026";
const DEFAULT_COMMISSION_PERCENT = 15; // 15% platform commission

/**
 * Get active platform commission percentage
 */
async function getPlatformCommissionRate() {
  try {
    const policy = await FeePolicy.findOne({
      category: { $in: ["video_consultation", "doctor_appointment"] },
      active: true,
      effectiveAt: { $lte: new Date() }
    })
      .sort({ effectiveAt: -1 })
      .lean();

    if (policy && typeof policy.basisPoints === "number") {
      return policy.basisPoints / 100; // e.g. 1500 basisPoints = 15%
    }
  } catch (err) {
    console.warn("FeePolicy query warning:", err.message);
  }
  return DEFAULT_COMMISSION_PERCENT;
}

/**
 * Calculate pricing, discount, platform fee, and doctor payable amount
 */
async function calculateConsultationFinancials({ fee, isFree }) {
  const consultationFee = Number(fee) || 500;
  if (isFree) {
    return {
      consultationFee,
      discount: consultationFee,
      totalPayable: 0,
      platformCommissionRate: 0,
      platformCommission: 0,
      doctorPayable: 0
    };
  }

  const commissionRate = await getPlatformCommissionRate();
  const platformCommission = Math.round((consultationFee * commissionRate) / 100);
  const doctorPayable = consultationFee - platformCommission;

  return {
    consultationFee,
    discount: 0,
    totalPayable: consultationFee,
    platformCommissionRate: commissionRate,
    platformCommission,
    doctorPayable
  };
}

/**
 * Check if patient is eligible for their one-time lifetime free video consultation
 */
async function checkPatientFreeEligibility(patientId) {
  const benefit = await PatientVideoConsultationBenefit.getOrCreate(patientId);
  const isEligible = benefit.freeBenefitStatus === "AVAILABLE";
  return {
    isEligible,
    status: benefit.freeBenefitStatus,
    consumedAt: benefit.consumedAt,
    consumedConsultationId: benefit.consumedConsultationId
  };
}

/**
 * Book a Video Consultation (Handles Free & Paid Pipelines)
 */
async function bookVideoConsultation({
  patientId,
  doctorId,
  scheduledAt,
  timeSlot,
  patientSnapshot = {},
  forcePaid = false
}) {
  // 1. Validate Doctor
  const doctor = await Doctor.findById(doctorId);
  if (!doctor) throw new Error("Doctor not found in Niramoy registry");

  const doctorFee = doctor.video_consultation_fee || doctor.consultation_fee || 500;
  const duration = doctor.video_consultation_duration || 15;

  // 2. Validate Patient
  const patient = await User.findById(patientId);
  if (!patient) throw new Error("Authenticated patient record not found");

  // 3. Check Free Benefit Eligibility
  const benefitStatus = await checkPatientFreeEligibility(patientId);
  const isFree = benefitStatus.isEligible && !forcePaid;

  // 4. Calculate Financials
  const financials = await calculateConsultationFinancials({ fee: doctorFee, isFree });

  // 5. Generate Unique Identifiers
  const consultationId = await VideoConsultation.generateConsultationId();
  const roomId = VideoConsultation.generateRoomId();
  const scheduledDate = new Date(scheduledAt);

  // 6. Create VideoConsultation record
  const consultation = new VideoConsultation({
    consultationId,
    patientId,
    doctorId,
    scheduledAt: scheduledDate,
    duration,
    timeSlot: timeSlot || "10:00 AM",
    consultationFee: financials.consultationFee,
    discount: financials.discount,
    isFreeConsultation: isFree,
    platformCommissionRate: financials.platformCommissionRate,
    platformCommission: financials.platformCommission,
    doctorPayable: financials.doctorPayable,
    roomId,
    status: "SCHEDULED",
    paymentStatus: isFree ? "FREE" : "UNPAID"
  });

  await consultation.save();

  // 7. Create linked Appointment record for unified platform consistency
  const appointment = new Appointment({
    appointmentId: `NRM-VC-${Date.now()}`,
    serialNumber: consultationId,
    patientId,
    doctorId,
    appointmentDate: scheduledDate,
    time_slot: timeSlot || "10:00 AM",
    appointmentType: "Online Consultation",
    consultationFee: financials.consultationFee,
    status: isFree ? "CONFIRMED" : "PENDING_PAYMENT",
    paymentStatus: isFree ? "PAID" : "UNPAID",
    patientName: patientSnapshot.name || patient.name,
    patientPhone: patientSnapshot.phone || patient.phone,
    patientEmail: patientSnapshot.email || patient.email,
    consultationReason: patientSnapshot.consultationReason || "Online Telemedicine Consultation"
  });

  await appointment.save();

  // Link appointment to consultation
  consultation.appointmentId = appointment._id;
  await consultation.save();

  // 8. If Free Consultation: Atomically reserve patient's one-time benefit
  if (isFree) {
    await PatientVideoConsultationBenefit.reserveBenefit(patientId, consultation._id);

    // Send confirmation email
    try {
      if (typeof sendVideoConsultationConfirmationEmail === "function") {
        await sendVideoConsultationConfirmationEmail({
          consultation,
          patient,
          doctor
        });
      }
    } catch (e) {
      console.warn("Video consultation confirmation email error:", e.message);
    }
  }

  return {
    consultation,
    appointment,
    isFree,
    financials
  };
}

/**
 * Generate authenticated short-lived room access token for WebRTC video calling
 */
async function generateRoomToken({ consultation, consultationId, user }) {
  if (!consultation && consultationId) {
    consultation = await VideoConsultation.findById(consultationId);
  }
  if (!consultation) {
    throw new Error("Consultation not found");
  }
  const userIdStr = String(user._id || user.id);
  const patientIdStr = String(consultation.patientId?._id || consultation.patientId);
  const doctorUserIdStr = String(consultation.doctorId?.user_id || consultation.doctorId?._id || consultation.doctorId);

  // Validate ownership: user must be assigned patient or assigned doctor
  const isPatient = userIdStr === patientIdStr;
  const isDoctor = userIdStr === doctorUserIdStr || user.role === "doctor" || user.role === "specialist_doctor";

  if (!isPatient && !isDoctor && user.role !== "super_admin") {
    throw new Error("Unauthorized: You do not have permission to access this consultation room");
  }

  const role = isDoctor ? "doctor" : (isPatient ? "patient" : "admin");
  const payload = {
    consultationId: consultation.consultationId,
    roomId: consultation.roomId,
    userId: userIdStr,
    role,
    name: user.name || "Participant",
    scheduledAt: consultation.scheduledAt,
    duration: consultation.duration
  };

  // Short-lived token: valid for duration + 60 minutes
  const expiresIn = `${(consultation.duration || 15) + 60}m`;
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn });

  // Standard Google STUN servers for robust NAT traversal
  const iceServers = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" }
  ];

  return {
    token,
    roomToken: token,
    roomId: consultation.roomId,
    role,
    iceServers,
    consultation: {
      consultationId: consultation.consultationId,
      status: consultation.status,
      scheduledAt: consultation.scheduledAt,
      duration: consultation.duration,
      doctorName: consultation.doctorId?.name,
      patientName: consultation.patientId?.name
    }
  };
}

module.exports = {
  JWT_SECRET,
  getPlatformCommissionRate,
  calculateConsultationFinancials,
  checkPatientFreeEligibility,
  bookVideoConsultation,
  generateRoomToken
};
