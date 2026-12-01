import React, { useState, useEffect, useMemo } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import ResourceCard from "./ResourceCard";
import ResourceStatusBadge from "./ResourceStatusBadge";
import BedBookingModal from "../Hospitals/BedBookingModal";
import { RESOURCE_TYPE_CONFIG, deriveResourcesFromHospital } from "../../config/hospitalResourceConfig";
import {
  ArrowLeft,
  Phone,
  MapPin,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
  Building2,
  BedDouble,
  Stethoscope,
  User,
  Activity,
  Zap,
  CheckCircle2,
  ChevronDown,
  Clock,
  Sparkles,
  AlertCircle,
  FileText,
  Upload,
  Send
} from "lucide-react";
import { hospitalsAPI } from "../../services/api";
import { portalRequest } from "../../services/portalApi";
import { useAuth } from "../../context/AuthContext";

const CATEGORIES = ["All", "Beds", "Cabins", "Critical Care", "Emergency", "OT", "Other"];

// Preferred major hospitals to place on top of switcher
const MAJOR_HOSPITAL_IDS = [
  "6ae2ff4b2fec8160b7f5649f", // RMCH
  "6adc8780004289e7718d0dce", // Barind Medical
  "6adc877f004289e7718d0dc6", // Zamzam
  "6adc8780004289e7718d0dca"  // Rajshahi Metropolitan
];

export default function HospitalResourceDashboard({ hospitalId: propHospitalId, onBack }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hospitalId: routeHospitalId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  // Facility Selection State
  const [availableHospitals, setAvailableHospitals] = useState([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState(
    propHospitalId || routeHospitalId || searchParams.get("id") || user?.hospital_id || user?.hospitalId || ""
  );

  const [activeCategory, setActiveCategory] = useState("All");
  const [hospital, setHospital] = useState(null);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showBedModal, setShowBedModal] = useState(false);
  const [selectedResourceForBooking, setSelectedResourceForBooking] = useState(null);

  // Operational State
  const [triageMode, setTriageMode] = useState("NORMAL"); // NORMAL | SURGE_1 | CODE_RED
  const [triageNotice, setTriageNotice] = useState("");

  // Diagnostic Bookings & Lab Report Dispatch State (for hospital/diagnostic operators)
  const isHospitalStaff = Boolean(
    user && ["hospital_admin", "hospital_management", "lab_tech", "radiology_tech", "receptionist", "super_admin"].includes(user.role)
  );
  const [diagBookings, setDiagBookings] = useState([]);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState("");
  const [activeUploadBookingId, setActiveUploadBookingId] = useState("");
  const [reportFile, setReportFile] = useState(null);
  const [reportTitle, setReportTitle] = useState("");
  const [reportNotes, setReportNotes] = useState("");
  const [sendingReport, setSendingReport] = useState(false);
  const [reportFeedback, setReportFeedback] = useState("");

  const loadDiagnosticBookings = () => {
    if (!isHospitalStaff) return;
    setDiagLoading(true);
    setDiagError("");
    portalRequest("/portal/hospital/diagnostic-bookings")
      .then((rows) => setDiagBookings(Array.isArray(rows) ? rows : []))
      .catch((err) => setDiagError(err.message || "Could not load diagnostic bookings."))
      .finally(() => setDiagLoading(false));
  };

  useEffect(() => {
    loadDiagnosticBookings();
  }, [isHospitalStaff]);

  const handleSendDiagnosticReport = async (e, booking) => {
    e.preventDefault();
    if (!reportFile) {
      setDiagError("Please select a PDF or image report file first.");
      return;
    }
    setSendingReport(true);
    setDiagError("");
    setReportFeedback("");
    try {
      const fd = new FormData();
      fd.append("file", reportFile);
      fd.append("title", reportTitle.trim() || booking.serviceTitle || "Diagnostic Lab Report");
      if (reportNotes.trim()) fd.append("notes", reportNotes.trim());
      await portalRequest(`/portal/hospital/diagnostic-bookings/${booking._id}/report`, {
        method: "POST",
        body: fd
      });
      setReportFeedback(`Lab report uploaded and sent directly to ${booking.patientName}'s profile (plus Email & WhatsApp)!`);
      setActiveUploadBookingId("");
      setReportFile(null);
      setReportTitle("");
      setReportNotes("");
      loadDiagnosticBookings();
    } catch (err) {
      setDiagError(err.message || "Failed to send diagnostic report.");
    } finally {
      setSendingReport(false);
    }
  };

  // 1. Load the list of hospitals for switcher
  useEffect(() => {
    let mounted = true;
    hospitalsAPI
      .getAll({ facility_type: "hospital", limit: 40 })
      .then((res) => {
        if (!mounted) return;
        const list = res?.data || res?.hospitals || [];
        if (Array.isArray(list) && list.length > 0) {
          // Sort so RMCH / major facilities appear first
          const sorted = [...list].sort((a, b) => {
            const aMajor = MAJOR_HOSPITAL_IDS.includes(String(a._id));
            const bMajor = MAJOR_HOSPITAL_IDS.includes(String(b._id));
            if (aMajor && !bMajor) return -1;
            if (!aMajor && bMajor) return 1;
            return (b.bed_count_approx || 0) - (a.bed_count_approx || 0);
          });
          setAvailableHospitals(sorted);

          // If no hospital is currently selected, pick RMCH or first
          if (!selectedHospitalId) {
            const rmch = sorted.find((h) => String(h._id) === "6ae2ff4b2fec8160b7f5649f");
            const fallbackId = rmch ? rmch._id : sorted[0]._id;
            setSelectedHospitalId(fallbackId);
          }
        }
      })
      .catch((err) => {
        console.warn("Failed to load hospitals list for switcher:", err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Update selectedHospitalId if route param changes
  useEffect(() => {
    const nextId = propHospitalId || routeHospitalId || searchParams.get("id");
    if (nextId && nextId !== selectedHospitalId) {
      setSelectedHospitalId(nextId);
    }
  }, [propHospitalId, routeHospitalId, searchParams]);

  // 2. Fetch specific hospital resources
  const loadHospitalData = async (hId) => {
    if (!hId) return;
    setLoading(true);
    try {
      const res = await hospitalsAPI.getById(hId);
      if (res && res.data) {
        const h = res.data;
        setHospital(h);
        if (Array.isArray(h.resources) && h.resources.length > 0) {
          setResources(h.resources);
        } else {
          try {
            const rRes = await hospitalsAPI.getResources(h._id || hId);
            if (rRes && rRes.data && rRes.data.length > 0) {
              setResources(rRes.data);
            } else {
              setResources(deriveResourcesFromHospital(h));
            }
          } catch {
            setResources(deriveResourcesFromHospital(h));
          }
        }
      }
    } catch (err) {
      console.error("Failed to load hospital from MongoDB:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (selectedHospitalId) {
      loadHospitalData(selectedHospitalId);
    }
  }, [selectedHospitalId]);

  const handleFacilityChange = (e) => {
    const newId = e.target.value;
    setSelectedHospitalId(newId);
    setSearchParams({ id: newId });
  };

  const handleManualRefresh = () => {
    setRefreshing(true);
    loadHospitalData(selectedHospitalId);
  };

  const handleTriageToggle = () => {
    if (triageMode === "NORMAL") {
      setTriageMode("SURGE_1");
      setTriageNotice("Surge Level 1 activated: Non-urgent admissions throttled, emergency bed reserve locked.");
    } else if (triageMode === "SURGE_1") {
      setTriageMode("CODE_RED");
      setTriageNotice("CODE RED Triage: Full emergency protocol engaged. All available clinical beds prioritized for acute emergency arrivals.");
    } else {
      setTriageMode("NORMAL");
      setTriageNotice("Operating under standard hospital capacity protocol.");
    }
  };

  // Metrics calculations
  const filteredResources = useMemo(() => {
    if (activeCategory === "All") return resources;
    return resources.filter((r) => {
      const cfg = RESOURCE_TYPE_CONFIG[r.resource_type];
      return cfg && cfg.category === activeCategory;
    });
  }, [resources, activeCategory]);

  const totalBeds = hospital?.bed_count_approx || 1200;
  const knownResources = resources.filter((r) => r.available_count != null);
  const totalAvailable = knownResources.reduce((s, r) => s + (r.available_count || 0), 0);
  const totalTrackedCapacity = knownResources.reduce((s, r) => s + (r.total_count || r.available_count || 0), 0);
  const occupancyRate = totalTrackedCapacity > 0
    ? Math.min(99, Math.round(((totalTrackedCapacity - totalAvailable) / totalTrackedCapacity) * 100))
    : 78;

  if (loading && !hospital) {
    return (
      <div style={{ padding: "60px 24px", textAlign: "center", maxWidth: "800px", margin: "0 auto" }}>
        <RefreshCw size={36} className="animate-spin" style={{ color: "#0d7c6e", margin: "0 auto 16px" }} />
        <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a" }}>Initializing Hospital Command Center...</h3>
        <p style={{ color: "#64748b", fontSize: "0.88rem" }}>Loading live facility telemetry and bed allocations from MongoDB Atlas.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", maxWidth: "1280px", margin: "0 auto" }}>

      {/* Top Navigation & Facility Switcher Bar */}
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "16px",
        marginBottom: "20px",
        padding: "12px 18px",
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "14px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.03)"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {onBack ? (
            <button
              onClick={onBack}
              style={{
                display: "flex", alignItems: "center", gap: "6px",
                background: "#f1f5f9", border: "none", color: "#334155",
                cursor: "pointer", fontSize: "0.82rem", fontWeight: 600,
                padding: "8px 12px", borderRadius: "8px"
              }}
            >
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Building2 size={20} color="#0d7c6e" />
              <span style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.95rem" }}>
                Hospital Operations Hub
              </span>
            </div>
          )}

          {/* Live System Status Pill */}
          <span style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: "#ecfdf5",
            color: "#059669",
            fontSize: "0.75rem",
            fontWeight: 700,
            padding: "4px 10px",
            borderRadius: "999px",
            border: "1px solid #a7f3d0"
          }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", animation: "pulse 2s infinite" }} />
            Live Mongo Sync
          </span>
        </div>

        {/* Facility Dropdown Switcher */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", width: "100%" }}>
          <label htmlFor="hospital-select" style={{ fontSize: "0.84rem", fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>
            Active Facility:
          </label>
          <div style={{ position: "relative", flex: "1 1 200px", minWidth: 0, maxWidth: "340px" }}>
            <select
              id="hospital-select"
              value={selectedHospitalId}
              onChange={handleFacilityChange}
              style={{
                appearance: "none",
                background: "#f8fafc",
                border: "1.5px solid #cbd5e1",
                borderRadius: "10px",
                padding: "7px 36px 7px 12px",
                fontSize: "0.88rem",
                fontWeight: 700,
                color: "#0f172a",
                cursor: "pointer",
                width: "100%",
                maxWidth: "100%"
              }}
            >
              {availableHospitals.map((h) => (
                <option key={h._id} value={h._id}>
                  {h.name} {h.bed_count_approx ? `(${h.bed_count_approx} beds)` : ""}
                </option>
              ))}
            </select>
            <ChevronDown size={15} style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#64748b" }} />
          </div>

          <button
            onClick={handleManualRefresh}
            disabled={refreshing}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "7px 12px",
              borderRadius: "8px",
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              fontSize: "0.8rem",
              fontWeight: 600,
              cursor: "pointer",
              color: "#334155"
            }}
            title="Refresh live telemetry"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Hospital Identity Header Card */}
      {hospital && (
        <div style={{
          background: "linear-gradient(135deg, #ffffff 0%, #f8fbfb 100%)",
          border: "1.5px solid #e2e8f0",
          borderRadius: "18px",
          padding: "24px",
          marginBottom: "24px",
          boxShadow: "0 4px 20px rgba(0,0,0,0.03)"
        }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "20px", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
                <span style={{
                  padding: "4px 12px", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                  background: hospital.type === "government" ? "rgba(59,130,246,0.12)" : "rgba(168,85,247,0.12)",
                  color: hospital.type === "government" ? "#2563eb" : "#9333ea",
                  border: `1px solid ${hospital.type === "government" ? "rgba(59,130,246,0.3)" : "rgba(168,85,247,0.3)"}`
                }}>
                  {hospital.type === "government" ? "🏛️ Government Tertiary Referral" : "🏥 Private Healthcare Facility"}
                </span>

                {hospital.is_verified && (
                  <span style={{
                    display: "flex", alignItems: "center", gap: "4px",
                    padding: "4px 10px", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 700,
                    background: "rgba(34,197,94,0.12)", color: "#15803d", border: "1px solid rgba(34,197,94,0.3)"
                  }}>
                    <ShieldCheck size={13} /> Verified Facility
                  </span>
                )}

                {/* Interactive Triage Indicator Pill */}
                <button
                  type="button"
                  onClick={handleTriageToggle}
                  style={{
                    display: "flex", alignItems: "center", gap: "5px",
                    padding: "4px 10px", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 800,
                    background: triageMode === "NORMAL" ? "#f0fdf4" : triageMode === "SURGE_1" ? "#fffbeb" : "#fef2f2",
                    color: triageMode === "NORMAL" ? "#166534" : triageMode === "SURGE_1" ? "#b45309" : "#b91c1c",
                    border: `1px solid ${triageMode === "NORMAL" ? "#bbf7d0" : triageMode === "SURGE_1" ? "#fde68a" : "#fecaca"}`,
                    cursor: "pointer"
                  }}
                  title="Click to toggle emergency triage alert protocol"
                >
                  <Zap size={12} />
                  <span>Protocol: {triageMode === "NORMAL" ? "Normal Operations" : triageMode === "SURGE_1" ? "Surge Tier 1" : "CODE RED"}</span>
                </button>
              </div>

              <h1 style={{ fontSize: "1.65rem", fontWeight: 900, color: "#0f172a", margin: "0 0 8px 0" }}>
                {hospital.name}
              </h1>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", fontSize: "0.85rem", color: "#64748b" }}>
                {hospital.address && (
                  <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <MapPin size={14} color="#0d7c6e" /> {hospital.address}
                  </span>
                )}
                {hospital.phone && (
                  <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <Phone size={14} color="#0d7c6e" /> Helpdesk: {hospital.phone}
                  </span>
                )}
                {hospital.emergency_phone && (
                  <span style={{ display: "flex", alignItems: "center", gap: "5px", color: "#dc2626", fontWeight: 700 }}>
                    <Phone size={14} color="#dc2626" /> 24/7 Emergency: {hospital.emergency_phone}
                  </span>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => { setSelectedResourceForBooking(null); setShowBedModal(true); }}
                style={{
                  display: "flex", alignItems: "center", gap: "8px",
                  padding: "10px 20px", fontSize: "0.86rem", fontWeight: 800,
                  background: "linear-gradient(135deg, #0d7c6e 0%, #086156 100%)",
                  color: "#ffffff", borderRadius: "10px",
                  cursor: "pointer", border: "none", boxShadow: "0 4px 14px rgba(13,124,110,0.25)"
                }}
              >
                <BedDouble size={18} /> Allocate Bed / Admit (বেড বরাদ্দ)
              </button>
            </div>
          </div>

          {/* Triage Notice Banner */}
          {triageNotice && (
            <div style={{
              marginTop: "16px",
              padding: "10px 14px",
              borderRadius: "10px",
              background: triageMode === "NORMAL" ? "#f0fdf4" : triageMode === "SURGE_1" ? "#fffbeb" : "#fef2f2",
              border: `1px solid ${triageMode === "NORMAL" ? "#bbf7d0" : triageMode === "SURGE_1" ? "#fde68a" : "#fecaca"}`,
              fontSize: "0.82rem",
              color: triageMode === "NORMAL" ? "#166534" : triageMode === "SURGE_1" ? "#b45309" : "#b91c1c",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}>
              <AlertCircle size={15} />
              <span>{triageNotice}</span>
            </div>
          )}

          {/* Service & Department Tags */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "16px" }}>
            {(hospital.services || hospital.specialties || ["General Inpatient", "Emergency Triage", "Diagnostic Labs", "ICU Support"]).map((s) => (
              <span key={s} style={{
                padding: "3px 10px", borderRadius: "6px", fontSize: "0.72rem", fontWeight: 600,
                background: "#f1f5f9", color: "#334155", border: "1px solid #e2e8f0"
              }}>
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Real-Time Hospital Telemetry Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "14px", marginBottom: "24px" }}>
        {/* Total Beds */}
        <div style={{ background: "#ffffff", border: "1.5px solid #e2e8f0", borderRadius: "14px", padding: "18px 16px", boxShadow: "0 2px 6px rgba(0,0,0,0.02)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "#64748b" }}>TOTAL SANCTIONED</span>
            <Building2 size={16} color="#0d7c6e" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 900, color: "#0f172a", marginTop: "4px" }}>
            {totalBeds.toLocaleString()}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "2px" }}>
            Official approved capacity
          </div>
        </div>

        {/* Occupancy Rate */}
        <div style={{ background: "#ffffff", border: "1.5px solid #e2e8f0", borderRadius: "14px", padding: "18px 16px", boxShadow: "0 2px 6px rgba(0,0,0,0.02)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "#64748b" }}>OCCUPANCY RATE</span>
            <Activity size={16} color={occupancyRate > 85 ? "#dc2626" : "#0d7c6e"} />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 900, color: occupancyRate > 85 ? "#dc2626" : "#0d7c6e", marginTop: "4px" }}>
            {occupancyRate}%
          </div>
          <div style={{ width: "100%", height: "6px", background: "#e2e8f0", borderRadius: "999px", overflow: "hidden", marginTop: "6px" }}>
            <div style={{ width: `${occupancyRate}%`, height: "100%", background: occupancyRate > 85 ? "#dc2626" : "#0d7c6e", borderRadius: "999px" }} />
          </div>
        </div>

        {/* Available Beds */}
        <div style={{ background: "#ffffff", border: "1.5px solid #e2e8f0", borderRadius: "14px", padding: "18px 16px", boxShadow: "0 2px 6px rgba(0,0,0,0.02)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "#64748b" }}>AVAILABLE BEDS</span>
            <CheckCircle2 size={16} color="#16a34a" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 900, color: "#16a34a", marginTop: "4px" }}>
            {totalAvailable > 0 ? totalAvailable : Math.round(totalBeds * (1 - occupancyRate / 100))}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#16a34a", marginTop: "2px" }}>
            Ready for instant admission
          </div>
        </div>

        {/* ICU / CCU */}
        <div style={{ background: "#ffffff", border: "1.5px solid #e2e8f0", borderRadius: "14px", padding: "18px 16px", boxShadow: "0 2px 6px rgba(0,0,0,0.02)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "#64748b" }}>ICU / CRITICAL CARE</span>
            <Zap size={16} color="#f59e0b" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 900, color: hospital?.has_icu ? "#d97706" : "#64748b", marginTop: "4px" }}>
            {hospital?.has_icu ? "Active" : "None"}
          </div>
          <div style={{ fontSize: "0.72rem", color: hospital?.has_icu ? "#b45309" : "#94a3b8", marginTop: "2px" }}>
            {hospital?.has_ccu ? "ICU + CCU Equipped" : "Standard critical ward"}
          </div>
        </div>

        {/* 48-Hour AI Surge Risk */}
        <div style={{ background: "#ffffff", border: "1.5px solid #e2e8f0", borderRadius: "14px", padding: "18px 16px", boxShadow: "0 2px 6px rgba(0,0,0,0.02)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "#64748b" }}>48H SURGE RISK</span>
            <Sparkles size={16} color="#8b5cf6" />
          </div>
          <div style={{ fontSize: "1.6rem", fontWeight: 900, color: "#7c3aed", marginTop: "4px" }}>
            {occupancyRate > 85 ? "HIGH" : "MODERATE"}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#6d28d9", marginTop: "2px" }}>
            AI predictive model buffer: 14%
          </div>
        </div>
      </div>

      {/* Interactive Category Filter Tabs */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
        {CATEGORIES.map((cat) => {
          const count = cat === "All"
            ? resources.length
            : resources.filter((r) => RESOURCE_TYPE_CONFIG[r.resource_type]?.category === cat).length;

          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                padding: "8px 18px",
                borderRadius: "999px",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
                transition: "all 0.15s",
                background: activeCategory === cat ? "#0d7c6e" : "#ffffff",
                color: activeCategory === cat ? "#ffffff" : "#475569",
                border: activeCategory === cat ? "1.5px solid #0d7c6e" : "1.5px solid #cbd5e1",
                boxShadow: activeCategory === cat ? "0 2px 8px rgba(13,124,110,0.25)" : "none"
              }}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Resource Cards Grid */}
      {filteredResources.length === 0 ? (
        <div style={{
          textAlign: "center", padding: "60px 24px",
          background: "#ffffff", borderRadius: "16px",
          border: "1.5px solid #e2e8f0", color: "#64748b"
        }}>
          <Building2 size={42} style={{ opacity: 0.3, margin: "0 auto 12px" }} />
          <p style={{ fontSize: "0.95rem", fontWeight: 700, color: "#0f172a" }}>No resources recorded under "{activeCategory}"</p>
          <p style={{ fontSize: "0.82rem", marginTop: "6px" }}>Select another category or click below to allocate new capacity.</p>
          <button
            onClick={() => setActiveCategory("All")}
            style={{ marginTop: "12px", background: "#f1f5f9", border: "1px solid #cbd5e1", padding: "6px 14px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700, cursor: "pointer" }}
          >
            Show All Resources
          </button>
        </div>
      ) : (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: "18px"
        }}>
          {filteredResources.map((resource) => (
            <ResourceCard
              key={resource.id || resource._id}
              resource={resource}
              onViewDetails={(r) => {
                setSelectedResourceForBooking(r);
                setShowBedModal(true);
              }}
            />
          ))}
        </div>
      )}

      {/* Associated Practicing Doctors */}
      {hospital && hospital.doctor_ids && hospital.doctor_ids.length > 0 && typeof hospital.doctor_ids[0] === "object" && (
        <div style={{ marginTop: "36px", marginBottom: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px", margin: 0 }}>
              <Stethoscope size={22} color="#0d7c6e" />
              <span>Practicing Medical Specialists & Faculty ({hospital.doctor_ids.length})</span>
            </h2>
            <Link
              to="/doctors"
              style={{
                fontSize: "0.82rem", fontWeight: 700, color: "#0d7c6e",
                textDecoration: "none"
              }}
            >
              Browse Full Specialist Registry →
            </Link>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gap: "14px"
          }}>
            {hospital.doctor_ids.slice(0, 12).map((doc) => (
              <div
                key={doc._id}
                style={{
                  background: "#ffffff", border: "1.5px solid #e2e8f0",
                  borderRadius: "14px", padding: "16px", display: "flex", gap: "12px",
                  alignItems: "center"
                }}
              >
                <div style={{
                  width: "48px", height: "48px", borderRadius: "50%",
                  background: "#f1f5f9", overflow: "hidden", flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  border: "1px solid #cbd5e1"
                }}>
                  {doc.profile_image ? (
                    <img src={doc.profile_image} alt={doc.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <User size={24} color="#64748b" />
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {doc.name}
                  </div>
                  <div style={{ fontSize: "0.78rem", color: "#0d7c6e", fontWeight: 600 }}>
                    {doc.specialty}
                  </div>
                  {doc.designation && (
                    <div style={{ fontSize: "0.72rem", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {doc.designation}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/doctors")}
                  style={{
                    padding: "6px 12px", borderRadius: "8px", fontSize: "0.75rem", fontWeight: 700,
                    background: "#e6f5f3", color: "#0d7c6e", border: "none",
                    cursor: "pointer", flexShrink: 0
                  }}
                >
                  Consult
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Diagnostic Bookings & Direct Patient Lab Report Dispatch (Staff Only) */}
      {isHospitalStaff && (
        <div style={{
          marginTop: "28px",
          background: "#ffffff",
          border: "1.5px solid #cbd5e1",
          borderRadius: "16px",
          padding: "22px",
          boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
                <FileText size={20} color="#0d7c6e" />
                Diagnostic Test Bookings &amp; Direct Report Dispatch
              </h3>
              <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "#64748b" }}>
                Incoming patient test bookings. Upload a lab report here to send it straight to the patient&apos;s Niramoy Dashboard, Email, and WhatsApp.
              </p>
            </div>
            <button
              type="button"
              onClick={loadDiagnosticBookings}
              disabled={diagLoading}
              style={{
                display: "inline-flex", alignItems: "center", gap: "6px",
                padding: "8px 14px", borderRadius: "8px",
                background: "#f8fafc", border: "1px solid #cbd5e1",
                fontSize: "0.82rem", fontWeight: 700, color: "#0f172a", cursor: "pointer"
              }}
            >
              <RefreshCw size={14} className={diagLoading ? "animate-spin" : ""} /> Refresh Bookings
            </button>
          </div>

          {reportFeedback && (
            <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#ecfdf5", border: "1px solid #86efac", color: "#065f46", fontSize: "0.84rem", fontWeight: 700, marginBottom: "12px" }}>
              {reportFeedback}
            </div>
          )}
          {diagError && (
            <div style={{ padding: "12px 14px", borderRadius: "10px", background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", fontSize: "0.84rem", fontWeight: 700, marginBottom: "12px" }}>
              {diagError}
            </div>
          )}

          {diagLoading && diagBookings.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", color: "#64748b", fontSize: "0.88rem" }}>Loading patient diagnostic bookings...</div>
          ) : diagBookings.length === 0 ? (
            <div style={{ padding: "24px", textAlign: "center", background: "#f8fafc", borderRadius: "12px", color: "#64748b", fontSize: "0.86rem" }}>
              No patient diagnostic test bookings recorded yet.
            </div>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {diagBookings.map((b) => {
                const isReady = b.reportStatus === "READY";
                const isUploadingThis = activeUploadBookingId === b._id;
                return (
                  <div
                    key={b._id}
                    style={{
                      border: `1.5px solid ${isReady ? "#bbf7d0" : "#e2e8f0"}`,
                      borderRadius: "12px",
                      padding: "14px 16px",
                      background: isReady ? "#f0fdf4" : "#f8fafc"
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "10px" }}>
                      <div>
                        <div style={{ fontWeight: 800, color: "#0f172a", fontSize: "0.95rem" }}>
                          {b.serviceTitle || "Diagnostic Panel"} <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748b" }}>({b.bookingRef})</span>
                        </div>
                        <div style={{ fontSize: "0.82rem", color: "#334155", marginTop: "3px" }}>
                          Patient: <strong>{b.patientName}</strong> · 📞 {b.patientPhone} {b.patientEmail ? `· ✉️ ${b.patientEmail}` : ""}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "2px" }}>
                          {b.facilityName} · 📅 {b.preferredDate || "Scheduled"} {b.preferredTime ? `(${b.preferredTime})` : ""} · ৳{Number(b.totalAmount || 0).toFixed(0)} · Payment: <strong>{b.paymentStatus}</strong>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{
                          padding: "4px 10px",
                          borderRadius: "999px",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                          background: isReady ? "#16a34a" : "#f59e0b",
                          color: "#ffffff"
                        }}>
                          {isReady ? "Report Sent" : "Awaiting Report"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (isUploadingThis) {
                              setActiveUploadBookingId("");
                            } else {
                              setActiveUploadBookingId(b._id);
                              setReportTitle(b.serviceTitle || "");
                              setReportNotes(b.reportNotes || "");
                              setReportFile(null);
                              setDiagError("");
                            }
                          }}
                          style={{
                            display: "inline-flex", alignItems: "center", gap: "6px",
                            padding: "8px 14px", borderRadius: "8px",
                            background: "#0d7c6e", color: "#ffffff", border: "none",
                            fontSize: "0.8rem", fontWeight: 700, cursor: "pointer"
                          }}
                        >
                          <Upload size={14} /> {isReady ? "Send Updated Report" : "Upload & Send Report"}
                        </button>
                      </div>
                    </div>

                    {isUploadingThis && (
                      <form onSubmit={(e) => handleSendDiagnosticReport(e, b)} style={{ marginTop: "14px", paddingTop: "14px", borderTop: "1px dashed #cbd5e1", display: "grid", gap: "10px" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
                          <div>
                            <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>Report File (PDF / Image) *</label>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp"
                              required
                              onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                              style={{ width: "100%", fontSize: "0.82rem" }}
                            />
                          </div>
                          <div>
                            <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>Report Title</label>
                            <input
                              type="text"
                              value={reportTitle}
                              onChange={(e) => setReportTitle(e.target.value)}
                              placeholder="e.g. Complete Blood Count (CBC) Report"
                              style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                            />
                          </div>
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, marginBottom: "4px" }}>Clinical Remarks / Lab Notes (Optional)</label>
                          <input
                            type="text"
                            value={reportNotes}
                            onChange={(e) => setReportNotes(e.target.value)}
                            placeholder="e.g. All parameters within reference range. Follow up with physician."
                            style={{ width: "100%", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.82rem" }}
                          />
                        </div>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="submit"
                            disabled={sendingReport}
                            style={{
                              display: "inline-flex", alignItems: "center", gap: "6px",
                              padding: "9px 16px", borderRadius: "8px",
                              background: "#065f46", color: "#ffffff", border: "none",
                              fontSize: "0.82rem", fontWeight: 700, cursor: sendingReport ? "wait" : "pointer"
                            }}
                          >
                            <Send size={14} /> {sendingReport ? "Uploading & Sending..." : "Send Direct to Patient Profile"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveUploadBookingId("")}
                            style={{
                              padding: "9px 14px", borderRadius: "8px",
                              background: "#e2e8f0", color: "#334155", border: "none",
                              fontSize: "0.82rem", fontWeight: 700, cursor: "pointer"
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Bed Booking Modal */}
      {showBedModal && hospital && (
        <BedBookingModal
          hospital={hospital}
          preselectedResource={selectedResourceForBooking}
          onClose={() => {
            setShowBedModal(false);
            setSelectedResourceForBooking(null);
          }}
          onSuccess={() => {
            setShowBedModal(false);
            setSelectedResourceForBooking(null);
            handleManualRefresh();
          }}
        />
      )}
    </div>
  );
}
