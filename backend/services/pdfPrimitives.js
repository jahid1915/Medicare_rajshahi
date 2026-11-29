const PDFDocument = require("pdfkit");

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const CONTENT_LEFT = 34;
const CONTENT_WIDTH = PAGE_WIDTH - CONTENT_LEFT * 2; // 527.28

const PALETTE = {
  ink: "#0f172a",
  charcoal: "#1e293b",
  muted: "#475569",
  subtle: "#64748b",
  lineDark: "#334155",
  lineMid: "#94a3b8",
  lineSoft: "#cbd5e1",
  rowAlt: "#f8fafc",
  tintTeal: "#f0fdfa",
  tealPrimary: "#0f766e",
  tealDark: "#064e3b",
  crimson: "#991b1b",
  crimsonBg: "#fef2f2",
  emerald: "#047857",
  emeraldBg: "#ecfdf5",
  white: "#ffffff"
};

/**
 * Create a strict single-page A4 PDFDocument with buffer collection.
 */
function createA4Doc({ title, author = "Niramoy Healthcare Network", subject = "Clinical Document" }) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    autoFirstPage: true,
    info: { Title: title, Author: author, Subject: subject }
  });

  const buffers = [];
  const promise = new Promise((resolve, reject) => {
    doc.on("data", chunk => buffers.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(buffers)));
    doc.on("error", reject);
  });

  return { doc, promise };
}

/**
 * Symmetric medical heart-shield vector emblem inspired by cardiac & clinical hospital crests.
 */
function drawVectorEmblem(doc, cx, cy, r = 18, color = "#475569", accent = "#0f766e", opacity = 1) {
  doc.save();
  doc.fillOpacity(opacity).strokeOpacity(opacity);

  // Outer symmetric wing/heart arcs
  doc.fillColor(color);
  doc.moveTo(cx, cy + r * 0.92)
    .bezierCurveTo(cx - r * 1.15, cy + r * 0.25, cx - r * 1.1, cy - r * 0.88, cx - r * 0.14, cy - r * 0.45)
    .lineTo(cx - r * 0.14, cy + r * 0.8)
    .closePath()
    .fill();

  doc.moveTo(cx, cy + r * 0.92)
    .bezierCurveTo(cx + r * 1.15, cy + r * 0.25, cx + r * 1.1, cy - r * 0.88, cx + r * 0.14, cy - r * 0.45)
    .lineTo(cx + r * 0.14, cy + r * 0.8)
    .closePath()
    .fill();

  // Central clinical pillar + head circle
  doc.fillColor(accent);
  doc.circle(cx, cy - r * 0.62, r * 0.18).fill();
  doc.roundedRect(cx - r * 0.08, cy - r * 0.38, r * 0.16, r * 0.96, r * 0.06).fill();

  doc.restore();
}

/**
 * Draw deterministic Code-128 style crisp vector barcode with caption below.
 */
function drawBarcode(doc, code, x, y, width = 104, height = 20, showText = false) {
  const safeCode = String(code || "0000000000").toUpperCase();
  doc.save();

  // Start guard
  let cursor = x;
  const maxX = x + width;
  const barUnit = 1.15;

  // Deterministic pseudo-Code128 pattern from character codes
  const drawGuard = () => {
    [2, 1, 1, 1, 2].forEach((w, idx) => {
      const bw = w * barUnit;
      if (idx % 2 === 0 && cursor + bw <= maxX) {
        doc.rect(cursor, y, bw, height).fill("#0f172a");
      }
      cursor += bw;
    });
  };

  drawGuard();
  for (let i = 0; i < safeCode.length && cursor < maxX - 8; i++) {
    const ch = safeCode.charCodeAt(i);
    const widths = [
      ((ch >> 0) & 1) + 1,
      ((ch >> 1) & 1) + 1,
      ((ch >> 2) & 1) + 1,
      ((ch >> 3) & 1) + 1,
      ((ch >> 4) & 1) + 1,
      ((ch >> 5) & 1) + 1
    ];
    for (let j = 0; j < widths.length; j++) {
      const bw = widths[j] * barUnit;
      if (cursor + bw > maxX - 7) break;
      if (j % 2 === 0) {
        doc.rect(cursor, y, bw, height).fill("#0f172a");
      }
      cursor += bw;
    }
  }
  drawGuard();

  if (showText) {
    doc.fillColor("#0f172a")
      .font("Helvetica")
      .fontSize(6.5)
      .text(safeCode, x, y + height + 1.5, { width, align: "center" });
  }
  doc.restore();
}

/**
 * Faint clinical graph paper grid background (matches reference prescription sheet).
 */
function drawClinicalGrid(doc, x, y, width, height, step = 16) {
  doc.save();
  doc.strokeColor("#cbd5e1").strokeOpacity(0.28).lineWidth(0.35);
  for (let gx = x; gx <= x + width; gx += step) {
    doc.moveTo(gx, y).lineTo(gx, y + height).stroke();
  }
  for (let gy = y; gy <= y + height; gy += step) {
    doc.moveTo(x, gy).lineTo(x + width, gy).stroke();
  }
  doc.restore();
}

/**
 * Clean vector ink signature stroke + printed signatory details.
 */
function drawVectorSignature(doc, x, y, width, { name, credentials, role, meta, align = "center", variant = 0 }) {
  doc.save();
  const sigCx = align === "center" ? x + width / 2 : x + 48;
  const sigCy = y + 16;

  doc.strokeColor("#1e293b").lineWidth(1.15);
  if (variant % 2 === 0) {
    // Sweeping clinician signature similar to reference sheet
    doc.moveTo(sigCx - 34, sigCy + 6)
      .bezierCurveTo(sigCx - 22, sigCy - 12, sigCx - 12, sigCy + 10, sigCx - 4, sigCy - 4)
      .bezierCurveTo(sigCx + 4, sigCy - 14, sigCx + 12, sigCy + 8, sigCx + 36, sigCy - 18)
      .moveTo(sigCx - 24, sigCy + 5)
      .bezierCurveTo(sigCx - 4, sigCy + 2, sigCx + 14, sigCy + 3, sigCx + 28, sigCy + 1)
      .stroke();
  } else {
    // Looping pathologist signature
    doc.moveTo(sigCx - 30, sigCy + 4)
      .bezierCurveTo(sigCx - 18, sigCy - 10, sigCx - 6, sigCy + 9, sigCx + 4, sigCy - 6)
      .bezierCurveTo(sigCx + 14, sigCy - 10, sigCx + 20, sigCy + 7, sigCx + 32, sigCy - 3)
      .moveTo(sigCx - 26, sigCy + 7)
      .lineTo(sigCx + 28, sigCy + 5)
      .stroke();
  }

  doc.strokeColor(PALETTE.lineDark).lineWidth(0.75)
    .moveTo(x + 6, y + 30)
    .lineTo(x + width - 6, y + 30)
    .stroke();

  let curY = y + 34;
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.2)
    .text(name || "Authorized Signatory", x, curY, { width, align });
  curY = doc.y + 1;

  if (credentials) {
    doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7.1)
      .text(credentials, x, curY, { width, align });
    curY = doc.y + 1;
  }
  if (role) {
    doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7)
      .text(role, x, curY, { width, align });
    curY = doc.y + 1;
  }
  if (meta) {
    doc.fillColor(PALETTE.subtle).font("Helvetica").fontSize(6.6)
      .text(meta, x, curY, { width, align });
  }
  doc.restore();
}

/**
 * Twin institutional hospital/network header matching clinical diagnostic printouts.
 */
function drawHospitalHeader(doc, {
  leftName = "NIRAMOY DIGITAL HEALTHCARE",
  leftSubtitle = "Rajshahi Clinical & Diagnostic Network",
  rightName = "REGIONAL MEDICAL PORTAL",
  rightSubtitle = "ISO 15189 & DGHS Compliant Units",
  centerCaption = "Integrated Smart Healthcare & Hospital Services — Rajshahi, Bangladesh",
  departmentBadge = "DIAGNOSTIC LABORATORY SERVICES",
  reportTitle = "CLINICAL REPORT",
  leftBarcode = "NRM-064139",
  rightBarcode = "NRM-126096",
  accentColor = PALETTE.tealPrimary
}) {
  const topY = 22;
  const colW = 212;

  // Left Institutional Block
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(11.4)
    .text(leftName, CONTENT_LEFT, topY, { width: colW, align: "left" });
  doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.5)
    .text(leftSubtitle, CONTENT_LEFT, doc.y + 1.5, { width: colW, align: "left" });
  const leftEndY = doc.y;

  // Center Emblem
  const emblemX = PAGE_WIDTH / 2;
  drawVectorEmblem(doc, emblemX, topY + 15, 15, "#334155", accentColor, 1);

  // Right Institutional Block
  const rightX = PAGE_WIDTH - CONTENT_LEFT - colW;
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(11.0)
    .text(rightName, rightX, topY, { width: colW, align: "right" });
  doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.5)
    .text(rightSubtitle, rightX, doc.y + 1.5, { width: colW, align: "right" });
  const rightEndY = doc.y;

  // Centered network subtitle placed safely below both left/right blocks
  const capY = Math.max(leftEndY, rightEndY, topY + 34) + 5;
  doc.fillColor(PALETTE.muted).font("Helvetica-Oblique").fontSize(7.3)
    .text(centerCaption, CONTENT_LEFT, capY, { width: CONTENT_WIDTH, align: "center" });

  // Boxed Department Pill
  const pillW = 236;
  const pillH = 16;
  const pillX = (PAGE_WIDTH - pillW) / 2;
  const pillY = doc.y + 5;
  doc.roundedRect(pillX, pillY, pillW, pillH, 2)
    .fillAndStroke("#ffffff", PALETTE.lineDark);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(8.1)
    .text(departmentBadge, pillX, pillY + 4, { width: pillW, align: "center" });

  // Barcodes flanking report title
  const titleRowY = pillY + pillH + 7;
  drawBarcode(doc, leftBarcode, CONTENT_LEFT, titleRowY, 102, 16, false);
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(11.2)
    .text(reportTitle, CONTENT_LEFT + 108, titleRowY + 2, { width: CONTENT_WIDTH - 216, align: "center" });
  drawBarcode(doc, rightBarcode, PAGE_WIDTH - CONTENT_LEFT - 102, titleRowY, 102, 16, false);

  const bottomY = Math.max(titleRowY + 21, doc.y + 4);
  doc.strokeColor(PALETTE.lineDark).lineWidth(0.9)
    .moveTo(CONTENT_LEFT, bottomY)
    .lineTo(CONTENT_LEFT + CONTENT_WIDTH, bottomY)
    .stroke();

  return bottomY + 6;
}

/**
 * Draw key-value row metadata strips inside cleanly ruled clinical bands with dynamic row height.
 */
function drawMetadataGrid(doc, startY, rows, borderColor = PALETTE.lineDark) {
  let y = startY;
  const colCount = 3;
  const colW = CONTENT_WIDTH / colCount;

  rows.forEach((rowItems, idx) => {
    let maxCellH = 11;
    doc.font("Helvetica-Bold").fontSize(7.6);
    rowItems.forEach((cell) => {
      if (!cell) return;
      const h = doc.heightOfString(cell.value || "N/A", { width: colW - 65 });
      if (h > maxCellH) maxCellH = h;
    });
    const rowH = maxCellH + 6;

    rowItems.forEach((cell, cIdx) => {
      if (!cell) return;
      const cx = CONTENT_LEFT + cIdx * colW + 4;
      doc.fillColor(PALETTE.muted).font("Helvetica").fontSize(7.4)
        .text(`${cell.label}:`, cx, y + 3, { width: 60 });
      doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.6)
        .text(cell.value || "N/A", cx + 58, y + 3, { width: colW - 65 });
    });
    y += rowH;
    if (idx === 1 || idx === rows.length - 1) {
      doc.strokeColor(borderColor).lineWidth(idx === rows.length - 1 ? 0.9 : 0.5)
        .moveTo(CONTENT_LEFT, y)
        .lineTo(CONTENT_LEFT + CONTENT_WIDTH, y)
        .stroke();
      y += idx === 1 ? 3 : 0;
    }
  });
  return y + 8;
}

/**
 * Standard clinical footer strip matching reference sheets.
 */
function drawHospitalFooter(doc, {
  addressLine = "Medical Mor, Laxmipur, Rajshahi-6000  •  Tel: +880-1711-223344  •  Lab Ext: 216  •  Blood Bank Ext: 264",
  helplineLine = "Appointment Hotline: 01700-230064 (8 AM – 8 PM)  •  Emergency / Ambulance Hotline: 16263  •  E-mail: care@niramoy.health",
  tagline = "EXCELLENCE IN DIGITAL HEALTH CARE",
  footerMetaLeft = "",
  footerMetaRight = "Page 1 of 1"
}) {
  const lineY = 784;
  if (footerMetaLeft || footerMetaRight) {
    doc.fillColor(PALETTE.subtle).font("Helvetica").fontSize(6.6)
      .text(footerMetaLeft, CONTENT_LEFT, lineY - 11, { width: 320 });
    doc.fillColor(PALETTE.subtle).font("Helvetica").fontSize(6.6)
      .text(footerMetaRight, CONTENT_LEFT + 320, lineY - 11, { width: CONTENT_WIDTH - 320, align: "right" });
  }

  doc.strokeColor(PALETTE.lineDark).lineWidth(0.9)
    .moveTo(CONTENT_LEFT, lineY)
    .lineTo(CONTENT_LEFT + CONTENT_WIDTH, lineY)
    .stroke();
  doc.strokeColor(PALETTE.lineMid).lineWidth(0.35)
    .moveTo(CONTENT_LEFT, lineY + 2)
    .lineTo(CONTENT_LEFT + CONTENT_WIDTH, lineY + 2)
    .stroke();

  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7)
    .text(addressLine, CONTENT_LEFT, lineY + 6, { width: CONTENT_WIDTH, align: "center" });
  doc.fillColor(PALETTE.charcoal).font("Helvetica").fontSize(7)
    .text(helplineLine, CONTENT_LEFT, lineY + 16, { width: CONTENT_WIDTH, align: "center" });
  doc.fillColor(PALETTE.ink).font("Helvetica-Bold").fontSize(7.6)
    .text(tagline, CONTENT_LEFT, lineY + 28, { width: CONTENT_WIDTH, align: "center", characterSpacing: 1.1 });
}

/**
 * Draw crisp horizontal rule.
 */
function drawRule(doc, y, width = 0.7, color = PALETTE.lineDark) {
  doc.strokeColor(color).lineWidth(width)
    .moveTo(CONTENT_LEFT, y)
    .lineTo(CONTENT_LEFT + CONTENT_WIDTH, y)
    .stroke();
}

module.exports = {
  PAGE_WIDTH,
  PAGE_HEIGHT,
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
};
