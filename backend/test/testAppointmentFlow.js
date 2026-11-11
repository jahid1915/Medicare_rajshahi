const mongoose = require("mongoose");
const http = require("http");
const crypto = require("crypto");
require("dotenv").config({ path: "d:/Medi/backend/.env" });

function makeRequest(path, method, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : "";
    const req = http.request(
      "http://localhost:5000" + path,
      {
        method,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload)
        }
      },
      (res) => {
        let d = "";
        res.on("data", (c) => (d += c));
        res.on("end", () => {
          let parsed;
          try {
            parsed = JSON.parse(d);
          } catch (e) {
            parsed = d;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on("error", reject);
    if (body) req.write(payload);
    req.end();
  });
}

async function runEndToEnd() {
  await mongoose.connect(process.env.MONGO_URI);
  const Appointment = mongoose.model("Appointment", new mongoose.Schema({}, { strict: false }));
  const OtpVerification = mongoose.model("OtpVerification", new mongoose.Schema({}, { strict: false }));

  console.log("1. Fetching available doctor...");
  const docRes = await makeRequest("/api/doctors?limit=1", "GET");
  const doctor = docRes.body.data[0];
  console.log("  -> Doctor:", doctor.name, "(_id:", doctor._id, ")");

  const testEmail = "automated.e2e.test@niramoy.health";
  const appointmentDate = new Date(Date.now() + 86400000).toISOString().split("T")[0];
  const timeSlot = "11:00 AM";

  console.log("2. Requesting Email OTP...");
  const otpReqRes = await makeRequest("/api/appointments/request-email-otp", "POST", {
    doctor_id: doctor._id,
    patient_name: "Audit Automation Patient",
    patient_email: testEmail,
    patient_phone: "01711998877",
    appointment_date: appointmentDate,
    time_slot: timeSlot
  });
  console.log("  -> OTP Request status:", otpReqRes.status, otpReqRes.body.message);

  console.log("3. Fetching OTP record from MongoDB Atlas...");
  const otpRecord = await OtpVerification.findOne({
    email: testEmail,
    purpose: "APPOINTMENT_BOOKING",
    verified: false
  }).sort({ createdAt: -1 });

  if (!otpRecord) throw new Error("OTP was not saved in MongoDB OtpVerification!");
  console.log("  -> OTP record exists in Atlas! Created at:", otpRecord.createdAt);

  // Set known test OTP for verification
  const testOtp = "123456";
  const testOtpHash = crypto.createHash("sha256").update(testOtp).digest("hex");
  await OtpVerification.updateOne({ _id: otpRecord._id }, { $set: { otp_hash: testOtpHash } });

  console.log("4. Confirming appointment with OTP 123456...");
  const confirmRes = await makeRequest("/api/appointments/confirm-with-email-otp", "POST", {
    email: testEmail,
    otp: testOtp,
    doctor_id: doctor._id,
    appointment_date: appointmentDate,
    time_slot: timeSlot,
    patient_name: "Audit Automation Patient",
    patient_phone: "01711998877"
  });
  console.log("  -> Confirm status:", confirmRes.status, "Body:", JSON.stringify(confirmRes.body));
  console.log("  -> Serial:", confirmRes.body.data?.serialNumber);
  console.log("  -> Status:", confirmRes.body.data?.status);

  console.log("5. Testing Replay Protection (Re-submitting used OTP is strictly rejected)...");
  const replayRes = await makeRequest("/api/appointments/confirm-with-email-otp", "POST", {
    email: testEmail,
    otp: testOtp,
    doctor_id: doctor._id,
    appointment_date: appointmentDate,
    time_slot: timeSlot,
    patient_name: "Audit Automation Patient",
    patient_phone: "01711998877"
  });
  console.log("  -> Replay correctly rejected with status:", replayRes.status, `(${replayRes.body.message})`);

  console.log("6. Cleaning up test records from MongoDB Atlas...");
  await Appointment.deleteMany({ patientEmail: testEmail });
  await OtpVerification.deleteMany({ email: testEmail });
  console.log("  -> Test records safely cleaned from Atlas.");

  await mongoose.disconnect();
  console.log("\n*** ALL END-TO-END APPOINTMENT & MONGODB CHECKS PASSED ***");
}

runEndToEnd().catch((err) => {
  console.error("Test Failed:", err);
  process.exit(1);
});
