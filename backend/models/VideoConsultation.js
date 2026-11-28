const mongoose = require("mongoose");
const crypto = require("crypto");

const videoConsultationSchema = new mongoose.Schema(
  {
    consultationId: {
      type: String,
      unique: true,
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
      index: true
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      index: true
    },

    // Schedule & Duration
    scheduledAt: {
      type: Date,
      required: true,
      index: true
    },
    duration: {
      type: Number,
      default: 15 // in minutes
    },
    timeSlot: {
      type: String // e.g. "10:30 AM"
    },

    // Pricing & Financial Breakdown
    consultationFee: {
      type: Number,
      required: true
    },
    discount: {
      type: Number,
      default: 0
    },
    isFreeConsultation: {
      type: Boolean,
      default: false,
      index: true
    },
    platformCommissionRate: {
      type: Number,
      default: 15 // Percentage
    },
    platformCommission: {
      type: Number,
      default: 0
    },
    doctorPayable: {
      type: Number,
      default: 0
    },
    feeSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },

    // Payment Info
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null
    },
    sslTransactionId: {
      type: String,
      index: true,
      default: null
    },
    paymentStatus: {
      type: String,
      enum: ["FREE", "UNPAID", "PENDING", "PAID", "REFUNDED"],
      default: "UNPAID",
      index: true
    },

    // WebRTC Room Identifier & Security
    roomId: {
      type: String,
      unique: true,
      required: true,
      index: true
    },
    roomTokenSecret: {
      type: String,
      select: false
    },

    // Lifecycle Status
    status: {
      type: String,
      enum: ["SCHEDULED", "WAITING", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"],
      default: "SCHEDULED",
      index: true
    },

    // Real-Time Session Telemetry
    patientJoinedAt: { type: Date, default: null },
    doctorJoinedAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    actualDurationSeconds: { type: Number, default: 0 },

    // Clinical Records generated during call
    prescriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Prescription",
      default: null
    },
    doctorNotes: { type: String, default: "" },
    diagnosis: { type: String, default: "" },
    cancellationReason: { type: String, default: null },
    cancelledBy: { type: String, default: null },

    // In-Call Secure Encrypted Chat Logs
    chatMessages: [
      {
        senderRole: { type: String, enum: ["doctor", "patient", "system"] },
        senderName: { type: String },
        text: { type: String },
        timestamp: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

// Compound indexes for optimal queries
videoConsultationSchema.index({ patientId: 1, scheduledAt: -1 });
videoConsultationSchema.index({ doctorId: 1, scheduledAt: -1 });
videoConsultationSchema.index({ status: 1, scheduledAt: 1 });
videoConsultationSchema.index({ roomId: 1, status: 1 });

/**
 * Generate unique Consultation ID (format: VC-YYYY-MMDD-XXXX)
 */
videoConsultationSchema.statics.generateConsultationId = async function () {
  const d = new Date();
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  const count = await this.countDocuments();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `VC-${yr}-${mo}${da}-${String(count + 1).padStart(3, "0")}${rand.toString().slice(0, 2)}`;
};

/**
 * Generate unique Room ID
 */
videoConsultationSchema.statics.generateRoomId = function () {
  return "nrm-room-" + crypto.randomBytes(8).toString("hex");
};

module.exports = mongoose.model("VideoConsultation", videoConsultationSchema);
