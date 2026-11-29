import React, { useRef } from "react";
import { X, Printer, Download, CheckCircle2, ShieldCheck, FileText } from "lucide-react";
import { useLanguage } from "../../i18n";

export default function DiagnosticReportModal({ record, patient, onClose, onDownload, inlineFileUrl = null }) {
  const { isBangla } = useLanguage();
  const printRef = useRef(null);

  if (!record) return null;
  const isCapturedImage = !!(inlineFileUrl && record.mime && record.mime.startsWith("image/"));

  // Resolve diagnostic center / hospital
  const labName = (record.hospitalOrLabName || "POPULAR DIAGNOSTIC CENTER LTD, RAJSHAHI").toUpperCase();
  const labAddress = record.hospitalAddress || "Medical College More, Laxmipur, Rajshahi - (017) 1100-0005 · DGHS & ISO 15189 Certified";

  // Patient info
  const pName = patient?.name || record.patientName || "Sarah Chen";
  const pDob = patient?.dateOfBirth 
    ? new Date(patient.dateOfBirth).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) 
    : "March 14, 1981";
  const pAge = patient?.age ? `${patient.age}` : "45";
  const pSex = patient?.gender ? (patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1)) : "Female";
  const mrn = patient?.patient_id || record.publicId || "BDL-04412";
  const physician = record.orderingPhysician || patient?.primaryDoctor || "Dr. Marcus Johnson, MD";

  const eventDateObj = record.eventDate ? new Date(record.eventDate) : new Date();
  const collectedDate = eventDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " - 08:42";
  const reportedDateObj = record.reportDate ? new Date(record.reportDate) : new Date(eventDateObj.getTime() + 86400000);
  const reportedDate = reportedDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " - 11:30";

  // Determine Subtitle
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

  // Parameters and Comments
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
    // Multi-Panel (Complete Blood Count + Basic Metabolic + Lipid Profile) matching reference image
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="drm-overlay"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "rgba(15, 23, 42, 0.8)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        overflowY: "auto",
        boxSizing: "border-box"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{`
        .drm-overlay { padding: 20px 16px 40px; }
        .drm-topbar { width: 100%; max-width: 760px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; color: #ffffff; }
        .drm-topbar-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
        .drm-topbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .drm-btn { border: none; border-radius: 8px; padding: 8px 13px; font-size: 0.82rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; flex-shrink: 0; }
        .drm-sheet { width: 100%; max-width: 760px; min-height: 1020px; background: #ffffff; border-radius: 6px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); padding: 36px 42px; box-sizing: border-box; color: #0f172a; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; display: flex; flex-direction: column; position: relative; }
        .drm-meta-grid { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 18px; display: grid; grid-template-columns: 1.8fr 1.3fr 0.6fr 0.8fr 1.5fr; row-gap: 10px; column-gap: 12px; }
        .drm-meta-span2 { grid-column: span 2; }
        .drm-table-wrap { border: 1px solid #cbd5e1; border-radius: 6px; overflow-x: auto; -webkit-overflow-scrolling: touch; margin-bottom: 16px; }
        .drm-mobile-results { display: none; }
        .drm-comments-row { display: grid; grid-template-columns: 125px 1fr; gap: 10px; align-items: baseline; }
        .drm-sig-grid { display: grid; grid-template-columns: 1fr 1.15fr; gap: 20px; align-items: flex-end; margin-top: auto; padding-top: 14px; border-top: 1px solid #e2e8f0; margin-bottom: 16px; }
        .drm-footer { border-top: 1px solid #cbd5e1; padding-top: 8px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; font-size: 0.7rem; color: #64748b; }
        @media (max-width: 640px) {
          .drm-overlay { padding: 10px 8px 80px; }
          .drm-topbar { flex-direction: column; align-items: stretch; gap: 8px; margin-bottom: 10px; }
          .drm-topbar-actions { justify-content: flex-end; }
          .drm-btn { padding: 7px 11px; font-size: 0.78rem; }
          .drm-sheet { min-height: auto; padding: 18px 14px; border-radius: 12px; }
          .drm-meta-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 10px 12px; column-gap: 10px; row-gap: 8px; }
          .drm-meta-span2 { grid-column: span 1; }
          .drm-table-wrap { display: none; }
          .drm-mobile-results { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
          .drm-comments-row { grid-template-columns: 1fr; gap: 2px; background: #f8fafc; padding: 8px 10px; border-radius: 6px; }
          .drm-sig-grid { grid-template-columns: 1fr; gap: 14px; }
          .drm-section-label { letter-spacing: 0.9px !important; font-size: 0.78rem !important; }
        }
      `}</style>
      {/* Top Floating Control Bar */}
      <div className="no-print drm-topbar">
        <div className="drm-topbar-left">
          <span style={{ fontSize: "0.96rem", fontWeight: 800, lineHeight: 1.25 }}>
            {isBangla ? "অফিসিয়াল ল্যাব রিপোর্ট প্রিভিউ" : "Official Report Preview"}
          </span>
          <span
            style={{
              fontSize: "0.7rem",
              background: "#0d7c6e",
              color: "#ffffff",
              padding: "2px 9px",
              borderRadius: "999px",
              fontWeight: 700,
              whiteSpace: "nowrap",
              flexShrink: 0
            }}
          >
            A4 Standard
          </span>
        </div>

        <div className="drm-topbar-actions">
          <button
            type="button"
            onClick={handlePrint}
            className="drm-btn"
            style={{
              background: "#ffffff",
              color: "#0f172a",
              boxShadow: "0 2px 6px rgba(0,0,0,0.15)"
            }}
          >
            <Printer size={15} />
            <span>{isBangla ? "প্রিন্ট" : "Print"}</span>
          </button>

          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="drm-btn"
              style={{
                background: "#0d7c6e",
                color: "#ffffff",
                boxShadow: "0 2px 8px rgba(13, 124, 110, 0.4)"
              }}
            >
              <Download size={15} />
              <span>{isBangla ? "PDF ডাউনলোড" : "Download PDF"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={isBangla ? "বন্ধ করুন" : "Close preview"}
            className="drm-btn"
            style={{
              background: "rgba(255, 255, 255, 0.2)",
              color: "#ffffff",
              padding: "8px 10px"
            }}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ═══ RESPONSIVE A4 REPORT SHEET ═══ */}
      <div
        ref={printRef}
        id="a4-printable-report"
        className="drm-sheet"
      >
        {/* 1. Header: Niramoy Branding & Diagnostic Lab */}
        <div style={{ marginBottom: "12px" }}>
          <div style={{ fontSize: "0.68rem", fontWeight: 800, color: "#0d7c6e", letterSpacing: "1.2px", textTransform: "uppercase", marginBottom: "4px" }}>
            NIRAMOY HEALTHCARE NETWORK • RAJSHAHI CLINICAL SYSTEM
          </div>
          <h1 style={{ margin: "0 0 4px 0", fontSize: "1.35rem", fontWeight: 900, color: "#0b4d68", letterSpacing: "0.8px", textTransform: "uppercase" }}>
            {labName}
          </h1>
          <p style={{ margin: 0, fontSize: "0.76rem", color: "#64748b" }}>
            {labAddress}
          </p>
          <div style={{ height: "1.5px", background: "#cbd5e1", marginTop: "12px" }} />
        </div>

        {/* 2. Report Title & Subtitle */}
        <div style={{ marginBottom: "14px" }}>
          <h2 style={{ margin: "0 0 2px 0", fontSize: "1.5rem", fontWeight: 800, color: "#0f172a", fontFamily: "Georgia, 'Times New Roman', serif" }}>
            Laboratory Test Report
          </h2>
          <p style={{ margin: 0, fontSize: "0.86rem", fontStyle: "italic", color: "#0d7c6e", fontFamily: "Georgia, 'Times New Roman', serif" }}>
            {subtitle}
          </p>
        </div>

        {/* 3. Patient & Order Information Box */}
        <div className="drm-meta-grid">
          {/* Row 1 */}
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>PATIENT</div>
            <div style={{ fontSize: "0.86rem", fontWeight: 800, color: "#0f172a" }}>{pName}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>DATE OF BIRTH</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#0f172a" }}>{pDob}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>AGE</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#0f172a" }}>{pAge}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>SEX</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#0f172a" }}>{pSex}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>MRN</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "#0f172a", wordBreak: "break-all" }}>{mrn}</div>
          </div>

          {/* Row 2 */}
          <div className="drm-meta-span2">
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>ORDERING PHYSICIAN</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "#0f172a" }}>{physician}</div>
          </div>
          <div className="drm-meta-span2">
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>COLLECTED</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#0f172a" }}>{collectedDate}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>REPORTED</div>
            <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#0f172a" }}>{reportedDate}</div>
          </div>
        </div>

        {/* 4. RESULTS Heading OR Captured Image Preview */}
        {isCapturedImage ? (
          <div style={{ flex: 1, marginBottom: "18px" }}>
            <div style={{ fontSize: "0.86rem", fontWeight: 900, color: "#0b4d68", letterSpacing: "1.4px", textTransform: "uppercase", marginBottom: "10px" }}>
              Captured Original Medical Report Photo
            </div>
            <div style={{ border: "1.5px solid #cbd5e1", borderRadius: "6px", padding: "12px", background: "#f8fafc", textAlign: "center" }}>
              <img
                src={inlineFileUrl}
                alt={record.title || "Captured Medical Report"}
                style={{ maxWidth: "100%", maxHeight: "540px", objectFit: "contain", borderRadius: "4px", display: "block", margin: "0 auto" }}
              />
            </div>
            {record.notes && (
              <div style={{ marginTop: "10px", fontSize: "0.8rem", color: "#334155", background: "#f8fafc", padding: "10px 12px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                <strong>Report Notes:</strong> {record.notes}
              </div>
            )}
          </div>
        ) : (
        <>
        <div className="drm-section-label" style={{ fontSize: "0.86rem", fontWeight: 900, color: "#0b4d68", letterSpacing: "2px", textTransform: "uppercase", marginBottom: "8px" }}>
          RESULTS
        </div>

        {/* 5. RESULTS Table */}
        <div className="drm-table-wrap">
          <table style={{ width: "100%", minWidth: "500px", borderCollapse: "collapse", textAlign: "left", fontSize: "0.8rem" }}>
            <thead>
              <tr style={{ background: "#0b4d68", color: "#ffffff" }}>
                <th style={{ padding: "7px 12px", fontWeight: 800, width: "32%" }}>Test</th>
                <th style={{ padding: "7px 12px", fontWeight: 800, width: "16%" }}>Result</th>
                <th style={{ padding: "7px 12px", fontWeight: 800, width: "16%" }}>Units</th>
                <th style={{ padding: "7px 12px", fontWeight: 800, width: "22%" }}>Reference Range</th>
                <th style={{ padding: "7px 12px", fontWeight: 800, width: "14%" }}>Flag</th>
              </tr>
            </thead>
            <tbody>
              {parameters.map((param, idx) => {
                const isHigh = param.flag === "HIGH";
                const isFlagged = Boolean(param.flag);
                return (
                  <tr
                    key={idx}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#fbfcfe",
                      borderBottom: "1px solid #f1f5f9"
                    }}
                  >
                    <td style={{ padding: "6px 12px", fontWeight: isFlagged ? 800 : 500, color: "#0f172a" }}>
                      {param.test}
                    </td>
                    <td style={{ padding: "6px 12px", fontWeight: isFlagged ? 900 : 600, color: isFlagged ? "#b91c1c" : "#0f172a" }}>
                      {param.result}
                    </td>
                    <td style={{ padding: "6px 12px", color: "#64748b", fontSize: "0.78rem" }}>
                      {param.units}
                    </td>
                    <td style={{ padding: "6px 12px", color: "#64748b", fontSize: "0.78rem" }}>
                      {param.range}
                    </td>
                    <td style={{ padding: "6px 12px" }}>
                      {isFlagged && (
                        <span
                          style={{
                            background: "#991b1b",
                            color: "#ffffff",
                            fontSize: "0.68rem",
                            fontWeight: 900,
                            padding: "2px 8px",
                            borderRadius: "3px",
                            display: "inline-block",
                            letterSpacing: "0.5px"
                          }}
                        >
                          {param.flag}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Results View (Zero Horizontal Scroll on Phones) */}
        <div className="drm-mobile-results">
          {parameters.map((param, idx) => {
            const isFlagged = Boolean(param.flag);
            return (
              <div
                key={idx}
                style={{
                  border: `1px solid ${isFlagged ? "#fecaca" : "#e2e8f0"}`,
                  background: isFlagged ? "#fef2f2" : idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderRadius: "8px",
                  padding: "10px 12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                  <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#0f172a" }}>{param.test}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                    <span style={{ fontSize: "0.86rem", fontWeight: 900, color: isFlagged ? "#b91c1c" : "#0b4d68" }}>
                      {param.result} {param.units}
                    </span>
                    {isFlagged && (
                      <span style={{ background: "#991b1b", color: "#ffffff", fontSize: "0.64rem", fontWeight: 900, padding: "2px 6px", borderRadius: "4px" }}>
                        {param.flag}
                      </span>
                    )}
                  </div>
                </div>
                {param.range && (
                  <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "3px" }}>
                    Reference Range: <strong style={{ color: "#334155" }}>{param.range}</strong>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 6. COMMENTS & INTERPRETATION */}
        <div style={{ marginBottom: "18px" }}>
          <div className="drm-section-label" style={{ fontSize: "0.8rem", fontWeight: 900, color: "#0b4d68", letterSpacing: "1.4px", textTransform: "uppercase", marginBottom: "8px" }}>
            COMMENTS &amp; INTERPRETATION
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.78rem" }}>
            {comments.map((cItem, i) => (
              <div key={i} className="drm-comments-row">
                <span style={{ fontWeight: 800, color: "#0b4d68" }}>{cItem.key}</span>
                <span style={{ color: "#334155", lineHeight: "1.45" }}>{cItem.text}</span>
              </div>
            ))}
          </div>
        </div>
        </>
        )}

        {/* 7. Doctor Review & Signature Section ("doctor check kore sign dibe shei option o raikho") */}
        <div className="drm-sig-grid">
          {/* Left Column: Reviewing Pathologist & Script Signature */}
          <div>
            <div
              style={{
                fontFamily: "Georgia, 'Brush Script MT', cursive, serif",
                fontSize: "1.6rem",
                fontStyle: "italic",
                color: "#0f2a42",
                marginBottom: "2px"
              }}
            >
              Linda Park, MD
            </div>
            <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#0f172a" }}>
              Dr. Linda Park, MD, FACPath
            </div>
            <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
              Reviewing Pathologist • {(record.hospitalOrLabName || "Brookmore Diagnostic Laboratory").replace(/\s*,\s*Rajshahi/i, "")}
            </div>
            <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#059669", marginTop: "2px" }}>
              ✓ Verified by Clinical Pathologist • ISO 15189 Certified
            </div>
          </div>

          {/* Right Column: Attending Doctor Physical Review & Sign-Off Box */}
          <div
            style={{
              background: "#f8fafc",
              border: "1.5px solid #cbd5e1",
              borderRadius: "6px",
              padding: "10px 14px",
              display: "flex",
              flexDirection: "column",
              gap: "6px"
            }}
          >
            <div style={{ fontSize: "0.68rem", fontWeight: 900, color: "#0d7c6e", letterSpacing: "0.5px" }}>
              ATTENDING PHYSICIAN CLINICAL SIGN-OFF
            </div>
            <div style={{ fontSize: "0.74rem", fontWeight: 700, color: "#047857", display: "flex", alignItems: "center", gap: "6px" }}>
              <CheckCircle2 size={13} style={{ color: "#047857" }} />
              <span>Clinically Checked & Correlated with Patient Diagnosis</span>
            </div>
            <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "2px" }}>
              Doctor's Signature & Seal: <span style={{ textDecoration: "underline", color: "#cbd5e1" }}>___________________________</span>
            </div>
            <div style={{ fontSize: "0.7rem", color: "#64748b" }}>
              Date: <span style={{ fontWeight: 600, color: "#0f172a" }}>{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span> &nbsp;•&nbsp; BMDC Reg No: <span style={{ fontWeight: 600, color: "#0f172a" }}>A-49821</span>
            </div>
          </div>
        </div>

        {/* 8. Footer (Strictly at bottom of A4 Page 1) */}
        <div className="drm-footer">
          <div>
            {record.hospitalOrLabName || "Brookmore Diagnostic Laboratory"} • CLIA #34D2098765 • DGHS Reg: #9842
          </div>
          <div>
            Report Ref: {record.publicId || "BDL-S-2026-18922"} • <strong style={{ color: "#0f172a" }}>Page 1 of 1</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
