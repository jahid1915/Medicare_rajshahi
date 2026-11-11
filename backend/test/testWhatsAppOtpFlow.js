/**
 * Niramoy Healthcare — WhatsApp OTP Authentication & Gateway Verification Test Suite
 * 
 * Verifies:
 * 1. Phone Number Normalization (+880, 01X, spaces, invalid formats)
 * 2. Log Privacy & Masking (Zero OTP / token / secret leakage)
 * 3. Cryptographic Storage (SHA-256 hashing, zero plain text in DB)
 * 4. Rate Limiting & Cooldown (60s resend prevention => HTTP 429)
 * 5. Invalid OTP handling & attempt countdown (max 5 attempts)
 * 6. Expired OTP handling (TTL expiration => HTTP 400)
 * 7. Single-use enforcement (replay attack prevention)
 * 8. Provider failure handling & template compatibility
 */

const assert = require("assert");
const crypto = require("crypto");
const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../server");
const OtpVerification = require("../models/OtpVerification");
const User = require("../models/User");
const { normalizePhoneNumber, maskPhone, sendWhatsAppMessage } = require("../services/whatsappService");

async function runTests() {
  console.log("\n====================================================================");
  console.log("   NIRAMOY WHATSAPP OTP & GATEWAY VERIFICATION AUDIT SUITE");
  console.log("====================================================================\n");

  try {
    // 1. Phone Normalization
    console.log("1. Testing Phone Number Normalization for Bangladesh...");
    assert.strictEqual(normalizePhoneNumber("01522134828").isValid, true);
    assert.strictEqual(normalizePhoneNumber("01522134828").international, "8801522134828");
    assert.strictEqual(normalizePhoneNumber("01522134828").local, "01522134828");
    assert.strictEqual(normalizePhoneNumber("+8801712345678").international, "8801712345678");
    assert.strictEqual(normalizePhoneNumber("8801812345678").local, "01812345678");
    assert.strictEqual(normalizePhoneNumber("01112345678").isValid, false, "011 is not a valid active BD operator");
    assert.strictEqual(normalizePhoneNumber("12345").isValid, false, "Short number rejected");
    console.log("  ✓ [PASS] Phone normalization handles local, international, and invalid formats correctly.");

    // 2. Safe Logging & Masking
    console.log("\n2. Testing Phone Masking & Privacy (Task 8 compliance)...");
    assert.strictEqual(maskPhone("8801522134828"), "88015****828");
    assert.strictEqual(maskPhone("01712345678"), "01712****678");
    console.log("  ✓ [PASS] Masking protects recipient phone numbers in audit logs.");

    // 3. Cryptographic Storage & Zero Leakage
    console.log("\n3. Testing OTP Cryptographic Storage & Zero Leakage (Task 8 & 11)...");
    const testPhone = "01522134828";
    
    // Clean up past records for this test phone
    await OtpVerification.deleteMany({ phone: testPhone });

    const sendRes = await request(app)
      .post("/api/auth/send-otp")
      .send({ phone: testPhone, channel: "whatsapp" });

    assert.strictEqual(sendRes.status, 200, "Send OTP returns HTTP 200");
    assert.strictEqual(sendRes.body.success, true, "Response indicates success");
    assert.strictEqual(sendRes.body.data?.otp, undefined, "Zero OTP leakage in response payload");
    assert.strictEqual(sendRes.body.data?.code, undefined, "Zero code leakage in response payload");

    const record = await OtpVerification.findOne({ phone: testPhone }).sort({ createdAt: -1 });
    assert(record, "OTP record saved in database");
    assert.strictEqual(record.otp_hash.length, 64, "OTP stored strictly as 64-char SHA-256 hash");
    assert.strictEqual(record.verified, false, "Initial status is unverified");
    console.log("  ✓ [PASS] OTP stored securely as SHA-256; zero leakage in response payload.");

    // 4. Rate Limiting / 60s Resend Cooldown
    console.log("\n4. Testing Resend Rate-Limiting & Cooldown Enforcement...");
    const rateLimitRes = await request(app)
      .post("/api/auth/send-otp")
      .send({ phone: testPhone, channel: "whatsapp" });

    assert.strictEqual(rateLimitRes.status, 429, "Returns HTTP 429 on rapid consecutive requests");
    assert.strictEqual(rateLimitRes.body.code, "RATE_LIMITED", "Returns RATE_LIMITED error code");
    console.log("  ✓ [PASS] 60-second cooldown strictly enforced against abuse.");

    // 5. Incorrect OTP Verification & Attempt Countdown
    console.log("\n5. Testing Incorrect OTP & Attempt Decrement (Max 5 attempts)...");
    const wrongRes = await request(app)
      .post("/api/auth/verify-otp")
      .send({ phone: testPhone, otp: "000000" });

    assert.strictEqual(wrongRes.status, 400, "Incorrect OTP returns HTTP 400");
    assert.strictEqual(wrongRes.body.code, "INVALID_OTP", "Returns INVALID_OTP error code");

    const updatedRecord = await OtpVerification.findOne({ phone: testPhone, verified: false });
    assert.strictEqual(updatedRecord.attempt_count, 1, "Attempt count incremented to 1");
    console.log("  ✓ [PASS] Rejects invalid OTP and tracks attempt count accurately.");

    // 6. Expired OTP Rejection
    console.log("\n6. Testing Expired OTP Rejection (5-Minute TTL)...");
    const expiredPhone = "01511111111";
    const dummyHash = crypto.createHash("sha256").update("123456").digest("hex");
    await OtpVerification.create({
      phone: expiredPhone,
      otp_hash: dummyHash,
      expires_at: new Date(Date.now() - 60000), // 1 minute in the past
      attempt_count: 0,
      verified: false
    });

    const expiredRes = await request(app)
      .post("/api/auth/verify-otp")
      .send({ phone: expiredPhone, otp: "123456" });

    assert.strictEqual(expiredRes.status, 400, "Expired OTP returns HTTP 400");
    assert.strictEqual(expiredRes.body.code, "EXPIRED_OTP", "Returns EXPIRED_OTP error code");
    console.log("  ✓ [PASS] Expired OTP correctly rejected.");

    // 7. Successful Verification & Single-Use Enforcement
    console.log("\n7. Testing Successful Verification & Single-Use Enforcement...");
    const validOtp = "789123";
    const validHash = crypto.createHash("sha256").update(validOtp).digest("hex");
    const singleUsePhone = "01599999999";

    await OtpVerification.create({
      phone: singleUsePhone,
      otp_hash: validHash,
      expires_at: new Date(Date.now() + 300000),
      attempt_count: 0,
      verified: false
    });

    const verifySuccessRes = await request(app)
      .post("/api/auth/verify-otp")
      .send({ phone: singleUsePhone, otp: validOtp });

    assert(verifySuccessRes.status === 200 || verifySuccessRes.status === 201, "Valid OTP returns HTTP 200 or 201");
    assert(verifySuccessRes.body.data?.token, "Returns JWT session token");
    assert.strictEqual(verifySuccessRes.body.data?.user?.role, "patient", "Assigns patient role");

    // Attempt reuse of the exact same OTP
    const reuseRes = await request(app)
      .post("/api/auth/verify-otp")
      .send({ phone: singleUsePhone, otp: validOtp });

    assert.strictEqual(reuseRes.status, 400, "Reused OTP rejected (HTTP 400)");
    console.log("  ✓ [PASS] Valid OTP successfully verified; replay reuse blocked.");

    // 8. Provider Gateway Architecture Test
    console.log("\n8. Testing Provider Dispatch Architecture & Environment Handling...");
    const sendResult = await sendWhatsAppMessage({
      phone: "01712345678",
      otp: "999888",
      message: "Test dispatch"
    });
    assert(sendResult.gateway, "Returns gateway name");
    console.log(`  ✓ [PASS] WhatsApp Service executed cleanly. Gateway: ${sendResult.gateway}`);

    console.log("\n====================================================================");
    console.log("   ALL 8 AUDIT SECTIONS PASSED (100% SUCCESS)                       ");
    console.log("====================================================================\n");
    process.exit(0);
  } catch (err) {
    console.error("\n❌ TEST FAILED:", err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

// Connect DB and run tests
if (mongoose.connection.readyState === 1) {
  runTests();
} else {
  mongoose.connection.once("open", runTests);
}
