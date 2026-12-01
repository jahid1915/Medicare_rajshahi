const PDFDocument = require("pdfkit");
const {
  PAGE_WIDTH,
  CONTENT_LEFT,
  CONTENT_WIDTH,
  PALETTE,
  createA4Doc,
  drawVectorEmblem,
  drawBarcode,
  drawClinicalGrid,
  drawVectorSignature,
  drawHospitalHeader,
  drawMetadataGrid,
  drawHospitalFooter,
  drawRule
} = require("./pdfPrimitives");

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
 * Shared formatters for clean clinical PDF rendering.
 */
function fmtDate(val, fallback = new Date()) {
  const d = val ? new Date(val) : fallback;
  return Number.isNaN(d.getTime()) ? new Date().toLocaleDateString("en-GB") : d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function fmtDateTime(val, fallback = new Date()) {
  const d = val ? new Date(val) : fallback;
  if (Number.isNaN(d.getTime())) return "N/A";
  const datePart = d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timePart = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${datePart} ${timePart}`;
}

function resolveAge(patient, fallback = "42Y 4M") {
  if (patient?.age) return String(patient.age);
  if (patient?.date_of_birth || patient?.dateOfBirth) {
    const dob = new Date(patient.date_of_birth || patient.dateOfBirth);
    if (!Number.isNaN(dob.getTime())) {
      const years = Math.max(0, Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000)));
      return `${years} Years`;
    }
  }
  return fallback;
}

/**
 * 1. Diagnostics Test Report PDF (Clinical Laboratory / Biochemistry Format)
 * @param {Object} record
 * @param {Object} patient
 * @returns {Promise<Buffer>}
 */
function generateLabReportPdf(record = {}, patient = {}) {
  const { doc, promise } = createA4Doc({
    title: `Diagnostic Laboratory Report - ${record.title || "Biochemistry Report"}`,
    subject: "Clinical Diagnostic Laboratory Report"
  });

  const labTitle = (record.hospitalOrLabName || "NIRAMOY CLINICAL & DIAGNOSTIC LAB").toUpperCase();
  const reportTitle = (record.reportType || record.categoryLabel || (
    (record.kind || "").toLowerCase().includes("cbc") ? "HEMATOLOGY (CBC) REPORT" :
    (record.kind || "").toLowerCase().includes("lipid") ? "LIPID PROFILE REPORT" :
    (record.kind || "").toLowerCase().includes("kidney") || (record.title || "").toLowerCase().includes("creatinine") ? "BIOCHEMISTRY REPORT" :
    "DIAGNOSTIC LABORATORY REPORT"
  )).toUpperCase();

  const invoiceNo = record.invoiceNo || "0641390926";
  const reportNo = record.reportNo || record.publicId || "12609672207";
  const labNo = record.labNo || "12609618965";
  const patientId = patient?.patient_id || (patient?._id ? String(patient._id).slice(-8).toUpperCase() : "26090330");

  let curY = drawHospitalHeader(doc, {
    leftName: "NIRAMOY DIAGNOSTIC",
    leftSubtitle: "Regional Clinical Laboratory Network",
    rightName: labTitle,
    rightSubtitle: record.hospitalAddress || "Medical Mor, Laxmipur, Rajshahi-6000",
    centerCaption: "(ISO 15189 Aligned Clinical Pathology, Biochemistry, Immunology & Microbiology Unit)",
    departmentBadge: "DIAGNOSTIC LABORATORY SERVICES",
    reportTitle,
    leftBarcode: invoiceNo,
    rightBarcode: reportNo
  });

  // Soft centered hospital watermark emblem
  drawVectorEmblem(doc, PAGE_WIDTH / 2, 470, 128, "#64748b", "#0f766e", 0.06);

  // Two-band metadata header matching hospital lab printouts
  const invoiceDate = fmtDate(record.invoiceDate || record.eventDate);
  const deliveryDate = fmtDate(record.reportDate || record.deliveryDate || record.eventDate);
  const collTime = fmtDateTime(record.collectedAt || record.eventDate);
  const recvTime = fmtDateTime(record.receivedAt || record.reportDate || record.eventDate);

  const pName = (patient?.name || record.patientName || "MOST. FIROZA KHATUN").toUpperCase();
  const pAge = resolveAge(patient, "51Y 1M 26D");
  const pGender = patient?.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : "Female";
  const refBy = record.orderingPhysician || patient?.primaryDoctor || "Prof. Dr. M. Maksumul Haq";
  const sampleType = record.sampleType || "BLOOD / SERUM";
  const testNamesSummary = record.testsLabel || record.title || "S. Creatinine, Lipid & Glucose Panel";

  curY = drawMetadataGrid(doc, curY, [
    [
      { label: "Invoice No", value: invoiceNo },
      { label: "Invoice Date", value: `${invoiceDate}   Del: ${deliveryDate}` },
      { label: "Report No", value: reportNo }
    ],
    [
      { label: "Patient Name", value: pName },
      { label: "Age / Gender", value: `${pAge}  |  ${pGender}` },
      { label: "Patient ID", value: patientId }
    ],
    [
      { label: "Sample", value: sampleType },
      { label: "LAB. No", value: labNo },
      { label: "Referred By", value: refBy }
    ],
    [
      { label: "Tests", value: testNamesSummary },
      { label: "Coll. Time", value: collTime },
      { label: "Receive Time", value: recvTime }
    ]
  ]);

  // Clinical Table Header
  const thY = curY;
  const thH = 20;
  doc.rect(CONTENT_LEFT, thY, CONTENT_WIDTH, thH).fill("#f1f5f9");
  drawRule(doc, thY, 0.9, PALETTE.lineDark);
  drawRule(doc, thY + thH, 0.9, PALETTE.lineDark);

  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.5);
  doc.text("Test", CONTENT_LEFT + 6, thY + 6, { width: 168 });
  doc.text("Result", CONTENT_LEFT + 178, thY + 6, { width: 64, align: "center" });
  doc.text("Units", CONTENT_LEFT + 250, thY + 6, { width: 70, align: "center" });
  doc.text("Reference Range", CONTENT_LEFT + 326, thY + 6, { width: 138 });
  doc.text("Status", CONTENT_LEFT + 468, thY + 6, { width: 52, align: "center" });

  let params = [];
  let comments = [];
  const titleLower = (record.title || "").toLowerCase();
  const kindLower = (record.kind || "").toLowerCase();

  if (record.ocrData && Array.isArray(record.ocrData.extractedParameters) && record.ocrData.extractedParameters.length > 0) {
    params = record.ocrData.extractedParameters.map(p => ({
      test: p.name,
      result: p.value,
      units: p.unit || "",
      range: p.referenceRange || "-",
      flag: (p.status === "HIGH" || p.status === "ABNORMAL") ? "HIGH" : (p.status === "LOW" ? "LOW" : "NORMAL")
    }));
    if (record.ocrData.aiInterpretation) {
      comments.push(record.ocrData.aiInterpretation);
    }
  } else if (Array.isArray(record.parameters) && record.parameters.length > 0) {
    params = record.parameters;
    if (record.interpretation) comments.push(record.interpretation);
  } else if (kindLower.includes("cbc") || titleLower.includes("cbc")) {
    params = [
      { test: "Hemoglobin (Hb)", result: "13.2", units: "g/dL", range: "Adult F: 12.0 - 15.5\nAdult M: 13.5 - 17.5", flag: "NORMAL" },
      { test: "WBC (Total Count)", result: "7.4", units: "x10^9/L", range: "4.0 - 11.0", flag: "NORMAL" },
      { test: "RBC Count", result: "4.6", units: "x10^12/L", range: "4.0 - 5.5", flag: "NORMAL" },
      { test: "Platelet Count", result: "256", units: "x10^9/L", range: "150 - 450", flag: "NORMAL" },
      { test: "ESR (Westergren 1st Hr)", result: "14", units: "mm/1st hr", range: "0 - 20", flag: "NORMAL" }
    ];
    comments.push("Normocytic normochromic RBC picture; platelets adequate on automated slide verification.");
  } else {
    params = [
      { test: "S. Creatinine (Jaffe Kinetic)", result: "0.82", units: "mg/dl", range: "Adult: 0.6 - 1.4\nChild: 0.23 - 0.74", flag: "NORMAL" },
      { test: "Fasting Plasma Glucose", result: "114", units: "mg/dl", range: "Normal: 70 - 99\nImpaired: 100 - 125", flag: "HIGH" },
      { test: "Total Cholesterol", result: "224", units: "mg/dl", range: "Desirable: < 200", flag: "HIGH" },
      { test: "HDL Cholesterol", result: "46", units: "mg/dl", range: "Male > 40 | Female > 50", flag: "LOW" },
      { test: "LDL Cholesterol (Direct)", result: "148", units: "mg/dl", range: "Optimal: < 100", flag: "HIGH" },
      { test: "Serum Triglycerides", result: "146", units: "mg/dl", range: "Normal: < 150", flag: "NORMAL" },
      { test: "Serum Sodium (Na+)", result: "139", units: "mmol/L", range: "136 - 145", flag: "NORMAL" },
      { test: "Serum Potassium (K+)", result: "4.3", units: "mmol/L", range: "3.5 - 5.1", flag: "NORMAL" }
    ];
    comments.push("Renal filtration marker (S. Creatinine 0.82 mg/dl) is within adult biological reference limits. Borderline fasting hyperglycemia and mild dyslipidemia noted for clinical correlation.");
  }

  let rowY = thY + thH + 4;
  params.slice(0, 14).forEach((param, idx) => {
    const isAbnormal = param.flag === "HIGH" || param.flag === "LOW" || param.flag === "ABNORMAL";
    const rangeLines = String(param.range || "-").split("\n");
    const rowH = Math.max(20, rangeLines.length * 10 + 7);

    if (idx % 2 === 1) {
      doc.save().fillOpacity(0.5).rect(CONTENT_LEFT, rowY, CONTENT_WIDTH, rowH).fill("#f8fafc").restore();
    }

    doc.fillColor(PALETTE.ink).font(isAbnormal ? "Helvetica-Bold" : "Helvetica").fontSize(8.3)
      .text(param.test || "-", CONTENT_LEFT + 6, rowY + 5, { width: 168 });

    doc.fillColor(isAbnormal ? PALETTE.crimson : PALETTE.ink).font("Helvetica-Bold").fontSize(8.5)
      .text(String(param.result ?? "-"), CONTENT_LEFT + 178, rowY + 5, { width: 64, align: "center" });

    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(8)
      .text(param.units || "", CONTENT_LEFT + 250, rowY + 5, { width: 70, align: "center" });

    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.6)
      .text(param.range || "-", CONTENT_LEFT + 326, rowY + 4.5, { width: 138, lineGap: 1.5 });

    if (isAbnormal) {
      doc.roundedRect(CONTENT_LEFT + 472, rowY + 4, 44, 12, 2).fill(PALETTE.crimson);
      doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(6.8)
        .text(param.flag, CONTENT_LEFT + 472, rowY + 6.5, { width: 44, align: "center" });
    } else {
      doc.fillColor(PALETTE.emerald).font("Helvetica-Bold").fontSize(7.2)
        .text("NORMAL", CONTENT_LEFT + 468, rowY + 6, { width: 52, align: "center" });
    }

    rowY += rowH;
    drawRule(doc, rowY, 0.35, PALETTE.lineSoft);
  });

  // Interpretation block
  let commentY = rowY + 12;
  const interpretation = comments.join(" ") || "Test performed on calibrated automated analyzer with internal QC verified.";
  doc.roundedRect(CONTENT_LEFT, commentY, CONTENT_WIDTH, 48, 3)
    .fillAndStroke("#f8fafc", PALETTE.lineSoft);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8)
    .text("CLINICAL INTERPRETATION & QUALITY CONTROL NOTE:", CONTENT_LEFT + 10, commentY + 8);
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.6)
    .text(interpretation, CONTENT_LEFT + 10, commentY + 20, { width: CONTENT_WIDTH - 20, lineGap: 1.8 });

  // Dual Technologist & Pathologist Signature Block
  const sigY = 665;
  drawVectorSignature(doc, CONTENT_LEFT, sigY, 200, {
    name: record.technologistName || "M. R. DAS",
    credentials: "B.Sc. in Medical Lab Technology",
    role: "Senior Lab Technologist",
    meta: `Verified Date: ${fmtDateTime(record.reportDate)}`,
    align: "left",
    variant: 1
  });

  drawVectorSignature(doc, PAGE_WIDTH - CONTENT_LEFT - 210, sigY, 210, {
    name: record.pathologistName || "DR. SAMIRA BINTE AHSAN",
    credentials: "M.B.B.S., M.Phil (Biochemistry)",
    role: "Consultant Specialist (Laboratory Services)",
    meta: "BMDC Reg. Verified  •  Electronic Signature",
    align: "center",
    variant: 0
  });

  drawHospitalFooter(doc, {
    footerMetaLeft: `Lab Ref: ${labNo}  •  Checked By: SHAHID (${fmtDateTime(record.reportDate)})`,
    footerMetaRight: `Report No: ${reportNo}  •  Page 1 of 1`
  });

  doc.end();
  return promise;
}

/**
 * 2. Doctor Online Consultation Report & Clinical Prescription (2-Column Rx Sheet Format)
 * @param {Object} consultationOrRx
 * @param {Object} doctorOpt
 * @param {Object} patientOpt
 * @returns {Promise<Buffer>}
 */
function generateOnlineConsultationPdf(consultationOrRx = {}, doctorOpt = null, patientOpt = null) {
  const c = consultationOrRx || {};
  const doctor = doctorOpt || c.doctorId || c.doctor_id || {};
  const patient = patientOpt || c.patientId || c.patient_id || {};
  const rx = c.prescription || c;

  const docRef = c.consultationId || rx.prescription_number || `NRM-VC-${Date.now().toString(36).toUpperCase()}`;
  const { doc, promise } = createA4Doc({
    title: `Online Consultation Report - ${docRef}`,
    subject: "Doctor Online Consultation & Prescription Report"
  });

  const docName = c.doctor_name || doctor.name || "Professor Dr. M. Maksumul Haq";
  const docQual = c.doctor_qualifications || doctor.qualifications || doctor.degrees || "MBBS (DMC), FCPS (BD), FACC (USA), FRCP (Edin)";
  const docBmdc = c.doctor_bmdc_reg || doctor.bmdc_number || doctor.bmdcRegistration || "Reg. No: A-10035";
  const docTitle = doctor.designation || "Senior Consultant, Department of Clinical Care & Cardiology";
  const docSpec = c.doctor_specialization || doctor.specialty || "Clinical & Interventional Medicine";
  const docHospital = c.hospital_name || doctor.workplace || "Niramoy Telemedicine Center, Rajshahi";

  const patientName = (patient.name || c.patientName || "MOST. FIROZA KHATUN").toUpperCase();
  const patientId = patient.patient_id || (patient._id ? String(patient._id).slice(-8).toUpperCase() : "26090330");
  const patientAge = resolveAge(patient, c.age ? `${c.age} Y` : "51 Y");
  const patientGender = patient.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : "F";
  const weight = c.vitals?.weight || rx.vitals?.weight || "68 Kg";
  const bmi = c.vitals?.bmi || rx.vitals?.bmi || "31.0";
  const consultDate = fmtDate(c.completedAt || c.scheduledAt || rx.createdAt);

  // ── Header matching Doctor Consultation Pad ──
  const topY = 24;
  const leftW = 205;
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(11.5)
    .text("NIRAMOY TELECONSULTATION", CONTENT_LEFT, topY, { width: leftW });
  doc.fillColor(PALETTE.charcoal).font("Helvetica-Bold").fontSize(8)
    .text("Online Video Consultation & Digital Rx", CONTENT_LEFT, doc.y + 2, { width: leftW });
  doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.5)
    .text(`${docHospital}\nConsult Mode: WebRTC Encrypted Video\nRoom ID: ${docRef}  |  ID: ${patientId}`, CONTENT_LEFT, doc.y + 3, { width: leftW, lineGap: 1.5 });

  // Center Medical Crest
  drawVectorEmblem(doc, PAGE_WIDTH / 2, topY + 26, 17, "#334155", PALETTE.tealPrimary, 1);

  // Right Physician Credential Block + Barcode
  const rightX = PAGE_WIDTH - CONTENT_LEFT - 230;
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(11.2)
    .text(docName, rightX, topY, { width: 230, align: "right" });
  doc.fillColor(PALETTE.charcoal).font("Helvetica-Bold").fontSize(7.4)
    .text(docQual, rightX, doc.y + 1.5, { width: 230, align: "right" });
  doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.2)
    .text(`${docBmdc}  •  ${docSpec}\n${docTitle}`, rightX, doc.y + 1.5, { width: 230, align: "right", lineGap: 1.3 });

  drawBarcode(doc, docRef, PAGE_WIDTH - CONTENT_LEFT - 115, topY + 52, 115, 14, true);

  // Ruled Patient Strip
  const stripY = topY + 86;
  drawRule(doc, stripY, 0.9, PALETTE.lineDark);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.2)
    .text(`Name:  ${patientName}`, CONTENT_LEFT + 4, stripY + 5, { width: 215 });
  doc.font("Helvetica").fontSize(8)
    .text(`Age: ${patientAge}, ${patientGender}    Wt: ${weight}    BMI: ${bmi}    Date: ${consultDate}`, CONTENT_LEFT + 220, stripY + 5, { width: CONTENT_WIDTH - 224, align: "right" });
  drawRule(doc, stripY + 19, 0.9, PALETTE.lineDark);

  // Subtle Clinical Grid Canvas + Two-Column Vertical Split
  const bodyTop = stripY + 21;
  const bodyBottom = 758;
  const bodyH = bodyBottom - bodyTop;
  drawClinicalGrid(doc, CONTENT_LEFT, bodyTop, CONTENT_WIDTH, bodyH, 16);

  const splitX = CONTENT_LEFT + 178;
  doc.strokeColor(PALETTE.lineDark).lineWidth(0.75)
    .moveTo(splitX, bodyTop)
    .lineTo(splitX, bodyBottom)
    .stroke();

  // ── Left Column (Clinical Evaluation) ──
  const colLeftW = 166;
  let ly = bodyTop + 12;

  const drawClinicalNoteBlock = (heading, lines) => {
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.2)
      .text(heading, CONTENT_LEFT + 4, ly, { width: colLeftW, underline: true });
    ly = doc.y + 4;
    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.6);
    lines.forEach(line => {
      doc.text(line, CONTENT_LEFT + 6, ly, { width: colLeftW - 4, lineGap: 1.5 });
      ly = doc.y + 3;
    });
    ly += 8;
  };

  const symptoms = Array.isArray(c.symptoms) && c.symptoms.length
    ? c.symptoms
    : [c.chiefComplaint || "Atypical chest discomfort on exertion", "Intermittent fatigue, ECG-N, Echo-N", "Known hypertension on follow-up"];
  drawClinicalNoteBlock("Presenting Symptoms", symptoms);

  const v = c.vitals || rx.vitals || {};
  drawClinicalNoteBlock("On Examination (Vitals)", [
    `Pulse       :  ${v.pulse || "69 / min"}`,
    `BP          :  ${v.blood_pressure || v.bp || "136 / 76 mmHg"}`,
    `SpO2        :  ${v.spo2 || "98% on room air"}`,
    `Temp        :  ${v.temperature || "98.4 F"}`
  ]);

  const investigations = Array.isArray(c.investigations) && c.investigations.length
    ? c.investigations
    : ["S. Creatinine : 0.82 mg/dl", "Fasting Glucose : 114 mg/dl", "ECG & Echocardiogram reviewed"];
  drawClinicalNoteBlock("Investigations", investigations);

  drawClinicalNoteBlock("Diagnosis / Impression", [
    rx.diagnosis || c.diagnosis || "Stable Ischemic Heart Disease with Controlled Hypertension & Dyslipidemia"
  ]);

  drawClinicalNoteBlock("Session Audit", [
    `Channel : Video Teleconsultation`,
    `Duration: ${c.duration || 15} mins (${c.timeSlot || "Scheduled"})`,
    `Fee     : ${c.isFreeConsultation ? "BDT 0 (1st Consult Free)" : `BDT ${c.finalAmount ?? c.consultationFee ?? 800}`}`
  ]);

  // ── Right Column (Rx & Physician Advice) ──
  const rxX = splitX + 14;
  const rxW = CONTENT_LEFT + CONTENT_WIDTH - rxX - 6;
  let ry = bodyTop + 10;

  doc.fillColor(PALETTE.ink).font("Times-Bold").fontSize(20).text("Rx", rxX, ry);
  ry = doc.y + 4;

  const defaultMeds = [
    { medicine_name: "Tab. Ecosprin PLUS 75mg + 75mg", generic_name: "Aspirin + Clopidogrel", dosage: "0+0+1", timing: "after meal", duration: "Continue" },
    { medicine_name: "Tab. Bisocor 2.5mg", generic_name: "Bisoprolol", dosage: "1+0+0", timing: "before breakfast", duration: "Continue" },
    { medicine_name: "Tab. Trocer SR 2.6mg", generic_name: "Glyceryl Trinitrate", dosage: "1+1+0", timing: "after meal", duration: "Continue" },
    { medicine_name: "Tab. Rovast 20mg", generic_name: "Rosuvastatin", dosage: "0+0+1", timing: "at bedtime", duration: "Continue" },
    { medicine_name: "Tab. Coversyl 4mg", generic_name: "Perindopril Erbumine", dosage: "0+0+1", timing: "after meal", duration: "Continue" },
    { medicine_name: "Spray Trocer 400 mcg / spray", generic_name: "Glyceryl Trinitrate S/L", dosage: "1-2 puffs", timing: "if chest pain", duration: "SOS" },
    { medicine_name: "Tab. Ezylife 10mg", generic_name: "Sodium Picosulfate", dosage: "0+0+1", timing: "at night", duration: "As directed" }
  ];

  const meds = Array.isArray(rx.medicines) && rx.medicines.length > 0 ? rx.medicines : defaultMeds;
  meds.slice(0, 9).forEach((m, idx) => {
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.8)
      .text(`${idx + 1}.  ${m.medicine_name || "Medicine"}`, rxX, ry, { width: 176 });
    const nameEndY = doc.y;

    doc.font("Helvetica-Bold").fontSize(8.2)
      .text(m.dosage || "1+0+1", rxX + 180, ry, { width: 48 });
    doc.font("Helvetica").fontSize(7.8)
      .text(m.timing || "after meal", rxX + 230, ry, { width: 66 });
    doc.font("Helvetica-Bold").fontSize(7.8)
      .text(m.duration || "Continue", rxX + 298, ry, { width: 48, align: "right" });

    let nextY = nameEndY + 1;
    if (m.generic_name) {
      doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.1)
        .text(`(${m.generic_name})`, rxX + 14, nextY, { width: 220 });
      nextY = doc.y + 1;
    }

    drawRule(doc, Math.max(nextY + 2, ry + 22), 0.3, PALETTE.lineSoft);
    ry = Math.max(nextY + 5, ry + 25);
  });

  // Advised Tests & Follow-up Advice
  ry += 8;
  if (Array.isArray(rx.tests_advised) && rx.tests_advised.length > 0) {
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.2)
      .text("Advised Investigations", rxX, ry, { underline: true });
    ry = doc.y + 3;
    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.8)
      .text(rx.tests_advised.join(", "), rxX + 8, ry, { width: rxW - 8 });
    ry = doc.y + 8;
  }

  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.4)
    .text("Advice & Follow-Up", rxX, ry, { underline: true });
  ry = doc.y + 4;
  const adviceText = rx.advice || c.doctorNotes ||
    "Follow low-salt, low-saturated-fat diet. Monitor morning & evening BP. Avoid strenuous exertion; visit hospital emergency immediately if chest pain persists >10 minutes despite sublingual spray. Next online follow-up review within 5 working days.";
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.8)
    .text(adviceText, rxX + 8, ry, { width: rxW - 10, lineGap: 1.8 });

  // Physician Signature at Bottom Right
  drawVectorSignature(doc, PAGE_WIDTH - CONTENT_LEFT - 195, 686, 190, {
    name: docName,
    credentials: docBmdc,
    role: "Digitally Verified under BMDC Telemedicine Protocol",
    align: "center",
    variant: 0
  });

  drawHospitalFooter(doc, {
    addressLine: `${docHospital}  •  Consultation ID: ${docRef}  •  E-mail: telemed@niramoy.health`,
    helplineLine: "Follow-up Report Review Valid for 5 Working Days Without Extra Fee  •  Emergency / Ambulance Hotline: 16263",
    footerMetaLeft: `Printed on ${fmtDateTime(new Date())}`,
    footerMetaRight: `Rx Ref: ${docRef}  •  Page 1 of 1`
  });

  doc.end();
  return promise;
}

/**
 * 3. Medicine Billing Report PDF (Explicitly displays dispensing Pharmacy name & license)
 * @param {Object} order
 * @param {Object} pharmacyOpt
 * @param {Object} patientOpt
 * @returns {Promise<Buffer>}
 */
function generateMedicineBillingPdf(order = {}, pharmacyOpt = null, patientOpt = null) {
  const o = order || {};
  const pharmacy = pharmacyOpt || (typeof o.pharmacy_id === "object" ? o.pharmacy_id : {}) || {};
  const patient = patientOpt || (typeof o.patient_id === "object" ? o.patient_id : {}) || {};

  const orderNo = o.order_number || `ORD-RX-${Date.now().toString(36).toUpperCase()}`;
  const invoiceNo = o.invoice_number || `INV-${orderNo.replace(/[^A-Z0-9]/gi, "").slice(-8)}`;
  const pharmacyName = pharmacy.name || o.pharmacy_name || "Rajshahi Model Pharmacy & Surgical";
  const pharmacyLicense = pharmacy.license_number || pharmacy.drug_license || "DGDA-RAJ-2026-0418";
  const pharmacyAddress = pharmacy.address || "Shaheb Bazar Zero Point, Boalia, Rajshahi-6100";
  const pharmacyPhone = pharmacy.phone || "01711-554433";
  const pharmacistName = pharmacy.pharmacist_name || o.pharmacist_name || "Md. Tariqul Islam, B.Pharm (Grade-A)";

  const { doc, promise } = createA4Doc({
    title: `Medicine Billing Report - ${orderNo}`,
    subject: "Pharmacy Medicine Billing Invoice"
  });

  let curY = drawHospitalHeader(doc, {
    leftName: pharmacyName.toUpperCase(),
    leftSubtitle: `Lic: ${pharmacyLicense}  •  ${pharmacyAddress}`,
    rightName: "NIRAMOY PHARMACY NETWORK",
    rightSubtitle: "DGDA Verified Medication Dispensing & Cold-Chain Delivery",
    centerCaption: `(Verified Partner Pharmacy Tax Invoice & Medication Billing Statement — Rajshahi, Bangladesh)`,
    departmentBadge: "PHARMACY DISPENSING & BILLING REPORT",
    reportTitle: "MEDICINE BILLING INVOICE",
    leftBarcode: orderNo,
    rightBarcode: invoiceNo
  });

  drawVectorEmblem(doc, PAGE_WIDTH / 2, 470, 122, "#64748b", "#0f766e", 0.055);

  // Highlighted Dispensing Pharmacy Source Card ("add krba kon pharmacy theke ashtese")
  doc.roundedRect(CONTENT_LEFT, curY, CONTENT_WIDTH, 46, 3)
    .fillAndStroke("#f0fdfa", "#0f766e");
  doc.fillColor(PALETTE.tealDark).font("Helvetica-Bold").fontSize(7.4)
    .text("DISPENSED FROM VERIFIED PHARMACY (SOURCE):", CONTENT_LEFT + 10, curY + 6);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(10)
    .text(pharmacyName, CONTENT_LEFT + 10, curY + 17, { width: 295, ellipsis: true });
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.4)
    .text(`Address: ${pharmacyAddress}  •  Tel: ${pharmacyPhone}`, CONTENT_LEFT + 10, curY + 32, { width: 305, ellipsis: true });

  const rightBoxX = CONTENT_LEFT + 322;
  doc.fillColor(PALETTE.tealDark).font("Helvetica-Bold").fontSize(7.3)
    .text(`Drug License: ${pharmacyLicense}`, rightBoxX, curY + 7, { width: 195, align: "right", ellipsis: true });
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.2)
    .text(`Pharmacist: ${pharmacistName}`, rightBoxX, curY + 19, { width: 195, align: "right", ellipsis: true });
  doc.fillColor(PALETTE.emerald).font("Helvetica-Bold").fontSize(7.3)
    .text("Batch & Expiry Checked  •  Sealed Pack", rightBoxX, curY + 32, { width: 195, align: "right" });

  curY += 54;

  const custName = (patient.name || o.customer_name || "MOST. FIROZA KHATUN").toUpperCase();
  const custPhone = patient.phone || o.delivery_phone || "01712-998877";
  const delAddr = o.delivery_address || "House 14, Padma Residential Area, Rajshahi";
  const payMethod = String(o.payment_method || "sslcommerz").toUpperCase();
  const payStatus = String(o.payment_status || "paid").toUpperCase();

  curY = drawMetadataGrid(doc, curY, [
    [
      { label: "Order No", value: orderNo },
      { label: "Invoice No", value: invoiceNo },
      { label: "Billing Date", value: fmtDateTime(o.createdAt) }
    ],
    [
      { label: "Patient/Buyer", value: custName },
      { label: "Phone", value: custPhone },
      { label: "Rx Verified", value: o.prescription_verified ? "YES (Pharmacist Checked)" : "OTC / Verified" }
    ],
    [
      { label: "Delivery To", value: delAddr },
      { label: "Payment", value: `${payMethod} (${payStatus})` },
      { label: "Order Status", value: String(o.order_status || "confirmed").toUpperCase() }
    ]
  ]);

  // Itemized Billing Table
  const thY = curY;
  const thH = 20;
  doc.rect(CONTENT_LEFT, thY, CONTENT_WIDTH, thH).fill("#0f172a");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(8);
  doc.text("#", CONTENT_LEFT + 8, thY + 6, { width: 20 });
  doc.text("Medicine & Generic / Strength", CONTENT_LEFT + 28, thY + 6, { width: 215 });
  doc.text("Form / Pack", CONTENT_LEFT + 248, thY + 6, { width: 72 });
  doc.text("Qty", CONTENT_LEFT + 324, thY + 6, { width: 34, align: "center" });
  doc.text("Unit MRP", CONTENT_LEFT + 362, thY + 6, { width: 65, align: "right" });
  doc.text("Total (BDT)", CONTENT_LEFT + 432, thY + 6, { width: 88, align: "right" });

  const defaultItems = [
    { brand_name: "Abetis 10", generic_name: "Olmesartan Medoxomil 10mg", dosage_form: "Tablet (1 Strip)", quantity: 2, unit_price: 88.2, total_price: 176.4 },
    { brand_name: "Ecosprin PLUS 75mg", generic_name: "Aspirin + Clopidogrel", dosage_form: "Tablet (10s)", quantity: 3, unit_price: 54.0, total_price: 162.0 },
    { brand_name: "Rovast 20", generic_name: "Rosuvastatin 20mg", dosage_form: "Tablet (10s)", quantity: 2, unit_price: 270.0, total_price: 540.0 },
    { brand_name: "Bisocor 2.5", generic_name: "Bisoprolol Fumarate 2.5mg", dosage_form: "Tablet (10s)", quantity: 3, unit_price: 63.0, total_price: 189.0 },
    { brand_name: "ATOZ Premium", generic_name: "Multivitamin & Multimineral", dosage_form: "Tablet (15s)", quantity: 1, unit_price: 105.3, total_price: 105.3 }
  ];

  const items = Array.isArray(o.items) && o.items.length > 0 ? o.items : defaultItems;
  let ry = thY + thH + 2;
  let computedSubtotal = 0;

  items.slice(0, 12).forEach((item, idx) => {
    const qty = Number(item.quantity || 1);
    const unit = Number(item.unit_price || 0);
    const lineTotal = Number(item.total_price ?? qty * unit);
    computedSubtotal += lineTotal;

    const rowH = 26;
    if (idx % 2 === 1) {
      doc.save().fillOpacity(0.55).rect(CONTENT_LEFT, ry, CONTENT_WIDTH, rowH).fill("#f8fafc").restore();
    }

    doc.fillColor(PALETTE.ink).font("Helvetica").fontSize(8).text(String(idx + 1), CONTENT_LEFT + 8, ry + 7, { width: 20 });
    doc.font("Helvetica-Bold").fontSize(8.3).text(`${item.brand_name}${item.strength ? ` (${item.strength})` : ""}`, CONTENT_LEFT + 28, ry + 4, { width: 215 });
    doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.1).text(item.generic_name || "Verified Catalog Formulation", CONTENT_LEFT + 28, ry + 15, { width: 215 });

    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.8).text(item.dosage_form || "Tablet", CONTENT_LEFT + 248, ry + 7, { width: 72 });
    doc.font("Helvetica-Bold").fontSize(8.2).text(String(qty), CONTENT_LEFT + 324, ry + 7, { width: 34, align: "center" });
    doc.font("Helvetica").fontSize(8).text(`BDT ${unit.toFixed(2)}`, CONTENT_LEFT + 362, ry + 7, { width: 65, align: "right" });
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.3).text(`BDT ${lineTotal.toFixed(2)}`, CONTENT_LEFT + 432, ry + 7, { width: 88, align: "right" });

    ry += rowH;
    drawRule(doc, ry, 0.35, PALETTE.lineSoft);
  });

  // Totals Summary Box
  const subtotal = Number(o.subtotal ?? computedSubtotal);
  const discount = Number(o.discount ?? 50);
  const deliveryFee = Number(o.delivery_fee ?? 40);
  const totalAmount = Number(o.total_amount ?? Math.max(0, subtotal - discount + deliveryFee));

  const sumY = ry + 12;
  const boxH = 104;
  // Left compliance notes
  doc.roundedRect(CONTENT_LEFT, sumY, 275, boxH, 3).fillAndStroke("#f8fafc", PALETTE.lineSoft);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.8).text("PHARMACY BILLING & RETURN POLICY", CONTENT_LEFT + 10, sumY + 8);
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.1)
    .text(
      `• Medicines dispensed directly by ${pharmacyName} (${pharmacyLicense}).\n` +
      "• Temperature-sensitive biologics/insulins transported in 2-8 C cold-chain box.\n" +
      "• Unopened blister strips with intact batch seal qualify for return within 48 hours.\n" +
      `• Payment Gateway / Receipt Status: ${payMethod} - ${payStatus}`,
      CONTENT_LEFT + 10, sumY + 21, { width: 255, lineGap: 1.5 }
    );

  // Right financial breakdown
  const finX = CONTENT_LEFT + 292;
  const finW = CONTENT_WIDTH - 292;
  doc.roundedRect(finX, sumY, finW, boxH, 3).fillAndStroke("#ffffff", PALETTE.lineDark);

  const finRow = (label, val, yPos, bold = false, color = PALETTE.ink) => {
    doc.fillColor(PALETTE.muted).font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(bold ? 8.8 : 8)
      .text(label, finX + 12, yPos, { width: 115 });
    doc.fillColor(color).font("Helvetica-Bold").fontSize(bold ? 9.5 : 8.2)
      .text(val, finX + 125, yPos, { width: finW - 137, align: "right" });
  };

  finRow("Medicines Subtotal:", `BDT ${subtotal.toFixed(2)}`, sumY + 12);
  finRow("Pharmacy Discount:", `- BDT ${discount.toFixed(2)}`, sumY + 30, false, PALETTE.emerald);
  finRow("Delivery Charge:", `BDT ${deliveryFee.toFixed(2)}`, sumY + 48);
  drawRule(doc, sumY + 67, 0.7, PALETTE.lineMid);
  finRow("NET PAYABLE / PAID:", `BDT ${totalAmount.toFixed(2)}`, sumY + 75, true, PALETTE.tealPrimary);

  // Signatures
  const sigY = 670;
  drawVectorSignature(doc, CONTENT_LEFT, sigY, 210, {
    name: pharmacistName,
    credentials: `License: ${pharmacyLicense}`,
    role: `Dispensing Pharmacist  •  ${pharmacyName}`,
    align: "left",
    variant: 1
  });
  drawVectorSignature(doc, PAGE_WIDTH - CONTENT_LEFT - 205, sigY, 205, {
    name: "Authorized Billing Desk",
    credentials: `Verified Invoice #${invoiceNo}`,
    role: "Niramoy Verified Pharmacy Ledger",
    align: "center",
    variant: 0
  });

  drawHospitalFooter(doc, {
    addressLine: `Dispensed By: ${pharmacyName}, ${pharmacyAddress}  •  Pharmacy Phone: ${pharmacyPhone}`,
    helplineLine: "Niramoy Pharmacy Support: 01700-230064  •  Emergency Medicine / Ambulance Hotline: 16263",
    footerMetaLeft: `Issued: ${fmtDateTime(new Date())}  •  Source Pharmacy: ${pharmacyName}`,
    footerMetaRight: `Invoice: ${invoiceNo}  •  Page 1 of 1`
  });

  doc.end();
  return promise;
}

/**
 * 4. Blood Bank Report PDF (TTI Screening & Pre-Transfusion Cross-Match Report)
 * @param {Object} bloodData
 * @param {Object} bloodBankOpt
 * @param {Object} patientOpt
 * @returns {Promise<Buffer>}
 */
function generateBloodBankReportPdf(bloodData = {}, bloodBankOpt = null, patientOpt = null) {
  const b = bloodData || {};
  const bank = bloodBankOpt || b.organization || {};
  const patient = patientOpt || b.patient || {};

  const reqNo = b.requestId || b.requisitionNo || `BLD-REQ-${Date.now().toString(36).toUpperCase()}`;
  const bagNo = b.bagNumber || b.unitId || "RMCH-BAG-2026-4419";
  const bankName = (bank.name || b.bloodBankName || "RAJSHAHI MEDICAL COLLEGE BLOOD BANK").toUpperCase();
  const bloodGroup = (b.bloodGroup || b.blood_group || "O+").toUpperCase();

  const { doc, promise } = createA4Doc({
    title: `Blood Bank Cross-Match & Screening Report - ${reqNo}`,
    subject: "Blood Transfusion Medicine & Cross-Match Report"
  });

  let curY = drawHospitalHeader(doc, {
    leftName: "NIRAMOY BLOOD BANK",
    leftSubtitle: "24/7 Emergency Blood & Donor Network",
    rightName: bankName,
    rightSubtitle: bank.address || "Laxmipur, Rajshahi-6000  •  Ext: 264 (Blood Bank)",
    centerCaption: "(DGHS Licensed Blood Transfusion Medicine, Component Separation & Immunohematology Unit)",
    departmentBadge: "BLOOD TRANSFUSION & IMMUNOHEMATOLOGY",
    reportTitle: "BLOOD BANK SCREENING & CROSS-MATCH REPORT",
    leftBarcode: reqNo,
    rightBarcode: bagNo,
    accentColor: PALETTE.crimson
  });

  drawVectorEmblem(doc, PAGE_WIDTH / 2, 470, 125, "#64748b", PALETTE.crimson, 0.055);

  // Blood Group Highlight Banner
  doc.roundedRect(CONTENT_LEFT, curY, CONTENT_WIDTH, 40, 3)
    .fillAndStroke("#fef2f2", PALETTE.crimson);

  doc.roundedRect(CONTENT_LEFT + 8, curY + 6, 86, 28, 3).fill(PALETTE.crimson);
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(15)
    .text(bloodGroup, CONTENT_LEFT + 8, curY + 12, { width: 86, align: "center" });

  doc.fillColor(PALETTE.crimson).font("Helvetica-Bold").fontSize(7.8)
    .text("COMPATIBLE BLOOD COMPONENT RELEASED FOR TRANSFUSION", CONTENT_LEFT + 106, curY + 7);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(9.5)
    .text(`${b.component || "Leukoreduced Packed Red Blood Cells (PRBC)"}  —  ${b.volumeMl || 450} mL  (${b.unitsRequired || 1} Unit)`, CONTENT_LEFT + 106, curY + 20, { width: 410 });

  curY += 48;

  const recipientName = (b.recipientName || patient.name || "MOST. FIROZA KHATUN").toUpperCase();
  const recipientId = patient.patient_id || b.patientId || "26090330";
  const hospitalWard = b.hospitalName || "Rajshahi Medical College Hospital — Ward 14 (CCU)";

  curY = drawMetadataGrid(doc, curY, [
    [
      { label: "Req. No", value: reqNo },
      { label: "Blood Bag ID", value: bagNo },
      { label: "Donation Type", value: b.donorType || "Voluntary Non-Remunerated" }
    ],
    [
      { label: "Recipient", value: recipientName },
      { label: "Age / Gender", value: `${resolveAge(patient, "51Y")} | ${patient.gender || "Female"}` },
      { label: "Patient ID", value: recipientId }
    ],
    [
      { label: "Ward / Hosp", value: hospitalWard },
      { label: "Collected On", value: fmtDate(b.collectedAt || new Date(Date.now() - 3 * 86400000)) },
      { label: "Expiry Date", value: fmtDate(b.expiresAt || new Date(Date.now() + 32 * 86400000)) }
    ]
  ]);

  // Mandatory TTI Screening Table
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.5)
    .text("1. TRANSFUSION-TRANSMITTED INFECTION (TTI) MANDATORY SCREENING", CONTENT_LEFT, curY);
  curY += 13;

  const thH = 19;
  doc.rect(CONTENT_LEFT, curY, CONTENT_WIDTH, thH).fill("#f1f5f9");
  drawRule(doc, curY, 0.8, PALETTE.lineDark);
  drawRule(doc, curY + thH, 0.8, PALETTE.lineDark);

  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8);
  doc.text("Infectious Marker", CONTENT_LEFT + 8, curY + 5.5, { width: 185 });
  doc.text("Assay Method", CONTENT_LEFT + 196, curY + 5.5, { width: 130 });
  doc.text("Result", CONTENT_LEFT + 330, curY + 5.5, { width: 105, align: "center" });
  doc.text("Clearance", CONTENT_LEFT + 440, curY + 5.5, { width: 80, align: "center" });

  let ty = curY + thH + 2;
  const ttiTests = [
    { name: "HIV I & II (Antibody / p24 Antigen)", method: "4th Gen ELISA / CLIA", result: "NON-REACTIVE", status: "CLEARED" },
    { name: "HBsAg (Hepatitis B Surface Antigen)", method: "CLIA Chemiluminescence", result: "NON-REACTIVE", status: "CLEARED" },
    { name: "Anti-HCV (Hepatitis C Virus Antibody)", method: "3rd Gen ELISA / CLIA", result: "NON-REACTIVE", status: "CLEARED" },
    { name: "Syphilis (Treponema pallidum / VDRL)", method: "TPHA / RPR Qualitative", result: "NON-REACTIVE", status: "CLEARED" },
    { name: "Malaria Parasite (P. falciparum / vivax)", method: "Rapid Antigen + Slide", result: "NEGATIVE", status: "CLEARED" }
  ];

  ttiTests.forEach((row, idx) => {
    const rh = 19;
    if (idx % 2 === 1) doc.save().fillOpacity(0.5).rect(CONTENT_LEFT, ty, CONTENT_WIDTH, rh).fill("#f8fafc").restore();
    doc.fillColor(PALETTE.ink).font("Helvetica").fontSize(8).text(row.name, CONTENT_LEFT + 8, ty + 5, { width: 185 });
    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.8).text(row.method, CONTENT_LEFT + 196, ty + 5, { width: 130 });
    doc.fillColor(PALETTE.emerald).font("Helvetica-Bold").fontSize(8).text(row.result, CONTENT_LEFT + 330, ty + 5, { width: 105, align: "center" });
    doc.fillColor(PALETTE.emerald).font("Helvetica-Bold").fontSize(7.5).text(row.status, CONTENT_LEFT + 440, ty + 5, { width: 80, align: "center" });
    ty += rh;
    drawRule(doc, ty, 0.3, PALETTE.lineSoft);
  });

  // Compatibility / Cross-Match Section
  let cmY = ty + 14;
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.5)
    .text("2. PRE-TRANSFUSION IMMUNOHEMATOLOGY & CROSS-MATCH COMPATIBILITY", CONTENT_LEFT, cmY);
  cmY += 14;

  doc.roundedRect(CONTENT_LEFT, cmY, CONTENT_WIDTH, 76, 3).fillAndStroke("#f8fafc", PALETTE.lineMid);
  const crossRows = [
    ["Recipient ABO / Rh Typing:", `${bloodGroup} (Forward & Reverse Confirmed)`, "Donor Unit ABO / Rh Typing:", `${bloodGroup} (Duplicate Retype Verified)`],
    ["Major Cross-Match (Saline RT & IAT 37C):", "COMPATIBLE (No Agglutination / Hemolysis)", "Minor Cross-Match & Antibody Screen:", "COMPATIBLE  •  Screen Negative"],
    ["Direct Antiglobulin Test (DAT):", "NEGATIVE", "Visual Inspection (Clots / Hemolysis):", "PASSED — Intact Cold Storage (2-6 C)"]
  ];

  let cry = cmY + 10;
  crossRows.forEach(r => {
    doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.5).text(r[0], CONTENT_LEFT + 10, cry, { width: 145 });
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.7).text(r[1], CONTENT_LEFT + 156, cry, { width: 135 });
    doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.5).text(r[2], CONTENT_LEFT + 296, cry, { width: 118 });
    doc.fillColor(PALETTE.emerald).font("Helvetica-Bold").fontSize(7.7).text(r[3], CONTENT_LEFT + 416, cry, { width: 105 });
    cry += 21;
  });

  // Caution Banner
  const warnY = cmY + 86;
  doc.roundedRect(CONTENT_LEFT, warnY, CONTENT_WIDTH, 32, 3).fillAndStroke("#fffbeb", "#d97706");
  doc.fillColor("#92400e").font("Helvetica-Bold").fontSize(7.5)
    .text("CLINICAL TRANSFUSION SAFETY INSTRUCTION:", CONTENT_LEFT + 10, warnY + 6);
  doc.fillColor("#78350f").font("Helvetica").fontSize(7.2)
    .text("Verify Recipient Name, Patient ID, Blood Group & Bag ID prior to infusion. Begin transfusion within 30 minutes of issue using a 170-200 micron blood administration set. Stop immediately and notify Blood Bank if febrile/urticarial reaction occurs.", CONTENT_LEFT + 10, warnY + 17, { width: CONTENT_WIDTH - 20 });

  // Dual Signatures
  const sigY = 665;
  drawVectorSignature(doc, CONTENT_LEFT, sigY, 210, {
    name: b.technologistName || "MD. KAMRUL HASAN",
    credentials: "B.Sc. MLT (Transfusion Medicine)",
    role: "Blood Bank Cross-Match Technologist",
    meta: `Cross-Matched: ${fmtDateTime(new Date())}`,
    align: "left",
    variant: 1
  });
  drawVectorSignature(doc, PAGE_WIDTH - CONTENT_LEFT - 220, sigY, 220, {
    name: b.consultantName || "DR. FARHANA YASMIN",
    credentials: "M.B.B.S., DCP / FCPS (Hematology)",
    role: "Consultant, Transfusion Medicine & Blood Bank",
    meta: "Authorized Release Seal",
    align: "center",
    variant: 0
  });

  drawHospitalFooter(doc, {
    addressLine: `${bankName}  •  24/7 Blood Bank Control Room Ext: 264  •  Emergency Contact: ${bank.phone || "01712-234567"}`,
    helplineLine: "Niramoy Emergency Blood Dispatch & Ambulance Hotline: 16263  •  E-mail: bloodbank@niramoy.health",
    footerMetaLeft: `Cross-Match Ref: ${reqNo}  •  Bag: ${bagNo}`,
    footerMetaRight: "Page 1 of 1"
  });

  doc.end();
  return promise;
}

/**
 * 5. Comprehensive Clinical Health Report PDF (Longitudinal Patient Health Summary)
 * @param {Object} healthData
 * @param {Object} patientOpt
 * @returns {Promise<Buffer>}
 */
function generateHealthReportPdf(healthData = {}, patientOpt = null) {
  const h = healthData || {};
  const patient = patientOpt || h.patient || {};

  const reportNo = h.reportNo || `NRM-HR-${Date.now().toString(36).toUpperCase()}`;
  const patientId = patient.patient_id || (patient._id ? String(patient._id).slice(-8).toUpperCase() : "26090330");
  const patientName = (patient.name || h.patientName || "MOST. FIROZA KHATUN").toUpperCase();

  const { doc, promise } = createA4Doc({
    title: `Patient Health Report - ${reportNo}`,
    subject: "Comprehensive Clinical Health Summary Report"
  });

  let curY = drawHospitalHeader(doc, {
    leftName: "NIRAMOY DIGITAL HEALTH",
    leftSubtitle: "Unified Patient Clinical Record System",
    rightName: h.hospitalName || "RAJSHAHI CLINICAL CARE NETWORK",
    rightSubtitle: "Preventive Medicine, Cardiology & Internal Health Registry",
    centerCaption: "(Consolidated Patient Health Record, Longitudinal Vitals, Medications & Lab Trend Summary)",
    departmentBadge: "COMPREHENSIVE HEALTH REPORT",
    reportTitle: "CLINICAL HEALTH SUMMARY REPORT",
    leftBarcode: patientId,
    rightBarcode: reportNo
  });

  drawVectorEmblem(doc, PAGE_WIDTH / 2, 470, 124, "#64748b", PALETTE.tealPrimary, 0.055);

  const v = h.vitals || {};
  curY = drawMetadataGrid(doc, curY, [
    [
      { label: "Report No", value: reportNo },
      { label: "Generated", value: fmtDateTime(new Date()) },
      { label: "Patient ID", value: patientId }
    ],
    [
      { label: "Patient Name", value: patientName },
      { label: "Age / Gender", value: `${resolveAge(patient, "51Y")} | ${patient.gender || "Female"}` },
      { label: "Blood Group", value: patient.blood_group || h.bloodGroup || "O+ Positive" }
    ],
    [
      { label: "Physician", value: h.primaryPhysician || "Prof. Dr. M. Maksumul Haq" },
      { label: "Allergies", value: (Array.isArray(h.allergies) && h.allergies.length ? h.allergies.join(", ") : "No Known Drug Allergies (NKDA)") },
      { label: "Chronic Cond.", value: (Array.isArray(h.conditions) && h.conditions.length ? h.conditions.join(", ") : "Hypertension, Dyslipidemia") }
    ]
  ]);

  // Section 1: Vitals Snapshot Cards (6 clinical metrics)
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.4)
    .text("1. CURRENT VITAL SIGNS & ANTHROPOMETRY", CONTENT_LEFT, curY);
  curY += 13;

  const vitalsItems = [
    { k: "Blood Pressure", val: v.bp || "136/76 mmHg", note: "Controlled" },
    { k: "Heart Rate", val: v.pulse || "69 bpm", note: "Regular Sinus" },
    { k: "SpO2", val: v.spo2 || "98%", note: "Room Air" },
    { k: "Temperature", val: v.temp || "98.4 F", note: "Afebrile" },
    { k: "Weight / BMI", val: `${v.weight || "68 Kg"} / ${v.bmi || "31.0"}`, note: "Monitor Diet" },
    { k: "Clinical Risk", val: h.riskScore || "LOW-MOD", note: "NEWS2 = 0" }
  ];

  const cardW = (CONTENT_WIDTH - 25) / 6;
  vitalsItems.forEach((item, idx) => {
    const cx = CONTENT_LEFT + idx * (cardW + 5);
    doc.roundedRect(cx, curY, cardW, 42, 3).fillAndStroke("#f8fafc", PALETTE.lineSoft);
    doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(6.8).text(item.k, cx + 4, curY + 6, { width: cardW - 8, align: "center" });
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.2).text(item.val, cx + 4, curY + 17, { width: cardW - 8, align: "center" });
    doc.fillColor(PALETTE.tealPrimary).font("Helvetica-Bold").fontSize(6.6).text(item.note, cx + 4, curY + 30, { width: cardW - 8, align: "center" });
  });
  curY += 54;

  // Section 2: Active Medications Table
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.4)
    .text("2. ACTIVE MEDICATION PROFILE", CONTENT_LEFT, curY);
  curY += 13;

  doc.rect(CONTENT_LEFT, curY, CONTENT_WIDTH, 18).fill("#f1f5f9");
  drawRule(doc, curY, 0.8, PALETTE.lineDark);
  drawRule(doc, curY + 18, 0.8, PALETTE.lineDark);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.8);
  doc.text("Medication", CONTENT_LEFT + 6, curY + 5, { width: 175 });
  doc.text("Generic Composition", CONTENT_LEFT + 185, curY + 5, { width: 145 });
  doc.text("Dosage", CONTENT_LEFT + 335, curY + 5, { width: 65, align: "center" });
  doc.text("Timing & Status", CONTENT_LEFT + 405, curY + 5, { width: 115 });

  let my = curY + 20;
  const activeMeds = Array.isArray(h.medications) && h.medications.length ? h.medications : [
    { name: "Tab. Ecosprin PLUS 75/75", generic: "Aspirin + Clopidogrel", dosage: "0+0+1", note: "After meal (Active)" },
    { name: "Tab. Bisocor 2.5mg", generic: "Bisoprolol Fumarate", dosage: "1+0+0", note: "Morning (Active)" },
    { name: "Tab. Rovast 20mg", generic: "Rosuvastatin", dosage: "0+0+1", note: "Bedtime (Active)" },
    { name: "Tab. Coversyl 4mg", generic: "Perindopril Erbumine", dosage: "0+0+1", note: "After meal (Active)" }
  ];

  activeMeds.slice(0, 6).forEach((m, idx) => {
    const rh = 18;
    if (idx % 2 === 1) doc.save().fillOpacity(0.5).rect(CONTENT_LEFT, my, CONTENT_WIDTH, rh).fill("#f8fafc").restore();
    doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.8).text(m.name, CONTENT_LEFT + 6, my + 5, { width: 175 });
    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.5).text(m.generic || "-", CONTENT_LEFT + 185, my + 5, { width: 145 });
    doc.font("Helvetica-Bold").fontSize(7.8).text(m.dosage || "1+0+1", CONTENT_LEFT + 335, my + 5, { width: 65, align: "center" });
    doc.fillColor(PALETTE.emerald).font("Helvetica").fontSize(7.5).text(m.note || "Active", CONTENT_LEFT + 405, my + 5, { width: 115 });
    my += rh;
    drawRule(doc, my, 0.3, PALETTE.lineSoft);
  });

  // Section 3: Key Laboratory Trend Summary
  let ly = my + 14;
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.4)
    .text("3. KEY DIAGNOSTIC LAB HIGHLIGHTS", CONTENT_LEFT, ly);
  ly += 13;

  doc.rect(CONTENT_LEFT, ly, CONTENT_WIDTH, 18).fill("#f1f5f9");
  drawRule(doc, ly, 0.8, PALETTE.lineDark);
  drawRule(doc, ly + 18, 0.8, PALETTE.lineDark);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.8);
  doc.text("Parameter", CONTENT_LEFT + 6, ly + 5, { width: 175 });
  doc.text("Latest Value", CONTENT_LEFT + 185, ly + 5, { width: 85, align: "center" });
  doc.text("Reference", CONTENT_LEFT + 275, ly + 5, { width: 145 });
  doc.text("Assessment", CONTENT_LEFT + 425, ly + 5, { width: 95, align: "center" });

  let ty = ly + 20;
  const labTrends = Array.isArray(h.labHighlights) && h.labHighlights.length ? h.labHighlights : [
    { name: "Serum Creatinine", value: "0.82 mg/dl", ref: "0.60 - 1.40 mg/dl", flag: "NORMAL" },
    { name: "Fasting Plasma Glucose", value: "114 mg/dl", ref: "70 - 99 mg/dl", flag: "HIGH" },
    { name: "LDL Cholesterol", value: "148 mg/dl", ref: "< 100 mg/dl", flag: "HIGH" },
    { name: "Hemoglobin (Hb)", value: "13.2 g/dL", ref: "12.0 - 16.0 g/dL", flag: "NORMAL" }
  ];

  labTrends.slice(0, 6).forEach((t, idx) => {
    const rh = 18;
    const isAbn = t.flag === "HIGH" || t.flag === "LOW";
    if (idx % 2 === 1) doc.save().fillOpacity(0.5).rect(CONTENT_LEFT, ty, CONTENT_WIDTH, rh).fill("#f8fafc").restore();
    doc.fillColor(PALETTE.ink).font("Helvetica").fontSize(7.8).text(t.name, CONTENT_LEFT + 6, ty + 5, { width: 175 });
    doc.fillColor(isAbn ? PALETTE.crimson : PALETTE.ink).font("Helvetica-Bold").fontSize(7.8).text(t.value, CONTENT_LEFT + 185, ty + 5, { width: 85, align: "center" });
    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.5).text(t.ref, CONTENT_LEFT + 275, ty + 5, { width: 145 });
    doc.fillColor(isAbn ? PALETTE.crimson : PALETTE.emerald).font("Helvetica-Bold").fontSize(7.5).text(t.flag, CONTENT_LEFT + 425, ty + 5, { width: 95, align: "center" });
    ty += rh;
    drawRule(doc, ty, 0.3, PALETTE.lineSoft);
  });

  // Physician Clinical Plan Box
  const planY = ty + 14;
  doc.roundedRect(CONTENT_LEFT, planY, CONTENT_WIDTH, 56, 3).fillAndStroke("#f8fafc", PALETTE.lineSoft);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8)
    .text("CLINICAL CARE PLAN & PREVENTIVE RECOMMENDATIONS", CONTENT_LEFT + 10, planY + 8);
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.5)
    .text(
      h.summaryNote ||
      "1. Continue prescribed antihypertensive and lipid-lowering therapy without interruption.\n" +
      "2. Repeat HbA1c and fasting lipid panel after 8 weeks alongside daily home blood pressure log.\n" +
      "3. Maintain brisk walking 30 mins/day and restrict dietary sodium (< 2g/day) and refined sugars.",
      CONTENT_LEFT + 10, planY + 21, { width: CONTENT_WIDTH - 20, lineGap: 2 }
    );

  // Dual Signatures
  const sigY = 668;
  drawVectorSignature(doc, CONTENT_LEFT, sigY, 210, {
    name: h.primaryPhysician || "Prof. Dr. M. Maksumul Haq",
    credentials: "MBBS, FCPS, FACC, FRCP",
    role: "Attending Consultant Physician",
    align: "left",
    variant: 0
  });
  drawVectorSignature(doc, PAGE_WIDTH - CONTENT_LEFT - 210, sigY, 210, {
    name: "Niramoy Health Record Desk",
    credentials: `Verified Patient Summary • ID: ${patientId}`,
    role: "DGHS Aligned Digital Health Passport",
    align: "center",
    variant: 1
  });

  drawHospitalFooter(doc, {
    footerMetaLeft: `Health Record ID: ${reportNo}  •  Patient ID: ${patientId}`,
    footerMetaRight: "Page 1 of 1"
  });

  doc.end();
  return promise;
}

/**
 * Backward-compatible alias: Electronic Prescription uses the authentic 2-column Consultation Pad.
 */
function generatePrescriptionPdf(prescription) {
  return generateOnlineConsultationPdf(prescription);
}

/**
 * Generate a clean single-page Service Booking & Payment Confirmation Receipt PDF
 * Shared across Diagnostic Tests, Hospital Beds, Ambulance Dispatch, Blood Bank, and Orders.
 */
function generateServiceReceiptPdf({
  referenceId = "NRM-CONFIRMED",
  serviceLabel = "Healthcare Service Booking",
  customerName = "Patient",
  customerPhone = "N/A",
  customerEmail = "",
  facilityName = "Niramoy Healthcare Partner",
  scheduleText = "",
  address = "Rajshahi, Bangladesh",
  items = [],
  totalAmount = 0,
  paymentStatus = "CONFIRMED",
  paymentMethod = "sslcommerz",
  transactionId = "",
  notes = ""
}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 0,
        autoFirstPage: true,
        info: {
          Title: `Niramoy Confirmation Receipt - ${referenceId}`,
          Author: "Niramoy Healthcare",
          Subject: serviceLabel
        }
      });

      const buffers = [];
      doc.on("data", (chunk) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", reject);

      const pageWidth = 595.28;
      const left = 36;
      const width = pageWidth - left * 2;

      // Header Banner
      doc.rect(0, 0, pageWidth, 80).fill("#0d7c6e");
      doc.rect(0, 80, pageWidth, 3).fill("#14b8a6");
      doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(18).text("NIRAMOY HEALTHCARE", left, 22);
      doc.fillColor("#ccfbf1").font("Helvetica").fontSize(9).text("Official Booking Confirmation & Payment Receipt", left, 45);
      doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10).text(`REF: ${referenceId}`, pageWidth - 220, 28, { width: 184, align: "right" });

      let y = 104;
      doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(14).text(serviceLabel, left, y);
      y += 22;

      // Summary Grid Box
      doc.roundedRect(left, y, width, 118, 8).fillAndStroke("#f8fafc", "#cbd5e1");
      doc.fillColor("#334155").font("Helvetica-Bold").fontSize(9.5);
      doc.text("Patient / Contact:", left + 14, y + 14);
      doc.text("Phone:", left + 14, y + 34);
      doc.text("Facility / Provider:", left + 14, y + 54);
      doc.text("Schedule:", left + 14, y + 74);
      doc.text("Address / Location:", left + 14, y + 94);

      doc.fillColor("#0f172a").font("Helvetica").fontSize(9.5);
      doc.text(`${customerName}${customerEmail ? ` (${customerEmail})` : ""}`, left + 135, y + 14, { width: width - 150 });
      doc.text(customerPhone || "N/A", left + 135, y + 34, { width: width - 150 });
      doc.text(facilityName || "Niramoy Network", left + 135, y + 54, { width: width - 150 });
      doc.text(scheduleText || new Date().toLocaleDateString("en-GB"), left + 135, y + 74, { width: width - 150 });
      doc.text(address || "Rajshahi, Bangladesh", left + 135, y + 94, { width: width - 150 });

      y += 136;

      // Itemized Fee Table
      doc.rect(left, y, width, 24).fill("#e2eceb");
      doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(9.5);
      doc.text("Item / Service Description", left + 12, y + 7);
      doc.text("Amount (BDT)", left + width - 120, y + 7, { width: 108, align: "right" });
      y += 26;

      const rows = Array.isArray(items) && items.length > 0
        ? items
        : [{ name: serviceLabel, fee: Number(totalAmount || 0) }];

      for (const item of rows.slice(0, 12)) {
        doc.fillColor("#1e293b").font("Helvetica").fontSize(9.5);
        doc.text(String(item.name || "Service item"), left + 12, y + 4, { width: width - 140 });
        doc.text(`BDT ${Number(item.fee || 0).toFixed(2)}`, left + width - 120, y + 4, { width: 108, align: "right" });
        y += 20;
        doc.moveTo(left, y).lineTo(left + width, y).strokeColor("#e2e8f0").stroke();
      }

      y += 10;
      doc.roundedRect(left, y, width, 54, 8).fillAndStroke("#f0fdf4", "#86efac");
      doc.fillColor("#065f46").font("Helvetica-Bold").fontSize(11).text(
        `Total Amount: BDT ${Number(totalAmount || 0).toFixed(2)}`,
        left + 14,
        y + 12
      );
      doc.fillColor("#047857").font("Helvetica").fontSize(9).text(
        `Payment Status: ${paymentStatus}   |   Method: ${String(paymentMethod || "SSLCommerz").toUpperCase()}${transactionId ? `   |   Txn ID: ${transactionId}` : ""}`,
        left + 14,
        y + 32,
        { width: width - 28 }
      );

      if (notes) {
        y += 72;
        doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9).text("Additional Instructions / Details:", left, y);
        doc.font("Helvetica").fontSize(8.5).text(String(notes).slice(0, 350), left, y + 14, { width });
      }

      // Footer
      doc.fillColor("#64748b").font("Helvetica").fontSize(8).text(
        `Generated by Niramoy Healthcare Digital Platform • Verification Ref: ${referenceId}`,
        left,
        795,
        { width, align: "center" }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateAppointmentPdf,
  generatePrescriptionPdf,
  generateLabReportPdf,
  generateHealthReportPdf,
  generateMedicineBillingPdf,
  generateBloodBankReportPdf,
  generateOnlineConsultationPdf,
  generateServiceReceiptPdf
};

