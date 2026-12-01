const User = require("../models/User");
const { generateServiceReceiptPdf } = require("./pdfService");
const { sendServiceConfirmationEmail } = require("./emailService");
const { sendWhatsAppMessage } = require("./whatsappService");
const { normalizePhoneNumber } = require("./smsService");

/**
 * Resolve an existing User or create a lightweight guest patient profile cleanly.
 */
async function resolveOrCreatePatientUser({ user = null, name = "Patient", phone = "", email = "", address = "Rajshahi, Bangladesh" }) {
  if (user?._id || user?.id) {
    return user._id || user.id;
  }

  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPhone = String(phone || "").trim();
  const norm = normalizePhoneNumber(rawPhone);
  const cleanPhone = norm?.isValid ? norm.local : rawPhone;

  const orClauses = [];
  if (cleanPhone) orClauses.push({ phone: cleanPhone }, { phone: `+88${cleanPhone}` });
  if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    orClauses.push({ email: cleanEmail });
  }

  let found = orClauses.length > 0 ? await User.findOne({ $or: orClauses }) : null;
  if (!found) {
    found = await User.create({
      name: String(name || "Patient").trim() || "Patient",
      phone: cleanPhone || `017${Math.floor(10000000 + Math.random() * 90000000)}`,
      ...(cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ? { email: cleanEmail } : {}),
      role: "patient",
      address: address || "Rajshahi, Bangladesh"
    });
  }
  return found._id;
}

/**
 * Shared non-blocking confirmation dispatcher:
 * Generates single-page PDF receipt -> sends Email with PDF attachment -> sends WhatsApp confirmation message.
 */
async function dispatchBookingConfirmation({
  bookingTypeLabel = "Healthcare Booking",
  referenceId = "NRM-CONFIRMED",
  customerName = "Patient",
  customerPhone = "",
  customerEmail = "",
  facilityName = "Niramoy Healthcare",
  scheduleText = "",
  address = "",
  items = [],
  totalAmount = 0,
  paymentStatus = "CONFIRMED",
  paymentMethod = "sslcommerz",
  transactionId = "",
  notes = ""
}) {
  let emailDelivered = false;
  let whatsappDelivered = false;

  let pdfBuffer = null;
  try {
    pdfBuffer = await generateServiceReceiptPdf({
      referenceId,
      serviceLabel: bookingTypeLabel,
      customerName,
      customerPhone,
      customerEmail,
      facilityName,
      scheduleText,
      address,
      items,
      totalAmount,
      paymentStatus,
      paymentMethod,
      transactionId,
      notes
    });
  } catch (pdfErr) {
    console.warn("[BookingConfirmation PDF Warning]:", pdfErr.message);
  }

  const cleanEmail = String(customerEmail || "").trim();
  if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    try {
      const emailRes = await sendServiceConfirmationEmail({
        email: cleanEmail,
        subject: `Niramoy Healthcare — ${bookingTypeLabel} Confirmed (${referenceId})`,
        headline: `${bookingTypeLabel} Confirmed`,
        introText: `Dear ${customerName}, your ${bookingTypeLabel.toLowerCase()} with ${facilityName} is confirmed. Your official PDF receipt is attached.`,
        details: [
          { label: "Booking Reference", value: referenceId },
          { label: "Facility / Provider", value: facilityName },
          { label: "Schedule", value: scheduleText || "As Scheduled" },
          { label: "Total Amount", value: `৳${Number(totalAmount || 0).toFixed(2)}` },
          { label: "Payment Status", value: `${paymentStatus} (${String(paymentMethod || "SSLCommerz").toUpperCase()})` },
          ...(transactionId ? [{ label: "Transaction ID", value: transactionId }] : [])
        ],
        pdfBuffer,
        pdfFilename: `${referenceId.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`
      });
      emailDelivered = Boolean(emailRes?.success);
    } catch (emErr) {
      console.warn("[BookingConfirmation Email Warning]:", emErr.message);
    }
  }

  const normPhone = normalizePhoneNumber(String(customerPhone || "").trim());
  const waTarget = normPhone?.isValid ? normPhone.local : String(customerPhone || "").trim();
  if (waTarget) {
    try {
      const itemSummary = Array.isArray(items) && items.length > 0
        ? `\nItems: ${items.map((i) => i.name).join(", ").slice(0, 120)}`
        : "";
      const waMsg =
        `*Niramoy Healthcare — ${bookingTypeLabel} Confirmed*\n` +
        `Ref: *${referenceId}*\n` +
        `Patient: ${customerName}\n` +
        `Provider: ${facilityName}\n` +
        (scheduleText ? `Schedule: ${scheduleText}\n` : "") +
        `Total: ৳${Number(totalAmount || 0).toFixed(0)} (${paymentStatus})` +
        itemSummary +
        (transactionId ? `\nTxn: ${transactionId}` : "") +
        `\n\nThank you for choosing Niramoy Healthcare.`;

      const waRes = await sendWhatsAppMessage({ phone: waTarget, message: waMsg });
      whatsappDelivered = Boolean(waRes?.success);
    } catch (waErr) {
      console.warn("[BookingConfirmation WhatsApp Warning]:", waErr.message);
    }
  }

  return { emailDelivered, whatsappDelivered };
}

module.exports = {
  resolveOrCreatePatientUser,
  dispatchBookingConfirmation
};
