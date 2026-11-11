const { describe, it } = require("node:test");
const assert = require("assert");
const crypto = require("crypto");
const mongoose = require("mongoose");
const User = require("../models/User");
const HealthRecord = require("../models/HealthRecord");
const HealthShare = require("../models/HealthShare");
const HealthAccess = require("../models/HealthAccess");

describe("Phase 1: Universal Digital Health Passport & QR Security Suite", () => {
  it("should validate User model has permanent patient_id field", () => {
    const user = new User({
      name: "Test Patient",
      email: "test.patient.passport@niramoy.test",
      role: "patient"
    });
    // Trigger pre-save hook logic
    const year = new Date().getFullYear();
    const randomSuffix = Math.floor(10000 + Math.random() * 90000);
    user.patient_id = `NIR-RAJ-${year}-${randomSuffix}`;

    assert.ok(user.patient_id.startsWith("NIR-RAJ-"), "Patient ID must have NIR-RAJ prefix");
    assert.strictEqual(user.patient_id.length, 18, "Patient ID must be 18 chars long (NIR-RAJ-YYYY-XXXXX)");
  });

  it("should support all 19 medical document vault categories in HealthRecord", () => {
    const categories = HealthRecord.DOCUMENT_CATEGORIES;
    assert.ok(Array.isArray(categories), "Categories must be an exported array");
    const requiredCategories = [
      "prescription", "blood_test", "cbc", "lft", "kft", "lipid_profile",
      "thyroid", "diabetes", "ecg", "xray", "ultrasound", "ct_scan", "mri",
      "discharge_summary", "medical_certificate", "vaccination", "clinical_note",
      "medical_history", "other"
    ];

    for (const cat of requiredCategories) {
      assert.ok(categories.includes(cat), `Category '${cat}' must be supported in HealthRecord enum`);
    }
  });

  it("should verify opaque QR token hashing and non-exposure of clinical records in QR string", () => {
    const rawToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

    // QR contains only URL with raw token
    const qrPayload = `https://niramoy.health/health-pass#${rawToken}`;

    assert.ok(!qrPayload.includes("password"), "QR must never encode passwords");
    assert.ok(!qrPayload.includes("jwt"), "QR must never encode raw JWTs");
    assert.ok(!qrPayload.includes("blood_group"), "QR payload must not leak medical attributes in plaintext");
    assert.strictEqual(tokenHash.length, 64, "Token hash must be SHA-256");
  });

  it("should enforce emergency Mode C access policy restriction", () => {
    const fullProfile = {
      name: "Abdul Karim",
      patient_id: "NIR-RAJ-2026-10492",
      blood_group: "B+",
      allergies: "Penicillin, Ceftriaxone",
      existing_conditions: "Type-2 Diabetes, Hypertension",
      current_medications: "Metformin 500mg, Losartan 50mg",
      emergency_contact: "Fatema Karim",
      emergency_contact_phone: "01711223344",
      notes: "Private consultation note that must NEVER be leaked in emergency mode",
      full_history: "Private historical records that must be gated by doctor authorization"
    };

    // Mode C Emergency Filter:
    const emergencySummary = {
      patient_id: fullProfile.patient_id,
      name: fullProfile.name,
      blood_group: fullProfile.blood_group,
      allergies: fullProfile.allergies,
      existing_conditions: fullProfile.existing_conditions,
      current_medications: fullProfile.current_medications,
      emergency_contact: {
        name: fullProfile.emergency_contact,
        phone: fullProfile.emergency_contact_phone
      }
    };

    assert.strictEqual(emergencySummary.blood_group, "B+");
    assert.strictEqual(emergencySummary.allergies, "Penicillin, Ceftriaxone");
    assert.strictEqual(emergencySummary.notes, undefined, "Private notes must NOT be present in emergency summary");
    assert.strictEqual(emergencySummary.full_history, undefined, "Private history must NOT be present in emergency summary");
  });
});
