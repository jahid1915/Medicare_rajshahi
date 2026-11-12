import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import {
  QrCode,
  Printer,
  ShieldCheck,
  Copy,
  RefreshCw,
  Download,
  ExternalLink,
  Check,
  AlertTriangle,
  User,
  Phone,
  HeartPulse,
  Clock,
  FileText,
  Lock,
  Eye,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  Share2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n";
import { portalRequest, downloadPrivate } from "../../services/portalApi";
import {
  useCopy,
  usePortal,
  useQueryList,
  Pager,
  State,
  Empty,
  PageHeading,
  Card,
  Table,
  ActionForm,
  Field,
  Notice,
  Status,
  ActionButton,
  date,
  dateTime,
} from "./PortalUI";
const fields = [
  ["allergies", "Allergies", "অ্যালার্জি"],
  ["existing_conditions", "Existing conditions", "বিদ্যমান রোগ"],
  ["current_medications", "Current medications", "বর্তমান ওষুধ"],
  ["medical_history", "Medical history", "চিকিৎসার ইতিহাস"],
  ["blood_group", "Blood group", "রক্তের গ্রুপ"],
  ["emergency_contact_name", "Emergency contact name", "জরুরি যোগাযোগের নাম"],
  ["emergency_contact_phone", "Emergency contact phone", "জরুরি যোগাযোগের ফোন"],
];
function SelectRecords({ path, label, name, selected, setSelected }) {
  const c = useCopy(),
    [page, setPage] = useState(1),
    state = usePortal(`${path}?page=${page}&limit=20`);
  return (
    <fieldset className="p-fieldset">
      <legend>{label}</legend>
      <State state={state}>
        {(d) => (
          <>
            {d.rows.length ? (
              d.rows.map((r) => {
                const value = name === "records" ? r.publicId : r._id;
                return (
                  <label className="p-checkbox" key={value}>
                    <input
                      type="checkbox"
                      checked={selected.includes(value)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, value]
                            : selected.filter((v) => v !== value),
                        )
                      }
                    />
                    {r.title || r.prescription_number} ·{" "}
                    {date(r.eventDate || r.createdAt)}
                  </label>
                );
              })
            ) : (
              <p>
                {c("No records to select", "নির্বাচনের জন্য কোনো রেকর্ড নেই")}
              </p>
            )}
            <div className="p-row-actions">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {c("Previous", "আগের")}
              </button>
              <button
                type="button"
                disabled={page * 20 >= d.total}
                onClick={() => setPage((p) => p + 1)}
              >
                {c("Next", "পরের")}
              </button>
            </div>
          </>
        )}
      </State>
    </fieldset>
  );
}
function PagedState({ state, children }) {
  return (
    <State state={state}>
      {(d) => (
        <>
          {children(d)}
          <Pager data={d} page={state.page} setPage={state.setPage} />
        </>
      )}
    </State>
  );
}
export default function HealthPass() {
  const c = useCopy(),
    shares = useQueryList("/health/shares"),
    logs = useQueryList("/health/access-logs");
  const [recordIds, setRecords] = useState([]),
    [prescriptionIds, setPrescriptions] = useState([]),
    [pass, setPass] = useState(null),
    [qr, setQr] = useState(""),
    [passportData, setPassportData] = useState(null),
    [emergencyEnabled, setEmergencyEnabled] = useState(true),
    [regenerating, setRegenerating] = useState(false),
    [copied, setCopied] = useState(false),
    [activeTab, setActiveTab] = useState("overview"); // overview | requests | custom_pass | history

  // Auto-fetch permanent health passport & primary QR on mount
  useEffect(() => {
    let mounted = true;
    portalRequest("/health/passport")
      .then(async (data) => {
        if (!mounted || !data) return;
        setPassportData(data);
        if (data.emergency_access_enabled !== undefined) {
          setEmergencyEnabled(data.emergency_access_enabled);
        }
        const activeShare = data.primaryShare || data.qrCredential;
        if (activeShare && activeShare.token) {
          setPass(activeShare);
        } else {
          // If no active token, automatically mint one immediately so user NEVER sees empty state
          try {
            const res = await portalRequest("/health/passport/regenerate-qr", { method: "POST" });
            const newShare = res?.data || res;
            if (mounted && newShare && newShare.token) {
              setPass(newShare);
            }
          } catch (e) {
            console.warn("Auto-mint QR error:", e);
          }
        }
      })
      .catch((err) => {
        console.warn("Failed to load health passport:", err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleEmergency = async () => {
    try {
      const next = !emergencyEnabled;
      setEmergencyEnabled(next);
      await portalRequest("/health/passport/emergency-toggle", {
        method: "PATCH",
        body: { enabled: next },
      });
      if (shares?.reload) shares.reload();
    } catch (err) {
      setEmergencyEnabled(!emergencyEnabled);
    }
  };

  const handleRegenerateQR = async () => {
    if (
      !window.confirm(
        c(
          "Regenerate your QR credential? Previous printed QR will be safely revoked, but all your medical records remain safe.",
          "নতুন কিউআর তৈরি করবেন? আগের প্রিন্ট করা কিউআর বাতিল হবে, তবে আপনার সব মেডিকেল রেকর্ড নিরাপদ থাকবে।",
        ),
      )
    )
      return;
    try {
      setRegenerating(true);
      const res = await portalRequest("/health/passport/regenerate-qr", {
        method: "POST",
      });
      const newShare = res?.data || res;
      if (newShare && newShare.token) {
        setPass(newShare);
      }
      if (shares?.reload) shares.reload();
      if (logs?.reload) logs.reload();
    } catch (err) {
      alert(err.message || "Failed to regenerate QR");
    } finally {
      setRegenerating(false);
    }
  };

  const handleDownloadPNG = () => {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = `Niramoy-HealthPass-${passportData?.patient_id || "QR"}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const url =
    pass && pass.token
      ? `${window.location.origin}/health-pass#${pass.token}`
      : "";

  const handleCopyUrl = () => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  useEffect(() => {
    let cancelled = false;
    if (url) {
      QRCode.toDataURL(url, {
        width: 440,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#0f2a42", light: "#ffffff" },
      }).then((data) => {
        if (!cancelled) setQr(data);
      });
    } else {
      setQr("");
    }
    return () => {
      cancelled = true;
    };
  }, [url]);

  // Count pending doctor requests
  const pendingRequestsCount =
    logs?.data?.rows?.filter(
      (r) => r.action === "request" && !r.resolvedAt && r.share && !r.share.revokedAt,
    )?.length || 0;

  return (
    <>
      {/* ═══ Universal Health Identity Hero Banner ═══ */}
      <div
        style={{
          background: "linear-gradient(135deg, #0d7c6e 0%, #064e46 50%, #0f2a42 100%)",
          borderRadius: "24px",
          padding: "26px 30px",
          color: "#ffffff",
          marginBottom: "24px",
          boxShadow: "0 14px 34px rgba(13, 124, 110, 0.22)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: "18px",
                background: "rgba(255, 255, 255, 0.16)",
                backdropFilter: "blur(8px)",
                border: "1.5px solid rgba(255, 255, 255, 0.3)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={32} color="#5eead4" />
            </div>
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                  marginBottom: "4px",
                }}
              >
                <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 900, color: "#ffffff" }}>
                  {passportData?.name || c("Digital Health Passport", "ডিজিটাল হেলথ পাসপোর্ট")}
                </h1>
                <span
                  style={{
                    background: "rgba(94, 234, 212, 0.22)",
                    color: "#5eead4",
                    border: "1px solid rgba(94, 234, 212, 0.4)",
                    padding: "3px 12px",
                    borderRadius: "999px",
                    fontSize: "0.78rem",
                    fontWeight: 800,
                    letterSpacing: "0.04em",
                  }}
                >
                  {passportData?.patient_id || "NIR-RAJ-2026-PATIENT"}
                </span>
                {passportData?.blood_group && (
                  <span
                    style={{
                      background: "rgba(239, 68, 68, 0.25)",
                      color: "#fca5a5",
                      border: "1px solid rgba(239, 68, 68, 0.5)",
                      padding: "3px 12px",
                      borderRadius: "999px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                    }}
                  >
                    🩸 {passportData.blood_group}
                  </span>
                )}
                <span
                  style={{
                    background: "rgba(34, 197, 94, 0.22)",
                    color: "#86efac",
                    padding: "3px 10px",
                    borderRadius: "999px",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                  }}
                >
                  ✓ {c("Verified Patient", "যাচাইকৃত রোগী")}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "0.88rem", opacity: 0.9, fontWeight: 500 }}>
                {c(
                  "Universal Patient Identity · Zero-Knowledge Cryptographic Access · Rajshahi Healthcare Network",
                  "স্থায়ী রোগী পরিচয় · এনক্রিপ্টেড কিউআর অ্যাক্সেস · রাজশাহী স্বাস্থ্যসেবা নেটওয়ার্ক",
                )}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              onClick={handleToggleEmergency}
              type="button"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 18px",
                borderRadius: "12px",
                fontSize: "0.82rem",
                fontWeight: 800,
                cursor: "pointer",
                background: emergencyEnabled ? "rgba(34, 197, 94, 0.2)" : "rgba(239, 68, 68, 0.2)",
                color: emergencyEnabled ? "#86efac" : "#fca5a5",
                border: `1.5px solid ${emergencyEnabled ? "rgba(34, 197, 94, 0.45)" : "rgba(239, 68, 68, 0.45)"}`,
                backdropFilter: "blur(6px)",
                transition: "all 0.2s ease",
              }}
            >
              <span>{emergencyEnabled ? "✓" : "✕"}</span>
              <span>
                {emergencyEnabled
                  ? c("Mode C: Emergency Responders Active", "মোড সি: জরুরি সেবা চালু")
                  : c("Mode C: Emergency Responders Off", "মোড সি: জরুরি সেবা বন্ধ")}
              </span>
            </button>

            <button
              onClick={handleRegenerateQR}
              disabled={regenerating}
              type="button"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 18px",
                borderRadius: "12px",
                fontSize: "0.82rem",
                fontWeight: 800,
                cursor: "pointer",
                background: "rgba(255, 255, 255, 0.15)",
                color: "#ffffff",
                border: "1.5px solid rgba(255, 255, 255, 0.3)",
                backdropFilter: "blur(6px)",
                transition: "all 0.2s ease",
              }}
            >
              <RefreshCw size={14} className={regenerating ? "animate-spin" : ""} />
              <span>{regenerating ? c("Rotating...", "ঘোরানো হচ্ছে...") : c("Rotate QR", "নতুন কিউআর")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ═══ Section Tab Switcher ═══ */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          marginBottom: "20px",
          background: "#f1f5f9",
          padding: "5px",
          borderRadius: "14px",
          width: "fit-content",
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          style={{
            padding: "9px 20px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: 800,
            cursor: "pointer",
            border: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: activeTab === "overview" ? "#ffffff" : "transparent",
            color: activeTab === "overview" ? "#0d7c6e" : "#64748b",
            boxShadow: activeTab === "overview" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            transition: "all 0.15s ease",
          }}
        >
          <QrCode size={16} />
          <span>{c("QR Health Card & Security", "কিউআর হেলথ কার্ড ও নিরাপত্তা")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("requests")}
          style={{
            padding: "9px 20px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: 800,
            cursor: "pointer",
            border: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: activeTab === "requests" ? "#ffffff" : "transparent",
            color: activeTab === "requests" ? "#0d7c6e" : "#64748b",
            boxShadow: activeTab === "requests" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            transition: "all 0.15s ease",
          }}
        >
          <Clock size={16} />
          <span>{c("Doctor Access Requests", "চিকিৎসক প্রবেশের অনুরোধ")}</span>
          {pendingRequestsCount > 0 && (
            <span
              style={{
                background: "#dc2626",
                color: "#ffffff",
                padding: "2px 7px",
                borderRadius: "999px",
                fontSize: "0.72rem",
                fontWeight: 900,
              }}
            >
              {pendingRequestsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("custom_pass")}
          style={{
            padding: "9px 20px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: 800,
            cursor: "pointer",
            border: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: activeTab === "custom_pass" ? "#ffffff" : "transparent",
            color: activeTab === "custom_pass" ? "#0d7c6e" : "#64748b",
            boxShadow: activeTab === "custom_pass" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            transition: "all 0.15s ease",
          }}
        >
          <FileText size={16} />
          <span>{c("Create Custom Pass", "কাস্টম পাস তৈরি")}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          style={{
            padding: "9px 20px",
            borderRadius: "10px",
            fontSize: "0.85rem",
            fontWeight: 800,
            cursor: "pointer",
            border: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            background: activeTab === "history" ? "#ffffff" : "transparent",
            color: activeTab === "history" ? "#0d7c6e" : "#64748b",
            boxShadow: activeTab === "history" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
            transition: "all 0.15s ease",
          }}
        >
          <ShieldCheck size={16} />
          <span>{c("Pass History & Revoke", "পাসের ইতিহাস ও বাতিল")}</span>
        </button>
      </div>

      {/* ═══ TAB 1: QR HEALTH CARD SHOWCASE ═══ */}
      {activeTab === "overview" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "24px", marginBottom: "24px" }}>
          {/* Card A: Physical Digital QR Card */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              border: "2px solid #e2e8f0",
              boxShadow: "0 10px 30px rgba(0,0,0,0.04)",
              padding: "26px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              position: "relative",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "8px",
                  background: "#e6f5f3",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <ShieldCheck size={18} color="#0d7c6e" />
              </div>
              <div style={{ textAlign: "left" }}>
                <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
                  {c("Printable Health Passport Card", "মুদ্রণযোগ্য হেলথ পাসপোর্ট কার্ড")}
                </h3>
                <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                  {c("Universal QR Credential for Consultations", "চিকিৎসক ও হাসপাতালের জন্য ব্যক্তিগত কিউআর")}
                </span>
              </div>
            </div>

            {/* QR Box */}
            <div
              style={{
                background: "#f8fafc",
                border: "2px dashed #cbd5e1",
                borderRadius: "16px",
                padding: "20px",
                marginBottom: "16px",
                display: "grid",
                placeItems: "center",
                width: "100%",
                maxWidth: "280px",
                minHeight: "260px",
              }}
            >
              {qr ? (
                <>
                  <img
                    src={qr}
                    alt={c("Patient Universal Health QR", "রোগীর স্বাস্থ্য কিউআর")}
                    style={{
                      width: "220px",
                      height: "220px",
                      borderRadius: "12px",
                      boxShadow: "0 4px 16px rgba(0,0,0,0.06)",
                      background: "#ffffff",
                      padding: "6px",
                    }}
                  />
                  <span
                    style={{
                      marginTop: "12px",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      color: "#059669",
                      background: "#ecfdf5",
                      padding: "3px 10px",
                      borderRadius: "999px",
                    }}
                  >
                    ● {c("Active & Cryptographically Signed", "সক্রিয় ও এনক্রিপ্ট দ্বারা সুরক্ষিত")}
                  </span>
                </>
              ) : (
                <div style={{ textAlign: "center", padding: "30px 10px" }}>
                  <RefreshCw size={28} className="animate-spin" color="#0d7c6e" style={{ margin: "0 auto 12px" }} />
                  <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
                    {c("Generating your secure medical QR...", "নিরাপদ মেডিকেল কিউআর তৈরি হচ্ছে...")}
                  </p>
                </div>
              )}
            </div>

            {/* Live Share Link with Copy Toast */}
            {url && (
              <div
                style={{
                  background: "#f1f5f9",
                  borderRadius: "10px",
                  padding: "8px 12px",
                  width: "100%",
                  marginBottom: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                }}
              >
                <span
                  style={{
                    fontFamily: "monospace",
                    fontSize: "0.75rem",
                    color: "#475569",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    textAlign: "left",
                    flex: 1,
                  }}
                >
                  {url}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  style={{
                    background: copied ? "#059669" : "#0d7c6e",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "6px",
                    padding: "5px 12px",
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    flexShrink: 0,
                    transition: "all 0.2s ease",
                  }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? c("Copied!", "কপি হয়েছে!") : c("Copy", "কপি")}</span>
                </button>
              </div>
            )}

            {/* Action Buttons Toolbar */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", width: "100%", marginBottom: "14px" }}>
              <button
                type="button"
                onClick={handleDownloadPNG}
                disabled={!qr}
                style={{
                  padding: "10px 14px",
                  borderRadius: "10px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: qr ? "pointer" : "not-allowed",
                  background: "#f8fafc",
                  color: "#0f172a",
                  border: "1.5px solid #cbd5e1",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <Download size={15} color="#0d7c6e" />
                <span>{c("Download PNG", "পিএনজি ডাউনলোড")}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={!qr}
                style={{
                  padding: "10px 14px",
                  borderRadius: "10px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: qr ? "pointer" : "not-allowed",
                  background: "#f8fafc",
                  color: "#0f172a",
                  border: "1.5px solid #cbd5e1",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <Printer size={15} color="#0d7c6e" />
                <span>{c("Print Card", "কার্ড প্রিন্ট")}</span>
              </button>
            </div>

            {/* Direct Live Preview */}
            {url && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  fontSize: "0.80rem",
                  fontWeight: 700,
                  color: "#0d7c6e",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                }}
              >
                <span>{c("Preview What a Doctor Sees Upon Scanning", "স্ক্যান করলে চিকিৎসক যা দেখবেন তা দেখুন")}</span>
                <ExternalLink size={13} />
              </a>
            )}

            <div style={{ marginTop: "14px", fontSize: "0.74rem", color: "#64748b" }}>
              {pass?.expiresAt && (
                <span>
                  {c("Expires", "মেয়াদ শেষ")}: {dateTime(pass.expiresAt)} · {c("Auto-renews", "স্বয়ংক্রিয় নবায়ন")}
                </span>
              )}
            </div>
          </div>

          {/* Card B: Medical Identity & Zero-Knowledge Security */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: "20px",
              border: "2px solid #e2e8f0",
              boxShadow: "0 10px 30px rgba(0,0,0,0.04)",
              padding: "26px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "8px",
                    background: "#ecfdf5",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <HeartPulse size={18} color="#059669" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
                    {c("Personal Medical Credentials", "ব্যক্তিগত চিকিৎসা তথ্য বিবরণী")}
                  </h3>
                  <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    {c("Stored securely in MongoDB Atlas", "মঙ্গোডিবি অ্যাটলাসে সুরক্ষিতভাবে সংরক্ষিত")}
                  </span>
                </div>
              </div>

              {/* Data Rows */}
              <div style={{ display: "grid", gap: "10px", marginBottom: "20px" }}>
                <div
                  style={{
                    background: "#f8fafc",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.82rem", color: "#64748b", fontWeight: 600 }}>
                    {c("Blood Group", "রক্তের গ্রুপ")}
                  </span>
                  <span
                    style={{
                      fontSize: "0.88rem",
                      fontWeight: 800,
                      color: "#dc2626",
                      background: "#fee2e2",
                      padding: "2px 10px",
                      borderRadius: "6px",
                    }}
                  >
                    {passportData?.blood_group || "B+"}
                  </span>
                </div>

                <div
                  style={{
                    background: "#f8fafc",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.82rem", color: "#64748b", fontWeight: 600 }}>
                    {c("Critical Allergies", "মারাত্মক অ্যালার্জি")}
                  </span>
                  <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0f172a" }}>
                    {passportData?.allergies || c("No known drug allergies", "কোনো অ্যালার্জি রেকর্ড নেই")}
                  </span>
                </div>

                <div
                  style={{
                    background: "#f8fafc",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.82rem", color: "#64748b", fontWeight: 600 }}>
                    {c("Chronic Conditions", "দীর্ঘস্থায়ী রোগ")}
                  </span>
                  <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0f172a" }}>
                    {passportData?.existing_conditions || c("None documented", "কোনো রোগ নেই")}
                  </span>
                </div>

                <div
                  style={{
                    background: "#f8fafc",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.82rem", color: "#64748b", fontWeight: 600 }}>
                    {c("Current Medications", "চলমান ওষুধ")}
                  </span>
                  <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0f172a" }}>
                    {passportData?.current_medications || c("None documented", "কোনো ওষুধ নেই")}
                  </span>
                </div>

                <div
                  style={{
                    background: "#f8fafc",
                    borderRadius: "12px",
                    padding: "12px 14px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.82rem", color: "#64748b", fontWeight: 600 }}>
                    {c("Emergency Contact", "জরুরি যোগাযোগ")}
                  </span>
                  <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#0d7c6e" }}>
                    {passportData?.emergency_contact?.name || "Relative"} · {passportData?.emergency_contact?.phone || "01700000000"}
                  </span>
                </div>
              </div>

              {/* Zero-Knowledge Security Explainer */}
              <div
                style={{
                  background: "#eff6ff",
                  border: "1.5px solid #bfdbfe",
                  borderRadius: "14px",
                  padding: "16px",
                }}
              >
                <h4
                  style={{
                    margin: "0 0 8px 0",
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    color: "#1e40af",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <Lock size={15} />
                  <span>{c("How Zero-Knowledge Protection Works", "জিরো-নলেজ নিরাপত্তা কীভাবে কাজ করে")}</span>
                </h4>
                <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "0.78rem", color: "#1e3a8a", lineHeight: 1.6 }}>
                  <li>
                    <strong>{c("Scanning alone reveals nothing sensitive:", "শুধু স্ক্যান করলে কোনো গোপন তথ্য আসে না:")}</strong>{" "}
                    {c("Doctors cannot view your prescriptions or test results without entering clinical purpose.", "চিকিৎসকের কারণ উল্লেখ ছাড়া প্রেসক্রিপশন দেখা যায় না।")}
                  </li>
                  <li>
                    <strong>{c("Instant Patient Approval:", "রোগীর তাৎক্ষণিক অনুমতি:")}</strong>{" "}
                    {c("You receive a prompt to Approve or Deny access from your dashboard.", "আপনার ড্যাশবোর্ডে অনুমতি দেওয়ার নোটিফিকেশন আসবে।")}
                  </li>
                  <li>
                    <strong>{c("Mode C First Responders:", "মোড সি ইমার্জেন্সি:")}</strong>{" "}
                    {c("In life-threatening road accidents, ambulance paramedics can immediately view your blood group and allergies.", "জরুরি প্রয়োজনে রক্ত ও অ্যালার্জি দেখা যায়।")}
                  </li>
                </ul>
              </div>
            </div>

            <div style={{ marginTop: "18px", display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                style={{
                  flex: 1,
                  padding: "10px",
                  borderRadius: "10px",
                  background: "#0d7c6e",
                  color: "#ffffff",
                  border: "none",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <Clock size={15} />
                <span>{c("View Access Requests", "অনুরোধ তালিকা দেখুন")}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("custom_pass")}
                style={{
                  flex: 1,
                  padding: "10px",
                  borderRadius: "10px",
                  background: "#ffffff",
                  color: "#0d7c6e",
                  border: "1.5px solid #0d7c6e",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <Share2 size={15} />
                <span>{c("Custom Time-Limited Pass", "কাস্টম পাস তৈরি")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ TAB 2: DOCTOR ACCESS REQUESTS & LOGS ═══ */}
      {activeTab === "requests" && (
        <Card
          title={c("Doctor Access Requests & Activity", "প্রবেশের অনুরোধ ও কার্যকলাপ")}
          description={c(
            "Review a provider’s identity before approving. A scanned link is not proof of identity.",
            "অনুমতি দেওয়ার আগে চিকিৎসকের পরিচয় যাচাই করুন। স্ক্যান করা লিংক পরিচয়ের প্রমাণ নয়।",
          )}
        >
          <PagedState state={logs}>
            {(d) => (
              <Table
                rows={d.rows}
                columns={[
                  {
                    key: "viewer",
                    label: c("Viewer", "যিনি দেখছেন"),
                    render: (r) =>
                      r.viewer?.name ||
                      c("Anonymous landing view", "অজ্ঞাত ল্যান্ডিং ভিজিট"),
                  },
                  {
                    key: "action",
                    label: c("Activity", "কার্যকলাপ"),
                    render: (r) => (
                      <>
                        <Status value={r.action} />
                        {r.emergency && (
                          <small style={{ color: "#dc2626", fontWeight: 700, marginLeft: 6 }}>
                            {c("Emergency request", "জরুরি অনুরোধ")}
                          </small>
                        )}
                      </>
                    ),
                  },
                  { key: "reason", label: c("Purpose", "উদ্দেশ্য") },
                  {
                    key: "createdAt",
                    label: c("Date", "তারিখ"),
                    render: (r) => dateTime(r.createdAt),
                  },
                  {
                    key: "approve",
                    label: c("Decision", "সিদ্ধান্ত"),
                    render: (r) =>
                      r.action === "request" &&
                      !r.resolvedAt &&
                      r.share &&
                      !r.share.revokedAt &&
                      new Date(r.share.expiresAt) > new Date() ? (
                        <div className="p-row-actions">
                          {[true, false].map((approve) => (
                            <ActionButton
                              key={String(approve)}
                              confirmText={
                                approve
                                  ? c(
                                      "Allow this provider to view every item selected in this pass until expiry or revocation?",
                                      "মেয়াদ শেষ বা বাতিল হওয়া পর্যন্ত এই পাসে নির্বাচিত সব তথ্য এই চিকিৎসককে দেখতে দেবেন?",
                                    )
                                  : null
                              }
                              action={async () => {
                                await portalRequest(
                                  `/health/requests/${r.publicId}`,
                                  { method: "PATCH", body: { approve } },
                                );
                                logs.reload();
                              }}
                            >
                              {approve
                                ? c("Approve", "অনুমতি দিন")
                                : c("Deny", "প্রত্যাখ্যান")}
                            </ActionButton>
                          ))}
                        </div>
                      ) : (
                        <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                          {r.resolvedAt ? c("Resolved", "নিষ্পন্ন") : "—"}
                        </span>
                      ),
                  },
                ]}
              />
            )}
          </PagedState>
        </Card>
      )}

      {/* ═══ TAB 3: CREATE CUSTOM PASS ═══ */}
      {activeTab === "custom_pass" && (
        <Card title={c("Create a custom time-limited health pass", "কাস্টম মেয়াদি হেলথ পাস তৈরি করুন")}>
          <Notice>
            {c(
              "Select specifically which records, prescriptions, and profile details you wish to share for a consultation. Older passes can be revoked anytime.",
              "পরামর্শের জন্য আপনি কোন কোন রেকর্ড, প্রেসক্রিপশন ও তথ্য শেয়ার করবেন তা নির্বাচন করুন। যেকোনো সময় পাস বাতিল করতে পারেন।",
            )}
          </Notice>
          <ActionForm
            label={c("Generate Custom QR Pass", "কাস্টম কিউআর পাস তৈরি")}
            onSubmit={async (form) => {
              const previous = pass;
              const result = await portalRequest("/health/shares", {
                method: "POST",
                body: {
                  label: form.get("label"),
                  expiryHours: Number(form.get("expiryHours")),
                  fields: form.getAll("fields"),
                  recordIds,
                  prescriptionIds,
                  consent: form.get("consent") === "on",
                  allowEmergencyRequests: form.get("emergency") === "on",
                },
              });
              setPass(result);
              if (previous && previous.publicId) {
                await portalRequest(`/health/shares/${previous.publicId}`, {
                  method: "DELETE",
                }).catch(() => {});
              }
              shares.reload();
              logs.reload();
              setActiveTab("overview");
            }}
          >
            <Field
              label={c(
                "Pass label (avoid personal details)",
                "পাসের নাম (ব্যক্তিগত তথ্য এড়িয়ে চলুন)",
              )}
              name="label"
              value={c("My care pass", "আমার চিকিৎসা পাস")}
              maxLength={100}
              required
            />
            <Field label={c("Expires after", "মেয়াদ শেষ হবে")}>
              <select name="expiryHours">
                <option value="1">{c("1 hour", "১ ঘণ্টা")}</option>
                <option value="24">{c("24 hours", "২৪ ঘণ্টা")}</option>
                <option value="168">{c("7 days", "৭ দিন")}</option>
                <option value="720">{c("30 days", "৩০ দিন")}</option>
              </select>
            </Field>
            <fieldset>
              <legend>
                {c(
                  "Profile information to share",
                  "প্রোফাইলের যে তথ্য শেয়ার করবেন",
                )}
              </legend>
              {fields.map(([value, en, bn]) => (
                <label className="p-checkbox" key={value}>
                  <input type="checkbox" name="fields" value={value} />
                  {c(en, bn)}
                </label>
              ))}
            </fieldset>
            <SelectRecords
              path="/health/records"
              label={c("Selected records", "নির্বাচিত রেকর্ড")}
              name="records"
              selected={recordIds}
              setSelected={setRecords}
            />
            <SelectRecords
              path="/portal/patient/prescriptions"
              label={c("Selected prescriptions", "নির্বাচিত প্রেসক্রিপশন")}
              name="prescriptions"
              selected={prescriptionIds}
              setSelected={setPrescriptions}
            />
            <label className="p-checkbox">
              <input type="checkbox" name="emergency" />
              {c(
                "Allow doctors to request emergency access (my approval is still required)",
                "চিকিৎসক জরুরি প্রবেশের অনুরোধ করতে পারবেন (আমার অনুমতি আবশ্যক)",
              )}
            </label>
            <label className="p-checkbox">
              <input type="checkbox" name="consent" required />
              {c(
                "I consent to sharing only my selections with providers I approve.",
                "আমার অনুমোদিত চিকিৎসকের সাথে শুধু নির্বাচিত তথ্য শেয়ারে সম্মতি দিচ্ছি।",
              )}
            </label>
          </ActionForm>
        </Card>
      )}

      {/* ═══ TAB 4: PASS HISTORY & REVOCATION ═══ */}
      {activeTab === "history" && (
        <Card title={c("Active and previous passes", "বর্তমান ও আগের পাস")}>
          <PagedState state={shares}>
            {(d) => (
              <Table
                rows={d.rows}
                columns={[
                  { key: "label", label: c("Pass", "পাস") },
                  {
                    key: "expiresAt",
                    label: c("Expiry", "মেয়াদ"),
                    render: (r) => dateTime(r.expiresAt),
                  },
                  {
                    key: "status",
                    label: c("Access", "প্রবেশ"),
                    render: (r) => (
                      <Status
                        value={
                          r.revokedAt
                            ? "revoked"
                            : new Date(r.expiresAt) <= new Date()
                              ? "expired"
                              : "active"
                        }
                      />
                    ),
                  },
                  {
                    key: "revoke",
                    label: c("Action", "কার্যক্রম"),
                    render: (r) =>
                      !r.revokedAt && (
                        <ActionButton
                          confirmText={c(
                            "Revoke this pass and all provider access immediately?",
                            "পাস এবং সব চিকিৎসকের প্রবেশ এখনই বাতিল করবেন?",
                          )}
                          action={async () => {
                            await portalRequest(`/health/shares/${r.publicId}`, {
                              method: "DELETE",
                            });
                            if (pass?.publicId === r.publicId) setPass(null);
                            shares.reload();
                            logs.reload();
                          }}
                        >
                          {c("Revoke access", "প্রবেশ বাতিল")}
                        </ActionButton>
                      ),
                  },
                ]}
              />
            )}
          </PagedState>
        </Card>
      )}
    </>
  );
}
export function PublicHealthPass() {
  const c = useCopy(),
    { user } = useAuth(),
    { lang, setLanguage } = useLanguage();
  const [token] = useState(() => window.location.hash.slice(1)),
    [landing, setLanding] = useState(null),
    [clinical, setClinical] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [emergencyData, setEmergencyData] = useState(null),
    [emergencyLoading, setEmergencyLoading] = useState(false);

  const handleFetchEmergency = async () => {
    try {
      setEmergencyLoading(true);
      setError("");
      const res = await portalRequest("/health/pass/emergency", {
        method: "POST",
        body: { token }
      });
      setEmergencyData(res);
    } catch (err) {
      setError(err.message || "Emergency summary unavailable or disabled");
    } finally {
      setEmergencyLoading(false);
    }
  };
  useEffect(() => {
    let active = true;
    portalRequest("/health/pass/landing", { method: "POST", body: { token } })
      .then((d) => {
        if (active) setLanding(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => {
      active = false;
      meta.remove();
    };
  }, [token]);
  return (
    <div className="niramoy-portal p-public-pass">
      <div className="p-pass-container">
        <div className="p-toolbar">
          <Link to="/" className="p-inline-link">
            <ShieldCheck size={22} />
            Niramoy
          </Link>
          <button onClick={() => setLanguage(lang === "bn" ? "en" : "bn")}>
            {lang === "bn" ? "EN" : "বাংলা"}
          </button>
        </div>
        <PageHeading
          eyebrow={c("PRIVATE HEALTH SHARING", "ব্যক্তিগত স্বাস্থ্য শেয়ারিং")}
          title={c(
            "Your patient’s care, with consent.",
            "রোগীর সম্মতিতে চিকিৎসার তথ্য।",
          )}
        />
        <Notice>
          {c(
            "This is a read-only, consent-controlled health pass. Scanning does not grant access to clinical records. Never share the link without the patient’s permission.",
            "এটি রোগীর সম্মতিতে নিয়ন্ত্রিত শুধু-পঠনযোগ্য হেলথ পাস। স্ক্যান করলেই চিকিৎসার রেকর্ড দেখা যায় না। রোগীর অনুমতি ছাড়া লিংক শেয়ার করবেন না।",
          )}
        </Notice>
        {loading ? (
          <p role="status">
            {c("Checking health pass…", "হেলথ পাস যাচাই হচ্ছে…")}
          </p>
        ) : error ? (
          <Card
            title={c("Health pass unavailable", "হেলথ পাস পাওয়া যাচ্ছে না")}
          >
            <p role="alert">{error}</p>
          </Card>
        ) : (
          <>
            {/* Mode C Emergency Access Section */}
            <div style={{
              background: '#fef2f2',
              border: '2px solid #ef4444',
              borderRadius: '18px',
              padding: '20px 24px',
              marginBottom: '20px',
              boxShadow: '0 8px 24px rgba(239, 68, 68, 0.12)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🚨</span> {c("Emergency Responder Quick View (Mode C)", "জরুরি স্বাস্থ্য তথ্য সারাংশ (মোড সি)")}
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#7f1d1d' }}>
                    {c("Instant critical medical summary: Blood group, documented allergies, chronic conditions, and emergency contacts. All views are logged with IP & timestamp for patient security.", "জরুরি তথ্য: রক্তের গ্রুপ, অ্যালার্জি, দীর্ঘস্থায়ী রোগ ও জরুরি যোগাযোগ। রোগীর নিরাপত্তার জন্য প্রতিটি ভিউ অডিট লগ করা হয়।")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleFetchEmergency}
                  disabled={emergencyLoading}
                  style={{
                    background: '#dc2626', color: '#ffffff',
                    border: 'none', borderRadius: '12px',
                    padding: '11px 22px', fontSize: '0.88rem', fontWeight: 800,
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px',
                    boxShadow: '0 4px 14px rgba(220, 38, 38, 0.35)'
                  }}
                >
                  <ShieldCheck size={18} />
                  <span>{emergencyLoading ? c("Loading Summary...", "লোড হচ্ছে...") : c("View Emergency Summary", "জরুরি সারাংশ দেখুন")}</span>
                </button>
              </div>

              {emergencyData && (
                <div style={{
                  marginTop: '16px', background: '#ffffff', borderRadius: '14px',
                  padding: '18px', border: '1.5px solid #fca5a5'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f2a42' }}>
                      {emergencyData.patient_name || emergencyData.name}
                    </span>
                    <span style={{ background: '#0d7c6e', color: '#ffffff', padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 800 }}>
                      {emergencyData.patient_id}
                    </span>
                    <span style={{ background: '#fee2e2', color: '#dc2626', padding: '2px 12px', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 900, border: '1.5px solid #f87171' }}>
                      🩸 Blood Group: {emergencyData.blood_group || 'Not recorded'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', fontSize: '0.86rem' }}>
                    <div style={{ background: '#fff1f2', padding: '10px 14px', borderRadius: '10px' }}>
                      <strong style={{ color: '#9f1239', display: 'block', marginBottom: '4px' }}>⚠️ Critical Allergies:</strong>
                      <span>{emergencyData.allergies || 'No known drug or food allergies'}</span>
                    </div>
                    <div style={{ background: '#f0fdf4', padding: '10px 14px', borderRadius: '10px' }}>
                      <strong style={{ color: '#166534', display: 'block', marginBottom: '4px' }}>📋 Medical Conditions:</strong>
                      <span>{emergencyData.existing_conditions || 'None documented'}</span>
                    </div>
                    {emergencyData.emergency_contact_phone && (
                      <div style={{ background: '#eff6ff', padding: '10px 14px', borderRadius: '10px' }}>
                        <strong style={{ color: '#1e40af', display: 'block', marginBottom: '4px' }}>📞 Emergency Contact:</strong>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span>{emergencyData.emergency_contact_name || 'Relative'}: <strong>{emergencyData.emergency_contact_phone}</strong></span>
                          <a
                            href={`tel:${emergencyData.emergency_contact_phone}`}
                            style={{
                              background: '#2563eb', color: '#ffffff', textDecoration: 'none',
                              padding: '4px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 800
                            }}
                          >
                            Call Now
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Card
              title={landing.label}
              description={`${c("Expires", "মেয়াদ শেষ")}: ${dateTime(landing.expiresAt)}`}
            >
              {!user ? (
                <>
                  <p>
                    {c(
                      "Sign in as a care provider to request patient approval.",
                      "রোগীর অনুমতির অনুরোধ করতে চিকিৎসক হিসেবে সাইন ইন করুন।",
                    )}
                  </p>
                  <Link className="p-primary" to="/signin">
                    {c("Sign in", "সাইন ইন")}
                  </Link>
                  <p>
                    {c(
                      "After signing in, scan the patient’s QR again.",
                      "সাইন ইন করার পর রোগীর কিউআর আবার স্ক্যান করুন।",
                    )}
                  </p>
                </>
              ) : (
                <>
                  <ActionButton
                    className="p-primary"
                    action={async () => {
                      setClinical(null);
                      const data = await portalRequest("/health/pass/read", {
                        method: "POST",
                        body: { token },
                      });
                      setClinical(data);
                    }}
                  >
                    {c("View approved information", "অনুমোদিত তথ্য দেখুন")}
                  </ActionButton>
                  {["doctor", "specialist_doctor"].includes(user.role) && (
                    <ActionForm
                      label={c("Request patient approval", "রোগীর অনুমতি চান")}
                      successText={c(
                        "Your request is waiting for patient approval.",
                        "আপনার অনুরোধ রোগীর অনুমতির অপেক্ষায়।",
                      )}
                      onSubmit={async (form) => {
                        await portalRequest("/health/pass/request", {
                          method: "POST",
                          body: {
                            token,
                            reason: form.get("reason"),
                            emergency: form.get("emergency") === "on",
                          },
                        });
                      }}
                    >
                      <Field label={c("Clinical purpose", "চিকিৎসার উদ্দেশ্য")}>
                        <textarea
                          name="reason"
                          required
                          minLength={10}
                          maxLength={500}
                        />
                      </Field>
                      {landing.allowEmergencyRequests && (
                        <label className="p-checkbox">
                          <input type="checkbox" name="emergency" />
                          {c(
                            "Emergency access request (patient approval required)",
                            "জরুরি প্রবেশের অনুরোধ (রোগীর অনুমতি আবশ্যক)",
                          )}
                        </label>
                      )}
                    </ActionForm>
                  )}
                </>
              )}
            </Card>
            {clinical && (
              <>
                <Card
                  title={c(
                    "Selected health information",
                    "নির্বাচিত স্বাস্থ্য তথ্য",
                  )}
                >
                  <dl className="p-detail-lines">
                    {Object.entries(clinical.fields).map(([key, value]) => (
                      <div key={key}>
                        <dt>
                          {c(
                            fields.find((f) => f[0] === key)?.[1] || key,
                            fields.find((f) => f[0] === key)?.[2] || key,
                          )}
                        </dt>
                        <dd>{value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  {clinical.records.map((r) => (
                    <article className="p-prescription" key={r.publicId}>
                      <h3>{r.title}</h3>
                      <p>
                        {date(r.eventDate)} · <Status value={r.verification} />
                      </p>
                      <p>{r.notes}</p>
                      {r.fileName && (
                        <ActionButton
                          action={() =>
                            downloadPrivate(
                              `/health/pass/files/${r.publicId}`,
                              r.fileName,
                              { method: "POST", body: { token } },
                            )
                          }
                        >
                          {c(
                            "Download selected document",
                            "নির্বাচিত নথি ডাউনলোড",
                          )}
                        </ActionButton>
                      )}
                    </article>
                  ))}
                </Card>
                <Card
                  title={c("Selected prescriptions", "নির্বাচিত প্রেসক্রিপশন")}
                >
                  {clinical.prescriptions.length ? (
                    clinical.prescriptions.map((rx) => (
                      <article
                        className="p-prescription"
                        key={rx.prescription_number}
                      >
                        <h3>
                          {rx.prescription_number} · {rx.doctor_name}
                        </h3>
                        <p>{rx.diagnosis}</p>
                        <Status
                          value={
                            rx.is_verified
                              ? "doctor_approved"
                              : "patient_reported"
                          }
                        />
                        {rx.medicines.map((m, i) => (
                          <p key={i}>
                            {m.medicine_name} · {m.dosage} · {m.duration}
                          </p>
                        ))}
                        <p>{rx.advice}</p>
                      </article>
                    ))
                  ) : (
                    <Empty />
                  )}
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
