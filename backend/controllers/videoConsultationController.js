const VideoConsultation = require("../models/VideoConsultation");
const PatientVideoConsultationBenefit = require("../models/PatientVideoConsultationBenefit");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const User = require("../models/User");
const Payment = require("../models/Payment");
const FeePolicy = require("../models/FeePolicy");
const {
  checkPatientFreeEligibility,
  bookVideoConsultation,
  generateRoomToken,
  getPlatformCommissionRate
} = require("../services/videoConsultationService");
const sslcommerzService = require("../services/sslcommerzService");
const financeService = require("../services/financeService");

/**
 * 1. Check patient's lifetime free video consultation benefit
 * GET /api/video-consultations/benefit
 */
exports.getPatientBenefitStatus = async (req, res) => {
  try {
    const patientId = req.user._id || req.user.id;
    const status = await checkPatientFreeEligibility(patientId);

    // Also get patient summary stats
    const totalConsultations = await VideoConsultation.countDocuments({ patientId });
    const upcomingCount = await VideoConsultation.countDocuments({
      patientId,
      status: { $in: ["SCHEDULED", "WAITING", "IN_PROGRESS"] }
    });

    res.json({
      success: true,
      eligible: status.isEligible,
      status: status.status,
      consumedAt: status.consumedAt,
      stats: {
        total: totalConsultations,
        upcoming: upcomingCount
      }
    });
  } catch (err) {
    console.error("getPatientBenefitStatus error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 2. Get Doctor's Video Consultation configuration & availability slots
 * GET /api/video-consultations/doctor/:doctorId
 */
exports.getDoctorVideoConfig = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const doctor = await Doctor.findById(doctorId).lean();
    if (!doctor) {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }

    const fee = doctor.video_consultation_fee || doctor.consultation_fee || 500;
    const duration = doctor.video_consultation_duration || 15;
    const enabled = doctor.video_consultation_enabled !== false;
    const availability = doctor.video_availability || {
      days: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      hours: "09:00 AM - 09:00 PM",
      instant_active: true
    };

    // Standard clinical slots across visiting window
    const defaultSlots = [
      "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
      "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM",
      "07:00 PM", "07:30 PM", "08:00 PM", "08:30 PM"
    ];

    res.json({
      success: true,
      doctor: {
        id: doctor._id,
        name: doctor.name,
        specialty: doctor.specialty,
        designation: doctor.designation,
        qualifications: doctor.qualifications,
        imageUrl: doctor.imageUrl || doctor.avatar,
        videoEnabled: enabled,
        consultationFee: fee,
        durationMinutes: duration,
        availability,
        availableSlots: defaultSlots
      }
    });
  } catch (err) {
    console.error("getDoctorVideoConfig error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 3. Book Video Consultation (Handles Free & SSLCommerz Paid)
 * POST /api/video-consultations/book
 */
exports.bookVideoConsultationHandler = async (req, res) => {
  try {
    const patientId = req.user._id || req.user.id;
    const { doctorId, scheduledAt, timeSlot, patientSnapshot = {}, forcePaid = false } = req.body;

    if (!doctorId) {
      return res.status(400).json({ success: false, message: "Doctor ID is required" });
    }
    if (!scheduledAt) {
      return res.status(400).json({ success: false, message: "Scheduled date is required" });
    }

    // Call unified booking service
    const bookingResult = await bookVideoConsultation({
      patientId,
      doctorId,
      scheduledAt,
      timeSlot: timeSlot || "10:00 AM",
      patientSnapshot: {
        name: patientSnapshot.name || req.user.name,
        email: patientSnapshot.email || req.user.email,
        phone: patientSnapshot.phone || req.user.phone,
        consultationReason: patientSnapshot.consultationReason || "General Clinical Video Consultation"
      },
      forcePaid
    });

    const { consultation, appointment, isFree, financials } = bookingResult;

    // CASE A: Free First Consultation -> Instantly confirmed!
    if (isFree) {
      return res.status(201).json({
        success: true,
        isFree: true,
        message: "Free first video consultation confirmed successfully!",
        consultation: {
          consultationId: consultation.consultationId,
          status: consultation.status,
          paymentStatus: consultation.paymentStatus,
          scheduledAt: consultation.scheduledAt,
          timeSlot: consultation.timeSlot,
          duration: consultation.duration,
          roomId: consultation.roomId,
          fee: 0,
          discount: financials.discount
        }
      });
    }

    // CASE B: Paid Consultation -> Initiate SSLCommerz checkout session
    const transactionId = `NRM-TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Snapshot platform commission policy
    let feeSnap = null;
    try {
      feeSnap = await financeService.snapshot(financials.consultationFee, "doctor_appointment");
    } catch (e) {
      feeSnap = {
        grossMinor: financials.consultationFee * 100,
        feeMinor: financials.platformCommission * 100,
        providerMinor: financials.doctorPayable * 100,
        currency: "BDT",
        policyVersion: "default-15pct"
      };
    }

    // Create Payment record
    const payment = new Payment({
      payment_number: `PAY-VC-${Date.now()}`,
      appointment_id: appointment._id,
      patient_id: patientId,
      amount: financials.consultationFee,
      currency: "BDT",
      gateway: "sslcommerz",
      transaction_id: transactionId,
      status: "initiated",
      fee_snapshot: feeSnap,
      provider_id: doctorId,
      payment_environment: sslcommerzService.isLive ? "live" : "sandbox"
    });
    await payment.save();

    // Link transaction to consultation & appointment
    consultation.sslTransactionId = transactionId;
    consultation.paymentId = payment._id;
    consultation.feeSnapshot = feeSnap;
    await consultation.save();

    appointment.sslTransactionId = transactionId;
    appointment.paymentId = payment._id;
    await appointment.save();

    // Initiate SSLCommerz Session
    const doctor = await Doctor.findById(doctorId).lean();
    const sessionRes = await sslcommerzService.initSession({
      transactionId,
      amount: financials.consultationFee,
      currency: "BDT",
      customer: {
        id: patientId,
        name: patientSnapshot.name || req.user.name || "Patient",
        email: patientSnapshot.email || req.user.email || "patient@niramoy.health",
        phone: patientSnapshot.phone || req.user.phone || "01700000000",
        address: req.user.address || "Rajshahi, Bangladesh",
        city: "Rajshahi"
      },
      appointment,
      doctor,
      productName: `Video Consultation with ${doctor?.name || "Doctor"}`
    });

    const gatewayUrl = sessionRes?.gatewayPageUrl || sessionRes?.paymentUrl || sessionRes?.gatewayUrl;

    if (!sessionRes || !sessionRes.success || !gatewayUrl) {
      payment.status = "failed";
      payment.failed_at = new Date();
      payment.failure_reason = sessionRes?.reason || "Failed to initialize payment gateway session";
      await payment.save().catch(() => {});

      return res.status(502).json({
        success: false,
        message: sessionRes?.reason || "Failed to initialize payment gateway session",
        consultationId: consultation.consultationId
      });
    }

    if (sessionRes.sessionKey) {
      payment.session_key = sessionRes.sessionKey;
      await payment.save().catch(() => {});
    }

    return res.status(200).json({
      success: true,
      isFree: false,
      consultation: {
        consultationId: consultation.consultationId,
        status: consultation.status,
        paymentStatus: consultation.paymentStatus,
        scheduledAt: consultation.scheduledAt,
        timeSlot: consultation.timeSlot,
        fee: financials.consultationFee,
        commission: financials.platformCommission,
        doctorPayable: financials.doctorPayable
      },
      gatewayUrl,
      gatewayPageUrl: gatewayUrl,
      paymentUrl: gatewayUrl,
      transactionId
    });
  } catch (err) {
    console.error("bookVideoConsultationHandler error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 4. Get patient's video consultations
 * GET /api/video-consultations/my
 */
exports.getMyVideoConsultations = async (req, res) => {
  try {
    const patientId = req.user._id || req.user.id;
    const consultations = await VideoConsultation.find({ patientId })
      .populate("doctorId", "name specialty designation workplace imageUrl avatar video_consultation_fee")
      .populate("prescriptionId")
      .sort({ scheduledAt: -1 })
      .lean();

    res.json({
      success: true,
      count: consultations.length,
      consultations
    });
  } catch (err) {
    console.error("getMyVideoConsultations error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 5. Get doctor's scheduled video consultations
 * GET /api/video-consultations/doctor-schedule
 */
exports.getDoctorVideoConsultations = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    // Find doctor record linked to this user or doctor ID
    let doctor = await Doctor.findOne({ user_id: userId });
    if (!doctor && (req.user.role === "doctor" || req.user.role === "specialist_doctor")) {
      doctor = await Doctor.findById(userId) || await Doctor.findOne({ bmdcRegistration: req.user.bmdc_number });
    }

    const doctorId = doctor ? doctor._id : userId;

    const consultations = await VideoConsultation.find({
      $or: [{ doctorId }, { doctorId: userId }]
    })
      .populate("patientId", "name email phone blood_group address gender date_of_birth avatar patient_id")
      .populate("prescriptionId")
      .sort({ scheduledAt: -1 })
      .lean();

    res.json({
      success: true,
      count: consultations.length,
      consultations
    });
  } catch (err) {
    console.error("getDoctorVideoConsultations error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 6. Get Video Consultation details by Consultation ID or Room ID
 * GET /api/video-consultations/:id
 */
exports.getVideoConsultationById = async (req, res) => {
  try {
    const { id } = req.params;
    const consultation = await VideoConsultation.findOne({
      $or: [{ consultationId: id }, { roomId: id }, { _id: mongoose.isValidObjectId(id) ? id : null }]
    })
      .populate("doctorId", "name specialty designation workplace qualifications imageUrl avatar")
      .populate("patientId", "name email phone gender date_of_birth blood_group address patient_id")
      .populate("prescriptionId")
      .lean();

    if (!consultation) {
      return res.status(404).json({ success: false, message: "Video Consultation not found" });
    }

    res.json({ success: true, consultation });
  } catch (err) {
    console.error("getVideoConsultationById error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 7. Generate authenticated short-lived WebRTC room token
 * POST /api/video-consultations/:id/room-token
 */
exports.getRoomTokenHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const consultation = await VideoConsultation.findOne({
      $or: [{ consultationId: id }, { roomId: id }]
    })
      .populate("doctorId")
      .populate("patientId");

    if (!consultation) {
      return res.status(404).json({ success: false, message: "Consultation not found" });
    }

    if (consultation.status === "CANCELLED") {
      return res.status(400).json({ success: false, message: "This consultation has been cancelled" });
    }

    // Call room token generator (verifies ownership & permissions)
    const tokenData = generateRoomToken({ consultation, user: req.user });

    // Track join timestamp
    if (tokenData.role === "doctor" && !consultation.doctorJoinedAt) {
      consultation.doctorJoinedAt = new Date();
      if (consultation.status === "SCHEDULED") consultation.status = "WAITING";
      await consultation.save();
    } else if (tokenData.role === "patient" && !consultation.patientJoinedAt) {
      consultation.patientJoinedAt = new Date();
      if (consultation.status === "SCHEDULED") consultation.status = "WAITING";
      await consultation.save();
    }

    res.json({ success: true, ...tokenData });
  } catch (err) {
    console.error("getRoomTokenHandler error:", err);
    res.status(403).json({ success: false, message: err.message });
  }
};

/**
 * 8. Mark Video Consultation COMPLETED (Consumes Free Benefit)
 * POST /api/video-consultations/:id/complete
 */
exports.completeConsultationHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const { doctorNotes = "", diagnosis = "", durationSeconds = 0, prescriptionId = null } = req.body;

    const consultation = await VideoConsultation.findOne({
      $or: [{ consultationId: id }, { roomId: id }]
    });

    if (!consultation) {
      return res.status(404).json({ success: false, message: "Consultation not found" });
    }

    consultation.status = "COMPLETED";
    consultation.endedAt = new Date();
    if (!consultation.startedAt) consultation.startedAt = consultation.doctorJoinedAt || new Date();
    consultation.actualDurationSeconds = Number(durationSeconds) || 0;
    if (doctorNotes) consultation.doctorNotes = doctorNotes;
    if (diagnosis) consultation.diagnosis = diagnosis;
    if (prescriptionId) consultation.prescriptionId = prescriptionId;

    await consultation.save();

    // If this was a free consultation, atomically mark patient's benefit as CONSUMED
    if (consultation.isFreeConsultation) {
      await PatientVideoConsultationBenefit.consumeBenefit(consultation.patientId, consultation._id);
    }

    // Update linked Appointment
    if (consultation.appointmentId) {
      await Appointment.findByIdAndUpdate(consultation.appointmentId, {
        status: "COMPLETED",
        completed_at: new Date(),
        doctor_notes: doctorNotes || "Teleconsultation completed successfully."
      });
    }

    res.json({
      success: true,
      message: "Consultation marked as completed successfully",
      consultation: {
        consultationId: consultation.consultationId,
        status: consultation.status,
        endedAt: consultation.endedAt
      }
    });
  } catch (err) {
    console.error("completeConsultationHandler error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 9. Cancel Video Consultation (Releases Free Benefit if reserved)
 * POST /api/video-consultations/:id/cancel
 */
exports.cancelConsultationHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = "Patient cancelled" } = req.body;

    const consultation = await VideoConsultation.findOne({
      $or: [{ consultationId: id }, { roomId: id }]
    });

    if (!consultation) {
      return res.status(404).json({ success: false, message: "Consultation not found" });
    }

    if (consultation.status === "COMPLETED") {
      return res.status(400).json({ success: false, message: "Cannot cancel an already completed consultation" });
    }

    consultation.status = "CANCELLED";
    consultation.cancellationReason = reason;
    consultation.cancelledBy = req.user.role;
    await consultation.save();

    // Release free benefit if reserved
    if (consultation.isFreeConsultation) {
      await PatientVideoConsultationBenefit.releaseBenefit(consultation.patientId, consultation._id, reason);
    }

    // Update linked Appointment
    if (consultation.appointmentId) {
      await Appointment.findByIdAndUpdate(consultation.appointmentId, {
        status: "CANCELLED",
        cancelled_at: new Date(),
        cancel_reason: reason
      });
    }

    res.json({
      success: true,
      message: "Video consultation cancelled successfully",
      freeBenefitRestored: consultation.isFreeConsultation
    });
  } catch (err) {
    console.error("cancelConsultationHandler error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 10. Doctor updates their video consultation settings
 * PATCH /api/video-consultations/doctor/settings
 */
exports.updateDoctorVideoSettings = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const { videoEnabled, consultationFee, durationMinutes, availability } = req.body;

    const updateFields = {};
    if (typeof videoEnabled === "boolean") updateFields.video_consultation_enabled = videoEnabled;
    if (typeof consultationFee === "number" && consultationFee >= 0) updateFields.video_consultation_fee = consultationFee;
    if (typeof durationMinutes === "number" && durationMinutes > 0) updateFields.video_consultation_duration = durationMinutes;
    if (availability) updateFields.video_availability = availability;

    let doctor = await Doctor.findOneAndUpdate({ user_id: userId }, { $set: updateFields }, { new: true });
    if (!doctor) {
      doctor = await Doctor.findByIdAndUpdate(userId, { $set: updateFields }, { new: true });
    }

    if (!doctor) {
      return res.status(404).json({ success: false, message: "Doctor record not found" });
    }

    res.json({
      success: true,
      message: "Video consultation settings updated successfully",
      doctor: {
        videoEnabled: doctor.video_consultation_enabled,
        consultationFee: doctor.video_consultation_fee,
        durationMinutes: doctor.video_consultation_duration,
        availability: doctor.video_availability
      }
    });
  } catch (err) {
    console.error("updateDoctorVideoSettings error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * 11. Admin Video Consultation Analytics
 * GET /api/video-consultations/admin/analytics
 */
exports.getAdminVideoAnalytics = async (req, res) => {
  try {
    const totalConsultations = await VideoConsultation.countDocuments();
    const freeConsultations = await VideoConsultation.countDocuments({ isFreeConsultation: true });
    const paidConsultations = await VideoConsultation.countDocuments({ isFreeConsultation: false, paymentStatus: "PAID" });
    const completedConsultations = await VideoConsultation.countDocuments({ status: "COMPLETED" });
    const cancelledConsultations = await VideoConsultation.countDocuments({ status: "CANCELLED" });

    // Revenue aggregations
    const revenueAgg = await VideoConsultation.aggregate([
      { $match: { paymentStatus: "PAID", isFreeConsultation: false } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$consultationFee" },
          totalCommission: { $sum: "$platformCommission" },
          totalDoctorPayable: { $sum: "$doctorPayable" }
        }
      }
    ]);

    const revenue = revenueAgg[0] || { totalRevenue: 0, totalCommission: 0, totalDoctorPayable: 0 };
    const currentCommissionRate = await getPlatformCommissionRate();

    // Doctor breakdown
    const doctorStats = await VideoConsultation.aggregate([
      {
        $group: {
          _id: "$doctorId",
          count: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
          revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "PAID"] }, "$consultationFee", 0] } }
        }
      },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      analytics: {
        totalConsultations,
        freeConsultations,
        paidConsultations,
        completedConsultations,
        cancelledConsultations,
        totalRevenue: revenue.totalRevenue,
        totalCommission: revenue.totalCommission,
        totalDoctorPayable: revenue.totalDoctorPayable,
        platformCommissionRate: currentCommissionRate,
        doctorStats
      }
    });
  } catch (err) {
    console.error("getAdminVideoAnalytics error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Download Online Video Consultation Clinical Summary & Rx Report PDF
 * GET /api/video-consultations/:id/pdf
 */
exports.downloadVideoConsultationPdf = async (req, res) => {
  try {
    const { id } = req.params;
    const consultation = await VideoConsultation.findOne({
      $or: [{ consultationId: id }, { roomId: id }, ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : [])]
    })
      .populate("doctorId", "name specialty designation workplace qualifications bmdc_number bmdcRegistration userId")
      .populate("patientId", "name email phone gender date_of_birth blood_group address patient_id")
      .populate("prescriptionId")
      .lean();

    if (!consultation) {
      return res.status(404).json({ success: false, message: "Video consultation not found" });
    }

    const isPatient = String(consultation.patientId?._id || consultation.patientId) === String(req.user._id);
    const isDoctor = String(consultation.doctorId?.userId || consultation.doctorId) === String(req.user._id);
    const isAdmin = req.user.role === "super_admin";

    if (!isPatient && !isDoctor && !isAdmin) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    const { generateOnlineConsultationPdf } = require("../services/pdfService");
    const pdfBuffer = await generateOnlineConsultationPdf(
      { ...consultation, prescription: consultation.prescriptionId || consultation.prescription },
      consultation.doctorId,
      consultation.patientId
    );

    res.set({
      "Cache-Control": "no-store",
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Online-Consultation-${consultation.consultationId || consultation._id}.pdf"`,
      "Content-Length": pdfBuffer.length,
      "X-Content-Type-Options": "nosniff"
    });
    return res.end(pdfBuffer);
  } catch (err) {
    console.error("downloadVideoConsultationPdf error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
