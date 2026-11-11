const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    kind: {
      type: String,
      enum: [
        "weight",
        "systolic",
        "diastolic",
        "pulse",
        "temperature",
        "glucose",
      ],
      required: true,
    },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    measuredAt: { type: Date, required: true },
    source: {
      type: String,
      default: "patient_reported",
      enum: ["patient_reported"],
    },
  },
  { timestamps: true },
);
schema.index({ patient: 1, kind: 1, measuredAt: -1 });
module.exports = mongoose.model("HealthMeasurement", schema);
