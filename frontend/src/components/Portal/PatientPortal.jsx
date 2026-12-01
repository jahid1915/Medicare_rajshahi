import React, { useState, useEffect, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import QRCode from "qrcode";
import {
  CalendarDays,
  Pill,
  FolderHeart,
  Wallet,
  Plus,
  HeartPulse,
  ArrowUpRight,
  ShieldCheck,
  FileText,
  Download,
  QrCode,
  Copy,
  Check,
  Activity,
  Truck,
  Sparkles,
  ChevronRight,
  Stethoscope,
  Clock,
  AlertCircle,
  MapPin,
  Eye,
  Video,
  PhoneOff,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import DiagnosticReportModal from "./DiagnosticReportModal";
import OrderStageTracker from "../Pharmacy/OrderStageTracker";
import { useAuth } from "../../context/AuthContext";
import { portalRequest, downloadPrivate } from "../../services/portalApi";
import { videoConsultationsAPI } from "../../services/api";
import {
  useCopy,
  usePortal,
  useQueryList,
  State,
  Empty,
  PageHeading,
  Card,
  Metrics,
  Status,
  Table,
  Pager,
  SearchBox,
  PortalSelect,
  ActionForm,
  Field,
  Notice,
  RecordList,
  ActionButton,
  Chart,
  date,
  money,
} from "./PortalUI";
import HealthPass from "./HealthPass";

function DiagnosticTestsSection() {
  const c = useCopy();
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState("");

  const loadTests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const rows = await portalRequest("/portal/patient/diagnostic-tests");
      setTests(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || c("Failed to load diagnostic tests.", "ডায়াগনস্টিক টেস্ট লোড করা যায়নি।"));
    } finally {
      setLoading(false);
    }
  }, [c]);

  useEffect(() => {
    loadTests();
  }, [loadTests]);

  const handleViewInline = async (booking) => {
    setDownloadingId(booking._id);
    try {
      const blob = await portalRequest(`/portal/diagnostic-tests/${booking._id}/report?inline=1`);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      alert(err.message || "Could not open diagnostic report.");
    } finally {
      setDownloadingId("");
    }
  };

  const handleDownload = async (booking) => {
    setDownloadingId(booking._id);
    try {
      await downloadPrivate(
        `/portal/diagnostic-tests/${booking._id}/report`,
        booking.reportFileName || `${booking.bookingRef || "diagnostic"}-report.pdf`
      );
    } catch (err) {
      alert(err.message || "Could not download diagnostic report.");
    } finally {
      setDownloadingId("");
    }
  };

  const readyCount = tests.filter((t) => t.reportStatus === "READY").length;
  const pendingCount = tests.length - readyCount;

  return (
    <>
      {loading && <State loading={loading} />}
      <PageHeading
        eyebrow={c("LAB & DIAGNOSTICS", "ল্যাব ও ডায়াগনস্টিক")}
        title={c("My diagnostic tests & reports", "আমার ডায়াগনস্টিক টেস্ট ও রিপোর্ট")}
        action={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" className="p-ghost" onClick={loadTests}>
              <RefreshCw size={14} /> {c("Refresh", "রিফ্রেশ")}
            </button>
            <Link className="p-primary" to="/dashboard/diagnostics">
              {c("Book new test", "নতুন টেস্ট বুক করুন")}
            </Link>
          </div>
        }
      />

      <Metrics
        items={[
          { label: c("Booked Tests", "বুক করা টেস্ট"), value: tests.length },
          { label: c("Pending Lab Report", "রিপোর্ট অপেক্ষমাণ"), value: pendingCount },
          { label: c("Reports Ready", "রিপোর্ট প্রস্তুত"), value: readyCount },
        ]}
      />

      <Card title={c("Your diagnostic bookings & hospital lab reports", "আপনার টেস্ট বুকিং ও ল্যাব রিপোর্ট")}>
        {error && (
          <div style={{ padding: "12px", borderRadius: "10px", background: "#fef2f2", color: "#991b1b", fontSize: "0.85rem", fontWeight: 600, marginBottom: "12px" }}>
            {error}
          </div>
        )}

        {!loading && tests.length === 0 ? (
          <Empty
            title={c("No diagnostic tests booked yet", "এখনো কোনো ডায়াগনস্টিক টেস্ট বুক করা হয়নি")}
            text={c(
              "Book tests from Niramoy Diagnostics to track sample collection schedules, fees, and download lab reports directly.",
              "টেস্টের তারিখ, ফি এবং হাসপাতাল থেকে পাঠানো রিপোর্ট দেখতে ডায়াগনস্টিক থেকে টেস্ট বুক করুন।"
            )}
          />
        ) : (
          <div style={{ display: "grid", gap: "12px" }}>
            {tests.map((b) => {
              const isReady = b.reportStatus === "READY";
              return (
                <div
                  key={b._id}
                  style={{
                    border: `1.5px solid ${isReady ? "#86efac" : "#e2e8f0"}`,
                    borderRadius: "14px",
                    padding: "16px",
                    background: isReady ? "#f0fdf4" : "#ffffff",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 800, fontSize: "0.98rem", color: "#0f172a" }}>
                          {b.serviceTitle || (Array.isArray(b.items) ? b.items.map((i) => i.name).join(", ") : "Diagnostic Test")}
                        </span>
                        <span style={{ fontSize: "0.72rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", background: "#e2e8f0", color: "#334155" }}>
                          {b.bookingRef}
                        </span>
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "#475569", marginTop: "4px", display: "flex", flexWrap: "wrap", gap: "12px" }}>
                        <span>🏥 {b.facilityName || c("Diagnostic Center", "ডায়াগনস্টিক সেন্টার")}</span>
                        <span>📅 {b.preferredDate || date(b.createdAt)} {b.preferredTime ? `· ${b.preferredTime}` : ""}</span>
                        <span>{b.isHomeService ? c("🏠 Home Sample Collection", "🏠 বাসা থেকে স্যাম্পল সংগ্রহ") : c("🏢 Visit Diagnostic Center", "🏢 সেন্টারে গিয়ে টেস্ট")}</span>
                      </div>
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "1.05rem", fontWeight: 900, color: "#0d7c6e" }}>
                        {money(b.totalAmount || 0)}
                      </div>
                      <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end", marginTop: "4px", flexWrap: "wrap" }}>
                        <Status value={b.paymentStatus || b.status} />
                        <span style={{
                          padding: "3px 9px",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          background: isReady ? "#16a34a" : "#f59e0b",
                          color: "#ffffff"
                        }}>
                          {isReady ? c("Report Ready", "রিপোর্ট প্রস্তুত") : c("Awaiting Report", "রিপোর্ট প্রক্রিয়াধীন")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isReady && (
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      paddingTop: "10px",
                      borderTop: "1px dashed #86efac"
                    }}>
                      <div style={{ fontSize: "0.8rem", color: "#166534" }}>
                        <strong>{c("Lab Report File:", "ল্যাব রিপোর্ট ফাইল:")}</strong> {b.reportFileName || "lab-report.pdf"}
                        {b.reportNotes ? ` — ${b.reportNotes}` : ""}
                      </div>
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="p-ghost"
                          disabled={downloadingId === b._id}
                          onClick={() => handleViewInline(b)}
                        >
                          <Eye size={14} /> {c("View Report", "রিপোর্ট দেখুন")}
                        </button>
                        <button
                          type="button"
                          className="p-primary"
                          disabled={downloadingId === b._id}
                          onClick={() => handleDownload(b)}
                        >
                          <Download size={14} /> {c("Download Report", "ডাউনলোড")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}
export function AppointmentPreview({ rows, doctorView = false }) {
  const c = useCopy();
  if (!rows?.length)
    return (
      <Empty
        title={c("No upcoming appointments", "কোনো আসন্ন অ্যাপয়েন্টমেন্ট নেই")}
      />
    );
  return rows.map((a) => (
    <div className="p-appointment" key={a._id}>
      <div className="p-date-tile">
        <span>
          {new Date(a.appointmentDate).toLocaleDateString("en-GB", {
            month: "short",
            timeZone: "Asia/Dhaka",
          })}
        </span>
        <strong>
          {new Date(a.appointmentDate).toLocaleDateString("en-GB", {
            day: "numeric",
            timeZone: "Asia/Dhaka",
          })}
        </strong>
      </div>
      <div className="p-appointment-info">
        <strong>
          {doctorView
            ? a.patientName || a.patient_name || c("Patient", "রোগী")
            : a.doctorId?.name ||
              a.doctor_id?.name ||
              c(
                "Doctor information unavailable",
                "ডাক্তারের তথ্য পাওয়া যায়নি",
              )}
        </strong>
        <p>
          {doctorView
            ? a.time_slot
            : a.doctorId?.specialty || a.doctor_id?.specialty}
        </p>
        <p>
          {a.branchId?.name || a.time_slot} ·{" "}
          {a.serialNumber || c("Serial pending", "সিরিয়াল অপেক্ষমান")}
        </p>
      </div>
      <Status value={a.status} />
    </div>
  ));
}

function PassportBannerCard({ profile, healthPass, c, user: propUser }) {
  const { user: authUser } = useAuth();
  const user = propUser || authUser;
  const [qrUrl, setQrUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const token = healthPass?.token;
  const passUrl = token ? `${window.location.origin}/health-pass#${token}` : "";

  useEffect(() => {
    let cancelled = false;
    if (token) {
      const target = `${window.location.origin}/health-pass#${token}`;
      QRCode.toDataURL(target, { width: 140, margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })
        .then((url) => { if (!cancelled) setQrUrl(url); })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [token]);

  const handleCopy = () => {
    if (!passUrl) return;
    navigator.clipboard.writeText(passUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={{
      background: "linear-gradient(135deg, #0d7c6e 0%, #064e46 100%)",
      borderRadius: "18px",
      padding: "20px",
      color: "#ffffff",
      marginBottom: "24px",
      boxShadow: "0 10px 30px rgba(13, 124, 110, 0.2)",
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
      gap: "20px",
      alignItems: "center"
    }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
          <span style={{
            background: "rgba(255, 255, 255, 0.2)",
            color: "#ffffff",
            fontSize: "0.75rem",
            fontWeight: 800,
            padding: "3px 10px",
            borderRadius: "999px",
            letterSpacing: "0.05em"
          }}>
            {c("DIGITAL HEALTH PASSPORT", "ডিজিটাল হেলথ পাসপোর্ট")}
          </span>
          <span style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            background: "rgba(34, 197, 94, 0.25)",
            color: "#86efac",
            fontSize: "0.72rem",
            fontWeight: 700,
            padding: "3px 8px",
            borderRadius: "999px"
          }}>
            <ShieldCheck size={13} /> {c("Active & Secure", "সক্রিয় ও সুরক্ষিত")}
          </span>
        </div>

        <h3 style={{ fontSize: "1.35rem", fontWeight: 900, margin: "0 0 8px 0", letterSpacing: "-0.01em", color: "#ffffff" }}>
          {profile?.name || user?.name || "Patient Member"}
        </h3>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px", fontSize: "0.84rem", opacity: 0.95, marginBottom: "16px", wordBreak: "break-word" }}>
          {(healthPass?.publicId || profile?.patient_id || user?.patient_id) && (
            <span><strong>ID:</strong> {healthPass?.publicId || profile?.patient_id || user?.patient_id}</span>
          )}
          {(profile?.address || user?.address) && (
            <span>
              <MapPin size={13} color="#5eead4" style={{ verticalAlign: "text-bottom", marginRight: "4px" }} />
              <strong>{c("Address:", "ঠিকানা:")}</strong> {profile?.address || user?.address}
            </span>
          )}
          {(profile?.blood_group || user?.blood_group) && (
            <span><strong>{c("Blood Group:", "রক্তের গ্রুপ:")}</strong> {profile?.blood_group || user?.blood_group}</span>
          )}
          {(profile?.phone || user?.phone) && (
            <span><strong>{c("Phone:", "ফোন:")}</strong> {profile?.phone || user?.phone}</span>
          )}
          {(profile?.allergies || user?.allergies) && (
            <span><strong>{c("Allergies:", "অ্যালার্জি:")}</strong> {(profile?.allergies || user?.allergies).split(",")[0]}</span>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          <Link
            to="/dashboard/health-pass"
            style={{
              background: "#ffffff",
              color: "#0d7c6e",
              fontWeight: 800,
              fontSize: "0.85rem",
              padding: "8px 16px",
              borderRadius: "10px",
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
            }}
          >
            <QrCode size={16} />
            <span>{c("Open Full QR Passport", "সম্পূর্ণ কিউআর পাসপোর্ট খুলুন")}</span>
          </Link>

          {passUrl && (
            <button
              type="button"
              onClick={handleCopy}
              style={{
                background: "rgba(255, 255, 255, 0.15)",
                color: "#ffffff",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                fontWeight: 700,
                fontSize: "0.82rem",
                padding: "8px 14px",
                borderRadius: "10px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              {copied ? <Check size={15} color="#86efac" /> : <Copy size={15} />}
              <span>{copied ? c("Copied Link!", "লিংক কপি হয়েছে!") : c("Copy Emergency Link", "জরুরি লিংক কপি")}</span>
            </button>
          )}
        </div>
      </div>

      {/* QR Code Graphic Box */}
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
        <div style={{
          background: "#ffffff",
          padding: "12px",
          borderRadius: "14px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          boxShadow: "0 8px 24px rgba(0,0,0,0.2)"
        }}>
          {qrUrl ? (
            <img src={qrUrl} alt="Health Passport QR" style={{ width: "110px", height: "110px", borderRadius: "6px" }} />
          ) : (
            <div style={{ width: "110px", height: "110px", display: "flex", alignItems: "center", justifyContent: "center", background: "#f8fafc", borderRadius: "6px" }}>
              <QrCode size={48} color="#0d7c6e" />
            </div>
          )}
          <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#475569", marginTop: "6px" }}>
            {c("Scan for Clinical Access", "চিকিৎসক স্ক্যান কিউআর")}
          </span>
        </div>
      </div>
    </div>
  );
}

function InteractiveQuickActions({ c }) {
  const actions = [
    { title: c("Book Specialist", "বিশেষজ্ঞ বুকিং"), sub: c("370+ Verified Doctors", "৩৭০+ রাজশাহীর ডাক্তার"), to: "/dashboard/doctors", icon: CalendarDays, color: "#0d7c6e", bg: "#e6f5f3" },
    { title: c("Order Medicines", "ওষুধ অর্ডার"), sub: c("730+ Products, 12h delivery", "১২-২৪ ঘণ্টায় ডেলিভারি"), to: "/pharmacy", icon: Pill, color: "#0284c7", bg: "#e0f2fe" },
    { title: c("Call Ambulance", "অ্যাম্বুলেন্স কল"), sub: c("24/7 Rajshahi Emergency", "২৪/৭ জরুরি সহায়তা"), to: "/dashboard/trips", icon: Truck, color: "#dc2626", bg: "#fef2f2" },
    { title: c("Health Passport", "হেলথ পাসপোর্ট"), sub: c("Instant Doctor Access", "কিউআর ক্লিনিক্যাল পাস"), to: "/dashboard/health-pass", icon: QrCode, color: "#7c3aed", bg: "#f3e8ff" },
    { title: c("Upload Records", "রিপোর্ট আপলোড"), sub: c("Smart Lab OCR Analysis", "স্মার্ট ল্যাব বিশ্লেষণ"), to: "/dashboard/health-records", icon: FolderHeart, color: "#059669", bg: "#ecfdf5" },
  ];

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
      gap: "12px",
      marginBottom: "24px"
    }}>
      {actions.map((act) => {
        const Icon = act.icon;
        return (
          <Link
            key={act.title}
            to={act.to}
            style={{
              background: "#ffffff",
              border: "1.5px solid #e2e8f0",
              borderRadius: "14px",
              padding: "16px",
              textDecoration: "none",
              display: "flex",
              alignItems: "center",
              gap: "14px",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
              boxShadow: "0 2px 6px rgba(0,0,0,0.02)"
            }}
          >
            <div style={{
              width: "42px",
              height: "42px",
              borderRadius: "10px",
              background: act.bg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }}>
              <Icon size={20} color={act.color} />
            </div>
            <div>
              <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#0f172a" }}>
                {act.title}
              </div>
              <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "2px" }}>
                {act.sub}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function InteractiveVitalsTelemetry({ vitals = [], c }) {
  const safeVitals = Array.isArray(vitals) ? vitals : [];
  const findVital = (kind, fallbackUnit) => {
    const row = safeVitals.find((v) => v.kind === kind);
    return row && row.value !== undefined && row.value !== null
      ? { value: row.value, unit: row.unit || fallbackUnit }
      : null;
  };

  const bpSys = findVital("systolic", "mmHg");
  const bpDia = findVital("diastolic", "mmHg");
  const pulse = findVital("pulse", "bpm");
  const glucose = findVital("glucose", "mmol/L");
  const weight = findVital("weight", "kg");

  const hasAnyRealReading = Boolean(bpSys || bpDia || pulse || glucose || weight);

  const cards = [
    {
      label: c("Blood Pressure", "রক্তচাপ"),
      val: bpSys && bpDia ? `${bpSys.value}/${bpDia.value}` : null,
      unit: "mmHg",
      color: "#0d7c6e",
    },
    {
      label: c("Heart Rate", "হৃদস্পন্দন"),
      val: pulse ? pulse.value : null,
      unit: pulse?.unit || "bpm",
      color: "#0284c7",
    },
    {
      label: c("Blood Glucose", "রক্তের গ্লুকোজ"),
      val: glucose ? glucose.value : null,
      unit: glucose?.unit || "mmol/L",
      color: "#059669",
    },
    {
      label: c("Weight", "শারীরিক ওজন"),
      val: weight ? weight.value : null,
      unit: weight?.unit || "kg",
      color: "#7c3aed",
    },
  ];

  return (
    <Card
      title={c("Live Health Telemetry", "লাইভ স্বাস্থ্য পরিমাপ")}
      description={
        hasAnyRealReading
          ? c("Recent recorded physiological readings", "আপনার সাম্প্রতিক রেকর্ডকৃত ভাইটাল রিডিংস")
          : c("No measurements logged yet", "এখনো কোনো স্বাস্থ্য পরিমাপ যোগ করা হয়নি")
      }
      action={
        <Link to="/dashboard/analytics">
          {hasAnyRealReading ? c("Full Analytics", "সম্পূর্ণ বিশ্লেষণ") : c("Log Vitals", "রিডিং যোগ করুন")} →
        </Link>
      }
    >
      {!hasAnyRealReading ? (
        <div
          style={{
            padding: "20px 16px",
            borderRadius: "12px",
            border: "1px dashed #cbd5e1",
            background: "#f8fafc",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <p style={{ margin: 0, fontSize: "0.86rem", color: "#475569", lineHeight: 1.5 }}>
            {c(
              "You haven't uploaded any lab reports or logged any vital signs yet. Your real BP, pulse, glucose, and weight will appear here once recorded.",
              "আপনি এখনো কোনো ল্যাব রিপোর্ট আপলোড বা ভাইটাল রিডিং যোগ করেননি। রেকর্ড করলে আপনার আসল তথ্য এখানে দেখা যাবে।"
            )}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center" }}>
            <Link
              to="/dashboard/health-records"
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                background: "#0d7c6e",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "0.8rem",
                textDecoration: "none",
              }}
            >
              {c("Upload Lab Report", "ল্যাব রিপোর্ট আপলোড করুন")}
            </Link>
            <Link
              to="/dashboard/analytics"
              style={{
                padding: "7px 14px",
                borderRadius: "8px",
                background: "#ffffff",
                color: "#0d7c6e",
                border: "1px solid #0d7c6e",
                fontWeight: 700,
                fontSize: "0.8rem",
                textDecoration: "none",
              }}
            >
              {c("Record Self Vitals", "নিজে পরিমাপ লিখুন")}
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "12px" }}>
          {cards.map((item) => (
            <div key={item.label} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "12px" }}>
              <span style={{ fontSize: "0.72rem", color: "#64748b", fontWeight: 700 }}>{item.label}</span>
              <div style={{ fontSize: "1.3rem", fontWeight: 900, color: item.val !== null ? item.color : "#94a3b8", marginTop: "2px" }}>
                {item.val !== null ? (
                  <>
                    {item.val} <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#64748b" }}>{item.unit}</span>
                  </>
                ) : (
                  "—"
                )}
              </div>
              <span
                style={{
                  display: "inline-block",
                  marginTop: "4px",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  color: item.val !== null ? "#059669" : "#64748b",
                  background: item.val !== null ? "#ecfdf5" : "#f1f5f9",
                  padding: "2px 6px",
                  borderRadius: "4px",
                }}
              >
                {item.val !== null ? c("Recorded", "রেকর্ডকৃত") : c("Not recorded", "তথ্য নেই")}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function Overview() {
  const c = useCopy(),
    state = usePortal("/portal/patient/summary");
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR HEALTH, IN ONE PLACE", "আপনার স্বাস্থ্য, এক জায়গায়")}
        title={c(
          "A little clarity. A healthier day.",
          "সুস্থ দিনের শুরু, নিজের যত্নে।",
        )}
        description={c(
          "Your appointments, records and care team, connected.",
          "আপনার অ্যাপয়েন্টমেন্ট, রেকর্ড ও চিকিৎসাসেবা একসাথে।",
        )}
        action={
          <Link className="p-primary" to="/dashboard/doctors">
            <Plus size={16} />
            {c("Book an appointment", "অ্যাপয়েন্টমেন্ট নিন")}
          </Link>
        }
      />
      <State state={state}>
        {(d) => (
          <>
            {/* Interactive Digital Health Passport Card */}
            <PassportBannerCard profile={d.profile} healthPass={d.healthPass} c={c} />

            {/* Interactive Quick Actions Bar */}
            <InteractiveQuickActions c={c} />

            {/* Key Metrics Overview */}
            <Metrics
              items={[
                {
                  label: c("Upcoming appointments", "আসন্ন অ্যাপয়েন্টমেন্ট"),
                  value: d.stats?.upcoming || 0,
                  icon: CalendarDays,
                },
                {
                  label: c("Medicine orders", "ওষুধের অর্ডার"),
                  value: d.stats?.orders || 0,
                  icon: Pill,
                },
                {
                  label: c("Health records", "স্বাস্থ্য রেকর্ড"),
                  value: d.stats?.records || 0,
                  icon: FolderHeart,
                },
                {
                  label: c("Pending payments", "বকেয়া পেমেন্ট"),
                  value: d.stats?.pendingPayments || 0,
                  icon: Wallet,
                },
              ]}
            />

            <div className="p-grid">
              {/* Interactive Live Vitals Telemetry Card */}
              <InteractiveVitalsTelemetry vitals={d.recentVitals} c={c} />
              <Card
                title={c(
                  "Your next appointments",
                  "আপনার পরবর্তী অ্যাপয়েন্টমেন্ট",
                )}
                description={c(
                  "Make room for your wellbeing",
                  "আপনার সুস্থতার জন্য সময় রাখুন",
                )}
                action={
                  <Link to="/dashboard/appointments">
                    {c("View all", "সব দেখুন")} →
                  </Link>
                }
              >
                <AppointmentPreview rows={d.appointments} />
              </Card>
              <Card
                title={c("Your health summary", "আপনার স্বাস্থ্য সংক্ষেপ")}
                description={c(
                  "Information you have provided",
                  "আপনার দেওয়া তথ্য",
                )}
              >
                <dl className="p-detail-lines">
                  {[
                    ["Blood group", "রক্তের গ্রুপ", "blood_group"],
                    ["Allergies", "অ্যালার্জি", "allergies"],
                    [
                      "Existing conditions",
                      "বিদ্যমান রোগ",
                      "existing_conditions",
                    ],
                    [
                      "Current medications",
                      "বর্তমান ওষুধ",
                      "current_medications",
                    ],
                  ].map(([en, bn, key]) => (
                    <div key={key}>
                      <dt>{c(en, bn)}</dt>
                      <dd>
                        {d.profile?.[key] || c("Not provided", "দেওয়া হয়নি")}
                      </dd>
                    </div>
                  ))}
                </dl>
                <Link className="p-inline-link" to="/dashboard/settings">
                  {c("Update your information", "আপনার তথ্য হালনাগাদ করুন")}
                  <ArrowUpRight size={14} />
                </Link>
              </Card>
            </div>
            <Card
              title={c("Recent prescriptions", "সাম্প্রতিক প্রেসক্রিপশন")}
              action={
                <Link to="/dashboard/prescriptions">
                  {c("View prescriptions", "প্রেসক্রিপশন দেখুন")} →
                </Link>
              }
            >
              {d.prescriptions.length ? (
                <ul className="p-list">
                  {d.prescriptions.map((rx) => (
                    <li key={rx._id}>
                      <strong>
                        {rx.doctor_name} · {rx.prescription_number}
                      </strong>
                      <p>
                        {date(rx.createdAt)} · {rx.medicines?.length || 0}{" "}
                        {c("medicines", "টি ওষুধ")}
                      </p>
                      <Status
                        value={
                          rx.is_verified
                            ? "doctor_approved"
                            : "patient_reported"
                        }
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty />
              )}
            </Card>
            <RecentActivity />
          </>
        )}
      </State>
    </>
  );
}
function RecentActivity() {
  const c = useCopy(),
    state = usePortal("/portal/patient/timeline?limit=5");
  return (
    <Card
      title={c("Recent activity", "সাম্প্রতিক কার্যকলাপ")}
      action={
        <Link to="/dashboard/timeline">
          {c("View timeline", "টাইমলাইন দেখুন")} →
        </Link>
      }
    >
      <State state={state}>
        {(d) =>
          d.rows.length ? (
            <ul className="p-list">
              {d.rows.map((r) => (
                <li key={r._id}>
                  <strong>{r.title}</strong>
                  <p>
                    {date(r.date)} ·{" "}
                    <Status value={r.status || r.verification} />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )
        }
      </State>
    </Card>
  );
}
export function AppointmentTable({
  endpoint = "/portal/patient/appointments",
  doctorView = false,
  actions,
  extraQuery = "",
}) {
  const c = useCopy(),
    state = useQueryList(endpoint, extraQuery);
  return (
    <>
      <div className="p-toolbar">
        <SearchBox
          value={state.search}
          onChange={state.setSearch}
          placeholder={c("Search appointments…", "অ্যাপয়েন্টমেন্ট খুঁজুন…")}
        />
        <PortalSelect
          ariaLabel={c("Appointment status", "অ্যাপয়েন্টমেন্টের অবস্থা")}
          value={state.status}
          onChange={(val) => {
            state.setStatus(val);
            state.setPage(1);
          }}
          options={[
            { value: "all", label: c("All statuses", "সব অবস্থা") },
            { value: "CONFIRMED", label: c("Confirmed", "নিশ্চিত") },
            { value: "PENDING_PAYMENT", label: c("Pending Payment", "পেমেন্ট বাকি") },
            { value: "WAITING", label: c("Waiting", "অপেক্ষমাণ") },
            { value: "IN_PROGRESS", label: c("In Progress", "চলমান") },
            { value: "COMPLETED", label: c("Completed", "সম্পন্ন") },
            { value: "CANCELLED", label: c("Cancelled", "বাতিল") },
          ]}
        />
      </div>
      <State state={state}>
        {(data) => (
          <>
            <Table
              rows={data.rows}
              columns={[
                {
                  key: "doctor",
                  label: doctorView
                    ? c("Patient", "রোগী")
                    : c("Doctor & specialty", "ডাক্তার ও বিশেষত্ব"),
                  render: (a) => (
                    <>
                      <strong>
                        {doctorView
                          ? a.patientName ||
                            a.patient_name ||
                            a.patientId?.name ||
                            a.patient_id?.name
                          : a.doctorId?.name || a.doctor_id?.name || "—"}
                      </strong>
                      <small>
                        {doctorView
                          ? a.appointmentId
                          : a.doctorId?.specialty || a.doctor_id?.specialty}
                      </small>
                    </>
                  ),
                },
                {
                  key: "branch",
                  label: c("Location", "স্থান"),
                  render: (a) => (
                    <>
                      {a.branchId?.name || a.facility_id?.name || "—"}
                      <small>{a.branchId?.address}</small>
                    </>
                  ),
                },
                {
                  key: "date",
                  label: c("Date & time", "তারিখ ও সময়"),
                  render: (a) => (
                    <>
                      {date(a.appointmentDate)}
                      <small>{a.time_slot}</small>
                    </>
                  ),
                },
                {
                  key: "serial",
                  label: c("Serial", "সিরিয়াল"),
                  render: (a) => a.serialNumber || "—",
                },
                {
                  key: "payment",
                  label: c("Payment", "পেমেন্ট"),
                  render: (a) => (
                    <>
                      {money(a.consultationFee)}
                      <small>
                        <Status value={a.paymentStatus} />
                      </small>
                    </>
                  ),
                },
                {
                  key: "status",
                  label: c("Status", "অবস্থা"),
                  render: (a) => (
                    <>
                      <Status value={a.status} />
                      {actions?.(a, state.reload)}
                      {!doctorView &&
                        !["PAID", "REFUNDED"].includes(
                          a.paymentStatus?.toUpperCase(),
                        ) &&
                        !["CANCELLED", "EXPIRED"].includes(
                          a.status?.toUpperCase(),
                        ) && (
                          <ActionButton
                            action={async () => {
                              const payment = await portalRequest(
                                "/payments/sslcommerz/initiate",
                                {
                                  method: "POST",
                                  body: { appointmentId: a._id },
                                },
                              );
                              const url = new URL(payment.gatewayPageUrl);
                              if (
                                url.protocol !== "https:" &&
                                url.origin !== window.location.origin &&
                                !["localhost", "127.0.0.1"].includes(
                                  url.hostname,
                                )
                              )
                                throw Error("Invalid payment gateway address");
                              window.location.assign(url.href);
                            }}
                          >
                            {["PENDING_PAYMENT", "AWAITING_PAYMENT"].includes(
                              a.status?.toUpperCase(),
                            )
                              ? c("Continue payment", "পেমেন্ট সম্পন্ন করুন")
                              : c("Pay with SSLCommerz", "SSLCommerz-এ পেমেন্ট করুন")}
                          </ActionButton>
                        )}
                      {!doctorView &&
                        ["CONFIRMED", "PENDING_PAYMENT"].includes(
                          a.status?.toUpperCase(),
                        ) && (
                          <div className="p-row-actions">
                            <ActionButton
                              confirmText={c(
                                "Cancel this appointment?",
                                "অ্যাপয়েন্টমেন্টটি বাতিল করবেন?",
                              )}
                              action={async () => {
                                await portalRequest(
                                  `/appointments/${a._id}/cancel`,
                                  {
                                    method: "POST",
                                    body: {
                                      reason:
                                        "Patient cancelled from dashboard",
                                    },
                                  },
                                );
                                state.reload();
                              }}
                            >
                              {c("Cancel", "বাতিল")}
                            </ActionButton>
                          </div>
                        )}
                    </>
                  ),
                },
              ]}
              caption={c("Your appointments", "আপনার অ্যাপয়েন্টমেন্ট")}
            />
            <Pager data={data} page={state.page} setPage={state.setPage} />
          </>
        )}
      </State>
    </>
  );
}
function Medicines() {
  const c = useCopy();
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR PURCHASE HISTORY", "আপনার কেনাকাটার ইতিহাস")}
        title={c("My medicines", "আমার ওষুধ")}
        description={c(
          "Order prices are saved at purchase and stay unchanged.",
          "অর্ডারের দাম কেনার সময় সংরক্ষিত হয় এবং অপরিবর্তিত থাকে।",
        )}
        action={
          <Link className="p-primary" to="/dashboard/pharmacy">
            {c("Find a pharmacy", "ফার্মেসি খুঁজুন")}
            <ArrowUpRight size={16} />
          </Link>
        }
      />
      <Card title={c("Medicine orders", "ওষুধের অর্ডার")}>
        <RecordList
          endpoint="/portal/patient/orders"
          filters={[
            "pending",
            "confirmed",
            "preparing",
            "out_for_delivery",
            "delivered",
            "cancelled",
          ]}
          columns={[
            {
              key: "order",
              label: c("Order & fulfilling pharmacy", "অর্ডার ও ডেলিভারি ফার্মেসি"),
              render: (o) => {
                const origName =
                  o.original_pharmacy_name ||
                  o.original_pharmacy_id?.name ||
                  o.transfer_history?.[0]?.from_pharmacy_name ||
                  "";
                const currName =
                  o.pharmacy_name || o.pharmacy_id?.name || "Partner Pharmacy";
                const currArea = o.pharmacy_id?.area || o.pharmacy_id?.address || "";
                const currPhone = o.pharmacy_id?.phone || "";
                return (
                  <>
                    <strong>{o.order_number}</strong>
                    <small style={{ color: "#0f766e", fontWeight: 600 }}>
                      {currName}
                      {currArea ? ` (${currArea})` : ""}
                    </small>
                    {currPhone && <small>{currPhone}</small>}
                    {o.transfer_count > 0 && origName && (
                      <small style={{ color: "#92400e", fontWeight: 600 }}>
                        {c("Transferred from:", "পূর্বের ফার্মেসি:")} {origName}
                      </small>
                    )}
                    <small>{date(o.createdAt)}</small>
                  </>
                );
              },
            },
            {
              key: "items",
              label: c("Medicines", "ওষুধ"),
              render: (o) => (
                <details>
                  <summary>
                    {o.items?.length} {c("items", "টি ওষুধ")}
                  </summary>
                  {o.items?.map((i) => (
                    <div className="p-prescription" key={i.medicine_id}>
                      {i.image_url && (
                        <img
                          className="p-medicine-image"
                          src={i.image_url}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <strong>
                        {i.brand_name} {i.strength}
                      </strong>
                      <p>
                        {i.quantity} × {money(i.unit_price)} ={" "}
                        {money(i.total_price)}
                      </p>
                    </div>
                  ))}
                  <p>
                    {c("Prescription", "প্রেসক্রিপশন")}:{" "}
                    {o.prescription_id?.prescription_number || "—"}
                  </p>
                </details>
              ),
            },
            {
              key: "total_amount",
              label: c("Total", "মোট"),
              render: (o) => (
                <>
                  <strong>{money(o.total_amount)}</strong>
                  <small>
                    <Status value={o.payment_status} />
                  </small>
                </>
              ),
            },
            {
              key: "status",
              label: c("Live stage, location & history", "লাইভ স্টেজ, অবস্থান ও ইতিহাস"),
              render: (o) => (
                <div style={{ minWidth: "250px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                    <Status value={o.status} />
                    <button
                      type="button"
                      onClick={() =>
                        downloadPrivate(
                          `/pharmacy-orders/${o._id}/pdf`,
                          `Medicine-Billing-${o.order_number || o._id}.pdf`,
                        )
                      }
                      style={{
                        border: "1px solid #cbd5e1",
                        background: "#fff",
                        borderRadius: "6px",
                        padding: "0.2rem 0.5rem",
                        fontSize: "0.72rem",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.25rem",
                      }}
                    >
                      <Download size={11} />
                      {c("Invoice PDF", "ইনভয়েস PDF")}
                    </button>
                  </div>
                  <OrderStageTracker order={o} compact />
                  <details style={{ marginTop: "0.35rem" }}>
                    <summary>{c("Order & transfer history", "অর্ডার ও স্থানান্তর ইতিহাস")}</summary>
                    {o.transfer_history?.length > 0 && (
                      <div style={{ margin: "0.35rem 0", padding: "0.4rem", background: "#fffbeb", borderRadius: "6px" }}>
                        {o.transfer_history.map((tr, idx) => (
                          <small key={idx} style={{ display: "block", color: "#92400e" }}>
                            {date(tr.transferred_at)} · {tr.from_pharmacy_name} → {tr.to_pharmacy_name} ({tr.reason})
                          </small>
                        ))}
                      </div>
                    )}
                    {o.timeline?.map((t, i) => (
                      <p key={i} style={{ margin: "0.25rem 0", fontSize: "0.78rem" }}>
                        {date(t.timestamp)} · <strong>{t.status}</strong>
                        {t.note ? ` — ${t.note}` : ""}
                      </p>
                    ))}
                  </details>
                </div>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
export function Records({ vehicle = false }) {
  const c = useCopy(),
    endpoint = vehicle ? "/health/vehicle-documents" : "/health/records",
    state = useQueryList(endpoint);
  const { user } = useAuth();
  const [previewRecord, setPreviewRecord] = useState(null);
  return (
    <>
      <PageHeading
        eyebrow={c("PRIVATE DOCUMENT VAULT", "ব্যক্তিগত নথির ভান্ডার")}
        title={
          vehicle
            ? c("Registration documents", "নিবন্ধনের নথি")
            : c("Health records", "স্বাস্থ্য রেকর্ড")
        }
        description={c(
          "Private by default. Uploads are clearly marked as self-reported.",
          "ডিফল্টভাবে ব্যক্তিগত। আপলোড করা নথি স্বপ্রদত্ত হিসেবে চিহ্নিত থাকে।",
        )}
      />
      <div className="p-grid">
        <Card title={c("Your documents", "আপনার নথি")}>
          <State state={state}>
            {(d) => (
              <>
                <Table
                  rows={d.rows}
                  columns={[
                    {
                      key: "title",
                      label: c("Document", "নথি"),
                      render: (r) => (
                        <>
                          <strong>{r.title}</strong>
                          <small>
                            {r.kind.replaceAll("_", " ")} · {date(r.eventDate)}
                          </small>
                          <p style={{ whiteSpace: "normal", maxWidth: 280 }}>
                            {r.notes}
                          </p>
                        </>
                      ),
                    },
                    {
                      key: "verification",
                      label: c("Source", "উৎস"),
                      render: (r) => <Status value={r.verification} />,
                    },
                    {
                      key: "actions",
                      label: c("Actions", "কার্যক্রম"),
                      render: (r) => (
                        <div className="p-row-actions">
                          {(r.fileName || r.publicId) && (
                            <>
                              <ActionButton
                                action={() => setPreviewRecord(r)}
                              >
                                <Eye size={13} />
                                {c("View Report", "রিপোর্ট দেখুন")}
                              </ActionButton>
                              <ActionButton
                                action={() =>
                                  downloadPrivate(
                                    `${endpoint}/${r.publicId}/file`,
                                    r.fileName || `${(r.title || "clinical_report").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
                                  )
                                }
                              >
                                <Download size={13} />
                                {c("Download", "ডাউনলোড")}
                              </ActionButton>
                            </>
                          )}
                          <ActionButton
                            confirmText={c(
                              "Remove this record from your vault and all active health passes?",
                              "ভান্ডার ও সব হেলথ পাস থেকে রেকর্ডটি সরাবেন?",
                            )}
                            action={async () => {
                              await portalRequest(`${endpoint}/${r.publicId}`, {
                                method: "DELETE",
                              });
                              state.reload();
                            }}
                          >
                            {c("Remove", "সরান")}
                          </ActionButton>
                        </div>
                      ),
                    },
                  ]}
                />
                <Pager data={d} page={state.page} setPage={state.setPage} />
              </>
            )}
          </State>
        </Card>
        <Card title={c("Add a private record", "ব্যক্তিগত রেকর্ড যোগ করুন")}>
          <Notice>
            {c(
              "PDF, PNG or JPEG · up to 8 MB. Files are encrypted in private storage and downloaded only after authorization.",
              "PDF, PNG বা JPEG · সর্বোচ্চ ৮ MB। ফাইল ব্যক্তিগত ভান্ডারে এনক্রিপ্ট করা থাকে এবং অনুমোদনের পর ডাউনলোড হয়।",
            )}
          </Notice>
          <ActionForm
            onSubmit={async (form, el) => {
              if (!form.get("file")?.size) form.delete("file");
              await portalRequest(endpoint, { method: "POST", body: form });
              el.reset();
              state.reload();
            }}
            label={c("Save record", "রেকর্ড সংরক্ষণ করুন")}
          >
            <Field
              label={c("Record title", "রেকর্ডের শিরোনাম")}
              name="title"
              required
              maxLength={150}
            />
            <Field label={c("Record type", "রেকর্ডের ধরন")}>
              <select name="kind">
                {[
                  ["prescription", "Prescription", "প্রেসক্রিপশন"],
                  ["lab_report", "Laboratory report", "পরীক্ষার রিপোর্ট"],
                  ["diagnostic", "Diagnostic result", "ডায়াগনস্টিক ফলাফল"],
                  ["document", "Document", "নথি"],
                ]
                  .filter((r) => !vehicle || r[0] === "document")
                  .map(([v, en, bn]) => (
                    <option key={v} value={v}>
                      {c(en, bn)}
                    </option>
                  ))}
              </select>
            </Field>
            <Field
              label={c("Record date", "রেকর্ডের তারিখ")}
              type="date"
              name="eventDate"
            />
            <Field label={c("Notes (optional)", "নোট (ঐচ্ছিক)")}>
              <textarea name="notes" maxLength={4000} rows={3} />
            </Field>
            <Field
              label={c("Attach a file (optional)", "ফাইল যুক্ত করুন (ঐচ্ছিক)")}
            >
              <input
                type="file"
                name="file"
                accept="application/pdf,image/png,image/jpeg"
              />
            </Field>
          </ActionForm>
        </Card>
      </div>

      {previewRecord && (
        <DiagnosticReportModal
          record={previewRecord}
          patient={user}
          onClose={() => setPreviewRecord(null)}
          onDownload={() =>
            downloadPrivate(
              `${endpoint}/${previewRecord.publicId}/file`,
              previewRecord.fileName || `${(previewRecord.title || "clinical_report").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
            )
          }
        />
      )}
    </>
  );
}
function Timeline() {
  const c = useCopy(),
    state = useQueryList("/portal/patient/timeline");
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR CARE JOURNEY", "আপনার চিকিৎসার যাত্রা")}
        title={c("Health timeline", "স্বাস্থ্য টাইমলাইন")}
        description={c(
          "Appointments, prescriptions and uploaded records, with their source clearly shown.",
          "অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন ও আপলোড করা রেকর্ড উৎসসহ দেখুন।",
        )}
      />
      <Card title={c("Your recorded history", "আপনার রেকর্ডের ইতিহাস")}>
        <State state={state}>
          {(d) => (
            <>
              {d.rows.length ? (
                <div className="p-timeline">
                  {d.rows.map((r, i) => (
                    <article key={r._id || i}>
                      <small>{date(r.date)}</small>
                      <h3>{r.title}</h3>
                      <p>{r.kind.replaceAll("_", " ")}</p>
                      <Status value={r.status || r.verification} />
                    </article>
                  ))}
                </div>
              ) : (
                <Empty />
              )}
              <Pager data={d} page={state.page} setPage={state.setPage} />
            </>
          )}
        </State>
      </Card>
    </>
  );
}
export function PrescriptionCards({
  endpoint = "/portal/patient/prescriptions",
}) {
  const c = useCopy(),
    state = useQueryList(endpoint);
  return (
    <State state={state}>
      {(d) => (
        <>
          {d.rows.length ? (
            d.rows.map((rx) => (
              <article className="p-prescription" key={rx._id}>
                <div className="p-toolbar">
                  <div>
                    <h3>{rx.prescription_number}</h3>
                    <p>
                      {rx.doctor_name} · {date(rx.createdAt)}
                    </p>
                  </div>
                  <Status
                    value={
                      rx.is_verified ? "doctor_approved" : "patient_reported"
                    }
                  />
                </div>
                {rx.diagnosis && (
                  <p>
                    {c("Diagnosis", "রোগনির্ণয়")}: {rx.diagnosis}
                  </p>
                )}
                <Table
                  rows={rx.medicines}
                  columns={[
                    { key: "medicine_name", label: c("Medicine", "ওষুধ") },
                    { key: "dosage", label: c("Dosage", "মাত্রা") },
                    { key: "duration", label: c("Duration", "সময়কাল") },
                    {
                      key: "instructions",
                      label: c("Instructions", "নির্দেশনা"),
                    },
                  ]}
                />
                {rx.advice && <p>{rx.advice}</p>}
                {rx.follow_up_date && (
                  <p>
                    {c("Follow-up", "পরবর্তী সাক্ষাৎ")}:{" "}
                    {date(rx.follow_up_date)}
                  </p>
                )}
                <ActionButton
                  action={() =>
                    downloadPrivate(
                      `/prescriptions/${rx._id}/pdf`,
                      `${rx.prescription_number}.pdf`,
                    )
                  }
                >
                  <Download size={14} />
                  {c("Download prescription", "প্রেসক্রিপশন ডাউনলোড")}
                </ActionButton>
              </article>
            ))
          ) : (
            <Empty />
          )}
          <Pager data={d} page={state.page} setPage={state.setPage} />
        </>
      )}
    </State>
  );
}
function Analytics() {
  const c = useCopy(),
    [kind, setKind] = useState("weight"),
    state = usePortal(`/health/measurements?kind=${kind}&limit=100`),
    labels = {
      weight: c("Weight (kg)", "ওজন (kg)"),
      systolic: c("Systolic blood pressure (mmHg)", "সিস্টোলিক রক্তচাপ (mmHg)"),
      diastolic: c(
        "Diastolic blood pressure (mmHg)",
        "ডায়াস্টোলিক রক্তচাপ (mmHg)",
      ),
      pulse: c("Pulse (bpm)", "নাড়ির গতি (bpm)"),
      temperature: c("Temperature (°C)", "তাপমাত্রা (°C)"),
      glucose: c("Glucose (mmol/L)", "গ্লুকোজ (mmol/L)"),
    };
  return (
    <>
      <PageHeading
        eyebrow={c("MEASURE, REFLECT, SHARE", "মাপুন, দেখুন, শেয়ার করুন")}
        title={c("Health analytics", "স্বাস্থ্য বিশ্লেষণ")}
        description={c(
          "Trends from your recorded measurements. No diagnostic interpretation is generated.",
          "আপনার রেকর্ড করা পরিমাপের প্রবণতা। কোনো রোগনির্ণয় তৈরি করা হয় না।",
        )}
      />
      <Notice>
        {c(
          "These are self-reported values. Discuss unusual readings with a qualified clinician.",
          "এগুলো আপনার দেওয়া পরিমাপ। অস্বাভাবিক ফলাফল সম্পর্কে যোগ্য চিকিৎসকের পরামর্শ নিন।",
        )}
      </Notice>
      <div className="p-grid">
        <Card
          title={labels[kind]}
          action={
            <select
              aria-label={c("Measurement type", "পরিমাপের ধরন")}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {Object.entries(labels).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          }
        >
          <State state={state}>
            {(d) => (
              <>
                <Chart
                  rows={[...d.rows].reverse().map((m) => ({
                    label: date(m.measuredAt),
                    value: m.value,
                  }))}
                />
                <Table
                  rows={d.rows.slice(0, 10)}
                  columns={[
                    {
                      key: "measuredAt",
                      label: c("Measured on", "পরিমাপের তারিখ"),
                      render: (m) => date(m.measuredAt),
                    },
                    {
                      key: "value",
                      label: c("Value", "মান"),
                      render: (m) => `${m.value} ${m.unit}`,
                    },
                    {
                      key: "source",
                      label: c("Source", "উৎস"),
                      render: () => c("Self-reported", "স্বপ্রদত্ত"),
                    },
                    {
                      key: "remove",
                      label: c("Action", "কার্যক্রম"),
                      render: (m) => (
                        <ActionButton
                          confirmText={c(
                            "Delete this measurement?",
                            "পরিমাপটি মুছবেন?",
                          )}
                          action={async () => {
                            await portalRequest(
                              `/health/measurements/${m._id}`,
                              { method: "DELETE" },
                            );
                            state.reload();
                          }}
                        >
                          {c("Delete", "মুছুন")}
                        </ActionButton>
                      ),
                    },
                  ]}
                />
              </>
            )}
          </State>
        </Card>
        <Card title={c("Record a measurement", "পরিমাপ রেকর্ড করুন")}>
          <ActionForm
            onSubmit={async (form) => {
              await portalRequest("/health/measurements", {
                method: "POST",
                body: {
                  kind,
                  value: Number(form.get("value")),
                  ...(form.get("measuredAt")
                    ? { measuredAt: form.get("measuredAt") }
                    : {}),
                },
              });
              state.reload();
            }}
          >
            <p>{labels[kind]}</p>
            <Field
              label={c("Measured value", "পরিমাপের মান")}
              type="number"
              step="any"
              name="value"
              required
            />
            <Field
              label={c("Measurement date & time", "পরিমাপের তারিখ ও সময়")}
              type="datetime-local"
              name="measuredAt"
            />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
function Settings() {
  const c = useCopy(),
    state = usePortal("/health/profile");
  return (
    <>
      <PageHeading
        eyebrow={c(
          "YOUR PROFILE, YOUR CHOICES",
          "আপনার প্রোফাইল, আপনার সিদ্ধান্ত",
        )}
        title={c("Profile & privacy", "প্রোফাইল ও গোপনীয়তা")}
      />
      <State state={state}>
        {(d) => (
          <div className="p-grid">
            <Card
              title={c(
                "Personal & emergency information",
                "ব্যক্তিগত ও জরুরি তথ্য",
              )}
            >
              <ActionForm
                onSubmit={async (form) => {
                  await portalRequest("/health/profile", {
                    method: "PATCH",
                    body: Object.fromEntries(
                      [...form].filter(
                        ([k, v]) => k !== "date_of_birth" || v !== "",
                      ),
                    ),
                  });
                  state.reload();
                }}
              >
                <div className="p-form-grid">
                  {[
                    ["name", "Full name", "পুরো নাম"],
                    ["phone", "Phone number", "ফোন নম্বর"],
                    ["address", "Address", "ঠিকানা"],
                    ["blood_group", "Blood group", "রক্তের গ্রুপ"],
                    [
                      "emergency_contact_name",
                      "Emergency contact name",
                      "জরুরি যোগাযোগের নাম",
                    ],
                    [
                      "emergency_contact_phone",
                      "Emergency contact phone",
                      "জরুরি যোগাযোগের ফোন",
                    ],
                    ["emergency_contact_relation", "Relationship", "সম্পর্ক"],
                  ].map(([k, en, bn]) => (
                    <Field
                      key={k}
                      name={k}
                      label={c(en, bn)}
                      value={d[k]}
                      required={k === "name"}
                    />
                  ))}
                  <Field
                    label={c("Date of birth", "জন্মতারিখ")}
                    name="date_of_birth"
                    type="date"
                    value={d.date_of_birth?.slice(0, 10)}
                  />
                </div>
                {[
                  ["allergies", "Allergies", "অ্যালার্জি"],
                  [
                    "existing_conditions",
                    "Existing conditions",
                    "বিদ্যমান রোগ",
                  ],
                  [
                    "current_medications",
                    "Current medications",
                    "বর্তমান ওষুধ",
                  ],
                  [
                    "previous_surgeries",
                    "Previous surgeries",
                    "আগের অস্ত্রোপচার",
                  ],
                  ["medical_history", "Medical history", "চিকিৎসার ইতিহাস"],
                ].map(([k, en, bn]) => (
                  <Field key={k} label={c(en, bn)}>
                    <textarea
                      name={k}
                      defaultValue={d[k]}
                      maxLength={4000}
                      rows={2}
                    />
                  </Field>
                ))}
              </ActionForm>
            </Card>
            <div>
              <Card title={c("Sharing permissions", "শেয়ারিংয়ের অনুমতি")}>
                <Notice>
                  {c(
                    "Records stay private until you select them in a health pass and approve a provider. You can revoke a pass immediately.",
                    "হেলথ পাসে রেকর্ড নির্বাচন করে চিকিৎসককে অনুমতি দেওয়ার আগ পর্যন্ত রেকর্ড ব্যক্তিগত থাকে। যেকোনো সময় পাস বাতিল করতে পারেন।",
                  )}
                </Notice>
                <Link className="p-primary" to="/dashboard/health-pass">
                  <ShieldCheck size={16} />
                  {c("Manage health passes", "হেলথ পাস পরিচালনা")}
                </Link>
              </Card>
              <Card
                title={c("Change your password", "পাসওয়ার্ড পরিবর্তন করুন")}
              >
                <ActionForm
                  onSubmit={async (form) => {
                    await portalRequest("/auth/change-password", {
                      method: "PUT",
                      body: {
                        currentPassword: form.get("currentPassword"),
                        newPassword: form.get("newPassword"),
                      },
                    });
                  }}
                >
                  <Field
                    label={c("Current password", "বর্তমান পাসওয়ার্ড")}
                    type="password"
                    name="currentPassword"
                    required
                    autoComplete="current-password"
                  />
                  <Field
                    label={c("New password", "নতুন পাসওয়ার্ড")}
                    type="password"
                    name="newPassword"
                    required
                    minLength={12}
                    autoComplete="new-password"
                  />
                </ActionForm>
              </Card>
            </div>
          </div>
        )}
      </State>
    </>
  );
}
export function PatientTrips() {
  const c = useCopy(),
    state = usePortal("/ambulance/live");
  return (
    <>
      <PageHeading
        eyebrow={c("TRANSPORT FOR YOUR CARE", "আপনার চিকিৎসার যাতায়াত")}
        title={c("Ambulance trips", "অ্যাম্বুলেন্স যাত্রা")}
      />
      <div className="p-grid">
        <Card title={c("Your trip history", "আপনার যাত্রার ইতিহাস")}>
          <RecordList
            endpoint="/portal/patient/trips"
            columns={[
              {
                key: "tripNumber",
                label: c("Trip", "যাত্রা"),
                render: (t) => (
                  <>
                    <strong>{t.tripNumber}</strong>
                    <small>
                      {t.pickup} → {t.destination}
                    </small>
                  </>
                ),
              },
              {
                key: "status",
                label: c("Status", "অবস্থা"),
                render: (t) => <Status value={t.status} />,
              },
              {
                key: "driver",
                label: c("Driver", "চালক"),
                render: (t) => t.driver?.name,
              },
              {
                key: "tracking",
                label: c("Tracking", "ট্র্যাকিং"),
                render: (t) =>
                  ["accepted", "arriving", "picked_up"].includes(t.status) ? (
                    <TripLocation ambulanceId={t.ambulanceId} />
                  ) : (
                    c("Unavailable", "পাওয়া যাচ্ছে না")
                  ),
              },
            ]}
          />
        </Card>
        <Card title={c("Request a vehicle", "গাড়ির অনুরোধ করুন")}>
          <Notice>
            {c(
              "Availability changes quickly. This request requires driver acceptance and is not an emergency dispatch guarantee. For urgent emergencies contact local emergency services.",
              "গাড়ির প্রাপ্যতা পরিবর্তন হতে পারে। চালকের অনুমোদনের পর অনুরোধ নিশ্চিত হবে। জরুরি প্রয়োজনে স্থানীয় জরুরি সেবায় যোগাযোগ করুন।",
            )}
          </Notice>
          <State state={state}>
            {(d) =>
              d.ambulances?.length ? (
                <ActionForm
                  onSubmit={async (form) => {
                    await portalRequest("/portal/patient/trips", {
                      method: "POST",
                      headers: { "Idempotency-Key": crypto.randomUUID() },
                      body: Object.fromEntries(form),
                    });
                    window.dispatchEvent(new Event("portal-trip-updated"));
                  }}
                  label={c("Request trip", "যাত্রার অনুরোধ")}
                >
                  <Field label={c("Available vehicle", "গাড়ি নির্বাচন")}>
                    <select name="ambulanceId">
                      {d.ambulances
                        .filter((a) => a.status === "available")
                        .map((a) => (
                          <option key={a.ambulanceId} value={a.ambulanceId}>
                            {a.providerName} · {a.vehicleNumber}
                          </option>
                        ))}
                    </select>
                  </Field>
                  {[
                    ["pickup", "Pickup address", "যাত্রী তোলার ঠিকানা"],
                    ["destination", "Destination", "গন্তব্য"],
                    ["contactName", "Contact name", "যোগাযোগের নাম"],
                    ["contactPhone", "Contact phone", "যোগাযোগের ফোন"],
                  ].map(([k, en, bn]) => (
                    <Field key={k} label={c(en, bn)} name={k} required />
                  ))}
                </ActionForm>
              ) : (
                <Empty
                  title={c(
                    "No vehicles currently available",
                    "এই মুহূর্তে কোনো গাড়ি পাওয়া যাচ্ছে না",
                  )}
                />
              )
            }
          </State>
        </Card>
      </div>
    </>
  );
}
function TripLocation({ ambulanceId }) {
  const c = useCopy(),
    [data, setData] = useState(null);
  async function refresh() {
    const result = await portalRequest(
      "/ambulance/tracking/" + encodeURIComponent(ambulanceId),
    );
    setData(result);
  }
  return (
    <div>
      <ActionButton action={refresh}>
        {c("Check assigned vehicle location", "নির্ধারিত গাড়ির অবস্থান দেখুন")}
      </ActionButton>
      {data?.currentLocation ? (
        <a
          className="p-inline-link"
          href={
            "https://www.openstreetmap.org/?mlat=" +
            data.currentLocation.latitude +
            "&mlon=" +
            data.currentLocation.longitude +
            "#map=16/" +
            data.currentLocation.latitude +
            "/" +
            data.currentLocation.longitude
          }
          target="_blank"
          rel="noreferrer"
        >
          {c("Open vehicle map", "গাড়ির মানচিত্র খুলুন")}
        </a>
      ) : (
        data && (
          <p>
            {c(
              "Driver location sharing is off or stale.",
              "চালকের অবস্থান শেয়ার বন্ধ বা পুরোনো।",
            )}
          </p>
        )
      )}
    </div>
  );
}
function PatientTelemedicine() {
  const c = useCopy();
  const [benefit, setBenefit] = useState({ eligible: true, loading: true });
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // "all" | "upcoming" | "completed"

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [benRes, consRes] = await Promise.all([
        videoConsultationsAPI.getBenefitStatus(),
        videoConsultationsAPI.getMyConsultations()
      ]);
      if (benRes?.success) {
        setBenefit({ eligible: benRes.eligible, status: benRes.status, stats: benRes.stats, loading: false });
      }
      if (consRes?.success) {
        setConsultations(consRes.consultations || []);
      }
    } catch (err) {
      console.error("Error loading telemedicine dashboard:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCancel = async (id) => {
    if (!window.confirm(c("Are you sure you want to cancel this video consultation?", "আপনি কি নিশ্চিত যে এই ভিডিও পরামর্শ বাতিল করতে চান?"))) {
      return;
    }
    try {
      const res = await videoConsultationsAPI.cancel(id, { cancellationReason: "Cancelled by patient" });
      if (res?.success) {
        alert(c("Consultation cancelled. Any free consultation benefit has been restored.", "পরামর্শ বাতিল হয়েছে। আপনার ফ্রি কনসাল্টেশন সুবিধা পুনর্বহাল করা হয়েছে।"));
        loadData();
      } else {
        alert(res?.message || "Failed to cancel.");
      }
    } catch (e) {
      alert(e.message || "Cancellation failed.");
    }
  };

  const filtered = consultations.filter((item) => {
    if (filter === "upcoming") return ["SCHEDULED", "WAITING", "IN_PROGRESS"].includes(item.status);
    if (filter === "completed") return item.status === "COMPLETED";
    return true;
  });

  return (
    <>
      <PageHeading
        eyebrow={c("TELEMEDICINE & HD VIDEO CALLS", "টেলিমেডিসিন ও ভিডিও কনসাল্টেশন")}
        title={c("My Video Consultations", "আমার ভিডিও কনসাল্টেশন")}
        action={
          <Link className="p-primary" to="/dashboard/doctors">
            <Video style={{ width: 16, height: 16, marginRight: 6, display: "inline" }} />
            {c("Book Video Consultation", "নতুন ভিডিও কল বুক করুন")}
          </Link>
        }
      />

      {/* Free 1st Video Consultation Banner */}
      {benefit.eligible ? (
        <div style={{
          background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
          border: "1.5px solid #86efac", borderRadius: "16px", padding: "18px 24px",
          marginBottom: "20px", display: "flex", alignItems: "center", justifyContent: "space-between",
          boxShadow: "0 4px 12px rgba(34, 197, 94, 0.12)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div style={{
              width: 48, height: 48, borderRadius: "14px", background: "#22c55e",
              color: "#fff", display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 4px 10px rgba(34, 197, 94, 0.3)", flexShrink: 0
            }}>
              <Sparkles style={{ width: 24, height: 24 }} />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h4 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#14532d", margin: 0 }}>
                  {c("1 Free Video Consultation Available!", "১টি ফ্রি ভিডিও কনসাল্টেশন সক্রিয়!")}
                </h4>
                <span style={{
                  fontSize: "0.65rem", fontWeight: 800, background: "#15803d",
                  color: "#fff", padding: "2px 8px", borderRadius: "99px", textTransform: "uppercase"
                }}>
                  100% Free (৳0)
                </span>
              </div>
              <p style={{ fontSize: "0.82rem", color: "#166534", margin: "4px 0 0 0" }}>
                {c(
                  "Every Niramoy patient gets exactly ONE complimentary HD video consultation with any registered specialist.",
                  "নিরাময় পরিবারের সদস্য হিসেবে যেকোনো বিশেষজ্ঞ চিকিৎসকের সাথে ১টি লাইভ ভিডিও কনসাল্টেশন সম্পূর্ণ বিনামূল্যে উপভোগ করুন।"
                )}
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/doctors"
            style={{
              background: "#0d7c6e", color: "#fff", padding: "10px 18px", borderRadius: "10px",
              fontWeight: 800, fontSize: "0.85rem", textDecoration: "none", flexShrink: 0,
              boxShadow: "0 2px 8px rgba(13, 124, 110, 0.25)"
            }}
          >
            {c("Claim Free Consultation", "ফ্রি কনসাল্টেশন নিন")}
          </Link>
        </div>
      ) : (
        <div style={{
          background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "16px",
          padding: "14px 20px", marginBottom: "20px", display: "flex", alignItems: "center",
          justifyContent: "space-between"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <ShieldCheck style={{ width: 20, height: 20, color: "#0d7c6e" }} />
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "#334155" }}>
              {c(
                "Lifetime Free Video Benefit: Used • Standard Telemedicine Active",
                "১ম ফ্রি ভিডিও সুবিধা: ব্যবহৃত হয়েছে • নিয়মিত টেলিমেডিসিন সেবা চালু রয়েছে"
              )}
            </span>
          </div>
          <span style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>
            {c("Secure SSLCommerz Payment", "সুরক্ষিত পেমেন্ট গেটওয়ে")}
          </span>
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        {[
          ["all", c("All Consultations", "সবগুলো")],
          ["upcoming", c("Upcoming & Live", "আসন্ন ও লাইভ")],
          ["completed", c("Completed History", "সম্পন্ন ইতিহাস")]
        ].map(([val, lbl]) => (
          <button
            key={val}
            onClick={() => setFilter(val)}
            style={{
              padding: "8px 16px", borderRadius: "10px", fontSize: "0.8rem", fontWeight: 700,
              border: filter === val ? "1.5px solid #0d7c6e" : "1px solid #e2e8f0",
              background: filter === val ? "rgba(13, 124, 110, 0.08)" : "#fff",
              color: filter === val ? "#0d7c6e" : "#64748b", cursor: "pointer"
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Consultations List */}
      <Card title={c("Consultation Schedule & Records", "পরামর্শের সময়সূচি ও রেকর্ড")}>
        {loading ? (
          <div style={{ padding: "32px", textAlign: "center", color: "#64748b" }}>
            <RefreshCw style={{ width: 24, height: 24, animation: "spin 1s linear infinite", margin: "0 auto 8px auto" }} />
            <div>{c("Loading video consultations...", "ভিডিও কনসাল্টেশন লোড হচ্ছে...")}</div>
          </div>
        ) : filtered.length === 0 ? (
          <Empty
            title={c("No video consultations found", "কোনো ভিডিও কনসাল্টেশন পাওয়া যায়নি")}
            subtitle={c("Schedule a 1-on-1 video call with top physicians in Rajshahi.", "রাজশাহীর শীর্ষ চিকিৎসকদের সাথে ১-অন-১ লাইভ ভিডিও পরামর্শ বুক করুন।")}
            action={
              <Link className="p-primary" to="/dashboard/doctors">
                {c("Find Doctors for Video Call", "ডাক্তার খুঁজুন")}
              </Link>
            }
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {filtered.map((item) => {
              const isLive = ["SCHEDULED", "WAITING", "IN_PROGRESS"].includes(item.status);
              const isFree = item.isFreeConsultation;
              return (
                <div
                  key={item._id}
                  style={{
                    border: isLive ? "1.5px solid #0d7c6e" : "1px solid #e2e8f0",
                    borderRadius: "14px", padding: "16px 20px", background: isLive ? "#f0fdfa" : "#fff",
                    display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between",
                    gap: "14px", boxShadow: isLive ? "0 4px 14px rgba(13, 124, 110, 0.08)" : "none"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <div style={{
                      width: 48, height: 48, borderRadius: "12px", background: "#f1f5f9",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      color: "#0d7c6e", fontWeight: 800, fontSize: "1.1rem", border: "1px solid #e2e8f0"
                    }}>
                      <Video style={{ width: 22, height: 22 }} />
                    </div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <h4 style={{ fontSize: "0.95rem", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                          {item.doctorId?.name || c("Specialist Doctor", "বিশেষজ্ঞ চিকিৎসক")}
                        </h4>
                        <span style={{
                          fontSize: "0.68rem", fontWeight: 700, padding: "2px 8px", borderRadius: "99px",
                          background: item.status === "COMPLETED" ? "#dcfce7" : item.status === "CANCELLED" ? "#fee2e2" : "#ccfbf1",
                          color: item.status === "COMPLETED" ? "#15803d" : item.status === "CANCELLED" ? "#b91c1c" : "#0d7c6e"
                        }}>
                          {item.status}
                        </span>
                        {isFree && (
                          <span style={{
                            fontSize: "0.65rem", fontWeight: 800, background: "#15803d",
                            color: "#fff", padding: "2px 6px", borderRadius: "99px"
                          }}>
                            FREE (৳0)
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: "0.78rem", color: "#64748b", margin: "3px 0 0 0" }}>
                        {item.doctorId?.specialty || c("General Telemedicine", "টেলিমেডিসিন")} • {item.duration || 15} {c("Mins", "মিনিট")} • ID: <span style={{ fontFamily: "monospace" }}>{item.consultationId}</span>
                      </p>
                      <div style={{ fontSize: "0.76rem", color: "#475569", marginTop: "4px", display: "flex", alignItems: "center", gap: "12px" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <CalendarDays style={{ width: 12, height: 12, color: "#0d7c6e" }} />
                          {date(item.scheduledAt)}
                        </span>
                        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <Clock style={{ width: 12, height: 12, color: "#0d7c6e" }} />
                          {item.timeSlot}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    {isLive && (
                      <Link
                        to={`/video-consultation/${item.consultationId || item._id}`}
                        style={{
                          background: "linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)",
                          color: "#fff", border: "none", borderRadius: "10px", padding: "10px 18px",
                          fontSize: "0.85rem", fontWeight: 800, textDecoration: "none", display: "inline-flex",
                          alignItems: "center", gap: "6px", boxShadow: "0 4px 10px rgba(13, 124, 110, 0.25)"
                        }}
                      >
                        <Video style={{ width: 14, height: 14 }} />
                        <span>{c("Join Video Room", "ভিডিও রুমে প্রবেশ করুন")}</span>
                      </Link>
                    )}

                    {item.status === "SCHEDULED" && (
                      <button
                        onClick={() => handleCancel(item._id)}
                        style={{
                          background: "#fff", color: "#b91c1c", border: "1px solid #fecaca",
                          borderRadius: "10px", padding: "8px 14px", fontSize: "0.78rem",
                          fontWeight: 700, cursor: "pointer"
                        }}
                      >
                        {c("Cancel", "বাতিল")}
                      </button>
                    )}

                    {item.status === "COMPLETED" && item.prescriptionId && (
                      <Link
                        to="/dashboard/prescriptions"
                        style={{
                          background: "#f1f5f9", color: "#0f172a", border: "1px solid #cbd5e1",
                          borderRadius: "10px", padding: "8px 14px", fontSize: "0.78rem",
                          fontWeight: 700, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px"
                        }}
                      >
                        <FileText style={{ width: 12, height: 12 }} />
                        <span>{c("View Prescription", "প্রেসক্রিপশন")}</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </>
  );
}

export default function PatientPortal({ section = "overview" }) {
  const c = useCopy();
  const [searchParams, setSearchParams] = useSearchParams();
  const paymentParam = searchParams.get("payment");
  const tabParam = searchParams.get("tab");
  const activeSection = section === "overview" && tabParam === "appointments" ? "appointments" : section;

  const paymentBanner = paymentParam ? (
    <div
      style={{
        marginBottom: 16,
        padding: "14px 18px",
        borderRadius: 12,
        border: `1.5px solid ${paymentParam === "success" ? "#22c55e" : "#ef4444"}`,
        background: paymentParam === "success" ? "#f0fdf4" : "#fef2f2",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12
      }}
    >
      <div>
        <strong style={{ color: paymentParam === "success" ? "#15803d" : "#b91c1c", display: "block" }}>
          {paymentParam === "success"
            ? c("Payment Verified & Appointment Confirmed", "পেমেন্ট সম্পন্ন ও অ্যাপয়েন্টমেন্ট নিশ্চিত হয়েছে")
            : paymentParam === "cancelled"
              ? c("Payment Cancelled", "পেমেন্ট বাতিল করা হয়েছে")
              : c("Payment Verification Failed", "পেমেন্ট যাচাই ব্যর্থ হয়েছে")}
        </strong>
        <span style={{ fontSize: "0.86rem", color: "#475569" }}>
          {paymentParam === "success"
            ? `${c("Serial", "সিরিয়াল")}: #${searchParams.get("serial") || "CONFIRMED"} · ${c("Transaction", "লেনদেন")}: ${searchParams.get("tran_id") || "OK"}`
            : searchParams.get("reason") || c("Please retry payment from your appointments table below.", "নিচের অ্যাপয়েন্টমেন্ট তালিকা থেকে আবার চেষ্টা করুন।")}
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          const next = new URLSearchParams(searchParams);
          next.delete("payment");
          next.delete("tran_id");
          next.delete("serial");
          next.delete("appointmentId");
          next.delete("reason");
          setSearchParams(next);
        }}
        style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700, color: "#64748b" }}
      >
        ✕
      </button>
    </div>
  ) : null;

  if (activeSection === "overview") return <>{paymentBanner}<Overview /></>;
  if (activeSection === "telemedicine" || activeSection === "video-consultations") return <>{paymentBanner}<PatientTelemedicine /></>;
  if (activeSection === "appointments")
    return (
      <>
        {paymentBanner}
        <PageHeading
          eyebrow={c("YOUR CARE CALENDAR", "আপনার চিকিৎসার সময়সূচি")}
          title={c("My appointments", "আমার অ্যাপয়েন্টমেন্ট")}
          action={
            <Link className="p-primary" to="/dashboard/doctors">
              {c("Book appointment", "অ্যাপয়েন্টমেন্ট নিন")}
            </Link>
          }
        />
        <Card title={c("Appointment history", "অ্যাপয়েন্টমেন্টের ইতিহাস")}>
          <AppointmentTable />
        </Card>
      </>
    );
  if (activeSection === "medicines") return <Medicines />;
  if (activeSection === "records") return <Records />;
  if (activeSection === "timeline") return <Timeline />;
  if (activeSection === "analytics") return <Analytics />;
  if (activeSection === "pass") return <HealthPass />;
  if (activeSection === "settings") return <Settings />;
  if (activeSection === "trips") return <PatientTrips />;
  if (activeSection === "tests" || activeSection === "diagnostics") return <DiagnosticTestsSection />;
  if (activeSection === "prescriptions")
    return (
      <>
        <PageHeading title={c("My prescriptions", "আমার প্রেসক্রিপশন")} />
        <Card title={c("Prescription history", "প্রেসক্রিপশনের ইতিহাস")}>
          <PrescriptionCards />
        </Card>
      </>
    );
  return (
    <>
      <PageHeading title={c("Payment history", "পেমেন্টের ইতিহাস")} />
      <Card title={c("Your transactions", "আপনার লেনদেন")}>
        <RecordList
          endpoint="/portal/patient/payments"
          columns={[
            { key: "payment_number", label: c("Reference", "রেফারেন্স") },
            {
              key: "amount",
              label: c("Amount", "পরিমাণ"),
              render: (r) => money(r.amount),
            },
            {
              key: "status",
              label: c("Status", "অবস্থা"),
              render: (r) => <Status value={r.status} />,
            },
            { key: "service_type", label: c("Service", "সেবা") },
            {
              key: "createdAt",
              label: c("Date", "তারিখ"),
              render: (r) => date(r.createdAt),
            },
          ]}
        />
      </Card>
    </>
  );
}
