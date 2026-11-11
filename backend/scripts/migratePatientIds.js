const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");
const crypto = require("crypto");

dotenv.config({ path: path.resolve(__dirname, "../.env") });
const connectDB = require("../config/db");
const User = require("../models/User");
const HealthShare = require("../models/HealthShare");

function hash(val) {
  return crypto.createHash("sha256").update(val).digest("hex");
}

async function runMigration() {
  console.log("=== NIRAMOY PATIENT ID & HEALTH PASSPORT MIGRATION ===");
  await connectDB();

  const patients = await User.find({ role: "patient" });
  console.log(`Found ${patients.length} patient records in database.`);

  let updatedPatientIds = 0;
  let createdPrimaryQRs = 0;

  for (const patient of patients) {
    let modified = false;

    // 1. Assign permanent Patient ID if missing
    if (!patient.patient_id) {
      const year = patient.createdAt ? new Date(patient.createdAt).getFullYear() : 2026;
      const randomSuffix = Math.floor(10000 + Math.random() * 90000);
      patient.patient_id = `NIR-RAJ-${year}-${randomSuffix}`;
      modified = true;
      updatedPatientIds++;
    }

    if (modified) {
      await patient.save();
    }

    // 2. Ensure Primary Health Passport QR exists
    const existingPrimary = await HealthShare.findOne({
      patient: patient._id,
      isPrimaryPersonalQR: true,
      revokedAt: null
    });

    if (!existingPrimary) {
      const token = crypto.randomBytes(32).toString("base64url");
      await HealthShare.create({
        publicId: crypto.randomUUID(),
        patient: patient._id,
        tokenHash: hash(token),
        label: "Personal Medical Health Passport",
        isPrimaryPersonalQR: true,
        accessModePolicy: "doctor_approval_required",
        allowEmergencyRequests: true,
        fields: [
          "allergies",
          "existing_conditions",
          "current_medications",
          "medical_history",
          "blood_group",
          "emergency_contact_name",
          "emergency_contact_phone"
        ],
        expiresAt: new Date(Date.now() + 365 * 24 * 3600000) // 1 year auto-renewing
      });
      createdPrimaryQRs++;
    }
  }

  console.log(`✅ Migration complete:`);
  console.log(`   - Assigned ${updatedPatientIds} permanent Patient IDs`);
  console.log(`   - Initialized ${createdPrimaryQRs} permanent Personal Medical QR credentials`);

  process.exit(0);
}

runMigration().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});

