const crypto = require("crypto");
const Payment = require("../models/Payment");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const DoctorBranch = require("../models/DoctorBranch");
const Order = require("../models/Order");
const Invoice = require("../models/Invoice");
const AuditLog = require("../models/AuditLog");
const User = require("../models/User");
const sslcommerzService = require("../services/sslcommerzService");
const { generateAppointmentPdf } = require("../services/pdfService");
const { sendAppointmentConfirmationEmail } = require("../services/emailService");
const { sendAppointmentConfirmationWhatsApp } = require("../services/whatsappService");
const { normalizePhoneNumber } = require("../services/smsService");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");

function generateUniqueTranId(prefix = "NRM_APPT") {
  const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}_${datePrefix}_${randPart}`;
}

function resolvePaymentRedirectUrl(frontendUrl, { serviceType, outcome, tranId = "", appointment = null, pharmacyOrder = null, reason = "" }) {
  const safeTranId = encodeURIComponent(tranId || "");
  const safeReason = reason ? `&reason=${encodeURIComponent(reason)}` : "";
  if (serviceType === "diagnostic_test") {
    return `${frontendUrl}/diagnostics?payment=${outcome}&tran_id=${safeTranId}${safeReason}`;
  }
  if (serviceType === "hospital_bed") {
    return `${frontendUrl}/hospitals?payment=${outcome}&tran_id=${safeTranId}${safeReason}`;
  }
  if (serviceType === "ambulance") {
    return `${frontendUrl}/ambulance?payment=${outcome}&tran_id=${safeTranId}${safeReason}`;
  }
  if (serviceType === "blood_service") {
    return `${frontendUrl}/blood-bank?payment=${outcome}&tran_id=${safeTranId}${safeReason}`;
  }
  if (serviceType === "pharmacy_order" || pharmacyOrder) {
    const orderParam = outcome === "success" && pharmacyOrder?._id ? `&orderId=${pharmacyOrder._id.toString()}` : "";
    return `${frontendUrl}/pharmacy?tab=orders&payment=${outcome}&tran_id=${safeTranId}${orderParam}${safeReason}`;
  }
  if (outcome === "success" && appointment) {
    const serial = encodeURIComponent(appointment.serialNumber || "CONFIRMED");
    const apptId = appointment._id.toString();
    return `${frontendUrl}/dashboard?tab=appointments&payment=success&tran_id=${safeTranId}&serial=${serial}&appointmentId=${apptId}`;
  }
  return `${frontendUrl}/dashboard?tab=appointments&payment=${outcome}&tran_id=${safeTranId}${safeReason}`;
}

/**
 * Helper: Validates and confirms transaction with SSLCOMMERZ Order Validation API
 * Idempotent: safe to run multiple times for IPN and Return callbacks
 */
async function validateAndConfirmTransaction(payload) {
  const { tran_id, val_id, status, amount, bank_tran_id, risk_level } = payload;
  console.log('[Payment Engine] Validating gateway callback');

  if (typeof tran_id !== 'string' || !tran_id || tran_id.length > 100 || typeof val_id !== 'string' || !val_id || val_id.length > 200) return { success: false, reason: 'Invalid transaction reference' };

  const payment = await Payment.findOne({ transaction_id: tran_id });
  if (!payment) {
    console.warn(`[Payment Warning] Record not found for TranID: ${tran_id}`);
    return { success: false, reason: "Payment record not found" };
  }

  const apptId = payment.appointment_id || payment.appointmentId;
  const appointment = apptId ? await Appointment.findById(apptId) : null;
  let pharmacyOrder = null;
  if (payment.order_id) {
    const PharmacyOrder = require("../models/PharmacyOrder");
    pharmacyOrder = await PharmacyOrder.findById(payment.order_id);
  }

  // Idempotency: If already confirmed, avoid duplicate operations while still returning entity context
  if (payment.status === "successful" || payment.status === "PAID") {
    console.log(`[Payment Idempotency] TranID ${tran_id} already validated & paid.`);
    return { success: true, payment, appointment, pharmacyOrder, alreadyProcessed: true };
  }

  // Server-Side Order Validation API Call
  const validationResult = await sslcommerzService.validateOrder({
    val_id,
    transactionId: tran_id,
    expectedAmount: payment.amount,
    expectedCurrency: payment.currency || "BDT",
    sandboxToken: payload.sandbox_token
  });

  if (!validationResult.success || validationResult.status !== "VALID") {
    return { success: false, reason: "Gateway verification failed", payment, appointment };
  }
  const session = await Payment.startSession();
  let won = false;
  try {
    await session.withTransaction(async () => {
      won = false;
      const current = await Payment.findById(payment._id).session(session);
      if (!current || current.verified_at || ["successful", "PAID", "refunded", "partially_refunded"].includes(current.status)) return;
      current.status = "successful";
      current.paid_at = new Date();
      current.verified_at = current.paid_at;
      current.validation_id = val_id;
      current.bank_transaction_id = validationResult.bankTranId || null;
      current.risk_level = validationResult.riskLevel || '0';
      current.raw_gateway_reference = validationResult.raw;
      current.status_history.push({ from_status: payment.status, to_status: "successful", changed_at: current.paid_at, actor_role: "gateway_validation", note: "Verified by gateway validation API" });
      await current.save({ session });
      await require("../services/financeService").recordReceipt(current, session);
      if (appointment) {
        await Appointment.updateOne({ _id: appointment._id }, { $set: { paymentStatus: "PAID", status: "CONFIRMED", paymentId: current._id } }, { session });
        const VideoConsultation = require("../models/VideoConsultation");
        await VideoConsultation.updateOne(
          { $or: [{ appointmentId: appointment._id }, { sslTransactionId: tran_id }] },
          { $set: { paymentStatus: "PAID", status: "SCHEDULED", paymentId: current._id } },
          { session }
        );
      }
      if (payment.order_id) {
        const PharmacyOrder = require("../models/PharmacyOrder");
        await PharmacyOrder.updateOne(
          { _id: payment.order_id },
          {
            $set: { payment_status: "paid", status: "confirmed" },
            $push: {
              timeline: {
                status: "confirmed",
                timestamp: current.paid_at,
                note: `Online payment received via SSLCommerz (TranID: ${tran_id})`
              }
            }
          },
          { session }
        );
      }
      if (payment.service_booking_id) {
        const ServiceBooking = require("../models/ServiceBooking");
        await ServiceBooking.updateOne(
          { _id: payment.service_booking_id },
          {
            $set: {
              status: "CONFIRMED",
              paymentStatus: "PAID",
              paymentId: current._id,
              transactionId: tran_id,
              ...(current.service_type === "diagnostic_test" ? { reportStatus: "PENDING" } : {})
            }
          },
          { session }
        );
      }
      payment.status = current.status;
      payment.paid_at = current.paid_at;
      won = true;
    });
  } finally { await session.endSession(); }
  if (payment.order_id) {
    const PharmacyOrder = require("../models/PharmacyOrder");
    pharmacyOrder = await PharmacyOrder.findById(payment.order_id).populate("patient_id", "name email phone");
  }
  let serviceBooking = null;
  if (payment.service_booking_id) {
    const ServiceBooking = require("../models/ServiceBooking");
    serviceBooking = await ServiceBooking.findById(payment.service_booking_id);
  }
  if (!won) return { success: true, payment, appointment, pharmacyOrder, serviceBooking, alreadyProcessed: true };

  // Dispatch Email (PDF attachment) & WhatsApp confirmation for Service Bookings (Diagnostics, Beds, Ambulance, Blood)
  if (serviceBooking) {
    try {
      const { dispatchBookingConfirmation } = require("../services/bookingConfirmationService");
      const labels = {
        diagnostic_test: "Diagnostic Lab Test Booking",
        hospital_bed: "Hospital Bed / Cabin Reservation",
        ambulance: "Emergency Ambulance Booking",
        blood_request: "Blood Bank Request",
        blood_home_collection: "Blood Home Collection"
      };
      const delivery = await dispatchBookingConfirmation({
        bookingTypeLabel: labels[serviceBooking.serviceType] || "Healthcare Service Booking",
        referenceId: serviceBooking.bookingRef,
        customerName: serviceBooking.patientName || payment.customer_name,
        customerPhone: serviceBooking.patientPhone || payment.customer_phone,
        customerEmail: serviceBooking.patientEmail || payment.customer_email,
        facilityName: serviceBooking.facilityName,
        scheduleText: [serviceBooking.preferredDate, serviceBooking.preferredTime].filter(Boolean).join(" at "),
        address: serviceBooking.address || serviceBooking.facilityAddress,
        items: serviceBooking.items,
        totalAmount: serviceBooking.totalAmount || payment.amount,
        paymentStatus: "PAID",
        paymentMethod: "sslcommerz",
        transactionId: tran_id,
        notes: serviceBooking.notes
      });
      await serviceBooking.constructor.updateOne(
        { _id: serviceBooking._id },
        { $set: { emailDelivered: delivery.emailDelivered, whatsappDelivered: delivery.whatsappDelivered } }
      );
    } catch (svcErr) {
      console.warn("[Post-Payment ServiceBooking Confirmation Error]:", svcErr.message);
    }
  }

  // Dispatch Email (PDF receipt) & WhatsApp confirmation for paid Pharmacy Orders
  if (pharmacyOrder) {
    try {
      const { dispatchBookingConfirmation } = require("../services/bookingConfirmationService");
      await dispatchBookingConfirmation({
        bookingTypeLabel: "Pharmacy Medicine Order",
        referenceId: pharmacyOrder.order_number || String(pharmacyOrder._id),
        customerName: pharmacyOrder.delivery_address?.recipient_name || pharmacyOrder.patient_id?.name || payment.customer_name,
        customerPhone: pharmacyOrder.delivery_address?.phone || pharmacyOrder.patient_id?.phone || payment.customer_phone,
        customerEmail: pharmacyOrder.patient_id?.email || payment.customer_email,
        facilityName: pharmacyOrder.pharmacy_name || "Niramoy Partner Pharmacy",
        scheduleText: pharmacyOrder.delivery_type === "pickup" ? "Store Pickup" : "Home Delivery",
        address: pharmacyOrder.delivery_address?.street || "Rajshahi",
        items: (pharmacyOrder.items || []).map((it) => ({
          name: `${it.brand_name || it.medicine_name} x${it.quantity}`,
          fee: it.total_price ?? (it.unit_price * it.quantity)
        })),
        totalAmount: pharmacyOrder.total_amount || payment.amount,
        paymentStatus: "PAID",
        paymentMethod: "sslcommerz",
        transactionId: tran_id
      });
    } catch (ordErr) {
      console.warn("[Post-Payment Pharmacy Order Confirmation Error]:", ordErr.message);
    }
  }
  if (appointment) {
    appointment.paymentStatus = "PAID";
    appointment.status = "CONFIRMED";
    appointment.paymentId = payment._id;

    // Generate Unique Serial ID (Format: NRM-YYYY-MMDD-XXXX)
    if (!appointment.serialNumber) {
      const d = new Date();
      const yr = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      const da = String(d.getDate()).padStart(2, "0");
      const totalConfirmed = await Appointment.countDocuments({ status: "CONFIRMED" });
      const seq = String(totalConfirmed + 1).padStart(4, "0");
      appointment.serialNumber = `NRM-${yr}-${mo}${da}-${seq}`;
    }

    await appointment.save();

    // Populate references for PDF Voucher & Confirmation Email
    const populatedAppt = await Appointment.findById(appointment._id)
      .populate("doctorId")
      .populate("doctor_id")
      .populate("branchId")
      .populate("branch_id")
      .populate("patientId");

    const doctor = populatedAppt.doctorId || populatedAppt.doctor_id;
    const branch = populatedAppt.branchId || populatedAppt.branch_id;
    const patient = populatedAppt.patientId || { name: populatedAppt.patientName, email: populatedAppt.patientEmail, phone: populatedAppt.patientPhone };

    try {
      const pdfBuffer = await generateAppointmentPdf({
        appointment: populatedAppt,
        doctor,
        branch,
        patient,
        payment
      });

      const emailRes = await sendAppointmentConfirmationEmail({
        appointment: populatedAppt,
        payment,
        pdfBuffer
      });

      appointment.emailDeliveryStatus = emailRes.success ? "SENT" : "FAILED";
      await appointment.save();
    } catch (docErr) {
      console.error("[Post-Payment PDF/Email Error]:", docErr.message);
      appointment.emailDeliveryStatus = "FAILED";
      await appointment.save();
    }

    // Non-blocking WhatsApp confirmation after payment succeeds
    const rawPatientPhone = appointment.patientPhone || patient?.phone;
    if (rawPatientPhone) {
      try {
        const normPhone = normalizePhoneNumber(String(rawPatientPhone).trim());
        const targetPhone = normPhone?.isValid ? normPhone.local : String(rawPatientPhone).trim();
        await sendAppointmentConfirmationWhatsApp({
          phone: targetPhone,
          doctorName: doctor?.name || "Specialist Doctor",
          date: `${new Date(appointment.appointmentDate).toISOString().split("T")[0]} (${appointment.time_slot || appointment.startTime || ""})`,
          serialNumber: appointment.serialNumber,
          hospitalName: branch?.name || doctor?.workplace || "Chamber"
        });
      } catch (waErr) {
        console.warn("[Post-Payment WhatsApp Error]:", waErr.message);
      }
    }

    // Video Consultation Email & Notification Hook
    try {
      const VideoConsultation = require("../models/VideoConsultation");
      const videoConsultation = await VideoConsultation.findOne({
        $or: [{ appointmentId: appointment._id }, { sslTransactionId: tran_id }]
      }).populate("doctorId").populate("patientId");

      if (videoConsultation) {
        const { sendVideoConsultationConfirmationEmail } = require("../services/emailService");
        await sendVideoConsultationConfirmationEmail({
          consultation: videoConsultation,
          patient: videoConsultation.patientId,
          doctor: videoConsultation.doctorId
        });
      }
    } catch (vErr) {
      console.warn("[Post-Payment Video Consultation Email Error]:", vErr.message);
    }

    await AuditLog.create({
      actor_id: payment.patient_id,
      actor_name: payment.customer_name || "Patient",
      actor_role: "patient",
      action: "APPOINTMENT_PAYMENT_CONFIRMED",
      detail: `Appointment ${appointment.appointmentId} confirmed with Serial ${appointment.serialNumber}. TranID: ${tran_id}`
    });
  }

  return { success: true, payment, appointment, pharmacyOrder };
}

/**
 * Shared helper: Create Payment record and initiate SSLCOMMERZ session for a Doctor Appointment
 */
exports.createAndInitiateAppointmentPayment = async ({
  appointment,
  customer = {},
  doctor = null,
  branch = null,
  actor = null
}) => {
  const fee = Number(
    appointment.consultationFee ??
    appointment.consultation_fee ??
    branch?.consultationFee ??
    doctor?.consultation_fee
  );
  if (!Number.isFinite(fee) || fee <= 0) {
    return {
      success: false,
      statusCode: 422,
      reason: "Appointment has no valid server-priced consultation fee"
    };
  }

  const patientId = actor?.id || actor?._id || customer.id || customer._id || appointment.patientId || appointment.patient_id;
  if (!patientId) {
    return {
      success: false,
      statusCode: 422,
      reason: "Patient record is required to initialize payment"
    };
  }

  const customerName = customer.name || appointment.patientName || "Patient";
  const customerPhone = customer.phone || appointment.patientPhone || "";
  const customerEmail = customer.email || appointment.patientEmail || "";
  const transactionId = generateUniqueTranId("NRM_APPT");

  const payment = await Payment.create({
    appointment_id: appointment._id,
    appointmentId: appointment._id,
    patient_id: patientId,
    patientId: patientId,
    amount: fee,
    currency: "BDT",
    gateway: "sslcommerz",
    transaction_id: transactionId,
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_email: customerEmail,
    service_type: "doctor_appointment",
    provider_id: doctor?._id || null,
    payment_environment: sslcommerzService.isLive ? "live" : "sandbox",
    status: "pending",
    status_history: [{
      from_status: null,
      to_status: "pending",
      changed_at: new Date(),
      changed_by: patientId,
      actor_role: actor?.role || "patient",
      actor_name: actor?.name || customerName,
      note: `SSLCOMMERZ checkout initiated for appointment ${appointment.appointmentId || appointment._id}`,
      gateway_ref: transactionId
    }]
  });

  const sessionResult = await sslcommerzService.initSession({
    transactionId,
    amount: fee,
    currency: "BDT",
    customer: {
      id: patientId,
      name: customerName,
      email: customerEmail || "patient@niramoy.health",
      phone: customerPhone || "01711000000",
      address: customer.address || appointment.address || "Rajshahi, Bangladesh"
    },
    appointment,
    doctor,
    branch
  });

  if (!sessionResult.success || !sessionResult.gatewayPageUrl) {
    payment.status = "failed";
    payment.failed_at = new Date();
    payment.failure_reason = sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway";
    await payment.save().catch(() => {});
    console.error(`[SSLCOMMERZ] Appointment initiation failed (${transactionId}): ${payment.failure_reason}`);
    return {
      success: false,
      statusCode: 502,
      reason: sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway. Please try again.",
      payment
    };
  }

  payment.session_key = sessionResult.sessionKey;
  await payment.save();

  appointment.paymentId = payment._id;
  appointment.sslTransactionId = transactionId;
  await appointment.save();

  return {
    success: true,
    gatewayPageUrl: sessionResult.gatewayPageUrl,
    paymentUrl: sessionResult.gatewayPageUrl,
    transactionId,
    appointmentId: appointment._id,
    amount: fee,
    currency: "BDT",
    isSandbox: Boolean(sessionResult.isSandboxSimulated),
    payment
  };
};

/**
 * POST /api/payments/sslcommerz/diagnostic-initiate
 * Initiates a real SSLCOMMERZ checkout session for Diagnostic Lab / Home Sample booking.
 */
exports.initiateDiagnosticSslCommerzPayment = async (req, res, next) => {
  try {
    const {
      centerId,
      centerName,
      tests,
      isHomeCollection = false,
      preferredDate,
      preferredTime,
      patientName,
      patientPhone,
      patientEmail,
      collectionAddress
    } = req.body;

    const cleanName = String(patientName || req.user?.name || "").trim();
    const rawPhone = String(patientPhone || req.user?.phone || "").trim();
    const cleanEmail = String(patientEmail || req.user?.email || "").trim().toLowerCase();
    const testList = Array.isArray(tests) ? tests : [];

    if (!cleanName || !rawPhone || testList.length === 0) {
      return errorResponse(res, "Patient name, phone number, and at least one diagnostic test are required.", 422);
    }

    const normPhone = normalizePhoneNumber(rawPhone);
    const effectivePhone = normPhone?.isValid ? normPhone.local : rawPhone;

    const Diagnostic = require("../models/Diagnostic");
    const Test = require("../models/Test");
    let center = null;
    if (centerId && /^[0-9a-fA-F]{24}$/.test(String(centerId))) {
      center = await Diagnostic.findById(centerId).lean();
    }

    // Compute authoritative test fees from DB records when matched; otherwise bounded positive unit fee
    let subtotal = 0;
    const normalizedTests = [];
    for (const item of testList) {
      const itemName = String(item?.name || "").trim();
      if (!itemName) continue;
      let authoritativeFee = null;

      if (item?.id && /^[0-9a-fA-F]{24}$/.test(String(item.id))) {
        const dbTest = await Test.findById(item.id).lean();
        if (dbTest) {
          authoritativeFee = Number(dbTest.discounted_fee ?? dbTest.fee);
        }
      }
      if (authoritativeFee === null && Array.isArray(center?.available_tests)) {
        const centerTest = center.available_tests.find(
          (t) => String(t?.name || "").trim().toLowerCase() === itemName.toLowerCase()
        );
        if (centerTest && Number.isFinite(Number(centerTest.fee))) {
          authoritativeFee = Number(centerTest.fee);
        }
      }
      if (authoritativeFee === null) {
        const parsed = Number(item?.fee ?? item?.price);
        if (Number.isFinite(parsed) && parsed > 0 && parsed <= 200000) {
          authoritativeFee = parsed;
        }
      }
      if (!Number.isFinite(authoritativeFee) || authoritativeFee <= 0) {
        return errorResponse(res, `Invalid fee for selected test "${itemName}"`, 422);
      }

      subtotal += authoritativeFee;
      normalizedTests.push({ name: itemName, fee: authoritativeFee });
    }

    if (normalizedTests.length === 0) {
      return errorResponse(res, "At least one valid diagnostic test is required.", 422);
    }

    const homeCollectionCharge = isHomeCollection ? 150 : 0;
    const totalAmount = subtotal + homeCollectionCharge;

    // Resolve patient_id (authenticated user or matching/guest User record)
    let patientId = req.user?._id || req.user?.id || null;
    if (!patientId) {
      const userOr = [{ phone: effectivePhone }];
      if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        userOr.push({ email: cleanEmail });
      }
      let guestUser = await User.findOne({ $or: userOr });
      if (!guestUser) {
        guestUser = await User.create({
          name: cleanName,
          phone: effectivePhone,
          ...(cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? { email: cleanEmail } : {}),
          role: "patient",
          address: collectionAddress || "Rajshahi, Bangladesh"
        });
      }
      patientId = guestUser._id;
    }

    const transactionId = generateUniqueTranId("NRM_DIAG");
    const resolvedCenterName = center?.name || String(centerName || "Diagnostic Center").trim();
    const bookingRef = `DIAG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    const ServiceBooking = require("../models/ServiceBooking");
    const serviceBooking = await ServiceBooking.create({
      bookingRef,
      serviceType: "diagnostic_test",
      patientId,
      patientName: cleanName,
      patientPhone: effectivePhone,
      patientEmail: cleanEmail || "",
      centerId: center?._id || null,
      facilityName: resolvedCenterName,
      facilityAddress: center?.address || "Rajshahi, Bangladesh",
      serviceTitle: normalizedTests.map((t) => t.name).join(", "),
      items: normalizedTests,
      isHomeService: Boolean(isHomeCollection),
      homeServiceFee: homeCollectionCharge,
      address: collectionAddress || center?.address || "Rajshahi",
      preferredDate: preferredDate || new Date().toISOString().split("T")[0],
      preferredTime: preferredTime || "08:30 AM",
      totalAmount,
      paymentMethod: "sslcommerz",
      paymentStatus: "PENDING",
      transactionId,
      status: "PENDING_PAYMENT",
      reportStatus: "PENDING"
    });

    const payment = await Payment.create({
      patient_id: patientId,
      patientId: patientId,
      service_booking_id: serviceBooking._id,
      amount: totalAmount,
      currency: "BDT",
      gateway: "sslcommerz",
      transaction_id: transactionId,
      customer_name: cleanName,
      customer_phone: effectivePhone,
      customer_email: cleanEmail || "",
      service_type: "diagnostic_test",
      provider_id: center?._id || null,
      payment_environment: sslcommerzService.isLive ? "live" : "sandbox",
      status: "pending",
      gateway_response: {
        diagnosticBooking: {
          bookingId: serviceBooking._id,
          bookingRef,
          centerId: center?._id || centerId || null,
          centerName: resolvedCenterName,
          tests: normalizedTests,
          isHomeCollection: Boolean(isHomeCollection),
          homeCollectionCharge,
          preferredDate: preferredDate || null,
          preferredTime: preferredTime || null,
          collectionAddress: collectionAddress || center?.address || "Rajshahi"
        }
      },
      status_history: [{
        from_status: null,
        to_status: "pending",
        changed_at: new Date(),
        changed_by: patientId,
        actor_role: "patient",
        actor_name: cleanName,
        note: `SSLCOMMERZ checkout initiated for diagnostic tests at ${resolvedCenterName}`,
        gateway_ref: transactionId
      }]
    });

    serviceBooking.paymentId = payment._id;
    await serviceBooking.save();

    const sessionResult = await sslcommerzService.initSession({
      transactionId,
      amount: totalAmount,
      currency: "BDT",
      customer: {
        id: patientId,
        name: cleanName,
        email: cleanEmail || "patient@niramoy.health",
        phone: effectivePhone || "01711000000",
        address: collectionAddress || center?.address || "Rajshahi, Bangladesh"
      },
      appointment: null,
      doctor: null,
      branch: null,
      productName: `${resolvedCenterName}: ${normalizedTests.map((t) => t.name).join(", ").slice(0, 80)}`
    });

    if (!sessionResult.success || !sessionResult.gatewayPageUrl) {
      payment.status = "failed";
      payment.failed_at = new Date();
      payment.failure_reason = sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway";
      await payment.save().catch(() => {});
      await ServiceBooking.findByIdAndDelete(serviceBooking._id).catch(() => {});
      return errorResponse(res, sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway. Please try again.", 502);
    }

    payment.session_key = sessionResult.sessionKey;
    await payment.save();

    return successResponse(res, {
      gatewayPageUrl: sessionResult.gatewayPageUrl,
      paymentUrl: sessionResult.gatewayPageUrl,
      transactionId,
      bookingRef,
      bookingId: serviceBooking._id,
      amount: totalAmount,
      currency: "BDT",
      isSandbox: Boolean(sessionResult.isSandboxSimulated)
    }, "Diagnostic payment session initiated successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/payments/sslcommerz/service-initiate
 * Unified booking & SSLCommerz / Cash confirmation endpoint for Diagnostics COD, Hospital Beds, Ambulance, and Blood Bank.
 */
exports.initiateServiceBookingPayment = async (req, res, next) => {
  try {
    const {
      serviceType,
      facilityId,
      centerId,
      facilityName,
      facilityAddress,
      serviceTitle,
      items = [],
      isHomeService = false,
      preferredDate,
      preferredTime,
      address,
      patientName,
      patientPhone,
      patientEmail,
      amount,
      paymentMethod = "sslcommerz",
      notes = ""
    } = req.body;

    const VALID_TYPES = ["diagnostic_test", "hospital_bed", "ambulance", "blood_request", "blood_home_collection"];
    if (!VALID_TYPES.includes(serviceType)) {
      return errorResponse(res, "Unsupported booking serviceType", 422);
    }

    const cleanName = String(patientName || req.user?.name || "").trim();
    const rawPhone = String(patientPhone || req.user?.phone || "").trim();
    const cleanEmail = String(patientEmail || req.user?.email || "").trim().toLowerCase();
    if (!cleanName || !rawPhone) {
      return errorResponse(res, "Patient name and phone number are required.", 422);
    }

    const norm = normalizePhoneNumber(rawPhone);
    const effectivePhone = norm?.isValid ? norm.local : rawPhone;
    const { resolveOrCreatePatientUser, dispatchBookingConfirmation } = require("../services/bookingConfirmationService");
    const patientId = await resolveOrCreatePatientUser({
      user: req.user,
      name: cleanName,
      phone: effectivePhone,
      email: cleanEmail,
      address: address || facilityAddress || "Rajshahi, Bangladesh"
    });

    const sanitizedItems = Array.isArray(items)
      ? items
          .map((it) => ({
            name: String(it?.name || serviceTitle || "Service item").trim(),
            fee: Math.max(0, Number(it?.fee ?? it?.price ?? 0))
          }))
          .filter((it) => it.name)
      : [];

    const computedItemsSum = sanitizedItems.reduce((acc, it) => acc + (Number.isFinite(it.fee) ? it.fee : 0), 0);
    const numericAmount = Number.isFinite(Number(amount)) && Number(amount) > 0
      ? Number(amount)
      : (computedItemsSum + (isHomeService && serviceType === "diagnostic_test" ? 150 : 0));

    const payMethodNorm = String(paymentMethod || "sslcommerz").toLowerCase();
    const wantsOnline = ["sslcommerz", "online", "card", "bkash", "nagad"].includes(payMethodNorm);
    if (wantsOnline && (!Number.isFinite(numericAmount) || numericAmount <= 0)) {
      return errorResponse(res, "Valid positive amount is required for SSLCommerz checkout.", 422);
    }

    const prefixMap = {
      diagnostic_test: "DIAG",
      hospital_bed: "BED",
      ambulance: "AMB",
      blood_request: "BLD",
      blood_home_collection: "BLDH"
    };
    const labelMap = {
      diagnostic_test: "Diagnostic Lab Test Booking",
      hospital_bed: "Hospital Bed / Cabin Reservation",
      ambulance: "Emergency Ambulance Booking",
      blood_request: "Blood Bank Request",
      blood_home_collection: "Blood Home Collection"
    };
    const paymentServiceType = serviceType.startsWith("blood_") ? "blood_service" : serviceType;
    const bookingRef = `${prefixMap[serviceType]}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const validFacilityId = facilityId && /^[0-9a-fA-F]{24}$/.test(String(facilityId)) ? facilityId : null;
    const validCenterId = centerId && /^[0-9a-fA-F]{24}$/.test(String(centerId)) ? centerId : null;

    const ServiceBooking = require("../models/ServiceBooking");
    const serviceBooking = await ServiceBooking.create({
      bookingRef,
      serviceType,
      patientId,
      patientName: cleanName,
      patientPhone: effectivePhone,
      patientEmail: cleanEmail || "",
      facilityId: validFacilityId,
      centerId: validCenterId,
      facilityName: String(facilityName || "Niramoy Partner Facility").trim(),
      facilityAddress: String(facilityAddress || "Rajshahi, Bangladesh").trim(),
      serviceTitle: String(serviceTitle || labelMap[serviceType]).trim(),
      items: sanitizedItems,
      isHomeService: Boolean(isHomeService),
      homeServiceFee: isHomeService && serviceType === "diagnostic_test" ? 150 : 0,
      address: String(address || facilityAddress || "Rajshahi, Bangladesh").trim(),
      preferredDate: preferredDate || new Date().toISOString().split("T")[0],
      preferredTime: preferredTime || "Scheduled",
      notes: String(notes || "").trim(),
      totalAmount: Math.max(0, numericAmount || 0),
      paymentMethod: wantsOnline ? "sslcommerz" : (payMethodNorm === "free" ? "free" : "cod"),
      paymentStatus: wantsOnline ? "PENDING" : "UNPAID",
      status: wantsOnline ? "PENDING_PAYMENT" : "CONFIRMED",
      reportStatus: serviceType === "diagnostic_test" ? "PENDING" : "NONE"
    });

    if (!wantsOnline) {
      const delivery = await dispatchBookingConfirmation({
        bookingTypeLabel: labelMap[serviceType],
        referenceId: bookingRef,
        customerName: cleanName,
        customerPhone: effectivePhone,
        customerEmail: cleanEmail,
        facilityName: serviceBooking.facilityName,
        scheduleText: [serviceBooking.preferredDate, serviceBooking.preferredTime].filter(Boolean).join(" at "),
        address: serviceBooking.address,
        items: sanitizedItems,
        totalAmount: serviceBooking.totalAmount,
        paymentStatus: numericAmount > 0 ? "Cash on Service / Collection" : "Confirmed (No Fee)",
        paymentMethod: serviceBooking.paymentMethod,
        notes: serviceBooking.notes
      });
      await ServiceBooking.updateOne(
        { _id: serviceBooking._id },
        { $set: { emailDelivered: delivery.emailDelivered, whatsappDelivered: delivery.whatsappDelivered } }
      );
      return successResponse(
        res,
        {
          requiresPayment: false,
          booking: serviceBooking,
          bookingId: serviceBooking._id,
          bookingRef,
          emailDelivered: delivery.emailDelivered,
          whatsappDelivered: delivery.whatsappDelivered
        },
        `${labelMap[serviceType]} confirmed`,
        201
      );
    }

    const transactionId = generateUniqueTranId(`NRM_${prefixMap[serviceType]}`);
    const payment = await Payment.create({
      patient_id: patientId,
      patientId: patientId,
      service_booking_id: serviceBooking._id,
      hospital_id: validFacilityId,
      amount: numericAmount,
      currency: "BDT",
      gateway: "sslcommerz",
      transaction_id: transactionId,
      customer_name: cleanName,
      customer_phone: effectivePhone,
      customer_email: cleanEmail || "",
      service_type: paymentServiceType,
      provider_id: validFacilityId || validCenterId || null,
      payment_environment: sslcommerzService.isLive ? "live" : "sandbox",
      status: "pending",
      status_history: [{
        from_status: null,
        to_status: "pending",
        changed_at: new Date(),
        changed_by: patientId,
        actor_role: "patient",
        actor_name: cleanName,
        note: `SSLCOMMERZ initiated for ${labelMap[serviceType]} (${bookingRef})`,
        gateway_ref: transactionId
      }]
    });

    serviceBooking.paymentId = payment._id;
    serviceBooking.transactionId = transactionId;
    await serviceBooking.save();

    const sessionResult = await sslcommerzService.initSession({
      transactionId,
      amount: numericAmount,
      currency: "BDT",
      customer: {
        id: patientId,
        name: cleanName,
        email: cleanEmail || "patient@niramoy.health",
        phone: effectivePhone || "01711000000",
        address: serviceBooking.address
      },
      appointment: null,
      doctor: null,
      branch: null,
      productName: `${serviceBooking.facilityName}: ${serviceBooking.serviceTitle}`.slice(0, 120)
    });

    if (!sessionResult.success || !sessionResult.gatewayPageUrl) {
      payment.status = "failed";
      payment.failed_at = new Date();
      payment.failure_reason = sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway";
      await payment.save().catch(() => {});
      await ServiceBooking.findByIdAndDelete(serviceBooking._id).catch(() => {});
      return errorResponse(res, sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway.", 502);
    }

    payment.session_key = sessionResult.sessionKey;
    await payment.save();

    return successResponse(
      res,
      {
        requiresPayment: true,
        gatewayPageUrl: sessionResult.gatewayPageUrl,
        paymentUrl: sessionResult.gatewayPageUrl,
        transactionId,
        bookingRef,
        bookingId: serviceBooking._id,
        amount: numericAmount,
        currency: "BDT",
        isSandbox: Boolean(sessionResult.isSandboxSimulated)
      },
      "SSLCommerz payment session initiated"
    );
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/payments/sslcommerz/initiate
 * Secure payment session initiation: verifies appointment or pharmacy order, computes fee from DB, returns GatewayPageURL
 */
exports.initiateSslCommerzPayment = async (req, res, next) => {
  try {
    const { appointmentId, pharmacyOrderId, orderId } = req.body;
    const targetOrderId = pharmacyOrderId || orderId;

    if (!appointmentId && !targetOrderId) {
      return errorResponse(res, "Appointment ID or Pharmacy Order ID is required", 422);
    }

    // ─── Case 1: Pharmacy Order Online Payment ───
    if (targetOrderId && !appointmentId) {
      const PharmacyOrder = require("../models/PharmacyOrder");
      const pharmacyOrder = await PharmacyOrder.findById(targetOrderId).populate("pharmacy_id");
      if (!pharmacyOrder) return errorResponse(res, "Pharmacy order not found", 404);

      if (String(pharmacyOrder.patient_id) !== String(req.user.id) && req.user.role !== "super_admin") {
        return errorResponse(res, "Access denied. This order does not belong to your account.", 403);
      }

      if (pharmacyOrder.payment_status === "paid") {
        return errorResponse(res, "This order has already been paid.", 400, "ALREADY_PAID");
      }

      const totalAmount = Number(pharmacyOrder.total_amount);
      if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
        return errorResponse(res, "Pharmacy order has invalid total amount", 422);
      }

      const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const randPart = crypto.randomBytes(4).toString("hex").toUpperCase();
      const transactionId = `NRM_RX_${datePrefix}_${randPart}`;

      const payment = await Payment.create({
        order_id: pharmacyOrder._id,
        patient_id: req.user.id,
        patientId: req.user.id,
        amount: totalAmount,
        currency: "BDT",
        gateway: "sslcommerz",
        transaction_id: transactionId,
        customer_name: req.user.name || pharmacyOrder.delivery_address?.recipient_name || "Patient",
        customer_phone: req.user.phone || pharmacyOrder.delivery_address?.phone || "",
        customer_email: req.user.email || "",
        service_type: "pharmacy_order",
        provider_id: pharmacyOrder.pharmacy_id?._id || null,
        payment_environment: sslcommerzService.isLive ? 'live' : 'sandbox',
        status: "pending",
        status_history: [{
          from_status: null,
          to_status: "pending",
          changed_at: new Date(),
          changed_by: req.user.id,
          actor_role: "patient",
          actor_name: req.user.name || "Patient",
          note: `SSLCOMMERZ checkout initiated for pharmacy order ${pharmacyOrder.order_number}`,
          gateway_ref: transactionId
        }]
      });

      const sessionResult = await sslcommerzService.initSession({
        transactionId,
        amount: totalAmount,
        currency: "BDT",
        customer: {
          id: req.user.id,
          name: req.user.name || pharmacyOrder.delivery_address?.recipient_name || "Patient",
          email: req.user.email || "patient@niramoy.com",
          phone: req.user.phone || pharmacyOrder.delivery_address?.phone || "01700000000",
          address: pharmacyOrder.delivery_address?.street || "Rajshahi, Bangladesh"
        },
        appointment: null,
        doctor: null,
        branch: null,
        productName: `Niramoy Pharmacy Order #${pharmacyOrder.order_number || pharmacyOrder._id}`
      });

      if (!sessionResult.success || !sessionResult.gatewayPageUrl) {
        payment.status = "failed";
        payment.failed_at = new Date();
        payment.failure_reason = sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway";
        await payment.save().catch(() => {});
        console.error(`[SSLCOMMERZ] Pharmacy Order initiation failed (${transactionId}): ${payment.failure_reason}`);
        return errorResponse(res, sessionResult.reason || "Failed to connect to SSLCOMMERZ gateway. Please try again.", 502);
      }

      payment.session_key = sessionResult.sessionKey;
      await payment.save();

      return successResponse(res, {
        gatewayPageUrl: sessionResult.gatewayPageUrl,
        paymentUrl: sessionResult.gatewayPageUrl,
        transactionId,
        orderId: pharmacyOrder._id,
        amount: totalAmount,
        currency: "BDT",
        isSandbox: sessionResult.isSandboxSimulated || false
      }, "Payment session initiated successfully");
    }

    // ─── Case 2: Appointment Booking Payment ───
    const appointment = await Appointment.findById(appointmentId)
      .populate("doctorId")
      .populate("doctor_id")
      .populate("branchId")
      .populate("branch_id");

    if (!appointment) return errorResponse(res, "Appointment not found", 404);

    // Verify appointment ownership
    const apptPatientId = appointment.patientId || appointment.patient_id;
    if (apptPatientId && apptPatientId.toString() !== req.user.id && req.user.role !== "super_admin") {
      return errorResponse(res, "Access denied. This appointment does not belong to your account.", 403);
    }

    // Verify appointment state: allow paying for CONFIRMED (OTP-booked) & PENDING_PAYMENT while unpaid
    if (["PAID", "paid"].includes(appointment.paymentStatus)) {
      return errorResponse(res, "This appointment has already been paid.", 400, "ALREADY_PAID");
    }
    if (["CANCELLED", "cancelled", "EXPIRED"].includes(appointment.status)) {
      return errorResponse(res, "Cancelled or expired appointments cannot be paid.", 400, "INVALID_APPOINTMENT_STATUS");
    }

    // Verify slot hold only when appointment is still awaiting payment hold
    const isHoldStatus = ["PENDING_PAYMENT", "awaiting_payment", "PENDING", "pending"].includes(appointment.status);
    if (isHoldStatus && appointment.holdExpiresAt && new Date() > new Date(appointment.holdExpiresAt)) {
      appointment.status = "EXPIRED";
      appointment.paymentStatus = "FAILED";
      await appointment.save();
      return errorResponse(res, "Your temporary slot hold has expired. Please choose a slot again.", 410, "HOLD_EXPIRED");
    }

    // Determine amount & create SSLCOMMERZ session via shared appointment payment helper
    const paySession = await exports.createAndInitiateAppointmentPayment({
      appointment,
      customer: {
        id: req.user.id,
        name: req.user.name || appointment.patientName,
        email: req.user.email || appointment.patientEmail,
        phone: req.user.phone || appointment.patientPhone,
        address: req.user.address || appointment.address || "Rajshahi, Bangladesh"
      },
      doctor: appointment.doctorId || appointment.doctor_id,
      branch: appointment.branchId || appointment.branch_id,
      actor: req.user
    });

    if (!paySession.success) {
      return errorResponse(res, paySession.reason, paySession.statusCode || 502);
    }

    return successResponse(res, {
      gatewayPageUrl: paySession.gatewayPageUrl,
      paymentUrl: paySession.paymentUrl,
      transactionId: paySession.transactionId,
      appointmentId: appointment._id,
      amount: paySession.amount,
      currency: paySession.currency,
      isSandbox: paySession.isSandbox
    }, "Payment session initiated successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/payments/sslcommerz/ipn
 * Instant Payment Notification from SSLCOMMERZ
 */
exports.handleSslCommerzIpn = async (req, res, next) => {
  try {
    const payload = req.body;
    console.log(`[SSLCOMMERZ IPN] TranID=${payload.tran_id || "missing"} Status=${payload.status || "missing"}`);

    const result = await validateAndConfirmTransaction(payload);
    return res.status(200).json({
      success: result.success,
      message: result.alreadyProcessed ? "Already processed" : (result.success ? "IPN verified successfully" : "Validation failed"),
      reason: result.reason
    });
  } catch (err) {
    console.error("[SSLCOMMERZ IPN Error]:", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
};

function extractCallbackPayload(req) {
  if (req.body && Object.keys(req.body).length > 0) return req.body;
  return req.query || {};
}

/**
 * POST / GET /api/payments/sslcommerz/success
 * Browser return callback from SSLCOMMERZ Hosted Checkout page
 */
exports.handleSslCommerzSuccess = async (req, res, next) => {
  try {
    const payload = extractCallbackPayload(req);
    console.log(`[SSLCOMMERZ Return] TranID=${payload.tran_id || "missing"} Status=${payload.status || "missing"}`);

    const result = await validateAndConfirmTransaction(payload);
    const frontendUrl = sslcommerzService.resolveFrontendUrl();
    const serviceType = result.payment?.service_type || (result.pharmacyOrder ? "pharmacy_order" : "doctor_appointment");

    if (result.success) {
      return res.redirect(
        resolvePaymentRedirectUrl(frontendUrl, {
          serviceType,
          outcome: "success",
          tranId: payload.tran_id || "",
          appointment: result.appointment,
          pharmacyOrder: result.pharmacyOrder
        })
      );
    }

    return res.redirect(
      resolvePaymentRedirectUrl(frontendUrl, {
        serviceType,
        outcome: "failed",
        tranId: payload.tran_id || "",
        pharmacyOrder: result.pharmacyOrder || (result.payment?.order_id ? { _id: result.payment.order_id } : null),
        reason: result.reason || "Validation failed"
      })
    );
  } catch (err) {
    console.error("[SSLCOMMERZ Return Error]:", err.message);
    const frontendUrl = sslcommerzService.resolveFrontendUrl();
    return res.redirect(`${frontendUrl}/dashboard?tab=appointments&payment=failed&reason=InternalServerError`);
  }
};

/**
 * POST / GET /api/payments/sslcommerz/fail
 */
exports.handleSslCommerzFail = async (req, res, next) => {
  try {
    const payload = extractCallbackPayload(req);
    const { tran_id, error } = payload;
    console.log(`[SSLCOMMERZ Failed Return] TranID=${tran_id || "missing"}`);

    let payment = null;
    if (tran_id) {
      payment = await Payment.findOne({ transaction_id: tran_id });
      const sandboxAuthorized = payment && sslcommerzService.verifySandboxToken(tran_id, payment.amount, payload.sandbox_token);
      const gatewayAuthorized = payment && payload.store_id && String(payload.store_id) === String(sslcommerzService.storeId);
      if ((sandboxAuthorized || gatewayAuthorized) && !payment.verified_at && !['successful', 'PAID'].includes(payment.status)) {
        payment.status = "failed";
        payment.failed_at = new Date();
        payment.failure_reason = error || "Payment failed at SSLCOMMERZ Gateway";
        await payment.save();

        if (payment.appointment_id) {
          const existingAppt = await Appointment.findById(payment.appointment_id);
          if (existingAppt) {
            const isHoldOnly = ["PENDING_PAYMENT", "awaiting_payment", "PENDING", "pending"].includes(existingAppt.status);
            await Appointment.findByIdAndUpdate(payment.appointment_id, {
              ...(isHoldOnly ? { status: "CANCELLED" } : {}),
              paymentStatus: isHoldOnly ? "FAILED" : "UNPAID"
            });
          }
          const VideoConsultation = require("../models/VideoConsultation");
          await VideoConsultation.updateOne(
            { $or: [{ appointmentId: payment.appointment_id }, { sslTransactionId: tran_id }] },
            { $set: { paymentStatus: "FAILED", status: "CANCELLED" } }
          ).catch(() => {});
        }
        if (payment.service_booking_id) {
          const ServiceBooking = require("../models/ServiceBooking");
          await ServiceBooking.updateOne(
            { _id: payment.service_booking_id },
            { $set: { paymentStatus: "FAILED", status: "FAILED" } }
          ).catch(() => {});
        }
      }
    }

    const frontendUrl = sslcommerzService.resolveFrontendUrl();
    const serviceType = payment?.service_type || (payment?.order_id ? "pharmacy_order" : "doctor_appointment");
    return res.redirect(
      resolvePaymentRedirectUrl(frontendUrl, {
        serviceType,
        outcome: "failed",
        tranId: tran_id || "",
        pharmacyOrder: payment?.order_id ? { _id: payment.order_id } : null
      })
    );
  } catch (err) {
    console.error("[SSLCOMMERZ Fail Return Error]:", err.message);
    const frontendUrl = sslcommerzService.resolveFrontendUrl();
    return res.redirect(`${frontendUrl}/dashboard?tab=appointments&payment=failed`);
  }
};

/**
 * POST / GET /api/payments/sslcommerz/cancel
 */
exports.handleSslCommerzCancel = async (req, res, next) => {
  try {
    const payload = extractCallbackPayload(req);
    const { tran_id } = payload;
    console.log(`[SSLCOMMERZ Cancel Return] TranID=${tran_id || "missing"}`);

    let payment = null;
    if (tran_id) {
      payment = await Payment.findOne({ transaction_id: tran_id });
      const sandboxAuthorized = payment && sslcommerzService.verifySandboxToken(tran_id, payment.amount, payload.sandbox_token);
      const gatewayAuthorized = payment && payload.store_id && String(payload.store_id) === String(sslcommerzService.storeId);
      if ((sandboxAuthorized || gatewayAuthorized) && !payment.verified_at && !['successful', 'PAID'].includes(payment.status)) {
        payment.status = "cancelled";
        await payment.save();

        if (payment.appointment_id) {
          const existingAppt = await Appointment.findById(payment.appointment_id);
          if (existingAppt) {
            const isHoldOnly = ["PENDING_PAYMENT", "awaiting_payment", "PENDING", "pending"].includes(existingAppt.status);
            await Appointment.findByIdAndUpdate(payment.appointment_id, {
              ...(isHoldOnly ? { status: "CANCELLED" } : {}),
              paymentStatus: isHoldOnly ? "CANCELLED" : "UNPAID"
            });
          }
          const VideoConsultation = require("../models/VideoConsultation");
          await VideoConsultation.updateOne(
            { $or: [{ appointmentId: payment.appointment_id }, { sslTransactionId: tran_id }] },
            { $set: { paymentStatus: "CANCELLED", status: "CANCELLED" } }
          ).catch(() => {});
        }
        if (payment.service_booking_id) {
          const ServiceBooking = require("../models/ServiceBooking");
          await ServiceBooking.updateOne(
            { _id: payment.service_booking_id },
            { $set: { paymentStatus: "CANCELLED", status: "CANCELLED" } }
          ).catch(() => {});
        }
      }
    }

    const frontendUrl = sslcommerzService.resolveFrontendUrl();
    const serviceType = payment?.service_type || (payment?.order_id ? "pharmacy_order" : "doctor_appointment");
    return res.redirect(
      resolvePaymentRedirectUrl(frontendUrl, {
        serviceType,
        outcome: "cancelled",
        tranId: tran_id || "",
        pharmacyOrder: payment?.order_id ? { _id: payment.order_id } : null
      })
    );
  } catch (err) {
    console.error("[SSLCOMMERZ Cancel Return Error]:", err.message);
    const frontendUrl = sslcommerzService.resolveFrontendUrl();
    return res.redirect(`${frontendUrl}/dashboard?tab=appointments&payment=cancelled`);
  }
};

/**
 * GET /api/payments/sslcommerz/sandbox-checkout
 * Realistic Sandbox Gateway Testing UI (renders for sandbox checkouts)
 */
exports.renderSandboxCheckout = (req, res) => {
  const { tran_id, amount, appt_id, sandbox_token } = req.query;
  if (!sslcommerzService.verifySandboxToken(tran_id, amount, sandbox_token)) {
    return res.status(404).json({ success: false, message: "Sandbox checkout is unavailable", code: "NOT_FOUND" });
  }
  const backendUrl = sslcommerzService.resolveBackendUrl();
  const escapeHtml = (value) => String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  const safeTranId = escapeHtml(tran_id);
  const safeAmount = escapeHtml(amount);
  const safeToken = escapeHtml(sandbox_token);
  const safeBackendUrl = escapeHtml(backendUrl.replace(/\/+$/, ""));

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>SSLCOMMERZ Sandbox Gateway Simulator</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 20px; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
        .card { background: #1e293b; border: 1px solid #334155; border-radius: 18px; max-width: 480px; width: 100%; padding: 32px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
        .badge { display: inline-block; background: #0d7c6e; color: #fff; padding: 4px 12px; border-radius: 99px; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; }
        .title { font-size: 22px; font-weight: 900; margin: 12px 0 4px; color: #fff; }
        .desc { font-size: 13px; color: #94a3b8; margin-bottom: 24px; line-height: 1.5; }
        .summary-box { background: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 16px; margin-bottom: 24px; }
        .row { display: flex; justify-content: space-between; font-size: 13px; padding: 6px 0; border-bottom: 1px solid #1e293b; }
        .row:last-child { border-bottom: none; }
        .row .label { color: #64748b; }
        .row .val { font-weight: 700; color: #f8fafc; }
        .btn { width: 100%; padding: 14px; border: none; border-radius: 10px; font-weight: 800; font-size: 14px; cursor: pointer; margin-bottom: 10px; display: flex; align-items: center; justify-content: center; gap: 8px; transition: all 0.15s ease; }
        .btn-success { background: #10b981; color: #042f2e; }
        .btn-success:hover { background: #34d399; }
        .btn-fail { background: #ef4444; color: #450a0a; }
        .btn-fail:hover { background: #f87171; }
        .btn-cancel { background: #334155; color: #cbd5e1; }
        .btn-cancel:hover { background: #475569; }
        .footer { font-size: 11px; color: #64748b; text-align: center; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="badge">SSLCOMMERZ SANDBOX HOSTED CHECKOUT</div>
        <h1 class="title">Secure Payment Gateway</h1>
        <p class="desc">You are in the official SSLCOMMERZ Sandbox environment. Test payment completion below to trigger real server-side validation.</p>

        <div class="summary-box">
          <div class="row">
            <span class="label">Merchant</span>
            <span class="val">Niramoy Healthcare (Rajshahi)</span>
          </div>
          <div class="row">
            <span class="label">Transaction ID</span>
            <span class="val" style="font-family:monospace; color:#38bdf8;">${safeTranId}</span>
          </div>
          <div class="row">
            <span class="label">Amount Payable</span>
            <span class="val" style="color:#34d399; font-size:16px;">৳${safeAmount} BDT</span>
          </div>
        </div>

        <!-- Form 1: Simulate Payment Success -->
        <form method="POST" action="/api/payments/sslcommerz/success">
          <input type="hidden" name="tran_id" value="${safeTranId}" />
          <input type="hidden" name="val_id" value="SIM_VAL_${safeTranId}" />
          <input type="hidden" name="status" value="VALID" />
          <input type="hidden" name="amount" value="${safeAmount}" />
          <input type="hidden" name="sandbox_token" value="${safeToken}" />
          <input type="hidden" name="currency" value="BDT" />
          <input type="hidden" name="bank_tran_id" value="SANDBOX-BANK-${Date.now()}" />
          <button type="submit" class="btn btn-success">
            💳 Complete Payment (৳${safeAmount} BDT - Success)
          </button>
        </form>

        <!-- Form 2: Simulate Payment Failure -->
        <form method="POST" action="/api/payments/sslcommerz/fail">
          <input type="hidden" name="tran_id" value="${safeTranId}" />
          <input type="hidden" name="sandbox_token" value="${safeToken}" />
          <input type="hidden" name="status" value="FAILED" />
          <button type="submit" class="btn btn-fail">
            ❌ Simulate Payment Failure
          </button>
        </form>

        <!-- Form 3: Simulate Payment Cancellation -->
        <form method="POST" action="/api/payments/sslcommerz/cancel">
          <input type="hidden" name="tran_id" value="${safeTranId}" />
          <input type="hidden" name="sandbox_token" value="${safeToken}" />
          <input type="hidden" name="status" value="CANCELLED" />
          <button type="submit" class="btn btn-cancel">
            ↩ Cancel & Return to Niramoy
          </button>
        </form>

        <div class="footer">
          🔒 SSL 256-bit Encrypted Sandbox Gateway • Niramoy Healthcare Platform
        </div>
      </div>
    </body>
    </html>
  `;

  res.setHeader("Content-Type", "text/html");
  return res.send(html);
};

/**
 * Legacy Admin & Shared Payment Endpoints
 */
exports.createPayment = async (req, res, next) => {
  try {
    const { order_id, gateway, method, idempotency_key, service_type, amount, hospital_id, pharmacy_id } = req.body;
    let payAmount;
    if (!order_id) return errorResponse(res, 'A server-priced order is required', 422);
    let targetOrder = null;

    if (order_id) {
      targetOrder = await Order.findById(order_id);
      if (!targetOrder) return errorResponse(res, "Order not found", 404);
      if (String(targetOrder.patient_id || targetOrder.user_id || "") !== String(req.user.id) && req.user.role !== "super_admin") {
        return errorResponse(res, "Access denied. This order does not belong to your account.", 403, "FORBIDDEN");
      }
      payAmount = targetOrder.amount_remaining || targetOrder.total_amount;
    }
    if (!Number.isFinite(Number(payAmount)) || Number(payAmount) <= 0) {
      return errorResponse(res, "A valid positive payment amount is required", 422, "INVALID_AMOUNT");
    }

    const payment = await Payment.create({
      order_id: targetOrder ? targetOrder._id : null,
      patient_id: req.user.id,
      amount: payAmount,
      currency: "BDT",
      gateway: gateway || "sslcommerz",
      method: method || null,
      service_type: ({ doctor_appointment: 'doctor_appointment', teleconsultation: 'doctor_appointment', pharmacy: 'pharmacy_order', hospital_booking: 'hospital_admission', diagnostic: 'diagnostic_test' })[targetOrder.order_type] || 'general',
      provider_id: targetOrder.provider_id || null,
      customer_name: req.user.name,
      customer_phone: req.user.phone,
      customer_email: req.user.email,
      idempotency_key,
      status: "initiated"
    });

    return successResponse(res, payment, "Payment initiated", 201);
  } catch (err) {
    next(err);
  }
};

exports.getAllTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const filter = {};
    if (status && status !== "all") filter.status = status;
    if (search) {
      filter.$or = [
        { transaction_id: new RegExp(search, "i") },
        { customer_name: new RegExp(search, "i") },
        { customer_phone: new RegExp(search, "i") }
      ];
    }
    const total = await Payment.countDocuments(filter);
    const payments = await Payment.find(filter)
      .populate("patient_id", "name email phone")
      .populate("appointment_id", "serialNumber appointmentDate")
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    return paginatedResponse(res, payments, total, parseInt(page), parseInt(limit), "Transactions retrieved");
  } catch (err) {
    next(err);
  }
};

exports.getPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate("patient_id", "name email phone")
      .populate("appointment_id");
    if (!payment) return errorResponse(res, "Payment not found", 404);
    const ownerId = payment.patient_id?._id || payment.patient_id || payment.patientId;
    if (String(ownerId || "") !== String(req.user.id) && !["super_admin", "compliance_auditor"].includes(req.user.role)) {
      return errorResponse(res, "Access denied. This payment does not belong to your account.", 403, "FORBIDDEN");
    }
    return successResponse(res, payment, "Payment details fetched");
  } catch (err) {
    next(err);
  }
};

exports.transitionPaymentStatus = async (req, res, next) => {
  try {
    const { to_status, note } = req.body;
    const allowedManualStatuses = ["cancelled"];
    if (!allowedManualStatuses.includes(to_status)) {
      return errorResponse(res, "Payment success can only be established by verified gateway confirmation.", 422, "INVALID_STATUS_TRANSITION");
    }
    const payment = await Payment.findById(req.params.id);
    if (!payment) return errorResponse(res, "Payment not found", 404);
    if (payment.verified_at || ['successful', 'PAID', 'refunded', 'partially_refunded'].includes(payment.status)) {
      return errorResponse(res, 'Verified financial events require a provider-confirmed refund and explicit reversal workflow', 409);
    }
    payment.status = to_status;
    await payment.save();
    await AuditLog.create({ actor_id: req.user._id, actor_role: req.user.role, action: 'ADMIN_PENDING_PAYMENT_CANCELLED', resource_type: 'Payment', resource_id: payment._id, detail: req.body.reason });
    return successResponse(res, payment, `Status transitioned to ${to_status}`);
  } catch (err) {
    next(err);
  }
};

exports.handleWebhook = exports.handleSslCommerzIpn;
