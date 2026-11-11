const Prescription = require("../models/Prescription");
const Doctor = require("../models/Doctor");
const Appointment = require("../models/Appointment");
const Pharmacy = require("../models/Pharmacy");
const PharmacyOrder = require("../models/PharmacyOrder");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");

const getDoctorProfile = (user) => Doctor.findOne({ user_id: user._id }).select("_id name").lean();

const hasPharmacyPrescriptionAccess = async (prescriptionId, user) => {
  if (!["pharmacy_owner", "pharmacist"].includes(user.role)) return false;
  const pharmacies = await Pharmacy.find({
    $or: [
      { owner_id: user._id },
      { owner_user_id: user._id },
      { ownerUserId: user._id },
      ...(user.pharmacy_id ? [{ _id: user.pharmacy_id }] : [])
    ]
  }).select("_id").lean();
  if (!pharmacies.length) return false;
  return Boolean(await PharmacyOrder.exists({
    prescription_id: prescriptionId,
    pharmacy_id: { $in: pharmacies.map((pharmacy) => pharmacy._id) }
  }));
};

// POST /api/prescriptions
exports.createPrescription = async (req, res, next) => {
  const { fail, text, id, doctorFor } = require('../utils/portal');
  let session;
  try {
    const data = {};
    for (const field of ['diagnosis','chief_complaints','advice']) data[field] = text(req.body[field], 4000);
    if (!Array.isArray(req.body.medicines) || req.body.medicines.length > 30) throw fail('Provide up to 30 medicines');
    data.medicines = req.body.medicines.map(item => ({
      medicine_name: text(item.medicine_name,300,true), generic_name: text(item.generic_name,300),
      dosage: text(item.dosage,500,true), duration: text(item.duration,300,true),
      timing: text(item.timing,300), instructions: text(item.instructions,1000)
    }));
    if (req.body.tests_advised && (!Array.isArray(req.body.tests_advised) || req.body.tests_advised.length > 30)) throw fail('Invalid diagnostic test list');
    data.tests_advised = (req.body.tests_advised || []).map(value => text(value,300,true));
    data.follow_up_date = req.body.follow_up_date ? new Date(req.body.follow_up_date) : null;
    if (data.follow_up_date && !Number.isFinite(data.follow_up_date.getTime())) throw fail('Invalid follow-up date');
    let prescription;
    if (req.user.role === 'patient') {
      if (req.body.health_record_public_id && !await require('../models/HealthRecord').exists({ publicId:req.body.health_record_public_id, patient:req.user._id, deletedAt:null })) throw fail('Private prescription document not found');
      Object.assign(data, { patient_id:req.user._id, doctor_id:null, appointment_id:null, source_type:'patient_upload', is_verified:false, file_url:null, health_record_public_id:text(req.body.health_record_public_id,100) || null });
      prescription = await Prescription.create(data);
    } else if (['doctor','specialist_doctor'].includes(req.user.role)) {
      const doctor = await doctorFor(req.user), appointmentId = id(req.body.appointment_id);
      session = await require('mongoose').startSession();
      await session.withTransaction(async () => {
        const appt = await Appointment.findOne({ _id:appointmentId, $or:[{doctorId:doctor._id},{doctor_id:doctor._id}] }).session(session);
        if (!appt) throw fail('Assigned appointment not found',403);
        if (['CANCELLED','EXPIRED','PENDING_PAYMENT','REFUNDED','REFUND_PENDING'].includes(appt.status.toUpperCase())) throw fail('Appointment is not eligible for a prescription',409);
        Object.assign(data,{patient_id:appt.patientId||appt.patient_id,doctor_id:doctor._id,appointment_id:appt._id,doctor_name:doctor.name,doctor_specialization:doctor.specialty,doctor_bmdc_reg:doctor.bmdcRegistration||'',is_verified:true,verified_by:req.user._id,source_type:req.body.source_type==='in_person'?'in_person':'teleconsultation',appointment_number:appt.serialNumber||appt.appointmentId||''});
        if (!data.patient_id) throw fail('Appointment has no linked patient',409);
        [prescription] = await Prescription.create([data],{session});
        appt.status='COMPLETED';appt.completed_at=new Date();await appt.save({session});
      });
    } else throw fail('Only patients and doctors can create prescriptions',403);
    return successResponse(res,prescription,'Prescription created successfully',201);
  } catch (err) { next(err); } finally { if(session) await session.endSession(); }
};

// GET /api/prescriptions/my-prescriptions
exports.getMyPrescriptions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    let filter = { patient_id: req.user._id };

    if (["doctor", "specialist_doctor"].includes(req.user.role)) {
      const Doctor = require("../models/Doctor");
      const docQuery = [{ user_id: req.user._id || req.user.id }];
      if (req.user.doctor_id) docQuery.push({ _id: req.user.doctor_id });
      const docProfiles = await Doctor.find({ $or: docQuery }).select("_id");

      const doctorIds = [req.user._id, ...docProfiles.map(d => d._id)];

      filter = {
        $or: [
          { doctor_id: { $in: doctorIds } },
          { patient_id: req.user._id }
        ]
      };
    }

    const total = await Prescription.countDocuments(filter);
    const prescriptions = await Prescription.find(filter)
      .populate("patient_id", "name phone email date_of_birth gender blood_group")
      .populate("doctor_id", "name specialty qualifications imageUrl designation workplace")
      .populate("appointment_id", "serialNumber appointmentDate time_slot consultationFee status")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    return paginatedResponse(res, prescriptions, total, page, limit, "Prescriptions retrieved");
  } catch (err) {
    next(err);
  }
};

// GET /api/prescriptions/:id
exports.getPrescriptionById = async (req, res, next) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate("patient_id", "name email mobile phone")
      .populate("doctor_id", "name specialization hospital_id");

    if (!prescription) return errorResponse(res, "Prescription not found", 404);

    const isPatient = prescription.patient_id && String(prescription.patient_id._id || prescription.patient_id) === String(req.user.id);

    let isAuthorizedDoctor = false;
    if (["doctor", "specialist_doctor"].includes(req.user.role)) {
      const Doctor = require("../models/Doctor");
      const docQuery = [{ user_id: req.user._id || req.user.id }];
      if (req.user.doctor_id) docQuery.push({ _id: req.user.doctor_id });
      const docProfiles = await Doctor.find({ $or: docQuery }).select("_id");
      const validDocIds = [req.user.id.toString(), ...docProfiles.map(d => d._id.toString())];
      const rxDocId = (prescription.doctor_id?._id || prescription.doctor_id)?.toString();
      if (rxDocId && validDocIds.includes(rxDocId)) {
        isAuthorizedDoctor = true;
      }
    }

    const isStaffOrPharmacy = req.user.role === "super_admin" || await hasPharmacyPrescriptionAccess(prescription._id, req.user);

    if (!isPatient && !isAuthorizedDoctor && !isStaffOrPharmacy) {
      return errorResponse(res, "Access denied. You are not authorized to view this prescription.", 403, "FORBIDDEN");
    }

    return successResponse(res, prescription, "Prescription details");
  } catch (err) {
    next(err);
  }
};

// GET /api/prescriptions/:id/pdf
exports.downloadPrescriptionPdf = async (req, res, next) => {
  try {
    const { generatePrescriptionPdf } = require("../services/pdfService");
    const prescription = await Prescription.findById(req.params.id)
      .populate("patient_id", "name email phone mobile date_of_birth gender blood_group")
      .populate("doctor_id", "name specialty qualifications bmdc_number bmdcRegistration designation workplace");

    if (!prescription) {
      return errorResponse(res, "Prescription not found", 404);
    }

    const isPatient = prescription.patient_id && String(prescription.patient_id._id || prescription.patient_id) === String(req.user.id || req.user._id);

    let isAuthorizedDoctor = false;
    if (["doctor", "specialist_doctor"].includes(req.user.role)) {
      const Doctor = require("../models/Doctor");
      const docQuery = [{ user_id: req.user._id || req.user.id }];
      if (req.user.doctor_id) docQuery.push({ _id: req.user.doctor_id });
      const docProfiles = await Doctor.find({ $or: docQuery }).select("_id");
      const validDocIds = [(req.user.id || req.user._id).toString(), ...docProfiles.map(d => d._id.toString())];
      const rxDocId = (prescription.doctor_id?._id || prescription.doctor_id)?.toString();
      if (rxDocId && validDocIds.includes(rxDocId)) {
        isAuthorizedDoctor = true;
      }
    }

    const isStaffOrPharmacy = req.user.role === "super_admin" || await hasPharmacyPrescriptionAccess(prescription._id, req.user);

    if (!isPatient && !isAuthorizedDoctor && !isStaffOrPharmacy) {
      return errorResponse(res, "Access denied. You are not authorized to download this prescription.", 403, "FORBIDDEN");
    }

    const pdfBuffer = await generatePrescriptionPdf(prescription);
    const fileName = `Prescription-${prescription.prescription_number || prescription._id}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${fileName}"`);
    res.setHeader("Content-Length", pdfBuffer.length);
    return res.end(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

