const mongoose = require("mongoose");
const crypto = require("crypto");
function fail(message, statusCode = 422) {
  return Object.assign(new Error(message), { statusCode });
}
function id(value) {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value))
    throw fail("Invalid record identifier");
  return new mongoose.Types.ObjectId(value);
}
function text(value, max = 500, required = false) {
  if (value === undefined && !required) return "";
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    throw fail("Invalid text field");
  return value.trim();
}
function number(value, min, max, integral = false) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    (integral && !Number.isInteger(value))
  )
    throw fail("Invalid numeric field");
  return value;
}
function paging(query) {
  const page = Number(query.page || 1),
    limit = Number(query.limit || 20);
  number(page, 1, 10000, true);
  number(limit, 1, 100, true);
  return { page, limit, skip: (page - 1) * limit };
}
function escaped(value) {
  return text(value, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function patientAppointments(patient) {
  return { $or: [{ patientId: patient }, { patient_id: patient }] };
}
function doctorAppointments(doctor) {
  return { $or: [{ doctorId: doctor }, { doctor_id: doctor }] };
}
function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
async function doctorFor(user) {
  if (!["doctor", "specialist_doctor"].includes(user.role))
    throw fail("Doctor access required", 403);
  const doctor = await require("../models/Doctor").findOne({
    user_id: user._id,
  });
  if (!doctor) throw fail("A verified account-to-doctor link is required", 403);
  return doctor;
}
async function pharmaciesFor(user) {
  if (!["pharmacy_owner", "pharmacist"].includes(user.role))
    throw fail("Pharmacy access required", 403);
  return require("../models/Pharmacy")
    .find({
      $or: [
        { owner_id: user._id },
        { owner_user_id: user._id },
        { ownerUserId: user._id },
        ...(user.pharmacy_id ? [{ _id: user.pharmacy_id }] : []),
      ],
    })
    .select(
      "_id name address area phone email license_number opening_hours delivery_available delivery_fee free_delivery_above is_verified is_active delivery_areas",
    )
    .lean();
}
module.exports = {
  fail,
  id,
  text,
  number,
  paging,
  escaped,
  patientAppointments,
  doctorAppointments,
  hash,
  doctorFor,
  pharmaciesFor,
};
