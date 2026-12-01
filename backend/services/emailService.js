const axios = require("axios");
const nodemailer = require("nodemailer");

/**
 * Configure Email Delivery Providers
 * 1. Primary (HTTP API): Resend (`RESEND_API_KEY`, optional `RESEND_FROM`)
 *    - Works over HTTPS (never blocked by cloud/Render SMTP port restrictions)
 * 2. Fallback / Secondary (SMTP): Nodemailer SMTP (Gmail App Password / Custom SMTP)
 * 3. Dev Sandbox: Stream transport in non-production when neither provider is configured
 */
let transporter = null;
let transporterKey = null;

function isPlaceholderCredential(user, pass) {
  if (!user || !pass) return true;
  const u = String(user).toLowerCase();
  const p = String(pass).toLowerCase();
  return (
    u.includes("your_gmail") ||
    u.includes("your_email") ||
    u.includes("example.com") ||
    p.includes("your_16_char") ||
    p.includes("your_gmail_app") ||
    p.includes("placeholder") ||
    p === "password"
  );
}

function isResendConfigured() {
  const key = String(process.env.RESEND_API_KEY || "").trim();
  return Boolean(key && key.startsWith("re_") && !key.includes("xxxx") && !key.includes("placeholder"));
}

function isBrevoConfigured() {
  const key = String(process.env.BREVO_API_KEY || "").trim();
  return Boolean(key && key.startsWith("xkeysib-") && !key.includes("placeholder"));
}

function isSmtpConfigured() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  return Boolean(host && user && pass && !isPlaceholderCredential(user, pass));
}

function getResendFrom() {
  const configuredFrom = String(process.env.RESEND_FROM || "").trim();
  if (configuredFrom) return configuredFrom;
  return "Niramoy Healthcare <onboarding@resend.dev>";
}

function getDefaultFrom() {
  const envFrom = process.env.SMTP_FROM;
  const smtpUser = process.env.SMTP_USER;
  const smtpHost = String(process.env.SMTP_HOST || "").toLowerCase();

  if (envFrom) {
    // On Gmail SMTP, using an unverified custom domain (e.g. @niramoy.health from .env.example)
    // triggers SPF/DMARC drops or spam folding; align From with authenticated SMTP_USER.
    if (smtpHost.includes("gmail") && smtpUser && /@niramoy\.health/i.test(envFrom)) {
      return `"Niramoy Healthcare" <${smtpUser}>`;
    }
    return envFrom;
  }
  if (isSmtpConfigured()) {
    return `"Niramoy Healthcare" <${smtpUser}>`;
  }
  return `"Niramoy Healthcare" <noreply@niramoy.health>`;
}

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const configured = isSmtpConfigured();
  const cacheKey = configured ? `${host}:${port}:${user}` : "STREAM_FALLBACK";

  if (transporter && transporterKey === cacheKey) return transporter;

  if (configured) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: { user, pass }
    });
  } else {
    // Development / fallback stream transporter (prints to console if dev)
    transporter = nodemailer.createTransport({
      streamTransport: true,
      newline: "unix",
      buffer: true
    });
  }
  transporterKey = cacheKey;

  return transporter;
}

async function sendViaResend({ to, subject, html, attachments = [] }) {
  const apiKey = String(process.env.RESEND_API_KEY || "").trim();
  const from = getResendFrom();
  const payload = {
    from,
    to: Array.isArray(to) ? to : [to],
    subject,
    html
  };

  if (Array.isArray(attachments) && attachments.length > 0) {
    payload.attachments = attachments.map((att) => ({
      filename: att.filename,
      content: Buffer.isBuffer(att.content)
        ? att.content.toString("base64")
        : Buffer.from(att.content || "").toString("base64")
    }));
  }

  const response = await axios.post("https://api.resend.com/emails", payload, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    timeout: 12000
  });

  return {
    success: true,
    simulated: false,
    gateway: "RESEND",
    status: "sent",
    messageId: response.data?.id || ""
  };
}

async function sendViaBrevo({ to, subject, html, attachments = [] }) {
  const apiKey = String(process.env.BREVO_API_KEY || "").trim();
  const senderEmail = String(process.env.BREVO_FROM_EMAIL || process.env.SMTP_USER || "niramoyhealth123@gmail.com").trim();
  const senderName = String(process.env.BREVO_FROM_NAME || "Niramoy Healthcare").trim();
  const recipients = (Array.isArray(to) ? to : [to]).map((addr) => ({ email: String(addr).trim() }));

  const payload = {
    sender: { name: senderName, email: senderEmail },
    to: recipients,
    subject,
    htmlContent: html
  };

  if (Array.isArray(attachments) && attachments.length > 0) {
    payload.attachment = attachments.map((att) => ({
      name: att.filename,
      content: Buffer.isBuffer(att.content)
        ? att.content.toString("base64")
        : Buffer.from(att.content || "").toString("base64")
    }));
  }

  const response = await axios.post("https://api.brevo.com/v3/smtp/email", payload, {
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      accept: "application/json"
    },
    timeout: 12000
  });

  return {
    success: true,
    simulated: false,
    gateway: "BREVO",
    status: "sent",
    messageId: response.data?.messageId || ""
  };
}

/**
 * Unified Email Dispatcher: tries Resend HTTP API -> Brevo HTTP API -> SMTP (with 465 SSL fallback) -> dev sandbox.
 */
async function dispatchEmail({ to, subject, html, attachments = [], fromOverride = null }) {
  const resendReady = isResendConfigured();
  const brevoReady = isBrevoConfigured();
  const smtpReady = isSmtpConfigured();
  const isProd = process.env.NODE_ENV === "production";

  if (!resendReady && !brevoReady && !smtpReady && isProd) {
    console.error("[Email Service Error]: Neither Resend API, Brevo API, nor SMTP credentials are configured in production.");
    return {
      success: false,
      status: "not_configured",
      error: "Email service is not configured on the server."
    };
  }

  let lastError = null;
  const preferBrevoOverResendSandbox = brevoReady && (!resendReady || /onboarding@resend\.dev/i.test(getResendFrom()));

  const tryResendProvider = async () => {
    if (!resendReady) return null;
    try {
      const resendRes = await sendViaResend({ to, subject, html, attachments });
      if (process.env.NODE_ENV !== "production") {
        console.log(`[Email Service] RESEND dispatched to: ${to} (ID: ${resendRes.messageId})`);
      }
      return resendRes;
    } catch (resendErr) {
      const errDetail = resendErr.response?.data?.message || resendErr.message;
      console.warn(`[Email Service Warning] Resend failed for ${to}: ${errDetail}`);
      lastError = errDetail;
      return null;
    }
  };

  const tryBrevoProvider = async () => {
    if (!brevoReady) return null;
    try {
      const brevoRes = await sendViaBrevo({ to, subject, html, attachments });
      if (process.env.NODE_ENV !== "production") {
        console.log(`[Email Service] BREVO dispatched to: ${to} (ID: ${brevoRes.messageId})`);
      }
      return brevoRes;
    } catch (brevoErr) {
      const errDetail = brevoErr.response?.data?.message || brevoErr.message;
      console.warn(`[Email Service Warning] Brevo failed for ${to}: ${errDetail}`);
      lastError = errDetail;
      return null;
    }
  };

  if (preferBrevoOverResendSandbox) {
    const brevoRes = await tryBrevoProvider();
    if (brevoRes) return brevoRes;
    const resendRes = await tryResendProvider();
    if (resendRes) return resendRes;
  } else {
    const resendRes = await tryResendProvider();
    if (resendRes) return resendRes;
    const brevoRes = await tryBrevoProvider();
    if (brevoRes) return brevoRes;
  }

  if (smtpReady || !isProd) {
    try {
      const from = fromOverride || getDefaultFrom();
      const transport = getTransporter();
      const info = await transport.sendMail({
        from,
        to,
        subject,
        html,
        ...(attachments.length > 0 ? { attachments } : {})
      });
      if (process.env.NODE_ENV !== "production") {
        console.log(`[Email Service] ${smtpReady ? "SMTP" : "DEV_SIMULATED"} sent to: ${to} (MessageId: ${info.messageId || "simulated"})`);
      }
      return {
        success: true,
        simulated: !smtpReady,
        gateway: smtpReady ? "SMTP" : "DEV_SANDBOX",
        status: smtpReady ? "sent" : "simulated",
        messageId: info.messageId
      };
    } catch (smtpErr) {
      // Retry port 465 SSL once if default port 587 timed out or failed socket connection
      const port = parseInt(process.env.SMTP_PORT || "587", 10);
      if (smtpReady && port === 587 && /timeout|ECONNREFUSED|ESOCKET|ETIMEDOUT/i.test(smtpErr.message)) {
        try {
          const sslTransport = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: 465,
            secure: true,
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          });
          const sslInfo = await sslTransport.sendMail({
            from: fromOverride || getDefaultFrom(),
            to,
            subject,
            html,
            ...(attachments.length > 0 ? { attachments } : {})
          });
          return {
            success: true,
            simulated: false,
            gateway: "SMTP",
            status: "sent",
            messageId: sslInfo.messageId
          };
        } catch (sslErr) {
          console.error("[Email Service Error]: SMTP 465 fallback failed:", sslErr.message);
          lastError = lastError || sslErr.message;
        }
      } else {
        console.error("[Email Service Error]: SMTP failed:", smtpErr.message);
        lastError = lastError || smtpErr.message;
      }
    }
  }

  return {
    success: false,
    status: "failed",
    error: lastError || "Failed to send email"
  };
}

/**
 * Send OTP Verification Email
 */
async function sendOtpEmail({ email, otp, purpose = "Patient Sign-In & Verification", expiryMinutes = 5 }) {
  try {
    const subject = "Niramoy Healthcare — Verify Your Email";

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f8f7; margin: 0; padding: 0; color: #142422; }
          .container { max-width: 560px; margin: 30px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(13,124,110,0.08); border: 1px solid #e2eceb; }
          .header { background: linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
          .header h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
          .header p { margin: 6px 0 0 0; font-size: 13px; opacity: 0.85; }
          .body { padding: 36px 32px; }
          .otp-box { background: #f0fdf4; border: 2px dashed #0d7c6e; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }
          .otp-code { font-size: 38px; font-weight: 900; letter-spacing: 8px; color: #0d7c6e; font-family: monospace; }
          .warning { font-size: 12px; color: #b91c1c; background: #fef2f2; padding: 12px 16px; border-radius: 8px; margin: 20px 0; line-height: 1.5; }
          .footer { background: #f8fafc; padding: 20px 32px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2eceb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>NIRAMOY HEALTHCARE</h1>
            <p>Smart Integrated Healthcare Platform — Rajshahi</p>
          </div>
          <div class="body">
            <h2 style="font-size: 18px; margin-top: 0; color: #142422;">Email Verification Code</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #47615f;">
              Hello,<br/>
              Please use the one-time verification code below to verify your email for <strong>${purpose}</strong>.
            </p>
            <div class="otp-box">
              <div style="font-size: 12px; color: #065f46; font-weight: 700; text-transform: uppercase; margin-bottom: 6px;">Your One-Time Password</div>
              <div class="otp-code">${otp}</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 8px;">Valid for <strong>${expiryMinutes} minutes</strong>. Maximum 5 attempts.</div>
            </div>
            <div class="warning">
              ⚠️ <strong>Security Warning:</strong> Never share this code with anyone. Niramoy Healthcare representatives will never ask for your OTP.
            </div>
            <p style="font-size: 13px; color: #94a3b8; margin-bottom: 0;">
              If you did not request this verification code, please ignore this email or contact support.
            </p>
          </div>
          <div class="footer">
            © ${new Date().getFullYear()} Niramoy Healthcare • Rajshahi, Bangladesh<br/>
            Need assistance? Reach us at support@niramoy.health
          </div>
        </div>
      </body>
      </html>
    `;

    return await dispatchEmail({ to: email, subject, html });
  } catch (err) {
    console.error("[Email Service Error]: Failed to send OTP email:", err.message);
    return { success: false, status: "failed", error: err.message };
  }
}

/**
 * Send Appointment Confirmation Email with PDF Attachment
 */
async function sendAppointmentConfirmationEmail({ appointment, payment, pdfBuffer }) {
  try {
    const patientEmail = appointment.patientEmail || appointment.patient_name || appointment.customer_email;
    if (!patientEmail || !patientEmail.includes("@")) {
      return { success: false, reason: "No valid recipient email" };
    }

    const serial = appointment.serialNumber || "NRM-CONFIRMED";
    const apptId = appointment.appointmentId || appointment._id;
    const doctorName = appointment.doctorName || (appointment.doctorId && appointment.doctorId.name) || "Specialist Doctor";
    const specialty = appointment.specialty || (appointment.doctorId && appointment.doctorId.specialty) || "General Medicine";
    const branchName = appointment.branchName || (appointment.branchId && appointment.branchId.name) || "Rajshahi Main Branch";
    const apptDate = new Date(appointment.appointmentDate || appointment.appointment_date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
    const apptTime = appointment.time_slot || appointment.startTime || "Scheduled Time";
    const amount = payment ? payment.amount : (appointment.consultationFee || appointment.consultation_fee || 800);

    const from = process.env.SMTP_FROM || `"Niramoy Healthcare" <appointments@niramoy.health>`;
    const subject = `Niramoy Healthcare — Appointment Confirmed | ${serial}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f8f7; margin: 0; padding: 0; color: #142422; }
          .container { max-width: 600px; margin: 30px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(13,124,110,0.08); border: 1px solid #e2eceb; }
          .header { background: linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
          .serial-badge { display: inline-block; background: #ffffff; color: #0d7c6e; font-weight: 900; font-size: 20px; padding: 8px 24px; border-radius: 99px; margin-top: 12px; letter-spacing: 1px; }
          .body { padding: 32px; }
          .detail-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          .detail-table td { padding: 10px 14px; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
          .detail-table td.label { font-weight: 700; color: #64748b; width: 35%; }
          .detail-table td.val { font-weight: 800; color: #0f172a; }
          .alert-box { background: #eff6ff; border-left: 4px solid #2563eb; padding: 14px; border-radius: 6px; font-size: 13px; color: #1e3a8a; line-height: 1.5; margin: 20px 0; }
          .footer { background: #f8fafc; padding: 20px 32px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2eceb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin:0; font-size:24px;">NIRAMOY HEALTHCARE</h1>
            <p style="margin:4px 0 0 0; opacity:0.9;">Appointment Confirmation Receipt</p>
            <div class="serial-badge">${serial}</div>
          </div>
          <div class="body">
            <h2 style="font-size: 18px; margin-top: 0; color: #065f46;">✓ Appointment Successfully Confirmed</h2>
            <p style="font-size: 14px; color: #47615f; line-height: 1.6;">
              Dear Patient,<br/>
              Your doctor appointment has been successfully scheduled and verified. Your payment via SSLCOMMERZ Sandbox Gateway has been securely confirmed.
            </p>

            <table class="detail-table">
              <tr>
                <td class="label">Doctor</td>
                <td class="val">${doctorName}</td>
              </tr>
              <tr>
                <td class="label">Specialty</td>
                <td class="val">${specialty}</td>
              </tr>
              <tr>
                <td class="label">Branch / Chamber</td>
                <td class="val">${branchName}</td>
              </tr>
              <tr>
                <td class="label">Date</td>
                <td class="val">${apptDate}</td>
              </tr>
              <tr>
                <td class="label">Time Slot</td>
                <td class="val">${apptTime}</td>
              </tr>
              <tr>
                <td class="label">Serial ID</td>
                <td class="val" style="color: #0d7c6e;">${serial}</td>
              </tr>
              <tr>
                <td class="label">Appointment ID</td>
                <td class="val">${apptId}</td>
              </tr>
              <tr>
                <td class="label">Payment Status</td>
                <td class="val" style="color: #16a34a;">PAID (Verified)</td>
              </tr>
              <tr>
                <td class="label">Total Paid</td>
                <td class="val">৳${amount} BDT</td>
              </tr>
            </table>

            <div class="alert-box">
              📌 <strong>Important Instructions:</strong>
              <ul style="margin: 6px 0 0 0; padding-left: 18px;">
                <li>Please arrive at the chamber or be online at least 15 minutes prior to your time slot.</li>
                <li>Keep your Serial ID (${serial}) ready at the reception counter.</li>
                <li>Bring previous medical prescriptions and diagnostic reports if applicable.</li>
              </ul>
            </div>

            <p style="font-size: 13px; color: #64748b;">
              Your official PDF appointment confirmation voucher is attached to this email. You can also view or download it anytime from your Niramoy Patient Dashboard.
            </p>
          </div>
          <div class="footer">
            Payment Verified by Niramoy Healthcare • SSLCOMMERZ Sandbox<br/>
            © ${new Date().getFullYear()} Niramoy Healthcare • Rajshahi, Bangladesh
          </div>
        </div>
      </body>
      </html>
    `;

    const attachments = [];
    if (pdfBuffer) {
      attachments.push({
        filename: `Niramoy-Appointment-${serial}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf"
      });
    }

    const result = await dispatchEmail({
      to: patientEmail,
      subject,
      html,
      attachments
    });

    if (result.success) {
      console.log(`[Email Service] Confirmation email sent to ${patientEmail} with PDF attachment via ${result.gateway || "SMTP"}.`);
    }
    return result;
  } catch (err) {
    console.error("[Email Service Error]: Confirmation email failed:", err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Send Password Reset OTP Email
 */
async function sendPasswordResetEmail({ email, otp, name = "User" }) {
  try {
    const subject = "Niramoy Healthcare — Password Reset Code";

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f8f7; margin: 0; padding: 0; color: #142422; }
          .container { max-width: 560px; margin: 30px auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(13,124,110,0.08); border: 1px solid #e2eceb; }
          .header { background: linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
          .header h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; }
          .header p { margin: 6px 0 0 0; font-size: 13px; opacity: 0.85; }
          .body { padding: 36px 32px; }
          .otp-box { background: #f5f3ff; border: 2px dashed #7c3aed; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0; }
          .otp-code { font-size: 38px; font-weight: 900; letter-spacing: 8px; color: #7c3aed; font-family: monospace; }
          .warning { font-size: 12px; color: #b91c1c; background: #fef2f2; padding: 12px 16px; border-radius: 8px; margin: 20px 0; line-height: 1.5; }
          .footer { background: #f8fafc; padding: 20px 32px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2eceb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>NIRAMOY HEALTHCARE</h1>
            <p>🔐 Password Reset Request</p>
          </div>
          <div class="body">
            <h2 style="font-size: 18px; margin-top: 0; color: #142422;">Reset Your Password</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #47615f;">
              Hello ${name},<br/>
              We received a request to reset the password for your Niramoy Healthcare account associated with <strong>${email}</strong>.
              Use the one-time code below to proceed.
            </p>
            <div class="otp-box">
              <div style="font-size: 12px; color: #5b21b6; font-weight: 700; text-transform: uppercase; margin-bottom: 6px;">Password Reset Code</div>
              <div class="otp-code">${otp}</div>
              <div style="font-size: 12px; color: #64748b; margin-top: 8px;">Valid for <strong>10 minutes</strong>. Single use only.</div>
            </div>
            <div class="warning">
              ⚠️ <strong>Security Alert:</strong> If you did not request a password reset, please ignore this email. Your account remains secure. Never share this code with anyone.
            </div>
            <p style="font-size: 13px; color: #94a3b8; margin-bottom: 0;">
              If you need further assistance, contact us at support@niramoy.health
            </p>
          </div>
          <div class="footer">
            © ${new Date().getFullYear()} Niramoy Healthcare • Rajshahi, Bangladesh<br/>
            This is an automated message — please do not reply to this email.
          </div>
        </div>
      </body>
      </html>
    `;

    return await dispatchEmail({ to: email, subject, html });
  } catch (err) {
    console.error("[Email Service Error]: Failed to send password reset email:", err.message);
    return { success: false, status: "failed", error: err.message };
  }
}

/**
 * Send Video Consultation Booking Confirmation Email
 */
async function sendVideoConsultationConfirmationEmail({ consultation, patient, doctor }) {
  try {
    const recipientEmail = patient?.email || consultation?.patientEmail;
    if (!recipientEmail || isPlaceholderCredential(recipientEmail, "dummy")) {
      return { success: false, reason: "No valid recipient email provided" };
    }

    const scheduledDateStr = new Date(consultation.scheduledAt).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
    const timeStr = consultation.timeSlot || "Scheduled Slot";
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const joinLink = `${frontendUrl}/dashboard?tab=telemedicine&consultationId=${consultation.consultationId}`;

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"/></head>
    <body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; color: #0f172a;">
      <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
        <div style="background: linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
          <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; color: #99f6e4; margin-bottom: 6px;">
            NIRAMOY HEALTHCARE NETWORK • TELEMEDICINE
          </div>
          <h1 style="margin: 0; font-size: 22px; font-weight: 800;">Video Consultation Confirmed</h1>
          <p style="margin: 6px 0 0 0; font-size: 13px; color: #ccfbf1;">Official Teleconsultation Appointment Booking</p>
        </div>

        <div style="padding: 24px;">
          <div style="background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 10px; padding: 14px 18px; margin-bottom: 20px;">
            <div style="font-size: 11px; font-weight: 800; color: #15803d; text-transform: uppercase; letter-spacing: 0.5px;">CONSULTATION ID</div>
            <div style="font-size: 20px; font-weight: 900; color: #0d7c6e; margin-top: 2px;">${consultation.consultationId}</div>
            <div style="font-size: 12px; font-weight: 600; color: #166534; margin-top: 4px;">
              ${consultation.isFreeConsultation ? "✓ 1st Free Video Consultation Benefit Applied (৳0)" : "✓ Consultation Confirmed • Payment Verified"}
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13.5px;">
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Doctor:</td>
              <td style="padding: 10px 0; font-weight: 800; color: #0f172a; text-align: right;">${doctor?.name || "Specialist Doctor"} (${doctor?.specialty || "Clinical Specialist"})</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Patient:</td>
              <td style="padding: 10px 0; font-weight: 700; color: #0f172a; text-align: right;">${patient?.name || "Patient"}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Date:</td>
              <td style="padding: 10px 0; font-weight: 700; color: #0f172a; text-align: right;">${scheduledDateStr}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Time:</td>
              <td style="padding: 10px 0; font-weight: 800; color: #0d7c6e; text-align: right;">${timeStr}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Session Duration:</td>
              <td style="padding: 10px 0; font-weight: 600; color: #0f172a; text-align: right;">${consultation.duration || 15} minutes</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #64748b; font-weight: 600;">Consultation Fee:</td>
              <td style="padding: 10px 0; font-weight: 800; color: ${consultation.isFreeConsultation ? "#15803d" : "#0f172a"}; text-align: right;">
                ${consultation.isFreeConsultation ? "৳0 (Free 1st Consultation)" : `৳${consultation.consultationFee}`}
              </td>
            </tr>
          </table>

          <div style="text-align: center; margin: 28px 0;">
            <a href="${joinLink}" style="display: inline-block; background: #0d7c6e; color: #ffffff; text-decoration: none; padding: 13px 30px; border-radius: 9px; font-weight: 800; font-size: 14px; box-shadow: 0 4px 12px rgba(13, 124, 110, 0.35);">
              Join Video Consultation
            </a>
          </div>

          <div style="background: #f8fafc; border-radius: 8px; padding: 14px 16px; font-size: 12px; color: #475569; line-height: 1.5;">
            <strong>Joining Instructions:</strong>
            <ul style="margin: 6px 0 0 0; padding-left: 18px;">
              <li>Please join 5 minutes before your scheduled appointment time.</li>
              <li>Ensure your camera and microphone permissions are enabled on your device.</li>
              <li>Have your previous medical prescriptions and diagnostic test reports ready.</li>
            </ul>
          </div>
        </div>

        <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center; font-size: 11px; color: #94a3b8;">
          Niramoy Healthcare Network • Rajshahi, Bangladesh • Hotline: 16263 • WebRTC Encrypted Telemedicine
        </div>
      </div>
    </body>
    </html>
    `;

    return await dispatchEmail({
      to: recipientEmail,
      subject: `Confirmed: Video Consultation #${consultation.consultationId} with Dr. ${doctor?.name || "Specialist"} - Niramoy`,
      html: htmlContent
    });
  } catch (err) {
    console.error("[Email Service Error]: Failed to send video consultation email:", err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Send Pharmacy Medicine Expiry Alert Email (Gmail / SMTP)
 * Does NOT falsely report real email delivery when SMTP credentials are absent/placeholder.
 */
async function sendPharmacyExpiryAlertEmail({
  email,
  pharmacyName = "Your Pharmacy",
  medicineName,
  batchNumber,
  quantity,
  expiryDateFormatted,
  remainingDays,
  warningType = "30_day",
  medicineCornerUrl
}) {
  if (!email || !String(email).includes("@")) {
    return { success: false, status: "skipped", error: "No valid Pharmacy Owner email address configured." };
  }

  if (!isResendConfigured() && !isSmtpConfigured()) {
    return {
      success: false,
      status: "not_configured",
      error: "Email credentials (RESEND_API_KEY or SMTP_HOST/USER/PASS) are not configured."
    };
  }

  try {
    const user = process.env.SMTP_USER;
    const from = process.env.SMTP_FROM || (user ? `"Niramoy Smart Pharmacy System" <${user}>` : getDefaultFrom());
    const targetUrl =
      medicineCornerUrl ||
      `${(process.env.FRONTEND_URL || "https://niramoy-health.netlify.app").replace(/\/+$/, "")}/pharmacy-portal/inventory`;

    const isCritical = warningType === "15_day";
    const isExpired = warningType === "expired";

    const subject = isExpired
      ? "Niramoy Alert – Expired Medicine Batch Requires Removal"
      : isCritical
        ? "URGENT Niramoy Alert – Medicine Expiring in 15 Days"
        : "Niramoy Alert – Medicine Expiring in 30 Days";

    const badgeBg = isExpired ? "#991b1b" : isCritical ? "#b91c1c" : "#d97706";
    const headingText = isExpired
      ? "Expired Medicine Batch Detected"
      : isCritical
        ? "Critical Warning: Expiring in 15 Days"
        : "30-Day Expiry Warning";
    const remainingLabel = isExpired
      ? "Expired (Remove from sellable stock immediately)"
      : `${remainingDays} Day${remainingDays === 1 ? "" : "s"} Remaining`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f4f8f7; margin: 0; padding: 24px; color: #142422;">
        <div style="max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #d9e6e4; box-shadow: 0 8px 24px rgba(13,124,110,0.08);">
          <div style="background: linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%); padding: 26px 28px; color: #ffffff;">
            <div style="font-size: 12px; letter-spacing: 1.2px; text-transform: uppercase; opacity: 0.85;">Niramoy Smart Pharmacy System</div>
            <h1 style="margin: 6px 0 0 0; font-size: 21px;">${headingText}</h1>
          </div>
          <div style="padding: 28px;">
            <p style="margin-top: 0; font-size: 14px; line-height: 1.6;">
              Dear Pharmacy Owner (<strong>${pharmacyName}</strong>),<br/>
              Niramoy has detected that the following medicine batch is ${isExpired ? "now past its expiry date" : "approaching its expiry date"}.
            </p>
            <div style="display: inline-block; background: ${badgeBg}; color: #ffffff; font-weight: 700; font-size: 12px; padding: 6px 14px; border-radius: 99px; margin-bottom: 16px;">
              ${remainingLabel}
            </div>
            <table style="width: 100%; border-collapse: collapse; margin: 8px 0 20px 0; font-size: 14px;">
              <tr><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; color: #64748b; width: 42%;">Medicine</td><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; font-weight: 700;">${medicineName}</td></tr>
              <tr><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; color: #64748b;">Batch</td><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; font-weight: 700;">${batchNumber || "—"}</td></tr>
              <tr><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; color: #64748b;">Available Quantity</td><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; font-weight: 700;">${quantity} pieces</td></tr>
              <tr><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; color: #64748b;">Expiry Date</td><td style="padding: 9px 12px; border-bottom: 1px solid #edf2f7; font-weight: 700;">${expiryDateFormatted}</td></tr>
              <tr><td style="padding: 9px 12px; color: #64748b;">Remaining Time</td><td style="padding: 9px 12px; font-weight: 700; color: ${badgeBg};">${remainingLabel}</td></tr>
            </table>
            <p style="font-size: 14px; color: #334155;">
              ${isCritical ? "Immediate action is recommended: prioritize clearance or prepare return-to-supplier stock immediately." : "Please review your inventory in Medicine Corner and take the necessary action."}
            </p>
            <div style="text-align: center; margin: 24px 0 8px 0;">
              <a href="${targetUrl}" style="display: inline-block; background: #0d7c6e; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 8px; font-weight: 700; font-size: 14px;">
                Review in Medicine Corner
              </a>
            </div>
          </div>
          <div style="background: #f8fafc; padding: 16px 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2eceb; text-align: center;">
            – Niramoy Smart Pharmacy System • Rajshahi Digital Health
          </div>
        </div>
      </body>
      </html>
    `;

    return await dispatchEmail({
      to: email,
      subject,
      html,
      fromOverride: from
    });
  } catch (err) {
    return {
      success: false,
      status: "failed",
      error: err.message
    };
  }
}

async function sendServiceConfirmationEmail({
  email,
  subject,
  headline,
  introText,
  details = [],
  pdfBuffer = null,
  pdfFilename = "niramoy-booking-confirmation.pdf"
}) {
  try {
    if (!email) {
      return { success: false, status: "skipped", error: "No recipient email provided" };
    }
    const detailRows = details
      .map(
        (d) =>
          `<tr><td style="padding:8px 0;color:#64748b;border-bottom:1px solid #f1f5f9;">${d.label}</td><td style="padding:8px 0;font-weight:700;color:#0f172a;text-align:right;border-bottom:1px solid #f1f5f9;">${d.value}</td></tr>`
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#f4f8f7;margin:0;padding:20px;color:#0f172a;">
        <div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2eceb;">
          <div style="background:linear-gradient(135deg,#0d7c6e 0%,#064e3b 100%);padding:24px 28px;color:#ffffff;">
            <h1 style="margin:0;font-size:20px;font-weight:800;">NIRAMOY HEALTHCARE</h1>
            <p style="margin:4px 0 0 0;font-size:12px;opacity:0.9;">Verified Digital Healthcare &amp; Booking Desk</p>
          </div>
          <div style="padding:28px;">
            <h2 style="margin:0 0 8px 0;font-size:18px;color:#065f46;">${headline || subject}</h2>
            <p style="margin:0 0 18px 0;font-size:14px;color:#475569;line-height:1.5;">${introText || "Your booking has been confirmed cleanly. Please keep the attached PDF receipt for your reference."}</p>
            <table style="width:100%;border-collapse:collapse;font-size:13px;background:#f8fafc;border-radius:10px;padding:12px 16px;">
              ${detailRows}
            </table>
          </div>
          <div style="background:#f8fafc;padding:16px 28px;font-size:12px;color:#64748b;text-align:center;border-top:1px solid #e2eceb;">
            Niramoy Healthcare — Rajshahi Digital Health Network
          </div>
        </div>
      </body>
      </html>
    `;

    const attachments = pdfBuffer
      ? [{ filename: pdfFilename, content: pdfBuffer }]
      : [];

    return await dispatchEmail({ to: email, subject, html, attachments });
  } catch (err) {
    return { success: false, status: "failed", error: err.message };
  }
}

module.exports = {
  isResendConfigured,
  isSmtpConfigured,
  isBrevoConfigured,
  sendOtpEmail,
  sendPasswordResetEmail,
  sendAppointmentConfirmationEmail,
  sendVideoConsultationConfirmationEmail,
  sendPharmacyExpiryAlertEmail,
  sendServiceConfirmationEmail
};
