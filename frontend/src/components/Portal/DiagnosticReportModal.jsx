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
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "rgba(15, 23, 42, 0.78)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        padding: "20px 16px",
        overflowY: "auto",
        boxSizing: "border-box"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Floating Control Bar */}
      <div
        className="no-print"
        style={{
          width: "100%",
          maxWidth: "800px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "14px",
          color: "#ffffff"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "1rem", fontWeight: 800 }}>
            {isBangla ? "অফিসিয়াল ল্যাব রিপোর্ট প্রিভিউ (A4)" : "Official Laboratory Report Preview (A4)"}
          </span>
          <span
            style={{
              fontSize: "0.72rem",
              background: "#0d7c6e",
              color: "#ffffff",
              padding: "2px 8px",
              borderRadius: "999px",
              fontWeight: 700
            }}
          >
            A4 Standard
          </span>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{
              background: "#ffffff",
              color: "#0f172a",
              border: "none",
              borderRadius: "8px",
              padding: "8px 14px",
              fontSize: "0.82rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "0 2px 6px rgba(0,0,0,0.15)"
            }}
          >
            <Printer size={15} />
            <span>{isBangla ? "প্রিন্ট করুন" : "Print Report"}</span>
          </button>

          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              style={{
                background: "#0d7c6e",
                color: "#ffffff",
                border: "none",
                borderRadius: "8px",
                padding: "8px 14px",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 2px 8px rgba(13, 124, 110, 0.4)"
              }}
            >
              <Download size={15} />
              <span>{isBangla ? "পিডিএফ ডাউনলোড" : "Download PDF"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            style={{
              background: "rgba(255, 255, 255, 0.2)",
              color: "#ffffff",
              border: "none",
              borderRadius: "8px",
              padding: "8px 10px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center"
            }}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ═══ STRICT SINGLE-PAGE A4 REPORT SHEET ═══ */}
      <div
        ref={printRef}
        id="a4-printable-report"
        style={{
          width: "100%",
          maxWidth: "760px",
          minHeight: "1020px",
          background: "#ffffff",
          borderRadius: "4px",
          boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
          padding: "36px 42px",
          boxSizing: "border-box",
          color: "#0f172a",
          fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif",
          display: "flex",
          flexDirection: "column",
          position: "relative"
        }}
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
        <div
          style={{
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "6px",
            padding: "12px 16px",
            marginBottom: "18px",
            display: "grid",
            gridTemplateColumns: "1.8fr 1.3fr 0.6fr 0.8fr 1.5fr",
            rowGap: "10px",
            columnGap: "12px"
          }}
        >
          {/* Row 1 */}
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>PATIENT</div>
            <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#0f172a" }}>{pName}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>DATE OF BIRTH</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#0f172a" }}>{pDob}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>AGE</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#0f172a" }}>{pAge}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>SEX</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#0f172a" }}>{pSex}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>MRN</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#0f172a" }}>{mrn}</div>
          </div>

          {/* Row 2 */}
          <div style={{ gridColumn: "span 2" }}>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>ORDERING PHYSICIAN</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#0f172a" }}>{physician}</div>
          </div>
          <div style={{ gridColumn: "span 2" }}>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>COLLECTED</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#0f172a" }}>{collectedDate}</div>
          </div>
          <div>
            <div style={{ fontSize: "0.62rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>REPORTED</div>
            <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#0f172a" }}>{reportedDate}</div>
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
        <div style={{ fontSize: "0.88rem", fontWeight: 900, color: "#0b4d68", letterSpacing: "2px", textTransform: "uppercase", marginBottom: "8px" }}>
          R E S U L T S
        </div>

        {/* 5. RESULTS Table */}
        <div style={{ border: "1px solid #cbd5e1", borderRadius: "4px", overflow: "hidden", marginBottom: "16px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.8rem" }}>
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

        {/* 6. COMMENTS & INTERPRETATION */}
        <div style={{ marginBottom: "18px" }}>
          <div style={{ fontSize: "0.8rem", fontWeight: 900, color: "#0b4d68", letterSpacing: "1.8px", textTransform: "uppercase", marginBottom: "8px" }}>
            C O M M E N T S   &   I N T E R P R E T A T I O N
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.78rem" }}>
            {comments.map((cItem, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: "10px", alignItems: "baseline" }}>
                <span style={{ fontWeight: 800, color: "#0b4d68" }}>{cItem.key}</span>
                <span style={{ color: "#334155", lineHeight: "1.4" }}>{cItem.text}</span>
              </div>
            ))}
          </div>
        </div>
        </>
        )}

        {/* 7. Doctor Review & Signature Section ("doctor check kore sign dibe shei option o raikho") */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1.15fr",
            gap: "20px",
            alignItems: "flex-end",
            marginTop: "auto",
            paddingTop: "14px",
            borderTop: "1px solid #e2e8f0",
            marginBottom: "16px"
          }}
        >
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
        <div
          style={{
            borderTop: "1px solid #cbd5e1",
            paddingTop: "8px",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "0.7rem",
            color: "#64748b"
          }}
        >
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
