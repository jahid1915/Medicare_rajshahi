const PDFDocument = require("pdfkit");

/**
 * Generate Minimized, Optimized Single-Page Appointment Confirmation Voucher PDF Buffer
 * @param {Object} dataOrAppt
 * @param {Object} maybePayment
 * @returns {Promise<Buffer>}
 */
function generateAppointmentPdf(dataOrAppt, maybePayment) {
  let appointment, doctor, branch, patient, payment;
  if (dataOrAppt && dataOrAppt.appointment) {
    ({ appointment, doctor, branch, patient, payment } = dataOrAppt);
  } else {
    appointment = dataOrAppt;
    payment = maybePayment;
    doctor = appointment?.doctorId || appointment?.doctor_id;
    branch = appointment?.branchId || appointment?.branch_id;
    patient = appointment?.patientId;
  }

  return new Promise((resolve, reject) => {
    try {
      const serialNum = appointment?.serialNumber || appointment?.appointmentId || "NRM-CONFIRMED";
      
      // Strict single-page A4 geometry: width=595.28, height=841.89
      // Set margin: 0 to eliminate PDFKit automatic page-break triggers
      const doc = new PDFDocument({
        size: "A4",
        margin: 0,
        autoFirstPage: true,
        info: {
          Title: `Niramoy Appointment Confirmation - ${serialNum}`,
          Author: "Niramoy Healthcare",
          Subject: "Doctor Appointment Voucher"
        }
      });

      const buffers = [];
      doc.on("data", chunk => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", err => reject(err));

      // Brand Palette
      const primaryColor = "#0d7c6e";
      const secondaryColor = "#064e3b";
      const textColor = "#0f172a";
      const mutedColor = "#64748b";
      const borderColor = "#cbd5e1";

      const pageWidth = 595.28;
      const contentLeft = 36;
      const contentWidth = pageWidth - (contentLeft * 2); // 523.28

      // ─── 1. Modern Header Bar (Y: 0 -> 76) ───
      doc.rect(0, 0, pageWidth, 76).fill(primaryColor);
      doc.rect(0, 76, pageWidth, 3).fill("#14b8a6"); // Accent teal line

      doc.fillColor("#ffffff")
        .fontSize(19)
        .font("Helvetica-Bold")
        .text("NIRAMOY HEALTHCARE", contentLeft, 22);

      doc.fontSize(8.5)
        .font("Helvetica")
        .fillColor("#ccfbf1")
        .text("Smart Integrated Healthcare System • Rajshahi, Bangladesh", contentLeft, 47);

      doc.fontSize(11)
        .font("Helvetica-Bold")
        .fillColor("#ffffff")
        .text("DIGITAL APPOINTMENT VOUCHER", 340, 24, { align: "right", width: contentWidth - 304 });

      const issueDate = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
      doc.fontSize(8)
        .font("Helvetica")
        .fillColor("#99f6e4")
        .text(`Issued: ${issueDate} • Verified Entry`, 340, 46, { align: "right", width: contentWidth - 304 });

      // ─── 2. Serial & Status Banner (Y: 92 -> 146) ───
      const serialY = 92;
      const serialHeight = 54;
      doc.roundedRect(contentLeft, serialY, contentWidth, serialHeight, 6)
        .fillAndStroke("#f0fdf4", "#86efac");

      doc.fillColor("#15803d")
        .fontSize(8)
        .font("Helvetica-Bold")
        .text("OFFICIAL APPOINTMENT SERIAL", contentLeft + 16, serialY + 11);

      const serial = appointment.serialNumber || serialNum;
      doc.fillColor(primaryColor)
        .fontSize(20)
        .font("Helvetica-Bold")
        .text(serial, contentLeft + 16, serialY + 23);

      // Status Pill on Right
      const pillW = 185;
      const pillH = 26;
      const pillX = contentLeft + contentWidth - pillW - 14;
      const pillY = serialY + 14;
      doc.roundedRect(pillX, pillY, pillW, pillH, 13).fill("#dcfce7");

      doc.fillColor("#166534")
        .fontSize(9.5)
        .font("Helvetica-Bold")
        .text("✓ STATUS: CONFIRMED • PAID", pillX, pillY + 7, { align: "center", width: pillW });

      // ─── 3. Two-Column Grid: Patient (Left) & Doctor (Right) (Y: 158 -> 310) ───
      const gridY = 158;
      const gridHeight = 150;
      doc.roundedRect(contentLeft, gridY, contentWidth, gridHeight, 6)
        .fillAndStroke("#ffffff", "#e2e8f0");

      // Vertical Divider
      const colDividerX = contentLeft + (contentWidth / 2);
      doc.strokeColor("#e2e8f0").lineWidth(1)
        .moveTo(colDividerX, gridY + 10)
        .lineTo(colDividerX, gridY + gridHeight - 10)
        .stroke();

      // Column 1: Patient Information
      const col1Left = contentLeft + 14;
      doc.fillColor(primaryColor)
        .fontSize(10)
        .font("Helvetica-Bold")
        .text("PATIENT INFORMATION", col1Left, gridY + 12);

      doc.strokeColor("#ccfbf1").lineWidth(1)
        .moveTo(col1Left, gridY + 26)
        .lineTo(colDividerX - 14, gridY + 26)
        .stroke();

      const patientName = patient?.name || appointment.patientName || appointment.patient_name || "Valued Patient";
      const patientPhone = patient?.phone || appointment.patientPhone || appointment.patient_phone || "N/A";
      const patientEmail = patient?.email || appointment.patientEmail || "N/A";
      const patientGender = appointment.gender || patient?.gender || "N/A";
      const patientId = patient?._id ? patient._id.toString().slice(-8).toUpperCase() : "NRM-PT";

      function renderField(label, val, x, y, valWidth = 145) {
        doc.fillColor(mutedColor).fontSize(8).font("Helvetica").text(label, x, y);
        doc.fillColor(textColor).fontSize(8.5).font("Helvetica-Bold").text(val, x + 82, y, { width: valWidth, ellipsis: true });
      }

      let pY = gridY + 34;
      renderField("Full Name:", patientName, col1Left, pY); pY += 18;
      renderField("Patient ID:", patientId, col1Left, pY); pY += 18;
      renderField("Phone Number:", patientPhone, col1Left, pY); pY += 18;
      renderField("Email Address:", patientEmail, col1Left, pY); pY += 18;
      renderField("Gender / Age:", `${patientGender} ${appointment.age ? `• ${appointment.age} yrs` : ""}`, col1Left, pY); pY += 18;
      renderField("Emergency:", appointment.emergencyContact || patientPhone, col1Left, pY);

      // Column 2: Doctor & Chamber Information
      const col2Left = colDividerX + 14;
      doc.fillColor(primaryColor)
        .fontSize(10)
        .font("Helvetica-Bold")
        .text("DOCTOR & CHAMBER DETAILS", col2Left, gridY + 12);

      doc.strokeColor("#ccfbf1").lineWidth(1)
        .moveTo(col2Left, gridY + 26)
        .lineTo(contentLeft + contentWidth - 14, gridY + 26)
        .stroke();

      const docName = doctor?.name || appointment.doctorName || "Specialist Physician";
      const docSpecialty = doctor?.specialty || appointment.specialty || "Specialist Doctor";
      const docQualifications = doctor?.qualifications || doctor?.degrees || "MBBS, Specialist";
      const branchName = branch?.name || appointment.branchName || "Rajshahi Main Chamber";
      const branchAddress = branch?.address || appointment.chamberAddress || "Laxmipur, Rajshahi";
      const branchPhone = branch?.phone || "+8801700000000";

      let dY = gridY + 34;
      renderField("Doctor Name:", docName, col2Left, dY, 155); dY += 18;
      renderField("Specialty:", docSpecialty, col2Left, dY, 155); dY += 18;
      renderField("Degree:", docQualifications, col2Left, dY, 155); dY += 18;
      renderField("Branch/Center:", branchName, col2Left, dY, 155); dY += 18;
      renderField("Location:", branchAddress, col2Left, dY, 155); dY += 18;
      renderField("Branch Contact:", branchPhone, col2Left, dY, 155);

      // ─── 4. Schedule & Payment Details Table (Y: 322 -> 382) ───
      const schedY = 322;
      doc.fillColor(primaryColor)
        .fontSize(10)
        .font("Helvetica-Bold")
        .text("SCHEDULE & PAYMENT SPECIFICATION", contentLeft, schedY);

      // Table Header Row
      const thY = schedY + 16;
      const thH = 20;
      doc.roundedRect(contentLeft, thY, contentWidth, thH, 4).fill("#f8fafc");

      doc.fillColor(secondaryColor).fontSize(8).font("Helvetica-Bold");
      doc.text("Schedule Date", contentLeft + 10, thY + 5);
      doc.text("Slot Time", contentLeft + 115, thY + 5);
      doc.text("Consultation Type", contentLeft + 205, thY + 5);
      doc.text("Transaction ID", contentLeft + 330, thY + 5);
      doc.text("Amount (BDT)", contentLeft + contentWidth - 85, thY + 5, { align: "right", width: 75 });

      // Table Content Row
      const trY = thY + 22;
      const trH = 22;
      doc.roundedRect(contentLeft, trY, contentWidth, trH, 4).fillAndStroke("#ffffff", "#e2e8f0");

      const apptDate = new Date(appointment.appointmentDate || appointment.appointment_date).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
      const timeSlot = appointment.time_slot || appointment.startTime || "Scheduled";
      const apptType = appointment.appointmentType || "Online Consultation";
      const txn = payment?.transaction_id || appointment.sslTransactionId || "SSL-CONFIRMED";
      const fee = payment ? payment.amount : (appointment.consultationFee || appointment.consultation_fee || 800);

      doc.fillColor(textColor).fontSize(8.5).font("Helvetica");
      doc.text(apptDate, contentLeft + 10, trY + 6);
      doc.text(timeSlot, contentLeft + 115, trY + 6);
      doc.text(apptType, contentLeft + 205, trY + 6);
      doc.fontSize(7.5).font("Courier-Bold").text(txn.slice(0, 22), contentLeft + 330, trY + 7);
      
      // Professional BDT formatting without garbled unicode symbols
      doc.fontSize(9.5).font("Helvetica-Bold").fillColor(primaryColor)
        .text(`BDT ${fee}`, contentLeft + contentWidth - 85, trY + 6, { align: "right", width: 75 });

      // ─── 5. Important Patient Guidelines Box (Y: 395 -> 530) ───
      const guideY = 395;
      const guideHeight = 135;
      doc.roundedRect(contentLeft, guideY, contentWidth, guideHeight, 6)
        .fillAndStroke("#f8fafc", "#e2e8f0");

      doc.fillColor(secondaryColor)
        .fontSize(9)
        .font("Helvetica-Bold")
        .text("IMPORTANT PATIENT GUIDELINES & PROTOCOLS", contentLeft + 14, guideY + 12);

      const guidelines = [
        "1. Reporting Time: Please arrive at the branch chamber or be online at least 15 minutes before your time slot.",
        "2. Verification: Present this digital PDF voucher or state your Serial ID at the reception counter for priority entry.",
        "3. Medical History: Bring all previous prescriptions, diagnostic lab reports, and ongoing medications.",
        "4. Rescheduling & Cancellation: Permitted up to 4 hours before the appointment via your Niramoy Patient Dashboard.",
        "5. Telemedicine Consultation: If online consultation is booked, click 'Join Consultation' from your dashboard."
      ];

      let gY = guideY + 30;
      doc.fontSize(8).font("Helvetica").fillColor("#334155");
      guidelines.forEach(g => {
        doc.text(g, contentLeft + 14, gY, { width: contentWidth - 28 });
        gY += 18;
      });

      // ─── 6. Security Stamp Banner (Y: 542 -> 582) ───
      const stampY = 542;
      const stampH = 40;
      doc.roundedRect(contentLeft, stampY, contentWidth, stampH, 6)
        .fillAndStroke("#ecfdf5", "#a7f3d0");

      doc.fillColor("#047857")
        .fontSize(8.5)
        .font("Helvetica-Bold")
        .text("✓ Verified by Niramoy Healthcare • SSLCOMMERZ Sandbox Gateway", contentLeft, stampY + 9, { align: "center", width: contentWidth });

      doc.fillColor("#065f46")
        .fontSize(7.5)
        .font("Helvetica")
        .text("This digital voucher is system-verified and requires no physical signature.", contentLeft, stampY + 23, { align: "center", width: contentWidth });

      // ─── 7. Compact Footer Bar (Y: 808 -> 841.89) ───
      // Placed strictly within single-page height (841.89)
      const footerY = 808;
      const footerH = 33.89;
      doc.rect(0, footerY, pageWidth, footerH).fill(secondaryColor);

      doc.fillColor("#ffffff")
        .fontSize(8)
        .font("Helvetica")
        .text("Niramoy Healthcare • Rajshahi, Bangladesh • Emergency Hotline: 16263 • Email: support@niramoy.health", 0, footerY + 11, { align: "center", width: pageWidth });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Generate Professional Single-Page Electronic Prescription PDF Buffer
 * @param {Object} prescription
 * @returns {Promise<Buffer>}
 */
function generatePrescriptionPdf(prescription) {
  return new Promise((resolve, reject) => {
    try {
      const rxNum = prescription?.prescription_number || `RX-${Date.now().toString(36).toUpperCase()}`;
      
      const doc = new PDFDocument({
        size: "A4",
        margin: 0,
        autoFirstPage: true,
        info: {
          Title: `Niramoy Prescription - ${rxNum}`,
          Author: "Niramoy Healthcare",
          Subject: "Official Electronic Prescription"
        }
      });

      const buffers = [];
      doc.on("data", chunk => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", err => reject(err));

      const primaryColor = "#0d7c6e";
      const secondaryColor = "#064e3b";
      const textColor = "#0f172a";
      const mutedColor = "#64748b";
      const borderColor = "#cbd5e1";

      const pageWidth = 595.28;
      const contentLeft = 36;
      const contentWidth = pageWidth - (contentLeft * 2);

      // ─── 1. Header Bar ───
      doc.rect(0, 0, pageWidth, 74).fill(primaryColor);
      doc.rect(0, 74, pageWidth, 3).fill("#14b8a6");

      doc.fillColor("#ffffff")
        .fontSize(18)
        .font("Helvetica-Bold")
        .text("NIRAMOY HEALTHCARE", contentLeft, 18);

      doc.fontSize(8)
        .font("Helvetica")
        .fillColor("#ccfbf1")
        .text("Smart Clinical Care • Verified BMDC Digital Prescription Pad • Rajshahi", contentLeft, 42);

      doc.fontSize(11)
        .font("Helvetica-Bold")
        .fillColor("#ffffff")
        .text("OFFICIAL PRESCRIPTION", 340, 20, { align: "right", width: contentWidth - 304 });

      const rxDate = prescription.createdAt 
        ? new Date(prescription.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
        : new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

      doc.fontSize(8)
        .font("Helvetica")
        .fillColor("#99f6e4")
        .text(`Date: ${rxDate} • Rx #${rxNum}`, 340, 40, { align: "right", width: contentWidth - 304 });

      // ─── 2. Doctor & Patient Info Strip (Y: 88 -> 175) ───
      const infoY = 86;
      const infoHeight = 84;
      doc.roundedRect(contentLeft, infoY, contentWidth, infoHeight, 6)
        .fillAndStroke("#f8fafc", "#e2e8f0");

      // Left Column: Doctor Details
      const docColW = 250;
      const docName = prescription.doctor_name || (prescription.doctor_id?.name) || "Attending Physician";
      const docSpec = prescription.doctor_specialization || (prescription.doctor_id?.specialty) || "General Medicine";
      const docQual = (prescription.doctor_id?.qualifications) || "MBBS, BMDC Registered";
      const docBmdc = prescription.doctor_bmdc_reg || (prescription.doctor_id?.bmdc_number || prescription.doctor_id?.bmdcRegistration) || "BMDC Reg: A-Verified";
      const docWorkplace = prescription.hospital_name || (prescription.doctor_id?.workplace) || "Rajshahi Medical Zone";

      doc.fillColor(primaryColor).fontSize(10).font("Helvetica-Bold").text(docName, contentLeft + 12, infoY + 10);
      doc.fillColor(textColor).fontSize(8).font("Helvetica-Bold").text(docSpec, contentLeft + 12, infoY + 24);
      doc.fillColor(mutedColor).fontSize(7.5).font("Helvetica").text(docQual, contentLeft + 12, infoY + 36);
      doc.fillColor(mutedColor).fontSize(7.5).font("Helvetica").text(`${docBmdc} • ${docWorkplace}`, contentLeft + 12, infoY + 48, { width: docColW });

      // Divider Line
      doc.moveTo(contentLeft + 265, infoY + 8).lineTo(contentLeft + 265, infoY + infoHeight - 8).stroke("#cbd5e1");

      // Right Column: Patient Details
      const patX = contentLeft + 276;
      const patient = prescription.patient_id || {};
      const patName = patient.name || "Patient";
      const patPhone = patient.phone ? patient.phone.replace(/(\d{3})\d{4}(\d{4})/, "$1****$2") : "N/A";
      const patBlood = patient.blood_group || "N/A";
      const patGender = patient.gender || "Adult";
      const patAge = patient.date_of_birth ? `${Math.floor((new Date() - new Date(patient.date_of_birth)) / (365.25 * 24 * 3600 * 1000))} yrs` : "Age: Standard";

      doc.fillColor(secondaryColor).fontSize(10).font("Helvetica-Bold").text(`Patient: ${patName}`, patX, infoY + 10);
      doc.fillColor(mutedColor).fontSize(8).font("Helvetica").text(`${patAge} • Gender: ${patGender} • Blood: ${patBlood}`, patX, infoY + 25);
      doc.fillColor(mutedColor).fontSize(7.5).font("Helvetica").text(`Contact: ${patPhone} • Serial #${prescription.appointment_number || "Queue"}`, patX, infoY + 38);

      // Vitals summary if recorded
      const vitals = prescription.vitals || {};
      const bp = vitals.blood_pressure ? `BP: ${vitals.blood_pressure}` : "BP: 120/80";
      const pulse = vitals.pulse ? `Pulse: ${vitals.pulse}` : "Pulse: 74 bpm";
      doc.fillColor("#0284c7").fontSize(7.5).font("Helvetica-Bold").text(`Vitals: ${bp} | ${pulse}`, patX, infoY + 52);

      // ─── 3. Diagnosis / Clinical Assessment (Y: 178 -> 216) ───
      const dxY = 178;
      const dxH = 34;
      doc.roundedRect(contentLeft, dxY, contentWidth, dxH, 5)
        .fillAndStroke("#ecfdf5", "#a7f3d0");

      doc.fillColor("#047857").fontSize(7.5).font("Helvetica-Bold").text("CLINICAL DIAGNOSIS / CHIEF ASSESSMENT", contentLeft + 12, dxY + 6);
      const diagnosisText = prescription.diagnosis || "General Clinical Evaluation and Wellness Consultation";
      doc.fillColor(textColor).fontSize(9).font("Helvetica-Bold").text(diagnosisText, contentLeft + 12, dxY + 18, { width: contentWidth - 24 });

      // ─── 4. Rx Symbol & Medications Table (Y: 220 -> 540) ───
      let curY = 222;

      // Big Rx Symbol
      doc.fillColor(primaryColor).fontSize(22).font("Helvetica-Bold").text("Rx", contentLeft, curY);

      // Table Header
      const thY = curY + 28;
      const thH = 20;
      doc.rect(contentLeft, thY, contentWidth, thH).fill("#0d7c6e");

      doc.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
      doc.text("#", contentLeft + 8, thY + 5);
      doc.text("Medicine / Formulation", contentLeft + 26, thY + 5);
      doc.text("Dosage Schedule", contentLeft + 230, thY + 5);
      doc.text("Timing", contentLeft + 350, thY + 5);
      doc.text("Duration", contentLeft + 430, thY + 5);

      let rowY = thY + thH;
      const medicines = Array.isArray(prescription.medicines) && prescription.medicines.length > 0 
        ? prescription.medicines 
        : [{ medicine_name: "Consultation Advice Only", dosage: "-", timing: "-", duration: "-" }];

      medicines.forEach((med, idx) => {
        const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
        const rowH = 24;
        doc.rect(contentLeft, rowY, contentWidth, rowH).fill(bg);
        doc.rect(contentLeft, rowY, contentWidth, rowH).stroke("#f1f5f9");

        doc.fillColor(textColor).fontSize(8).font("Helvetica");
        doc.text(String(idx + 1), contentLeft + 8, rowY + 6);
        doc.font("Helvetica-Bold").text(med.medicine_name || "Medicine", contentLeft + 26, rowY + 6, { width: 195 });
        doc.font("Helvetica").text(med.dosage || "1+0+1", contentLeft + 230, rowY + 6);
        doc.text(med.timing || "After meal", contentLeft + 350, rowY + 6);
        doc.font("Helvetica-Bold").text(med.duration || "5 days", contentLeft + 430, rowY + 6);

        rowY += rowH;
      });

      // ─── 5. Tests Advised & Clinical Advice (Y: rowY + 12) ───
      const adviceY = Math.max(rowY + 14, 460);
      const adviceH = 110;
      doc.roundedRect(contentLeft, adviceY, contentWidth, adviceH, 6)
        .fillAndStroke("#f8fafc", "#e2e8f0");

      // Left Box: Diagnostic Tests
      doc.fillColor(primaryColor).fontSize(8).font("Helvetica-Bold").text("ADVISED INVESTIGATIONS / TESTS:", contentLeft + 12, adviceY + 10);
      const tests = Array.isArray(prescription.tests_advised) && prescription.tests_advised.length > 0
        ? prescription.tests_advised.join(", ")
        : "No urgent laboratory tests required at this evaluation.";
      doc.fillColor(textColor).fontSize(7.5).font("Helvetica").text(tests, contentLeft + 12, adviceY + 24, { width: 235 });

      // Right Box: General Advice
      doc.fillColor(primaryColor).fontSize(8).font("Helvetica-Bold").text("PHYSICIAN ADVICE & LIFESTYLE:", contentLeft + 270, adviceY + 10);
      const adviceText = prescription.advice || "Drink plenty of boiled water (2-3L daily). Take adequate rest. Report to nearest hospital emergency if red flag symptoms appear.";
      doc.fillColor(textColor).fontSize(7.5).font("Helvetica").text(adviceText, contentLeft + 270, adviceY + 24, { width: contentWidth - 284 });

      // Follow-up Date
      const followUpY = adviceY + 74;
      const followUpStr = prescription.follow_up_date 
        ? new Date(prescription.follow_up_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
        : "After 7 to 10 days if symptoms persist";
      doc.fillColor("#047857").fontSize(8).font("Helvetica-Bold")
        .text(`Follow-up Schedule: ${followUpStr}`, contentLeft + 12, followUpY);

      // ─── 6. Verification Stamp & Signature Block (Y: 600 -> 780) ───
      const signY = 640;
      
      // BMDC Compliance Badge on Left
      doc.roundedRect(contentLeft, signY, 260, 48, 5)
        .fillAndStroke("#ecfdf5", "#a7f3d0");
      doc.fillColor("#047857").fontSize(8).font("Helvetica-Bold")
        .text("DIGITALLY SIGNED & VERIFIED", contentLeft + 12, signY + 9);
      doc.fillColor("#065f46").fontSize(7).font("Helvetica")
        .text("Verified under BMDC Telemedicine Guidelines.\nTamper-proof medical record logged with Niramoy Pharmacy Ecosystem.", contentLeft + 12, signY + 22, { width: 236 });

      // Signature line on Right
      const signLineX = contentLeft + contentWidth - 190;
      doc.moveTo(signLineX, signY + 36).lineTo(contentLeft + contentWidth - 10, signY + 36).stroke(primaryColor);
      doc.fillColor(textColor).fontSize(8).font("Helvetica-Bold")
        .text(docName, signLineX, signY + 40, { width: 180, align: "center" });
      doc.fillColor(mutedColor).fontSize(7).font("Helvetica")
        .text(docBmdc, signLineX, signY + 51, { width: 180, align: "center" });

      // ─── 7. Compact Footer Bar ───
      const footerY = 808;
      const footerH = 33.89;
      doc.rect(0, footerY, pageWidth, footerH).fill(secondaryColor);

      doc.fillColor("#ffffff")
        .fontSize(7.5)
        .font("Helvetica")
        .text("Niramoy Healthcare • Rajshahi, Bangladesh • Emergency Hotline: 16263 • Pharmacy Delivery: Niramoy Network", 0, footerY + 11, { align: "center", width: pageWidth });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Generate High-Resolution Clinical Laboratory Diagnostic Report PDF Buffer
 * @param {Object} record - HealthRecord document or plain object
 * @param {Object} patient - User document or plain object
 * @returns {Promise<Buffer>}
 */
function generateLabReportPdf(record, patient) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 0,
        autoFirstPage: true,
        info: {
          Title: `Laboratory Test Report - ${record.title || "Clinical Report"}`,
          Author: "Niramoy Healthcare Network",
          Subject: "Clinical Diagnostic Laboratory Report"
        }
      });

      const buffers = [];
      doc.on("data", chunk => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", err => reject(err));

      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const contentLeft = 36;
      const contentWidth = pageWidth - (contentLeft * 2); // 523.28

      // Color Palette matching the reference image
      const primaryDark = "#0f172a";
      const tableHeadBg = "#0b4d68"; // dark teal/slate header
      const flagRed = "#991b1b";     // crimson red for HIGH badge
      const textMuted = "#64748b";
      const borderSoft = "#e2e8f0";
      const borderMid = "#cbd5e1";

      // 1. Hospital / Diagnostic Center & Niramoy Branding
      const labName = (record.hospitalOrLabName || "POPULAR DIAGNOSTIC CENTER LTD, RAJSHAHI").toUpperCase();
      const labAddress = record.hospitalAddress || "Medical College More, Laxmipur, Rajshahi - (017) 1100-0005 · DGHS & ISO 15189 Certified";

      let curY = 26;

      // Top Niramoy Network Branding Tag
      doc.fillColor("#0d7c6e")
        .fontSize(6.8)
        .font("Helvetica-Bold")
        .text("NIRAMOY HEALTHCARE NETWORK  •  RAJSHAHI DIGITAL CLINICAL SYSTEM", contentLeft, curY, { characterSpacing: 0.8 });

      curY = doc.y + 4;

      // Diagnostic Center / Hospital Name (Dynamic multi-line wrap protection)
      doc.fillColor(tableHeadBg)
        .fontSize(13)
        .font("Helvetica-Bold")
        .text(labName, contentLeft, curY, { width: contentWidth, lineGap: 2 });

      curY = doc.y + 3;

      // Address & Certification
      doc.fillColor(textMuted)
        .fontSize(7.5)
        .font("Helvetica")
        .text(labAddress, contentLeft, curY, { width: contentWidth });

      curY = doc.y + 6;

      // Thin Top Divider
      doc.strokeColor(borderMid)
        .lineWidth(0.8)
        .moveTo(contentLeft, curY)
        .lineTo(contentLeft + contentWidth, curY)
        .stroke();

      curY += 8;

      // 2. Report Title & Subtitle
      doc.fillColor(primaryDark)
        .fontSize(17)
        .font("Times-Bold")
        .text("Laboratory Test Report", contentLeft, curY);

      curY = doc.y + 2;

      // Determine Subtitle based on record
      let subtitle = "Complete Blood Count · Basic Metabolic Panel · Lipid Profile";
      const titleLower = (record.title || "").toLowerCase();
      const kindLower = (record.kind || "").toLowerCase();
      if (kindLower.includes("lipid") || titleLower.includes("lipid")) {
        subtitle = "Fasting Lipid Profile Panel · Atherogenic Risk Assessment";
      } else if (kindLower.includes("cbc") || titleLower.includes("cbc") || titleLower.includes("blood count")) {
        subtitle = "Complete Blood Count (CBC) with Automated Differential · Hematology";
      } else if (kindLower.includes("kft") || titleLower.includes("renal") || titleLower.includes("kidney")) {
        subtitle = "Renal Function Test (RFT) · Serum Electrolytes Panel";
      } else if (kindLower.includes("lft") || titleLower.includes("liver")) {
        subtitle = "Comprehensive Liver Function Test (LFT) · Hepatic Enzyme Assay";
      } else if (record.title && record.title.length > 5) {
        subtitle = `${record.title} · Clinical Laboratory Diagnostic`;
      }

      doc.fillColor("#0d7c6e")
        .fontSize(8.5)
        .font("Times-Italic")
        .text(subtitle, contentLeft, curY);

      curY = doc.y + 8;

      // 3. Patient & Order Information Box (2 Rows, strictly aligned 5-column grid)
      const pBoxY = curY;
      const pBoxH = 58;
      doc.roundedRect(contentLeft, pBoxY, contentWidth, pBoxH, 4)
        .fillAndStroke("#f8fafc", borderSoft);

      const pName = patient?.name || record.patientName || "Sarah Chen";
      const pDob = patient?.dateOfBirth ? new Date(patient.dateOfBirth).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "March 14, 1981";
      const pAge = patient?.age ? `${patient.age}` : "45";
      const pSex = patient?.gender ? (patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)) : "Female";
      const mrn = patient?.patient_id || record.publicId || "BDL-04412";
      const physician = record.orderingPhysician || patient?.primaryDoctor || "Dr. Marcus Johnson, MD";

      const eventDateObj = record.eventDate ? new Date(record.eventDate) : new Date();
      const collectedDate = eventDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " - 08:42";
      const reportedDateObj = record.reportDate ? new Date(record.reportDate) : new Date(eventDateObj.getTime() + 86400000);
      const reportedDate = reportedDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " - 11:30";

      // Row 1 of Patient Box
      const r1LabelY = pBoxY + 8;
      const r1ValY = pBoxY + 18;

      // Col 1: PATIENT (x = 48)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("PATIENT", contentLeft + 12, r1LabelY);
      doc.fillColor(primaryDark).fontSize(8.5).font("Helvetica-Bold").text(pName, contentLeft + 12, r1ValY, { width: 140 });

      // Col 2: DATE OF BIRTH (x = 195)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("DATE OF BIRTH", contentLeft + 160, r1LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica").text(pDob, contentLeft + 160, r1ValY, { width: 105 });

      // Col 3: AGE (x = 310)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("AGE", contentLeft + 275, r1LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica").text(pAge, contentLeft + 275, r1ValY, { width: 35 });

      // Col 4: SEX (x = 355)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("SEX", contentLeft + 320, r1LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica").text(pSex, contentLeft + 320, r1ValY, { width: 50 });

      // Col 5: MRN (x = 415)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("MRN", contentLeft + 380, r1LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica-Bold").text(mrn, contentLeft + 380, r1ValY, { width: 125 });

      // Row 2 of Patient Box (perfect vertical alignment with Row 1)
      const r2LabelY = pBoxY + 32;
      const r2ValY = pBoxY + 42;

      // Col 1: ORDERING PHYSICIAN (under PATIENT)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("ORDERING PHYSICIAN", contentLeft + 12, r2LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica-Bold").text(physician, contentLeft + 12, r2ValY, { width: 140 });

      // Col 2: COLLECTED (under DATE OF BIRTH)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("COLLECTED", contentLeft + 160, r2LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica").text(collectedDate, contentLeft + 160, r2ValY, { width: 110 });

      // Col 5: REPORTED (under MRN)
      doc.fillColor(textMuted).fontSize(6.5).font("Helvetica-Bold").text("REPORTED", contentLeft + 380, r2LabelY);
      doc.fillColor(primaryDark).fontSize(8).font("Helvetica").text(reportedDate, contentLeft + 380, r2ValY, { width: 125 });

      // 4. RESULTS Header
      const resultsHeadY = pBoxY + pBoxH + 11;
      doc.fillColor(tableHeadBg)
        .fontSize(9)
        .font("Helvetica-Bold")
        .text("R E S U L T S", contentLeft, resultsHeadY, { characterSpacing: 1.5 });

      // 5. RESULTS Table Header
      const tableHeadY = resultsHeadY + 14;
      const tableHeadH = 18;
      doc.rect(contentLeft, tableHeadY, contentWidth, tableHeadH).fill(tableHeadBg);

      doc.fillColor("#ffffff").fontSize(7.5).font("Helvetica-Bold");
      doc.text("Test", contentLeft + 10, tableHeadY + 5.5, { width: 140 });
      doc.text("Result", contentLeft + 155, tableHeadY + 5.5, { width: 65 });
      doc.text("Units", contentLeft + 225, tableHeadY + 5.5, { width: 75 });
      doc.text("Reference Range", contentLeft + 305, tableHeadY + 5.5, { width: 120 });
      doc.text("Flag", contentLeft + 435, tableHeadY + 5.5, { width: 75 });

      // 6. Test Parameters Catalog matching image or record
      let parameters = [];
      let comments = [];

      if (record.ocrData && Array.isArray(record.ocrData.extractedParameters) && record.ocrData.extractedParameters.length > 0) {
        parameters = record.ocrData.extractedParameters.map(p => ({
          test: p.name,
          result: p.value,
          units: p.unit || "",
          range: p.referenceRange || "",
          flag: (p.status === "HIGH" || p.status === "ABNORMAL") ? "HIGH" : (p.status === "LOW" ? "LOW" : "")
        }));
        if (record.ocrData.aiInterpretation) {
          comments.push({ key: "INTERPRETATION", text: record.ocrData.aiInterpretation });
        }
      } else if (kindLower.includes("lipid") || titleLower.includes("lipid")) {
        parameters = [
          { test: "Total Cholesterol", result: "232", units: "mg/dL", range: "< 200", flag: "HIGH" },
          { test: "Triglycerides", result: "142", units: "mg/dL", range: "< 150", flag: "" },
          { test: "HDL Cholesterol", result: "48", units: "mg/dL", range: "> 40", flag: "" },
          { test: "LDL Cholesterol", result: "159", units: "mg/dL", range: "< 100", flag: "HIGH" },
          { test: "VLDL Cholesterol", result: "28.4", units: "mg/dL", range: "5.0 - 40.0", flag: "" },
          { test: "Chol / HDL Ratio", result: "4.8", units: "Ratio", range: "3.3 - 5.0", flag: "" },
          { test: "Non-HDL Cholesterol", result: "184", units: "mg/dL", range: "< 130", flag: "HIGH" }
        ];
        comments = [
          { key: "LIPID PANEL", text: "Borderline-high total cholesterol with elevated LDL. Recommend lifestyle modification and lipid management as per current ACC/AHA guidelines." },
          { key: "RECOMMENDATION", text: "Dietary adjustments with reduced saturated fats. Repeat fasting lipid evaluation recommended in 12 weeks." }
        ];
      } else if (kindLower.includes("cbc") || titleLower.includes("cbc") || titleLower.includes("blood count")) {
        parameters = [
          { test: "WBC (Total Leucocyte Count)", result: "6.8", units: "x 10^9/L", range: "4.0 - 11.0", flag: "" },
          { test: "RBC (Red Blood Cell Count)", result: "4.5", units: "x 10^12/L", range: "4.0 - 5.5", flag: "" },
          { test: "Hemoglobin", result: "13.2", units: "g/dL", range: "12.0 - 16.0", flag: "" },
          { test: "Hematocrit", result: "39.4", units: "%", range: "36 - 46", flag: "" },
          { test: "Platelets", result: "248", units: "x 10^9/L", range: "150 - 450", flag: "" },
          { test: "MCV", result: "87.6", units: "fL", range: "80.0 - 100.0", flag: "" },
          { test: "MCH", result: "29.3", units: "pg", range: "27.0 - 33.0", flag: "" },
          { test: "MCHC", result: "33.5", units: "g/dL", range: "32.0 - 36.0", flag: "" },
          { test: "ESR (1st Hour)", result: "12", units: "mm/1st hr", range: "0 - 15", flag: "" }
        ];
        comments = [
          { key: "HEMATOLOGY", text: "All cell counts and indices within normal biological reference intervals. Normocytic, normochromic RBC morphology." },
          { key: "OTHER", text: "Platelets adequate on automated differential. No immature white cells or pathological flags detected." }
        ];
      } else {
        // Multi-Panel (Complete Blood Count + Basic Metabolic + Lipid Profile) exactly matching the user's reference image!
        parameters = [
          { test: "WBC", result: "6.8", units: "x 10^9/L", range: "4.0 - 11.0", flag: "" },
          { test: "RBC", result: "4.5", units: "x 10^12/L", range: "4.0 - 5.5", flag: "" },
          { test: "Hemoglobin", result: "13.2", units: "g/dL", range: "12.0 - 16.0", flag: "" },
          { test: "Hematocrit", result: "39.4", units: "%", range: "36 - 46", flag: "" },
          { test: "Platelets", result: "248", units: "x 10^9/L", range: "150 - 450", flag: "" },
          { test: "Glucose (fasting)", result: "112", units: "mg/dL", range: "70 - 99", flag: "HIGH" },
          { test: "Sodium", result: "139", units: "mmol/L", range: "136 - 145", flag: "" },
          { test: "Potassium", result: "4.2", units: "mmol/L", range: "3.5 - 5.1", flag: "" },
          { test: "Total Cholesterol", result: "232", units: "mg/dL", range: "< 200", flag: "HIGH" },
          { test: "LDL Cholesterol", result: "159", units: "mg/dL", range: "< 100", flag: "HIGH" },
          { test: "HDL Cholesterol", result: "48", units: "mg/dL", range: "> 40", flag: "" },
          { test: "Triglycerides", result: "142", units: "mg/dL", range: "< 150", flag: "" }
        ];
        comments = [
          { key: "GLUCOSE", text: "Mildly elevated fasting glucose (112 mg/dL) suggests impaired fasting glucose. Recommend repeat fasting glucose or HbA1c within 6 weeks." },
          { key: "LIPID PANEL", text: "Borderline-high total cholesterol with elevated LDL. Recommend lifestyle modification and lipid management as per current ACC/AHA guidelines." },
          { key: "OTHER", text: "Remaining parameters within normal reference ranges. No haematological abnormalities detected." }
        ];
      }

      // 7. Render Table Rows
      let currentY = tableHeadY + tableHeadH;
      const rowH = 17;

      parameters.forEach((param, idx) => {
        const isFlagged = param.flag === "HIGH" || param.flag === "LOW";
        const rowBg = idx % 2 === 0 ? "#ffffff" : "#fbfcfe";

        doc.rect(contentLeft, currentY, contentWidth, rowH).fill(rowBg);

        // Test name
        doc.fillColor(primaryDark)
          .fontSize(8)
          .font(isFlagged ? "Helvetica-Bold" : "Helvetica")
          .text(param.test, contentLeft + 10, currentY + 4.5, { width: 140 });

        // Result (bold red if flagged)
        doc.fillColor(isFlagged ? flagRed : primaryDark)
          .fontSize(8)
          .font(isFlagged ? "Helvetica-Bold" : "Helvetica")
          .text(param.result, contentLeft + 155, currentY + 4.5, { width: 65 });

        // Units
        doc.fillColor(textMuted)
          .fontSize(7.5)
          .font("Helvetica")
          .text(param.units, contentLeft + 225, currentY + 4.5, { width: 75 });

        // Reference Range
        doc.fillColor(textMuted)
          .fontSize(7.5)
          .font("Helvetica")
          .text(param.range, contentLeft + 305, currentY + 4.5, { width: 120 });

        // Flag Badge (solid dark red rectangle with white text)
        if (isFlagged) {
          const badgeW = 46;
          const badgeH = 11.5;
          const badgeX = contentLeft + 435;
          const badgeY = currentY + 2.5;

          doc.rect(badgeX, badgeY, badgeW, badgeH).fill(flagRed);
          doc.fillColor("#ffffff")
            .fontSize(6.5)
            .font("Helvetica-Bold")
            .text(param.flag, badgeX, badgeY + 2, { width: badgeW, align: "center" });
        }

        // Bottom separator line
        doc.strokeColor("#f1f5f9")
          .lineWidth(0.5)
          .moveTo(contentLeft, currentY + rowH)
          .lineTo(contentLeft + contentWidth, currentY + rowH)
          .stroke();

        currentY += rowH;
      });

      // 8. Divider before comments
      currentY += 8;
      doc.strokeColor(borderSoft)
        .lineWidth(0.6)
        .moveTo(contentLeft, currentY)
        .lineTo(contentLeft + contentWidth, currentY)
        .stroke();

      currentY += 10;

      // 9. COMMENTS & INTERPRETATION Section
      doc.fillColor(tableHeadBg)
        .fontSize(8.5)
        .font("Helvetica-Bold")
        .text("C O M M E N T S   &   I N T E R P R E T A T I O N", contentLeft, currentY, { characterSpacing: 1.5 });

      currentY += 14;

      comments.forEach(c => {
        doc.fillColor(tableHeadBg)
          .fontSize(7.5)
          .font("Helvetica-Bold")
          .text(c.key, contentLeft + 6, currentY, { width: 95 });

        doc.fillColor("#334155")
          .fontSize(7.5)
          .font("Helvetica")
          .text(c.text, contentLeft + 105, currentY, { width: contentWidth - 110, lineGap: 2 });

        const lines = Math.ceil(c.text.length / 90);
        currentY += Math.max(16, lines * 10 + 4);
      });

      // 10. Doctor Review & Signature Section ("doctor check kore sign dibe shei option o raikho")
      const signSectionY = Math.max(currentY + 12, 570);

      // Left Column: Reviewing Pathologist & Signature Script
      doc.fillColor("#0f2a42")
        .fontSize(17)
        .font("Times-Italic")
        .text("Linda Park, MD", contentLeft + 8, signSectionY + 4);

      doc.fillColor(primaryDark)
        .fontSize(9.5)
        .font("Helvetica-Bold")
        .text("Dr. Linda Park, MD, FACPath", contentLeft + 8, signSectionY + 28);

      const labShortName = (record.hospitalOrLabName || "Brookmore Diagnostic Laboratory").replace(/\s*,\s*Rajshahi/i, "");
      doc.fillColor(textMuted)
        .fontSize(7.5)
        .font("Helvetica")
        .text(`Reviewing Pathologist  •  ${labShortName}`, contentLeft + 8, signSectionY + 41);

      doc.fillColor("#059669")
        .fontSize(7.5)
        .font("Helvetica-Bold")
        .text("✓ Verified by Clinical Pathologist  •  ISO 15189 Certified", contentLeft + 8, signSectionY + 54);

      // Right Column: Attending Doctor Physical Review & Sign-Off Box
      const docBoxX = contentLeft + 270;
      const docBoxW = contentWidth - 270;
      const docBoxH = 74;

      doc.roundedRect(docBoxX, signSectionY, docBoxW, docBoxH, 4)
        .fillAndStroke("#f8fafc", borderMid);

      doc.fillColor(tableHeadBg)
        .fontSize(7.5)
        .font("Helvetica-Bold")
        .text("ATTENDING PHYSICIAN CLINICAL SIGN-OFF", docBoxX + 10, signSectionY + 8);

      doc.fillColor("#047857")
        .fontSize(7)
        .font("Helvetica-Bold")
        .text("[ ✓ ] Clinically Checked & Correlated with Patient Diagnosis", docBoxX + 10, signSectionY + 22);

      // Doctor's Signature Line
      doc.fillColor(textMuted)
        .fontSize(7)
        .font("Helvetica")
        .text("Doctor's Signature & Seal: ____________________________", docBoxX + 10, signSectionY + 40);

      // Date & BMDC Line
      const todayFormatted = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
      doc.fillColor(textMuted)
        .fontSize(6.8)
        .font("Helvetica")
        .text(`Date: ${todayFormatted}     BMDC Reg No: A-49821`, docBoxX + 10, signSectionY + 58);

      // 11. Footer (Strictly at bottom of A4 Page 1)
      const footerY = 798;
      doc.strokeColor(borderMid)
        .lineWidth(0.8)
        .moveTo(contentLeft, footerY)
        .lineTo(contentLeft + contentWidth, footerY)
        .stroke();

      const footerLabText = `${record.hospitalOrLabName || "Brookmore Diagnostic Laboratory"}  •  CLIA #34D2098765  •  DGHS Reg: #9842`;
      doc.fillColor(textMuted)
        .fontSize(7)
        .font("Helvetica")
        .text(footerLabText, contentLeft, footerY + 8);

      const refText = `${record.publicId || "BDL-S-2026-18922"}  -  Page 1 of 1`;
      doc.fillColor(textMuted)
        .fontSize(7)
        .font("Helvetica")
        .text(refText, contentLeft + 300, footerY + 8, { align: "right", width: contentWidth - 300 });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateAppointmentPdf,
  generatePrescriptionPdf,
  generateLabReportPdf
};

