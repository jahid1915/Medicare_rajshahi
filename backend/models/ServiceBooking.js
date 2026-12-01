const mongoose = require("mongoose");

const serviceBookingSchema = new mongoose.Schema(
  {
    bookingRef: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    serviceType: {
      type: String,
      enum: [
        "diagnostic_test",
        "hospital_bed",
        "ambulance",
        "blood_request",
        "blood_home_collection"
      ],
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true
    },
    patientName: { type: String, required: true, trim: true },
    patientPhone: { type: String, required: true, trim: true, index: true },
    patientEmail: { type: String, default: "", trim: true, lowercase: true, index: true },

    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      default: null,
      index: true
    },
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Diagnostic",
      default: null,
      index: true
    },
    facilityName: { type: String, default: "", trim: true },
    facilityAddress: { type: String, default: "", trim: true },

    serviceTitle: { type: String, default: "", trim: true },
    items: [
      {
        name: { type: String, trim: true },
        fee: { type: Number, default: 0 }
      }
    ],
    isHomeService: { type: Boolean, default: false },
    homeServiceFee: { type: Number, default: 0 },
    address: { type: String, default: "", trim: true },
    preferredDate: { type: String, default: "", trim: true },
    preferredTime: { type: String, default: "", trim: true },
    notes: { type: String, default: "", trim: true },

    totalAmount: { type: Number, default: 0 },
    currency: { type: String, default: "BDT" },
    paymentMethod: {
      type: String,
      enum: ["sslcommerz", "cod", "pay_at_facility", "free"],
      default: "sslcommerz"
    },
    paymentStatus: {
      type: String,
      enum: ["PENDING", "PAID", "UNPAID", "FAILED", "CANCELLED"],
      default: "PENDING",
      index: true
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
      default: null
    },
    transactionId: { type: String, default: "", index: true },

    status: {
      type: String,
      enum: ["PENDING_PAYMENT", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "FAILED"],
      default: "PENDING_PAYMENT",
      index: true
    },

    // Direct Diagnostic Lab / Clinical Report delivery fields
    reportStatus: {
      type: String,
      enum: ["NONE", "PENDING", "READY"],
      default: "NONE"
    },
    reportRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "HealthRecord",
      default: null
    },
    reportRecordPublicId: { type: String, default: "" },
    reportFileUrl: { type: String, default: "" },
    reportFileName: { type: String, default: "" },
    reportMimeType: { type: String, default: "" },
    reportNotes: { type: String, default: "" },
    reportSentAt: { type: Date, default: null },
    reportSentBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    emailDelivered: { type: Boolean, default: false },
    whatsappDelivered: { type: Boolean, default: false },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  {
    timestamps: true,
    collection: "service_bookings"
  }
);

serviceBookingSchema.index({ patientId: 1, serviceType: 1, createdAt: -1 });
serviceBookingSchema.index({ patientPhone: 1, serviceType: 1, createdAt: -1 });
serviceBookingSchema.index({ patientEmail: 1, serviceType: 1, createdAt: -1 });
serviceBookingSchema.index({ facilityId: 1, serviceType: 1, createdAt: -1 });

module.exports = mongoose.model("ServiceBooking", serviceBookingSchema);
