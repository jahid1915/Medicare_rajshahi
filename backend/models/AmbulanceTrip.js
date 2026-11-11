const mongoose = require("mongoose");
const crypto = require("crypto");
const schema = new mongoose.Schema(
  {
    tripNumber: {
      type: String,
      unique: true,
      default: () => "TRIP-" + crypto.randomUUID(),
    },
    requestKey: { type: String, required: true },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ambulanceId: { type: String, required: true },
    pickup: { type: String, required: true, maxlength: 500 },
    destination: { type: String, required: true, maxlength: 500 },
    contactName: { type: String, required: true, maxlength: 100 },
    contactPhone: { type: String, required: true, maxlength: 30 },
    status: {
      type: String,
      enum: [
        "requested",
        "accepted",
        "arriving",
        "picked_up",
        "completed",
        "cancelled",
      ],
      default: "requested",
    },
    history: [
      {
        status: String,
        at: { type: Date, default: Date.now },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      },
    ],
    fareMinor: { type: Number, default: null },
    paymentStatus: { type: String, enum: ["unbilled"], default: "unbilled" },
  },
  { timestamps: true },
);
schema.index({ patient: 1, requestKey: 1 }, { unique: true });
schema.index({ driver: 1, status: 1, createdAt: -1 });
schema.index({ patient: 1, createdAt: -1 });
module.exports = mongoose.model("AmbulanceTrip", schema);
