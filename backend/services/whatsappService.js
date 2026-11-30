const axios = require("axios");
const { normalizePhoneNumber } = require("./smsService");

/**
 * WhatsApp Gateway Service for Niramoy Healthcare
 * 
 * Supports:
 * 1. Meta WhatsApp Cloud API (Graph API v21.0) with Authentication Templates
 * 2. UltraMsg / Green-API / Maytapi WhatsApp Gateway
 * 3. Twilio WhatsApp Business API
 * 4. Zero-Friction Dev Sandbox with Safe Logging (NO raw OTP in logs)
 */

/**
 * Safely masks a phone number for audit logs (e.g. 88015****828)
 */
function maskPhone(phone) {
  if (!phone) return "***";
  const str = String(phone).replace(/\s+/g, "");
  if (str.length <= 6) return "***";
  return `${str.slice(0, 5)}****${str.slice(-3)}`;
}

/**
 * Generates a direct wa.me link for immediate chat / client-side dispatch
 */
function getWhatsAppDirectLink(phone, message) {
  const norm = normalizePhoneNumber(phone);
  const international = norm.isValid ? norm.international : String(phone).replace(/\D/g, "");
  return `https://api.whatsapp.com/send?phone=${international}&text=${encodeURIComponent(message)}`;
}

/**
 * Dispatches a WhatsApp message to a Bangladeshi mobile number
 * 
 * @param {Object} options
 * @param {string} options.phone - Recipient phone number (e.g. 017XXXXXXXX)
 * @param {string} [options.otp] - 6-digit numeric OTP (if an authentication message)
 * @param {string} options.message - Text message content (for text / fallback)
 * @returns {Promise<Object>} Delivery result metadata
 */
async function sendWhatsAppMessage({ phone, otp, message }) {
  const norm = normalizePhoneNumber(phone);
  if (!norm.isValid) {
    throw new Error(`Invalid Bangladeshi mobile phone number for WhatsApp: ${phone}`);
  }

  const recipient = norm.international; // 8801XXXXXXXXX
  const masked = maskPhone(recipient);
  const directUrl = getWhatsAppDirectLink(phone, message);

  // ── 1. Meta WhatsApp Cloud API (Graph API v21.0) ───────────────
  const metaToken = process.env.WHATSAPP_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN;
  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (metaToken && metaPhoneId && metaToken !== "your_whatsapp_token_here") {
    const metaUrl = `https://graph.facebook.com/v21.0/${metaPhoneId}/messages`;
    const headers = {
      Authorization: `Bearer ${metaToken}`,
      "Content-Type": "application/json"
    };

    // If WHATSAPP_TEMPLATE_NAME is defined and we have an OTP, send official Authentication Template
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
    const templateLang = process.env.WHATSAPP_TEMPLATE_LANG || "en_US";

    if (templateName && otp) {
      try {
        console.log(`[WhatsApp Gateway] Dispatching Meta Authentication Template '${templateName}' to +${masked}...`);
        
        // Attempt payload with copy-code button component first
        const templatePayloadWithButton = {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "template",
          template: {
            name: templateName,
            language: { code: templateLang },
            components: [
              {
                type: "body",
                parameters: [{ type: "text", text: String(otp) }]
              },
              {
                type: "button",
                sub_type: "url",
                index: "0",
                parameters: [{ type: "text", text: String(otp) }]
              }
            ]
          }
        };

        const res = await axios.post(metaUrl, templatePayloadWithButton, { headers, timeout: 12000 });
        const msgId = res.data?.messages?.[0]?.id;
        console.log(`[WhatsApp Gateway] Meta Template dispatched to +${masked}. Message ID: ${msgId}`);
        return {
          success: true,
          gateway: "META_CLOUD_API",
          messageId: msgId,
          whatsappUrl: directUrl
        };
      } catch (err) {
        const errData = err.response?.data?.error;
        console.warn(`[WhatsApp Gateway WARN] Meta template with button failed (Code: ${errData?.code || 'ERR'}). Retrying body-only component...`);

        // Retry with body-only component
        try {
          const templatePayloadBodyOnly = {
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: recipient,
            type: "template",
            template: {
              name: templateName,
              language: { code: templateLang },
              components: [
                {
                  type: "body",
                  parameters: [{ type: "text", text: String(otp) }]
                }
              ]
            }
          };
          const res = await axios.post(metaUrl, templatePayloadBodyOnly, { headers, timeout: 12000 });
          const msgId = res.data?.messages?.[0]?.id;
          console.log(`[WhatsApp Gateway] Meta Template (body-only) dispatched to +${masked}. Message ID: ${msgId}`);
          return {
            success: true,
            gateway: "META_CLOUD_API",
            messageId: msgId,
            whatsappUrl: directUrl
          };
        } catch (retryErr) {
          const retryErrData = retryErr.response?.data?.error;
          console.error(`[WhatsApp Gateway ERROR] Meta Cloud API template error for +${masked}:`, {
            status: retryErr.response?.status,
            code: retryErrData?.code,
            subcode: retryErrData?.error_subcode,
            message: retryErrData?.message || retryErr.message
          });
        }
      }
    }

    // Fallback: Meta Cloud API Text Message (Applicable within 24-hr customer service window)
    try {
      console.log(`[WhatsApp Gateway] Dispatching Meta text message to +${masked}...`);
      const response = await axios.post(
        metaUrl,
        {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "text",
          text: { preview_url: false, body: message }
        },
        { headers, timeout: 10000 }
      );

      const msgId = response.data?.messages?.[0]?.id;
      console.log(`[WhatsApp Gateway] Meta Cloud API dispatched to +${masked}. Message ID: ${msgId}`);
      return {
        success: true,
        gateway: "META_CLOUD_API",
        messageId: msgId,
        whatsappUrl: directUrl
      };
    } catch (err) {
      const errData = err.response?.data?.error;
      console.error(`[WhatsApp Gateway ERROR] Meta Cloud API text failed for +${masked}:`, {
        status: err.response?.status,
        code: errData?.code,
        subcode: errData?.error_subcode,
        message: errData?.message || err.message
      });
      // Fall through to other configured gateways
    }
  }

  // ── 2. UltraMsg WhatsApp Gateway (Popular in South Asia / BD) ──
  const ultraInstance = process.env.WHATSAPP_INSTANCE_ID || process.env.ULTRAMSG_INSTANCE_ID;
  const ultraToken = process.env.WHATSAPP_API_KEY || process.env.ULTRAMSG_TOKEN;

  if (ultraInstance && ultraToken && ultraToken !== "your_ultramsg_token_here") {
    try {
      console.log(`[WhatsApp Gateway] Dispatching UltraMsg to +${masked}...`);
      const ultraUrl = `https://api.ultramsg.com/${ultraInstance}/messages/chat`;
      const formBody = new URLSearchParams({
        token: ultraToken,
        to: `+${recipient}`,
        body: message,
        priority: "10"
      }).toString();

      const response = await axios.post(ultraUrl, formBody, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: 10000
      });

      if (response.data?.error || response.data?.sent === "false") {
        throw new Error(
          typeof response.data.error === "string"
            ? response.data.error
            : JSON.stringify(response.data.error || response.data)
        );
      }

      console.log(`[WhatsApp Gateway] UltraMsg dispatched to +${masked}. Result ID: ${response.data?.id || response.data?.sent || 'OK'}`);
      return {
        success: true,
        gateway: "ULTRAMSG",
        messageId: String(response.data?.id || ""),
        response: response.data,
        whatsappUrl: directUrl
      };
    } catch (err) {
      console.error(`[WhatsApp Gateway ERROR] UltraMsg failed for +${masked}:`, err.response?.data || err.message);
    }
  }

  // ── 3. Twilio WhatsApp API ─────────────────────────────────────
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886";

  if (twilioSid && twilioAuth && twilioSid !== "your_twilio_sid_here") {
    try {
      console.log(`[WhatsApp Gateway] Dispatching Twilio WhatsApp to +${masked}...`);
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
      const params = new URLSearchParams();
      params.append("From", twilioFrom);
      params.append("To", `whatsapp:+${recipient}`);
      params.append("Body", message);

      const authHeader = Buffer.from(`${twilioSid}:${twilioAuth}`).toString("base64");
      const response = await axios.post(twilioUrl, params.toString(), {
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        timeout: 10000
      });

      console.log(`[WhatsApp Gateway] Twilio WhatsApp dispatched to +${masked}. SID: ${response.data?.sid}`);
      return {
        success: true,
        gateway: "TWILIO_WHATSAPP",
        sid: response.data?.sid,
        whatsappUrl: directUrl
      };
    } catch (err) {
      console.error(`[WhatsApp Gateway ERROR] Twilio failed for +${masked}:`, err.response?.data || err.message);
    }
  }

  // ── 4. No Live Gateway Configured Fallback ─────────────────────
  const isDev = process.env.NODE_ENV !== "production";
  if (isDev) {
    // In dev environment: Log dispatch cleanly without exposing raw OTP
    console.log(`[WhatsApp Gateway DEV SANDBOX] Simulated dispatch to +${masked}. Gateway: DEV_SANDBOX (No live credentials in .env)`);
    return {
      success: true,
      simulated: true,
      gateway: "DEV_SANDBOX",
      recipient: `+${recipient}`,
      whatsappUrl: directUrl
    };
  }

  // In production: Return explicit failure so caller can handle transparently
  console.error(`[WhatsApp Gateway ERROR] No active WhatsApp credentials configured in production environment for +${masked}.`);
  return {
    success: false,
    gateway: "NONE",
    error: "GATEWAY_UNCONFIGURED",
    message: "No live WhatsApp gateway credentials configured on server."
  };
}

/**
 * Sends a 6-digit OTP code to the recipient via WhatsApp
 */
async function sendOtpWhatsApp({ phone, otp, expiryMinutes = 5 }) {
  const message = `*Niramoy Healthcare — Rajshahi*\n\nYour secure verification code is:\n\n*${otp}*\n\nValid for ${expiryMinutes} minutes. For security reasons, please do not share this code with anyone.\n\n_Rajshahi Digital Health & Hospital Platform_`;
  const result = await sendWhatsAppMessage({ phone, otp, message });
  return {
    ...result
  };
}

/**
 * Sends an appointment booking confirmation notification via WhatsApp
 */
async function sendAppointmentConfirmationWhatsApp({ phone, doctorName, date, serialNumber, hospitalName }) {
  const message = `*Niramoy Healthcare — Appointment Confirmed*\n\nDoctor: *${doctorName}*\nDate: *${date}*\nSerial: *#${serialNumber}*${hospitalName ? `\nLocation: *${hospitalName}*` : ''}\n\nPlease arrive 15 minutes prior to your consultation slot.\n\nNeed assistance? Reply directly to this WhatsApp message.`;
  return sendWhatsAppMessage({ phone, message });
}

/**
 * Sends a pharmacy medicine expiry alert via authorized WhatsApp Business API.
 * Never claims delivery succeeded when credentials are absent or unconfigured.
 */
async function sendPharmacyExpiryAlertWhatsApp({
  phone,
  medicineName,
  batchNumber,
  quantity,
  expiryDateFormatted,
  remainingDays,
  warningType = "30_day"
}) {
  if (!phone) {
    return { success: false, status: "skipped", error: "No WhatsApp number configured." };
  }

  const urgencyLine =
    warningType === "expired"
      ? "This batch has reached/passed its expiry date. Please remove from sellable stock."
      : warningType === "15_day"
        ? `URGENT: Only ${remainingDays} days remaining.`
        : `Only ${remainingDays} days remaining.`;

  const message =
    `NIRAMOY PHARMACY ALERT\n\n` +
    `Your medicine is approaching its expiry date!\n\n` +
    `Medicine: ${medicineName}\n` +
    `Batch: ${batchNumber || "N/A"}\n` +
    `Quantity: ${quantity} pieces\n` +
    `Expiry: ${expiryDateFormatted}\n\n` +
    `${urgencyLine}\n\n` +
    `Please review your inventory in Niramoy Medicine Corner.`;

  // Check if an approved Meta Cloud template is configured for expiry alerts
  const metaToken = process.env.WHATSAPP_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN;
  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const expiryTemplate = process.env.WHATSAPP_EXPIRY_TEMPLATE_NAME;
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG || "en_US";

  if (
    metaToken &&
    metaPhoneId &&
    expiryTemplate &&
    metaToken !== "your_whatsapp_token_here"
  ) {
    const norm = normalizePhoneNumber(phone);
    if (!norm.isValid) {
      return { success: false, status: "failed", error: `Invalid Bangladeshi mobile phone number: ${phone}` };
    }
    try {
      const res = await axios.post(
        `https://graph.facebook.com/v21.0/${metaPhoneId}/messages`,
        {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: norm.international,
          type: "template",
          template: {
            name: expiryTemplate,
            language: { code: templateLang },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: String(medicineName) },
                  { type: "text", text: String(batchNumber || "N/A") },
                  { type: "text", text: String(quantity) },
                  { type: "text", text: String(expiryDateFormatted) },
                  { type: "text", text: String(Math.max(0, remainingDays ?? 0)) }
                ]
              }
            ]
          }
        },
        {
          headers: { Authorization: `Bearer ${metaToken}`, "Content-Type": "application/json" },
          timeout: 12000
        }
      );
      return {
        success: true,
        status: "sent",
        gateway: "META_CLOUD_API_TEMPLATE",
        messageId: res.data?.messages?.[0]?.id || ""
      };
    } catch (err) {
      return {
        success: false,
        status: "failed",
        gateway: "META_CLOUD_API_TEMPLATE",
        error: err.response?.data?.error?.message || err.message
      };
    }
  }

  try {
    const result = await sendWhatsAppMessage({ phone, message });
    if (result.simulated || result.gateway === "DEV_SANDBOX" || result.gateway === "NONE" || !result.success) {
      return {
        success: false,
        status: result.error === "GATEWAY_UNCONFIGURED" || result.simulated || result.gateway === "DEV_SANDBOX" ? "not_configured" : "failed",
        gateway: result.gateway || "NONE",
        error: result.message || "Official WhatsApp Business API credentials are not configured.",
        whatsappUrl: result.whatsappUrl
      };
    }
    return {
      success: true,
      status: "sent",
      gateway: result.gateway,
      messageId: result.messageId || result.sid || ""
    };
  } catch (err) {
    return {
      success: false,
      status: "failed",
      error: err.message
    };
  }
}

/**
 * Sends 1 evidence-based follow-up health tip via WhatsApp after phone OTP verification.
 */
async function sendFollowupHealthTipWhatsApp({ phone, name = "Patient" }) {
  const safeName = String(name || "Patient").trim() || "Patient";
  const tipMessage =
    `*Niramoy Healthcare — Daily Health Tip*\n\n` +
    `Assalamu Alaikum *${safeName}*, আপনার Niramoy অ্যাকাউন্ট সফলভাবে ভেরিফাই হয়েছে!\n\n` +
    `আজকের সুস্থ থাকার পরামর্শ:\n` +
    `• প্রতিদিন পর্যাপ্ত বিশুদ্ধ পানি (২.৫–৩ লিটার) পান করুন এবং ঘরের আশেপাশে জমে থাকা পানি পরিষ্কার রাখুন।\n` +
    `• জ্বর বা শারীরিক সমস্যায় চিকিৎসকের পরামর্শ ছাড়া অ্যান্টিবায়োটিক বা অতিরিক্ত ব্যথানাশক খাবেন না।\n` +
    `• সপ্তাহে অন্তত ৫ দিন ৩০ মিনিট হাঁটুন এবং নিয়মিত রক্তচাপ ও ব্লাড সুগার পরীক্ষা করুন।\n\n` +
    `বিস্তারিত স্বাস্থ্য টিপস ও ডাক্তার সিরিয়ালের জন্য ভিজিট করুন:\nhttps://niramoy-health.netlify.app/health-tips`;

  return sendWhatsAppMessage({ phone, message: tipMessage });
}

module.exports = {
  normalizePhoneNumber,
  getWhatsAppDirectLink,
  sendWhatsAppMessage,
  sendOtpWhatsApp,
  sendFollowupHealthTipWhatsApp,
  sendAppointmentConfirmationWhatsApp,
  sendPharmacyExpiryAlertWhatsApp,
  maskPhone
};
