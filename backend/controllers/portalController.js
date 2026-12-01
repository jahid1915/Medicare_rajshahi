const mongoose = require("mongoose");
const crypto = require("crypto");
const User = require("../models/User"),
  Appointment = require("../models/Appointment"),
  Prescription = require("../models/Prescription"),
  Payment = require("../models/Payment");
const Doctor = require("../models/Doctor"),
  Pharmacy = require("../models/Pharmacy"),
  Inventory = require("../models/PharmacyInventory"),
  Order = require("../models/PharmacyOrder");
const HealthRecord = require("../models/HealthRecord"),
  Measurement = require("../models/HealthMeasurement"),
  HealthShare = require("../models/HealthShare"),
  Trip = require("../models/AmbulanceTrip"),
  Tracking = require("../models/AmbulanceTracking");
const Schedule = require("../models/DoctorSchedule"),
  Ledger = require("../models/LedgerEntry"),
  Audit = require("../models/AuditLog");
const {
  fail,
  id,
  text,
  number,
  paging,
  escaped,
  patientAppointments,
  doctorAppointments,
  doctorFor,
  pharmaciesFor,
} = require("../utils/portal");
const { minor } = require("../utils/finance");
const { successResponse } = require("../utils/responseHelper");
const wrap = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (e) {
    next(e);
  }
};
const RX =
  "prescription_number patient_id doctor_id appointment_id doctor_name doctor_specialization diagnosis chief_complaints vitals medicines tests_advised advice follow_up_date source_type is_verified createdAt";
const APPT =
  "appointmentId serialNumber patientId patient_id patientName patient_name doctorId doctor_id branchId branch_id facility_id appointmentDate time_slot consultationFee status paymentStatus consultationReason completed_at createdAt";
const PAYMENT =
  "payment_number amount currency status service_type payment_method createdAt paid_at fee_snapshot appointmentId";
exports.account = wrap(async (req, res) => {
  successResponse(
    res,
    await User.findById(req.user._id)
      .select(
        "name phone email role is_verified emergency_contact_name emergency_contact_phone",
      )
      .lean(),
  );
});
exports.updateAccount = wrap(async (req, res) => {
  const user = await User.findById(req.user._id);
  for (const field of [
    "name",
    "emergency_contact_name",
    "emergency_contact_phone",
  ])
    if (req.body[field] !== undefined)
      user[field] = text(
        req.body[field],
        field === "emergency_contact_phone" ? 30 : 100,
        field === "name",
      );
  await user.save();
  successResponse(res, { updated: true });
});
async function list(Model, filter, req, projection, populates = []) {
  const { page, limit, skip } = paging(req.query);
  if (req.query.status && req.query.status !== "all")
    filter.status = new RegExp(
      "^" + escaped(text(req.query.status, 40)) + "$",
      "i",
    );
  let q = Model.find(filter)
    .select(projection)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit);
  for (const p of populates) q = q.populate(p);
  const [rows, total] = await Promise.all([
    q.lean(),
    Model.countDocuments(filter),
  ]);
  return { rows, total, page, limit };
}
async function earnings(providerIds) {
  const [totals, daily] = await Promise.all([
    Ledger.aggregate([
      {
        $match: {
          providerId: { $in: providerIds },
          environment: "live",
          kind: "payment_verified",
        },
      },
      {
        $group: {
          _id: null,
          grossMinor: { $sum: "$grossMinor" },
          feeMinor: { $sum: "$feeMinor" },
          providerMinor: { $sum: "$providerMinor" },
          count: { $sum: 1 },
        },
      },
    ]),
    Ledger.aggregate([
      {
        $match: {
          providerId: { $in: providerIds },
          environment: "live",
          kind: "payment_verified",
          occurredAt: { $gte: new Date(Date.now() - 30 * 86400000) },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              date: "$occurredAt",
              format: "%Y-%m-%d",
              timezone: "Asia/Dhaka",
            },
          },
          value: { $sum: "$providerMinor" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  return {
    totals: totals[0] || {
      grossMinor: 0,
      feeMinor: 0,
      providerMinor: 0,
      count: 0,
    },
    daily,
    payouts: null,
    settlements: null,
  };
}
exports.patientSummary = wrap(async (req, res) => {
  const own = patientAppointments(req.user._id),
    upcoming = {
      $and: [
        own,
        {
          appointmentDate: { $gte: new Date() },
          status: {
            $nin: [
              "CANCELLED",
              "cancelled",
              "COMPLETED",
              "completed",
              "EXPIRED",
            ],
          },
        },
      ],
    };
  const [
    profile,
    appointments,
    orders,
    prescriptions,
    pendingPayments,
    records,
    measurements,
    upcomingCount,
    primaryShare,
    recentVitals,
  ] = await Promise.all([
    User.findById(req.user._id)
      .select(
        "name phone address patient_id blood_group allergies existing_conditions current_medications is_verified emergency_contact_name emergency_contact_phone",
      )
      .lean(),
    Appointment.find(upcoming)
      .select(APPT)
      .populate("doctorId", "name specialty imageUrl")
      .populate("doctor_id", "name specialty")
      .populate("branchId", "name address")
      .sort({ appointmentDate: 1 })
      .limit(5)
      .lean(),
    Order.countDocuments({ patient_id: req.user._id }),
    Prescription.find({ patient_id: req.user._id })
      .select(RX)
      .sort({ createdAt: -1 })
      .limit(3)
      .lean(),
    Payment.countDocuments({
      patient_id: req.user._id,
      status: { $in: ["pending", "PENDING", "initiated"] },
    }),
    HealthRecord.countDocuments({ patient: req.user._id, deletedAt: null }),
    Measurement.countDocuments({ patient: req.user._id }),
    Appointment.countDocuments(upcoming),
    HealthShare.findOne({
      patient: req.user._id,
      $or: [{ isPrimaryPersonalQR: true }, { is_primary: true }],
      revokedAt: null,
    })
      .select("+rawToken +tokenHash")
      .sort({ createdAt: -1 })
      .lean(),
    Measurement.find({ patient: req.user._id })
      .sort({ measuredAt: -1 })
      .limit(6)
      .lean(),
  ]);
  successResponse(res, {
    profile,
    appointments,
    prescriptions,
    healthPass: primaryShare
      ? {
          publicId: primaryShare.publicId,
          token: primaryShare.rawToken || null,
          expiresAt: primaryShare.expiresAt,
          recordIds: primaryShare.recordIds || [],
          prescriptionIds: primaryShare.prescriptionIds || []
        }
      : null,
    recentVitals: recentVitals || [],
    stats: {
      upcoming: upcomingCount,
      orders,
      pendingPayments,
      records,
      measurements,
    },
  });
});
exports.patientList = wrap(async (req, res) => {
  const p = req.user._id,
    k = req.params.collection;
  let result;
  if (k === "appointments") {
    const filter = patientAppointments(p);
    if (req.query.search) {
      const docs = await Doctor.find({
        name: { $regex: escaped(req.query.search), $options: "i" },
      })
        .select("_id")
        .limit(100)
        .lean();
      filter.$and = [
        {
          $or: [
            { doctorId: { $in: docs.map((d) => d._id) } },
            { doctor_id: { $in: docs.map((d) => d._id) } },
            {
              appointmentId: {
                $regex: escaped(req.query.search),
                $options: "i",
              },
            },
          ],
        },
      ];
    }
    result = await list(Appointment, filter, req, APPT, [
      { path: "doctorId", select: "name specialty imageUrl" },
      { path: "doctor_id", select: "name specialty" },
      { path: "branchId", select: "name address" },
      { path: "facility_id", select: "name" },
    ]);
  } else if (k === "orders") {
    result = await list(
      Order,
      { patient_id: p },
      req,
      "-__v -prescription_image",
      [
        { path: "pharmacy_id", select: "name phone address area city" },
        { path: "original_pharmacy_id", select: "name area phone" },
        { path: "prescription_id", select: "prescription_number doctor_name" },
      ],
    );
    const { buildDefaultTracking } = require("../services/pharmacyOrderLifecycle");
    result.rows = (result.rows || []).map((o) => ({
      ...o,
      tracking: buildDefaultTracking(o),
    }));
  } else if (k === "prescriptions")
    result = await list(Prescription, { patient_id: p }, req, RX);
  else if (k === "payments")
    result = await list(Payment, { patient_id: p }, req, PAYMENT);
  else if (k === "notifications")
    result = await list(
      require("../models/Notification"),
      { user_id: p },
      req,
      "title message type is_read createdAt",
    );
  else if (k === "trips")
    result = await list(
      Trip,
      { patient: p },
      req,
      "tripNumber driver ambulanceId pickup destination status createdAt contactName contactPhone history paymentStatus fareMinor",
      [{ path: "driver", select: "name phone" }],
    );
  else throw fail("Unknown collection", 404);
  successResponse(res, result);
});
exports.timeline = wrap(async (req, res) => {
  const { page, limit, skip } = paging(req.query),
    p = req.user._id;
  const pipeline = [
    { $match: patientAppointments(p) },
    {
      $project: {
        title: { $ifNull: ["$appointmentId", "Appointment"] },
        kind: { $literal: "appointment" },
        date: "$appointmentDate",
        status: "$status",
        verification: { $literal: "appointment_record" },
      },
    },
    {
      $unionWith: {
        coll: HealthRecord.collection.name,
        pipeline: [
          { $match: { patient: p, deletedAt: null } },
          {
            $project: {
              title: 1,
              kind: 1,
              date: "$eventDate",
              verification: 1,
            },
          },
        ],
      },
    },
    {
      $unionWith: {
        coll: Prescription.collection.name,
        pipeline: [
          { $match: { patient_id: p } },
          {
            $project: {
              title: "$prescription_number",
              kind: { $literal: "prescription" },
              date: "$createdAt",
              verification: {
                $cond: ["$is_verified", "doctor_approved", "patient_reported"],
              },
            },
          },
        ],
      },
    },
    { $sort: { date: -1, _id: -1 } },
    {
      $facet: {
        rows: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    },
  ];
  const [result] = await Appointment.aggregate(pipeline);
  successResponse(res, {
    rows: result.rows,
    total: result.total[0]?.count || 0,
    page,
    limit,
  });
});
exports.doctorSummary = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user),
    filter = doctorAppointments(doctor._id);
  const [appointments, total, completed, prescriptions, schedules, finance] =
    await Promise.all([
      Appointment.find({
        $and: [
          filter,
          {
            appointmentDate: { $gte: new Date() },
            status: {
              $nin: ["CANCELLED", "cancelled", "COMPLETED", "completed"],
            },
          },
        ],
      })
        .select(APPT)
        .sort({ appointmentDate: 1 })
        .limit(6)
        .lean(),
      Appointment.countDocuments(filter),
      Appointment.countDocuments({
        $and: [filter, { status: { $in: ["COMPLETED", "completed"] } }],
      }),
      Prescription.countDocuments({ doctor_id: doctor._id }),
      Schedule.find({ doctorId: doctor._id })
        .populate("branchId", "name address")
        .limit(100)
        .lean(),
      earnings([doctor._id]),
    ]);
  const [branches, upcoming] = await Promise.all([
    require("../models/DoctorBranch")
      .find({ doctorId: doctor._id, active: true })
      .select("name address")
      .limit(100)
      .lean(),
    Appointment.countDocuments({
      $and: [
        filter,
        {
          appointmentDate: { $gte: new Date() },
          status: {
            $nin: ["CANCELLED", "cancelled", "COMPLETED", "completed"],
          },
        },
      ],
    }),
  ]);
  successResponse(res, {
    profile: doctor,
    appointments,
    schedules,
    branches,
    finance,
    stats: { appointments: total, completed, prescriptions, upcoming },
  });
});
exports.doctorList = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user),
    k = req.params.collection;
  let result;
  if (k === "appointments" || k === "consultations") {
    const filter = doctorAppointments(doctor._id);
    if (req.query.date)
      filter.appointmentDate = require("../utils/finance").dateRange({
        range: "custom",
        startDate: req.query.date,
        endDate: req.query.date,
      });
    if (k === "consultations")
      filter.$and = [{ status: { $in: ["COMPLETED", "completed"] } }];
    if (req.query.search)
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            {
              patientName: { $regex: escaped(req.query.search), $options: "i" },
            },
            {
              patient_name: {
                $regex: escaped(req.query.search),
                $options: "i",
              },
            },
            {
              appointmentId: {
                $regex: escaped(req.query.search),
                $options: "i",
              },
            },
          ],
        },
      ];
    result = await list(Appointment, filter, req, APPT, [
      { path: "patientId", select: "name" },
      { path: "patient_id", select: "name" },
      { path: "branchId", select: "name address" },
    ]);
  } else if (k === "prescriptions")
    result = await list(Prescription, { doctor_id: doctor._id }, req, RX, [
      { path: "patient_id", select: "name" },
    ]);
  else if (k === "transactions")
    result = await list(
      Ledger,
      { providerId: doctor._id, environment: "live" },
      req,
      "category grossMinor feeMinor providerMinor occurredAt settlementStatus environment",
    );
  else if (k === "notifications")
    result = await list(
      require("../models/Notification"),
      { user_id: req.user._id },
      req,
      "title message type is_read createdAt",
    );
  else if (k === "schedule")
    result = await list(
      Schedule,
      { doctorId: doctor._id },
      req,
      "branchId dayOfWeek dayName startTime endTime slotDuration maxPatients consultationType active",
      [{ path: "branchId", select: "name address" }],
    );
  else throw fail("Unknown collection", 404);
  successResponse(res, result);
});
exports.doctorCalendar = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user),
    month = text(req.query.month, 7, true);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw fail("Choose a valid calendar month");
  const [year, n] = month.split("-").map(Number);
  if (year < 2000 || year > 2100)
    throw fail("Calendar year is outside the supported range");
  const start = new Date(month + "-01T00:00:00+06:00"),
    end = new Date(Date.UTC(year, n, 1) - 21600000);
  const rows = await Appointment.aggregate([
    {
      $match: {
        $and: [
          doctorAppointments(doctor._id),
          { appointmentDate: { $gte: start, $lt: end } },
        ],
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            date: "$appointmentDate",
            format: "%Y-%m-%d",
            timezone: "Asia/Dhaka",
          },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  successResponse(res, { rows, month, timeZone: "Asia/Dhaka" });
});
exports.doctorAppointment = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user),
    appointment = await Appointment.findOne({
      _id: id(req.params.id),
      ...doctorAppointments(doctor._id),
    });
  if (!appointment) throw fail("Assigned appointment not found", 404);
  const next = req.body.status,
    current = appointment.status.toUpperCase(),
    allowed = {
      CONFIRMED: ["WAITING", "IN_PROGRESS", "CANCELLED"],
      WAITING: ["IN_PROGRESS", "NO_SHOW", "CANCELLED"],
      IN_PROGRESS: ["COMPLETED"],
    };
  if (!allowed[current]?.includes(next))
    throw fail("Appointment transition is not allowed", 409);
  const changed = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: appointment.status },
    {
      $set: {
        status: next,
        ...(next === "COMPLETED" ? { completed_at: new Date() } : {}),
        ...(next === "CANCELLED"
          ? {
              cancelled_at: new Date(),
              cancel_reason: text(req.body.reason, 500, true),
            }
          : {}),
      },
    },
    { new: true },
  );
  if (!changed) throw fail("Appointment changed; reload and retry", 409);
  successResponse(res, { updated: true });
});
exports.doctorNote = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user),
    appointment = await Appointment.findOne({
      _id: id(req.body.appointmentId),
      ...doctorAppointments(doctor._id),
    });
  if (!appointment) throw fail("Assigned appointment not found", 404);
  if (
    ["CANCELLED", "EXPIRED", "PENDING_PAYMENT"].includes(
      appointment.status.toUpperCase(),
    )
  )
    throw fail(
      "Clinical notes require an active or completed appointment",
      409,
    );
  const record = await HealthRecord.create({
    patient: appointment.patientId || appointment.patient_id,
    publicId: crypto.randomUUID(),
    title: text(req.body.title, 150, true),
    kind: "clinical_note",
    notes: text(req.body.notes, 4000, true),
    eventDate: new Date(),
    verification: "doctor_approved",
    approvedBy: req.user._id,
  });
  await Audit.create({
    actor_id: req.user._id,
    actor_role: req.user.role,
    action: "CLINICAL_NOTE_CREATED",
    resource_type: "HealthRecord",
    resource_id: record._id,
    detail: "Doctor-authored note for assigned consultation",
  });
  successResponse(
    res,
    { publicId: record.publicId },
    "Clinical note saved",
    201,
  );
});
exports.doctorProfile = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user);
  const User = require('../models/User');
  const user = await User.findById(req.user._id);

  for (const f of ["qualifications", "designation", "workplace", "biography", "bmdcRegistration"])
    if (req.body[f] !== undefined) doctor[f] = text(req.body[f], 2000);

  if (req.body.name !== undefined) {
    const cleanName = text(req.body.name, 150, true);
    doctor.name = cleanName;
    if (user) user.name = cleanName;
  }

  const pic = req.body.avatar !== undefined ? req.body.avatar : (req.body.imageUrl !== undefined ? req.body.imageUrl : req.body.profile_picture);
  if (pic !== undefined) {
    doctor.imageUrl = pic;
    if (user) {
      user.profile_picture = pic;
      user.avatar = pic;
    }
  }

  if (req.body.consultation_fee !== undefined) {
    doctor.consultation_fee = Number(req.body.consultation_fee) || 0;
  }

  if (req.body.phone !== undefined && user) {
    user.phone = req.body.phone.trim();
    if (doctor.chambers && doctor.chambers.length > 0) {
      doctor.chambers[0].appointment = user.phone;
    }
  }

  if (req.body.available_for_telemedicine !== undefined) {
    doctor.available_for_telemedicine = Boolean(req.body.available_for_telemedicine);
  }

  await doctor.save();
  if (user) await user.save();

  successResponse(res, { updated: true, user, profile: doctor });
});
exports.schedule = wrap(async (req, res) => {
  const doctor = await doctorFor(req.user),
    branchId = id(req.body.branchId);
  if (
    !(await require("../models/DoctorBranch").exists({
      _id: branchId,
      doctorId: doctor._id,
    }))
  )
    throw fail("Branch does not belong to your profile", 403);
  const start = text(req.body.startTime, 5, true),
    end = text(req.body.endTime, 5, true);
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) ||
    start >= end
  )
    throw fail("Use valid 24-hour start/end times");
  const dayOfWeek = number(req.body.dayOfWeek, 0, 6, true),
    slotDuration = number(req.body.slotDuration, 5, 120, true),
    maxPatients = number(req.body.maxPatients, 1, 200, true);
  const schedule = await Schedule.findOneAndUpdate(
    { doctorId: doctor._id, branchId, dayOfWeek },
    {
      $set: {
        startTime: start,
        endTime: end,
        slotDuration,
        maxPatients,
        active: req.body.active !== false,
        consultationType: "both",
      },
    },
    { new: true, upsert: true, runValidators: true },
  );
  successResponse(res, schedule);
});
exports.pharmacySummary = wrap(async (req, res) => {
  const pharmacies = await pharmaciesFor(req.user),
    ids = pharmacies.map((p) => p._id),
    filter = { pharmacy_id: { $in: ids } },
    now = new Date();
  const [
    orders,
    pending,
    inventory,
    lowStock,
    expired,
    revenue,
    finance,
    daily,
  ] = await Promise.all([
    Order.countDocuments(filter),
    Order.countDocuments({ ...filter, status: "pending" }),
    Inventory.countDocuments({ ...filter, is_active: true }),
    Inventory.countDocuments({
      ...filter,
      is_active: true,
      $expr: {
        $lte: [
          { $subtract: ["$stock_quantity", "$reserved_quantity"] },
          "$reorder_level",
        ],
      },
    }),
    Inventory.countDocuments({
      ...filter,
      is_active: true,
      expiry_date: { $lte: now },
    }),
    Order.aggregate([
      {
        $match: {
          ...filter,
          payment_status: "paid",
          status: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: null,
          paidSalesMinor: {
            $sum: { $round: [{ $multiply: ["$total_amount", 100] }, 0] },
          },
        },
      },
    ]),
    earnings(ids),
    Order.aggregate([
      {
        $match: {
          ...filter,
          createdAt: { $gte: new Date(Date.now() - 30 * 86400000) },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              date: "$createdAt",
              format: "%Y-%m-%d",
              timezone: "Asia/Dhaka",
            },
          },
          value: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);
  successResponse(res, {
    pharmacies,
    stats: {
      orders,
      pending,
      inventory,
      lowStock,
      expired,
      paidSalesMinor: revenue[0]?.paidSalesMinor || 0,
    },
    finance,
    daily,
  });
});
exports.pharmacyList = wrap(async (req, res) => {
  const pharmacies = await pharmaciesFor(req.user),
    ids = pharmacies.map((p) => p._id),
    filter = { pharmacy_id: { $in: ids } };
  let result;
  if (req.query.pharmacy) {
    const requested = id(req.query.pharmacy);
    if (!ids.some((v) => String(v) === String(requested)))
      throw fail("Pharmacy access denied", 403);
    filter.pharmacy_id = requested;
  }
  if (req.params.collection === "orders") {
    result = await list(Order, filter, req, "-prescription_image -__v", [
      { path: "patient_id", select: "name phone" },
      { path: "pharmacy_id", select: "name area address phone" },
      { path: "original_pharmacy_id", select: "name area phone" },
      { path: "prescription_id", select: "prescription_number doctor_name" },
    ]);
    const { attachInventoryAvailability } = require("../services/pharmacyOrderLifecycle");
    result.rows = await attachInventoryAvailability(result.rows || []);
  } else if (req.params.collection === "inventory") {
    filter.is_active = true;
    if (req.query.lowStock === "true")
      filter.$expr = {
        $lte: [
          { $subtract: ["$stock_quantity", "$reserved_quantity"] },
          "$reorder_level",
        ],
      };
    if (req.query.expiring === "true")
      filter.expiry_date = { $lte: new Date(Date.now() + 30 * 86400000) };
    if (req.query.search || req.query.category) {
      const mf = { is_active: true };
      if (req.query.search)
        mf.$or = ["brand_name", "generic_name", "manufacturer"].map((f) => ({
          [f]: { $regex: escaped(req.query.search), $options: "i" },
        }));
      if (req.query.category) mf.category = text(req.query.category, 100);
      filter.medicine_id = {
        $in: await require("../models/Medicine").find(mf).distinct("_id"),
      };
    }
    result = await list(Inventory, filter, req, "-__v", [
      {
        path: "medicine_id",
        select:
          "brand_name generic_name strength dosage_form manufacturer category image_url unit requires_prescription",
      },
      { path: "pharmacy_id", select: "name" },
    ]);
  } else throw fail("Unknown collection", 404);
  successResponse(res, result);
});
exports.inventory = wrap(async (req, res) => {
  const pharmacies = await pharmaciesFor(req.user),
    pharmacyId = id(req.body.pharmacyId);
  if (!pharmacies.some((p) => String(p._id) === String(pharmacyId)))
    throw fail("Pharmacy access denied", 403);
  const medicineId = id(req.body.medicineId);
  if (
    !(await require("../models/Medicine").exists({
      _id: medicineId,
      is_active: true,
    }))
  )
    throw fail("Select an active catalog medicine");
  const reason = text(req.body.reason, 500, true);
  if (reason.length < 10)
    throw fail("A stock-adjustment reason is required (10+ characters)");
  const stock = number(req.body.stockQuantity, 0, 1000000, true),
    price = minor(req.body.unitPrice) / 100,
    reorder = number(req.body.reorderLevel, 0, 100000, true);
  const expiry = req.body.expiryDate ? new Date(req.body.expiryDate) : null;
  if (expiry && !Number.isFinite(expiry.getTime()))
    throw fail("Invalid expiry date");
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      let item = await Inventory.findOne({
        pharmacy_id: pharmacyId,
        medicine_id: medicineId,
      }).session(session);
      if (!item)
        item = new Inventory({
          pharmacy_id: pharmacyId,
          medicine_id: medicineId,
        });
      if (stock < (item.reserved_quantity || 0))
        throw fail("Stock cannot be lower than reserved quantity", 409);
      Object.assign(item, {
        stock_quantity: stock,
        unit_price: price,
        discounted_price:
          req.body.discountedPrice == null
            ? null
            : minor(req.body.discountedPrice) / 100,
        reorder_level: reorder,
        batch_number: text(req.body.batchNumber, 100),
        expiry_date: expiry,
        last_updated_by: req.user._id,
        is_active: true,
      });
      if (item.discounted_price !== null && item.discounted_price > price)
        throw fail("Discounted price cannot exceed unit price");
      await item.save({ session });
      await Audit.create(
        [
          {
            actor_id: req.user._id,
            actor_role: req.user.role,
            action: "PHARMACY_STOCK_ADJUSTED",
            resource_type: "PharmacyInventory",
            resource_id: item._id,
            detail: reason,
          },
        ],
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
  successResponse(res, { updated: true });
});
exports.pharmacyProfile = wrap(async (req, res) => {
  const pharmacies = await pharmaciesFor(req.user),
    pharmacyId = id(req.params.id);
  if (!pharmacies.some((p) => String(p._id) === String(pharmacyId)))
    throw fail("Pharmacy access denied", 403);
  const pharmacy = await Pharmacy.findById(pharmacyId);
  for (const f of ["name", "phone", "email", "address", "area"])
    if (req.body[f] !== undefined)
      pharmacy[f] = text(
        req.body[f],
        f === "address" ? 500 : 150,
        f !== "email",
      );
  if (pharmacy.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pharmacy.email))
    throw fail("Invalid pharmacy email");
  if (req.body.opening_hours) {
    pharmacy.opening_hours = {
      open: text(req.body.opening_hours.open, 30, true),
      close: text(req.body.opening_hours.close, 30, true),
    };
  }
  if (req.body.delivery_areas !== undefined) {
    if (
      !Array.isArray(req.body.delivery_areas) ||
      req.body.delivery_areas.length > 50
    )
      throw fail("Invalid delivery areas");
    pharmacy.delivery_areas = req.body.delivery_areas.map((v) =>
      text(v, 100, true),
    );
  }
  await pharmacy.save();
  successResponse(res, { updated: true });
});
exports.ambulanceSummary = wrap(async (req, res) => {
  const filter = { driver: req.user._id };
  const [vehicle, total, active, completed] = await Promise.all([
    Tracking.findOne({ driverId: req.user._id }).select("-__v").lean(),
    Trip.countDocuments(filter),
    Trip.countDocuments({
      ...filter,
      status: { $in: ["accepted", "arriving", "picked_up"] },
    }),
    Trip.countDocuments({ ...filter, status: "completed" }),
  ]);
  successResponse(res, {
    vehicle,
    stats: { total, active, completed },
    earnings: null,
    payouts: null,
    billingAvailable: false,
  });
});
exports.ambulanceTrips = wrap(async (req, res) => {
  const filter = { driver: req.user._id };
  const scopes = {
    requests: ["requested"],
    trips: ["accepted", "arriving", "picked_up"],
    history: ["completed", "cancelled"],
  };
  if (scopes[req.query.scope])
    filter.$and = [{ status: { $in: scopes[req.query.scope] } }];
  successResponse(
    res,
    await list(Trip, filter, req, "-requestKey -__v", [
      { path: "patient", select: "name" },
    ]),
  );
});
exports.requestTrip = wrap(async (req, res) => {
  const requestKey = text(req.get("Idempotency-Key"), 100, true);
  if (!/^[A-Za-z0-9_-]{16,100}$/.test(requestKey))
    throw fail("A random idempotency key is required");
  const vehicle = await Tracking.findOne({
    ambulanceId: text(req.body.ambulanceId, 100, true),
    status: "available",
  });
  if (!vehicle) throw fail("Vehicle is unavailable", 409);
  const existing = await Trip.findOne({ patient: req.user._id, requestKey });
  if (existing) return successResponse(res, existing);
  const driver = await User.findOne({
    _id: vehicle.driverId,
    is_active: true,
    role: "ambulance_op",
  });
  if (!driver) throw fail("Driver is unavailable", 409);
  try {
    const trip = await Trip.create({
      requestKey,
      patient: req.user._id,
      driver: vehicle.driverId,
      ambulanceId: vehicle.ambulanceId,
      pickup: text(req.body.pickup, 500, true),
      destination: text(req.body.destination, 500, true),
      contactName: text(req.body.contactName, 100, true),
      contactPhone: text(req.body.contactPhone, 30, true),
      history: [{ status: "requested", actor: req.user._id }],
    });
    successResponse(res, trip, "Trip requested", 201);
  } catch (e) {
    if (e.code === 11000)
      return successResponse(
        res,
        await Trip.findOne({ patient: req.user._id, requestKey }),
      );
    throw e;
  }
});
exports.updateTrip = wrap(async (req, res) => {
  const tripId = id(req.params.id),
    session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const trip = await Trip.findById(tripId).session(session);
      if (!trip) throw fail("Trip not found", 404);
      const driver =
          req.user.role === "ambulance_op" &&
          String(trip.driver) === String(req.user._id),
        patient = String(trip.patient) === String(req.user._id);
      if (!driver && !patient) throw fail("Trip access denied", 403);
      const next = req.body.status,
        allowed = {
          requested: ["accepted", "cancelled"],
          accepted: ["arriving", "cancelled"],
          arriving: ["picked_up", "cancelled"],
          picked_up: ["completed"],
        };
      if (
        !allowed[trip.status]?.includes(next) ||
        (!driver &&
          !(
            next === "cancelled" &&
            ["requested", "accepted"].includes(trip.status)
          ))
      )
        throw fail("Trip transition is not allowed", 409);
      if (next === "accepted") {
        const vehicle = await Tracking.findOneAndUpdate(
          {
            ambulanceId: trip.ambulanceId,
            driverId: req.user._id,
            status: "available",
          },
          { $set: { status: "on_trip", activeTripId: String(trip._id) } },
          { session, new: true },
        );
        if (!vehicle) throw fail("Vehicle is already assigned or offline", 409);
      }
      trip.status = next;
      trip.history.push({ status: next, actor: req.user._id });
      await trip.save({ session });
      if (["completed", "cancelled"].includes(next))
        await Tracking.updateOne(
          { ambulanceId: trip.ambulanceId, activeTripId: String(trip._id) },
          {
            $set: {
              status: "available",
              activeTripId: null,
              isTrackingActive: false,
            },
          },
          { session },
        );
      await Audit.create(
        [
          {
            actor_id: req.user._id,
            actor_role: req.user.role,
            action: "AMBULANCE_TRIP_STATUS",
            resource_type: "AmbulanceTrip",
            resource_id: trip._id,
            detail: next,
          },
        ],
        { session },
      );
      result = trip;
    });
  } finally {
    await session.endSession();
  }
  successResponse(res, result);
});
exports.vehicle = wrap(async (req, res) => {
  const ambulanceId = text(req.body.ambulanceId, 100, true);
  if (!/^[A-Za-z0-9_-]{3,100}$/.test(ambulanceId))
    throw fail("Invalid vehicle identifier");
  const existing = await Tracking.findOne({ ambulanceId });
  if (existing && String(existing.driverId) !== String(req.user._id))
    throw fail("Vehicle belongs to another driver", 403);
  const owned = await Tracking.findOne({ driverId: req.user._id });
  if (owned && owned.ambulanceId !== ambulanceId)
    throw fail("Contact support to transfer vehicle identity", 409);
  const vehicle =
    existing || new Tracking({ ambulanceId, driverId: req.user._id });
  for (const f of ["vehicleNumber", "providerName", "registrationNumber"])
    if (req.body[f] !== undefined) vehicle[f] = text(req.body[f], 150, true);
  if (req.body.ambulanceType !== undefined)
    vehicle.ambulanceType = req.body.ambulanceType;
  if (req.body.status !== undefined) {
    if (
      !["available", "offline"].includes(req.body.status) ||
      vehicle.activeTripId
    )
      throw fail("Availability cannot change during an active trip", 409);
    vehicle.status = req.body.status;
  }
  await vehicle.save();
  successResponse(res, vehicle);
});

function buildPatientBookingMatch(user) {
  const orClauses = [{ patientId: user._id }];
  if (user.email) {
    orClauses.push({ patientEmail: String(user.email).trim().toLowerCase() });
  }
  if (user.phone) {
    const raw = String(user.phone).trim();
    const digits = raw.replace(/\D/g, "").slice(-10);
    orClauses.push({ patientPhone: raw });
    if (digits.length === 10) {
      orClauses.push({ patientPhone: new RegExp(`${digits}$`) });
    }
  }
  return { $or: orClauses };
}

exports.patientDiagnosticTests = wrap(async (req, res) => {
  const ServiceBooking = require("../models/ServiceBooking");
  const rows = await ServiceBooking.find({
    serviceType: "diagnostic_test",
    ...buildPatientBookingMatch(req.user)
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  successResponse(res, rows, "Diagnostic test bookings retrieved");
});

exports.hospitalDiagnosticBookings = wrap(async (req, res) => {
  const ServiceBooking = require("../models/ServiceBooking");
  const Hospital = require("../models/Hospital");
  const query = { serviceType: "diagnostic_test" };

  if (req.user.role !== "super_admin" && req.user.hospital_id) {
    const hosp = await Hospital.findById(req.user.hospital_id).select("name").lean();
    const facilityMatch = [
      { facilityId: req.user.hospital_id },
      { centerId: req.user.hospital_id },
      { facilityId: null }
    ];
    if (hosp?.name) {
      facilityMatch.push({ facilityName: new RegExp(escaped(hosp.name.split(" ")[0]), "i") });
    }
    query.$or = facilityMatch;
  }

  const rows = await ServiceBooking.find(query)
    .sort({ createdAt: -1 })
    .limit(150)
    .lean();

  successResponse(res, rows, "Diagnostic bookings loaded");
});

exports.sendDiagnosticReport = wrap(async (req, res) => {
  const path = require("path");
  const ServiceBooking = require("../models/ServiceBooking");
  const { getDefaultStorage } = require("../services/storage");
  const { resolveOrCreatePatientUser } = require("../services/bookingConfirmationService");
  const { sendServiceConfirmationEmail } = require("../services/emailService");
  const { sendWhatsAppMessage } = require("../services/whatsappService");

  if (!req.file || !req.file.buffer) {
    throw fail("Please upload a lab report file (PDF, PNG, or JPG).", 400);
  }
  const allowedMimes = ["application/pdf", "image/png", "image/jpeg", "image/jpg", "image/webp"];
  if (!allowedMimes.includes(String(req.file.mimetype || "").toLowerCase())) {
    throw fail("Only PDF, PNG, JPG, or WEBP report files are supported.", 400);
  }

  const keyParam = String(req.params.bookingId || "").trim();
  const booking = mongoose.Types.ObjectId.isValid(keyParam)
    ? await ServiceBooking.findById(keyParam)
    : await ServiceBooking.findOne({ bookingRef: keyParam });

  if (!booking) throw fail("Diagnostic booking not found", 404);

  const patientUserId = booking.patientId || await resolveOrCreatePatientUser({
    name: booking.patientName,
    phone: booking.patientPhone,
    email: booking.patientEmail,
    address: booking.address
  });

  if (!booking.patientId) {
    booking.patientId = patientUserId;
  }

  const ext = path.extname(req.file.originalname || "") || (req.file.mimetype === "application/pdf" ? ".pdf" : ".png");
  const safeFileName = `${(booking.bookingRef || "NRM-LAB").replace(/[^a-zA-Z0-9_-]/g, "_")}_report${ext}`;
  const storageKey = `reports/${booking.bookingRef || booking._id}-${Date.now()}${ext}`;

  const stored = await getDefaultStorage().upload(
    storageKey,
    req.file.buffer,
    req.file.mimetype,
    { bookingRef: booking.bookingRef, bookingId: String(booking._id) }
  );

  const publicId = `REC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const recordTitle = text(req.body.title, 140) || booking.serviceTitle || "Diagnostic Lab Report";
  const reportNotes = text(req.body.notes, 1000) || "";

  const record = await HealthRecord.create({
    patient: patientUserId,
    publicId,
    title: recordTitle,
    kind: "lab_report",
    categoryLabel: "Diagnostic Lab Report",
    hospitalOrLabName: booking.facilityName || "Niramoy Diagnostic Partner",
    reportDate: new Date(),
    eventDate: booking.preferredDate && !Number.isNaN(Date.parse(booking.preferredDate))
      ? new Date(booking.preferredDate)
      : new Date(),
    notes: reportNotes,
    fileName: safeFileName,
    mime: req.file.mimetype,
    size: req.file.size || req.file.buffer.length,
    verification: "lab_verified",
    approvedBy: req.user._id,
    ocrStatus: "none",
    ocrData: {
      externalFileKey: stored.storageKey || storageKey,
      bookingId: String(booking._id),
      bookingRef: booking.bookingRef
    }
  });

  booking.status = "COMPLETED";
  booking.reportStatus = "READY";
  booking.reportRecordId = record._id;
  booking.reportRecordPublicId = record.publicId;
  booking.reportFileUrl = `/api/portal/diagnostic-tests/${booking._id}/report`;
  booking.reportFileName = safeFileName;
  booking.reportMimeType = req.file.mimetype;
  booking.reportNotes = reportNotes;
  booking.reportSentAt = new Date();
  booking.reportSentBy = req.user._id;
  await booking.save();

  const patientUser = await User.findById(patientUserId).select("email phone name").lean().catch(() => null);
  const recipientEmail = (booking.patientEmail || patientUser?.email || "").trim();
  const recipientPhone = (booking.patientPhone || patientUser?.phone || "").trim();

  if (recipientEmail) {
    sendServiceConfirmationEmail({
      email: recipientEmail,
      subject: `Niramoy Diagnostic Report Ready — ${recordTitle} (${booking.bookingRef})`,
      headline: "Your Diagnostic Lab Report Is Ready",
      introText: `Dear ${booking.patientName}, ${booking.facilityName || "your diagnostic center"} has uploaded your lab report (${recordTitle}). You can view/download the attached file directly or from your Niramoy Patient Dashboard.`,
      details: [
        { label: "Booking Reference", value: booking.bookingRef },
        { label: "Diagnostic Center", value: booking.facilityName || "Niramoy Partner" },
        { label: "Test / Panel", value: recordTitle },
        { label: "Report ID", value: record.publicId },
        ...(reportNotes ? [{ label: "Lab Notes", value: reportNotes }] : [])
      ],
      pdfBuffer: req.file.buffer,
      pdfFilename: safeFileName
    }).catch((err) => console.warn("[Diagnostic Report Email Warning]:", err.message));
  }

  if (recipientPhone) {
    sendWhatsAppMessage({
      phone: recipientPhone,
      message: `Niramoy Healthcare: Your diagnostic lab report for "${recordTitle}" (${booking.bookingRef}) from ${booking.facilityName || "Diagnostic Center"} is READY! View and download it anytime in your Patient Dashboard -> Diagnostic Tests.`
    }).catch((err) => console.warn("[Diagnostic Report WhatsApp Warning]:", err.message));
  }

  successResponse(res, {
    booking,
    healthRecord: {
      _id: record._id,
      publicId: record.publicId,
      title: record.title,
      fileName: record.fileName
    }
  }, "Diagnostic report uploaded and sent to patient profile.", 201);
});

exports.downloadDiagnosticReport = wrap(async (req, res) => {
  const ServiceBooking = require("../models/ServiceBooking");
  const { getDefaultStorage } = require("../services/storage");

  const keyParam = String(req.params.bookingId || "").trim();
  const booking = mongoose.Types.ObjectId.isValid(keyParam)
    ? await ServiceBooking.findById(keyParam).lean()
    : await ServiceBooking.findOne({ bookingRef: keyParam }).lean();

  if (!booking) throw fail("Diagnostic booking not found", 404);

  const staffRoles = ["super_admin", "hospital_admin", "hospital_management", "lab_tech", "radiology_tech", "receptionist", "doctor", "specialist_doctor"];
  const isStaff = staffRoles.includes(req.user.role);
  const ownsById = booking.patientId && String(booking.patientId) === String(req.user._id);
  const ownsByEmail = booking.patientEmail && req.user.email && booking.patientEmail.toLowerCase() === req.user.email.toLowerCase();
  const phoneDigits = (p) => String(p || "").replace(/\D/g, "").slice(-10);
  const ownsByPhone = phoneDigits(booking.patientPhone) && phoneDigits(booking.patientPhone) === phoneDigits(req.user.phone);

  if (!isStaff && !ownsById && !ownsByEmail && !ownsByPhone) {
    throw fail("Not authorized to access this diagnostic report", 403);
  }

  if (booking.reportStatus !== "READY" || !booking.reportRecordId) {
    throw fail("Diagnostic report has not been uploaded yet.", 404);
  }

  const record = await HealthRecord.findById(booking.reportRecordId).select("+fileId +iv +tag").lean();
  const storageKey = record?.ocrData?.externalFileKey;
  if (!storageKey) {
    throw fail("Report file storage key missing.", 404);
  }

  const bytes = await getDefaultStorage().get(storageKey);
  const inline = req.query.inline === "1";
  const safeName = booking.reportFileName || record?.fileName || `${booking.bookingRef}-report.pdf`;
  res.set({
    "Cache-Control": "no-store",
    "Content-Type": booking.reportMimeType || record?.mime || "application/pdf",
    "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeName}"`,
    "X-Content-Type-Options": "nosniff"
  });
  return res.send(bytes);
});
