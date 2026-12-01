import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import HospitalResourceDashboard from "../HospitalResource/HospitalResourceDashboard";
import { 
  Search, Filter, MapPin, Phone, ShieldCheck, ChevronRight, Building2, 
  Ambulance, AlertTriangle, Stethoscope, Clock, Sparkles, Navigation, 
  Star, ExternalLink, Activity, Bed, CheckCircle2, XCircle, HeartPulse, 
  Calendar, Info, Compass, X, Globe, Mail, Droplet, Pill, Syringe, Baby
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useLanguage } from "../../i18n";
import { hospitalsAPI } from "../../services/api";
import HeroImageCrossfade from "../Common/HeroImageCrossfade";
import LocationFallbackBar from "../Common/LocationFallbackBar";
import {
  buildDirectionsUrl,
  clearSavedLocation,
  formatGeolocationError,
  handleDirectionsClick,
  haversineDistanceKm,
  isValidCoord,
  readSavedLocation,
  requestUserLocation,
  saveUserLocation
} from "../../utils/geolocation";

const HOSPITAL_CAROUSEL_IMAGES = [
  {
    src: '/assets/healthcare/facility-hospital-exterior-1.jpg',
    alt: 'Modern multi-specialty hospital exterior in Rajshahi',
    badge: 'Tertiary Care Medical Center',
    subtext: '80+ Hospitals'
  },
  {
    src: '/assets/healthcare/facility-modern-hospital-1.jpg',
    alt: 'State-of-the-art clinical inpatient facilities',
    badge: 'Advanced Inpatient Facilities',
    subtext: 'RMCH & Private'
  },
  {
    src: '/assets/healthcare/patient-care-compassion-1.jpg',
    alt: 'Compassionate hospital nursing and post-operative recovery',
    badge: 'Dedicated Nursing & Recovery',
    subtext: '24/7 Care'
  },
  {
    src: '/assets/healthcare/emergency-icu-resuscitation-1.jpg',
    alt: 'Critical care ICU and emergency trauma unit',
    badge: 'Emergency ICU & Trauma Care',
    subtext: 'Life Support'
  }
];

const TYPE_OPTIONS = ["All Types", "government", "private", "ngo"];

const SPECIALTY_OPTIONS = [
  "All Specialties",
  "Cardiology",
  "Neurology",
  "Nephrology",
  "General Surgery",
  "Gynecology & Obstetrics",
  "Pediatrics",
  "Orthopedics",
  "Ophthalmology",
  "Oncology",
  "Urology",
  "ENT"
];

const BED_OPTIONS = [
  { label: "Any Capacity", value: 0 },
  { label: "50+ Beds", value: 50 },
  { label: "100+ Beds", value: 100 },
  { label: "500+ Beds", value: 500 }
];

function formatKm(km) {
  if (km == null || isNaN(km)) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

// ═══════════════════════════════════════════════════════════════════════════
// HOSPITAL DETAIL MODAL
// ═══════════════════════════════════════════════════════════════════════════
function HospitalDetailModal({ hospital, userCoords, onClose, onViewResources }) {
  const { isBangla, formatNumber } = useLanguage();

  // Close on Escape & Lock body scroll
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  if (!hospital) return null;

  const specialties = hospital.specialties || hospital.services || [];
  const imagingServices = hospital.imaging_diagnostic_services || [];
  const wards = hospital.wards_and_cabins || {};

  const directionsTarget = {
    lat: hospital.latitude,
    lng: hospital.longitude,
    origin: userCoords,
    googleMapsUrl: hospital.google_maps_url,
    name: hospital.name,
    area: hospital.area,
    address: hospital.address
  };
  const directionsUrl = buildDirectionsUrl(directionsTarget);

  const facilitiesList = [
    { label: isBangla ? "জরুরী বিভাগ (২৪/৭)" : "Emergency (24/7)", active: hospital.has_emergency, icon: AlertTriangle, color: "#dc2626" },
    { label: isBangla ? "ব্লাড ব্যাংক" : "Blood Bank", active: hospital.has_blood_bank, icon: Droplet, color: "#e11d48" },
    { label: isBangla ? "ফার্মেসি" : "Pharmacy", active: hospital.has_pharmacy, icon: Pill, color: "#0d9488" },
    { label: isBangla ? "ডায়াগনস্টিক ল্যাব" : "Diagnostics", active: hospital.has_diagnostic, icon: Activity, color: "#0284c7" },
    { label: isBangla ? "অ্যাম্বুলেন্স" : "Ambulance", active: hospital.has_ambulance, icon: Ambulance, color: "#ea580c" },
    { label: isBangla ? "ডায়ালাইসিস ইউনিট" : "Dialysis Unit", active: hospital.has_dialysis, icon: Syringe, color: "#7c3aed" },
    { label: isBangla ? "অপারেশন থিয়েটার (OT)" : "Operation Theater", active: hospital.has_ot, icon: HeartPulse, color: "#2563eb" },
    { label: isBangla ? "মাতৃত্ব ও নবজাতক যত্ন" : "Maternity Care", active: hospital.has_maternity, icon: Baby, color: "#db2777" }
  ];

  const modalContent = (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 99999,
        background: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px 16px",
        boxSizing: "border-box",
        overflowY: "auto"
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--bg-card)",
          borderRadius: "20px",
          width: "100%",
          maxWidth: "860px",
          maxHeight: "min(92vh, 880px)",
          margin: "auto",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1)",
          border: "1px solid var(--border-default)",
          overflow: "hidden"
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div style={{
          padding: "20px 24px",
          borderBottom: "1px solid var(--border-default)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "16px",
          background: "var(--bg-card)",
          flexShrink: 0
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}>
              <span style={{
                padding: "3px 10px", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 700,
                background: hospital.type === "government" ? "rgba(59,130,246,0.15)" : hospital.type === "ngo" ? "rgba(16,185,129,0.15)" : "rgba(168,85,247,0.15)",
                color: hospital.type === "government" ? "#3b82f6" : hospital.type === "ngo" ? "#10b981" : "#a855f7",
                border: `1px solid ${hospital.type === "government" ? "rgba(59,130,246,0.3)" : hospital.type === "ngo" ? "rgba(16,185,129,0.3)" : "rgba(168,85,247,0.3)"}`
              }}>
                {hospital.type === "government" ? (isBangla ? "সরকারি হাসপাতাল" : "Government Hospital") : hospital.type === "ngo" ? (isBangla ? "এনজিও / ট্রাস্ট" : "NGO / Trust Hospital") : (isBangla ? "বেসরকারি হাসপাতাল" : "Private Hospital")}
              </span>

              {hospital.is_verified && (
                <span style={{
                  display: "flex", alignItems: "center", gap: "4px",
                  padding: "3px 10px", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 700,
                  background: "rgba(34,197,94,0.12)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.3)"
                }}>
                  <ShieldCheck size={13} /> {isBangla ? "যাচাইকৃত সুবিধা" : "Verified Facility"}
                </span>
              )}

              {hospital.open_status && (
                <span style={{
                  display: "flex", alignItems: "center", gap: "4px",
                  padding: "3px 10px", borderRadius: "999px", fontSize: "0.72rem", fontWeight: 700,
                  background: "rgba(14,165,233,0.12)", color: "#0284c7", border: "1px solid rgba(14,165,233,0.3)"
                }}>
                  <Clock size={12} /> {hospital.open_status}
                </span>
              )}
            </div>

            <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "var(--text-primary)", lineHeight: 1.25, margin: 0 }}>
              {hospital.name}
            </h2>

            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "6px", fontSize: "0.84rem", color: "var(--text-muted)" }}>
              <MapPin size={14} style={{ color: "var(--primary)", flexShrink: 0 }} />
              <span>{hospital.address || `${hospital.area || 'Rajshahi'}, Bangladesh`}</span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close modal"
            style={{
              background: "var(--bg-badge)", border: "none", borderRadius: "50%",
              width: "38px", height: "38px", display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", color: "var(--text-muted)", transition: "background 0.15s", flexShrink: 0
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div style={{ padding: "24px", overflowY: "auto", flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", gap: "22px" }}>
          
          {/* Rating, Quick Contact & Navigation Banner */}
          <div style={{
            background: "var(--bg-badge)", borderRadius: "14px", padding: "16px 20px",
            display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "14px"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
              {hospital.google_rating ? (
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <div style={{
                    background: "#fef08a", color: "#854d0e", fontWeight: 900, fontSize: "0.95rem",
                    padding: "4px 8px", borderRadius: "6px", display: "flex", alignItems: "center", gap: "4px"
                  }}>
                    <Star size={15} fill="#ca8a04" color="#ca8a04" />
                    {hospital.google_rating}
                  </div>
                  <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    ({hospital.google_review_count || 0} {isBangla ? "গুগল রিভিউ" : "Google reviews"})
                  </span>
                </div>
              ) : (
                <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  {isBangla ? "গুগল রেটিং তালিকাভুক্ত নেই" : "Rating not listed"}
                </span>
              )}

              {(hospital.google_maps_url || hospital.address || hospital.name) && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => handleDirectionsClick(e, directionsTarget)}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "4px",
                    fontSize: "0.8rem", fontWeight: 700, color: "var(--primary)", textDecoration: "none"
                  }}
                >
                  <Navigation size={13} /> {isBangla ? "গুগল ম্যাপে দিকনির্দেশনা" : "Directions on Google Maps"}
                </a>
              )}
            </div>

            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {hospital.phone && (
                <a
                  href={`tel:${hospital.phone}`}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    padding: "8px 14px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700,
                    background: "#0284c7", color: "white", textDecoration: "none"
                  }}
                >
                  <Phone size={13} /> {hospital.phone}
                </a>
              )}
              {hospital.emergency_phone && hospital.emergency_phone !== hospital.phone && (
                <a
                  href={`tel:${hospital.emergency_phone}`}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    padding: "8px 14px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700,
                    background: "#dc2626", color: "white", textDecoration: "none"
                  }}
                >
                  <AlertTriangle size={13} /> {isBangla ? "জরুরী:" : "Emergency:"} {hospital.emergency_phone}
                </a>
              )}
              {hospital.website && (
                <a
                  href={hospital.website.startsWith("http") ? hospital.website : `https://${hospital.website}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    padding: "8px 14px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700,
                    background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-default)", textDecoration: "none"
                  }}
                >
                  <Globe size={13} style={{ color: "var(--primary)" }} /> {isBangla ? "ওয়েবসাইট" : "Website"}
                </a>
              )}
              {hospital.email && (
                <a
                  href={`mailto:${hospital.email}`}
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "6px",
                    padding: "8px 14px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700,
                    background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-default)", textDecoration: "none"
                  }}
                >
                  <Mail size={13} style={{ color: "var(--primary)" }} /> {hospital.email}
                </a>
              )}
              <a
                href={directionsUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => handleDirectionsClick(e, directionsTarget)}
                style={{
                  display: "inline-flex", alignItems: "center", gap: "6px",
                  padding: "8px 14px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700,
                  background: "var(--primary)", color: "white", textDecoration: "none"
                }}
              >
                <Navigation size={13} /> {isBangla ? "দিকনির্দেশ পান" : "Get Directions"}
              </a>
            </div>
          </div>

          {/* Description / Overview */}
          {hospital.description && (
            <div>
              <h4 style={{ fontSize: "0.92rem", fontWeight: 800, color: "var(--text-primary)", marginBottom: "8px" }}>
                {isBangla ? "হাসপাতাল পরিচিতি" : "Hospital Overview"}
              </h4>
              <p style={{ fontSize: "0.86rem", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
                {hospital.description}
              </p>
            </div>
          )}

          {/* Capacity & Critical Care Units */}
          <div style={{
            background: "var(--bg-card)", border: "1.5px solid var(--border-default)",
            borderRadius: "14px", padding: "18px 20px"
          }}>
            <h4 style={{
              fontSize: "0.94rem", fontWeight: 800, color: "var(--text-primary)",
              display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px"
            }}>
              <Bed size={17} style={{ color: "var(--primary)" }} />
              {isBangla ? "শয্যা ও আইসিইউ ধারণক্ষমতা" : "Bed Capacity & Critical Care Units"}
            </h4>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "12px", marginBottom: "14px" }}>
              <div style={{ background: "var(--bg-badge)", padding: "12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>
                  {isBangla ? "মোট শয্যা" : "Total Capacity"}
                </span>
                <div style={{ fontSize: "1.25rem", fontWeight: 900, color: "var(--primary)", marginTop: "2px" }}>
                  {hospital.bed_capacity_total ? `${formatNumber(hospital.bed_capacity_total)} Beds` : (hospital.bed_count_approx ? `~${formatNumber(hospital.bed_count_approx)} Beds` : (isBangla ? "যাচাই করা হয়নি" : "Not verified"))}
                </div>
              </div>

              <div style={{ background: "var(--bg-badge)", padding: "12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>
                  {isBangla ? "আইসিইউ (ICU)" : "ICU Unit"}
                </span>
                <div style={{ fontSize: "1.05rem", fontWeight: 800, color: hospital.has_icu ? "#16a34a" : "var(--text-muted)", marginTop: "2px", display: "flex", alignItems: "center", gap: "4px" }}>
                  {hospital.has_icu ? <CheckCircle2 size={16} color="#16a34a" /> : <XCircle size={16} />}
                  {hospital.has_icu ? (isBangla ? "উপলব্ধ" : "Available") : (isBangla ? "নেই" : "Unavailable")}
                </div>
              </div>

              <div style={{ background: "var(--bg-badge)", padding: "12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>
                  {isBangla ? "সিসিইউ (CCU)" : "CCU Unit"}
                </span>
                <div style={{ fontSize: "1.05rem", fontWeight: 800, color: hospital.has_ccu ? "#16a34a" : "var(--text-muted)", marginTop: "2px", display: "flex", alignItems: "center", gap: "4px" }}>
                  {hospital.has_ccu ? <CheckCircle2 size={16} color="#16a34a" /> : <XCircle size={16} />}
                  {hospital.has_ccu ? (isBangla ? "উপলব্ধ" : "Available") : (isBangla ? "নেই" : "Unavailable")}
                </div>
              </div>

              <div style={{ background: "var(--bg-badge)", padding: "12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>
                  {isBangla ? "এনআইসিইউ (NICU)" : "NICU Unit"}
                </span>
                <div style={{ fontSize: "1.05rem", fontWeight: 800, color: hospital.has_nicu ? "#16a34a" : "var(--text-muted)", marginTop: "2px", display: "flex", alignItems: "center", gap: "4px" }}>
                  {hospital.has_nicu ? <CheckCircle2 size={16} color="#16a34a" /> : <XCircle size={16} />}
                  {hospital.has_nicu ? (isBangla ? "উপলব্ধ" : "Available") : (isBangla ? "নেই" : "Unavailable")}
                </div>
              </div>

              <div style={{ background: "var(--bg-badge)", padding: "12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", fontWeight: 700 }}>
                  {isBangla ? "এইচডিইউ (HDU)" : "HDU Unit"}
                </span>
                <div style={{ fontSize: "1.05rem", fontWeight: 800, color: hospital.has_hdu ? "#16a34a" : "var(--text-muted)", marginTop: "2px", display: "flex", alignItems: "center", gap: "4px" }}>
                  {hospital.has_hdu ? <CheckCircle2 size={16} color="#16a34a" /> : <XCircle size={16} />}
                  {hospital.has_hdu ? (isBangla ? "উপলব্ধ" : "Available") : (isBangla ? "নেই" : "Unavailable")}
                </div>
              </div>
            </div>

            {/* Wards Breakdown */}
            {(wards.general_wards || wards.private_cabins || wards.vip_cabins) && (
              <div style={{ borderTop: "1px dashed var(--border-default)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.82rem" }}>
                {wards.general_wards && (
                  <div><strong>{isBangla ? "জেনারেল ওয়ার্ড:" : "General Wards:"}</strong> <span style={{ color: "var(--text-secondary)" }}>{wards.general_wards}</span></div>
                )}
                {wards.private_cabins && (
                  <div><strong>{isBangla ? "প্রাইভেট কেবিন:" : "Private Cabins:"}</strong> <span style={{ color: "var(--text-secondary)" }}>{wards.private_cabins}</span></div>
                )}
                {wards.vip_cabins && (
                  <div><strong>{isBangla ? "ভিআইপি কেবিন:" : "VIP Cabins:"}</strong> <span style={{ color: "var(--text-secondary)" }}>{wards.vip_cabins}</span></div>
                )}
              </div>
            )}
          </div>

          {/* Key Facilities Grid */}
          <div>
            <h4 style={{
              fontSize: "0.94rem", fontWeight: 800, color: "var(--text-primary)",
              display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px"
            }}>
              <Sparkles size={16} style={{ color: "var(--primary)" }} />
              {isBangla ? "অন্যান্য সেবা ও সুবিধা সমূহ" : "Key Facilities & Specialized Services"}
            </h4>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "10px" }}>
              {facilitiesList.map((item, idx) => {
                const IconComponent = item.icon;
                return (
                  <div
                    key={idx}
                    style={{
                      display: "flex", alignItems: "center", gap: "8px",
                      padding: "10px 14px", borderRadius: "10px",
                      background: item.active ? "var(--bg-badge)" : "transparent",
                      border: `1px solid ${item.active ? "var(--border-default)" : "rgba(148, 163, 184, 0.2)"}`,
                      opacity: item.active ? 1 : 0.45
                    }}
                  >
                    <IconComponent size={16} style={{ color: item.active ? item.color : "var(--text-muted)", flexShrink: 0 }} />
                    <span style={{ fontSize: "0.8rem", fontWeight: item.active ? 700 : 500, color: "var(--text-primary)" }}>
                      {item.label}
                    </span>
                    {item.active && <CheckCircle2 size={13} color="#16a34a" style={{ marginLeft: "auto" }} />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Specialties & Clinical Departments */}
          {specialties.length > 0 && (
            <div>
              <h4 style={{
                fontSize: "0.94rem", fontWeight: 800, color: "var(--text-primary)",
                display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px"
              }}>
                <Stethoscope size={16} style={{ color: "var(--primary)" }} />
                {isBangla ? "চিকিৎসা বিভাগ ও বিশেষজ্ঞ ডিপার্টমেন্ট" : "Clinical Departments & Medical Specialties"}
              </h4>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {specialties.map(spec => (
                  <span
                    key={spec}
                    style={{
                      padding: "5px 12px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 600,
                      background: "var(--bg-badge)", color: "var(--text-primary)",
                      border: "1px solid var(--border-default)"
                    }}
                  >
                    {spec}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Imaging & Diagnostic Equipment */}
          {imagingServices.length > 0 && (
            <div>
              <h4 style={{
                fontSize: "0.94rem", fontWeight: 800, color: "var(--text-primary)",
                display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px"
              }}>
                <Activity size={16} style={{ color: "var(--primary)" }} />
                {isBangla ? "ডায়াগনস্টিক ও ইমেজিং সুবিধা" : "Diagnostic & Advanced Imaging Facilities"}
              </h4>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                {imagingServices.map(srv => (
                  <span
                    key={srv}
                    style={{
                      padding: "5px 12px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 600,
                      background: "rgba(13,148,136,0.08)", color: "var(--primary)",
                      border: "1px solid rgba(13,148,136,0.25)"
                    }}
                  >
                    {srv}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Visiting Hours & Admission Info */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
            {hospital.visiting_hours && (
              <div style={{ background: "var(--bg-badge)", padding: "14px", borderRadius: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                  <Clock size={15} style={{ color: "var(--primary)" }} />
                  {isBangla ? "রোগী পরিদর্শনের সময়" : "Visiting Hours"}
                </div>
                <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)", marginTop: "6px", lineHeight: 1.4 }}>
                  {hospital.visiting_hours}
                </div>
              </div>
            )}

            {hospital.admission_info && (
              <div style={{ background: "var(--bg-badge)", padding: "14px", borderRadius: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                  <Building2 size={15} style={{ color: "var(--primary)" }} />
                  {isBangla ? "ভর্তি সংক্রান্ত তথ্য" : "Admission Information"}
                </div>
                <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)", marginTop: "6px", lineHeight: 1.4 }}>
                  {hospital.admission_info}
                </div>
              </div>
            )}

            <div style={{ background: "var(--bg-badge)", padding: "14px", borderRadius: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "0.82rem", color: "var(--text-primary)" }}>
                <Info size={15} style={{ color: "var(--primary)" }} />
                {isBangla ? "তথ্যের উৎস ও নির্ভরযোগ্যতা" : "Provenance & Verification"}
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "6px", display: "flex", flexDirection: "column", gap: "3px" }}>
                <div><strong>Source:</strong> {hospital.source_url ? <a href={hospital.source_url} target="_blank" rel="noreferrer" style={{ color: "var(--primary)" }}>{hospital.source_url.replace(/https?:\/\/(www\.)?/, '').slice(0, 32)}...</a> : (hospital.google_maps_url ? 'Google Maps Official Listing' : 'Verified Directory')}</div>
                <div><strong>Verified Date:</strong> {hospital.last_verified_date || '2026-10-28'}</div>
                <div><strong>Quality Status:</strong> <span style={{ color: "#16a34a", fontWeight: 700 }}>{hospital.data_quality_status || 'Verified'}</span></div>
              </div>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div style={{
          padding: "16px 24px",
          borderTop: "1px solid var(--border-default)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          background: "var(--bg-card)",
          flexShrink: 0
        }}>
          <button
            onClick={onClose}
            style={{
              padding: "9px 20px", borderRadius: "8px", fontSize: "0.84rem", fontWeight: 700,
              background: "transparent", color: "var(--text-secondary)",
              border: "1px solid var(--border-default)", cursor: "pointer"
            }}
          >
            {isBangla ? "বন্ধ করুন" : "Close"}
          </button>

          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => handleDirectionsClick(e, directionsTarget)}
              style={{
                padding: "9px 16px", borderRadius: "8px", fontSize: "0.84rem", fontWeight: 700,
                background: "var(--bg-badge)", color: "var(--text-primary)", border: "1px solid var(--border-default)",
                textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px"
              }}
            >
              <Navigation size={14} style={{ color: "var(--primary)" }} />
              {isBangla ? "দিকনির্দেশ" : "Directions"}
            </a>

            <button
              onClick={() => {
                onClose();
                onViewResources && onViewResources(hospital._id || hospital.id);
              }}
              style={{
                padding: "9px 18px", borderRadius: "8px", fontSize: "0.84rem", fontWeight: 700,
                background: "var(--primary)", color: "white", border: "none", cursor: "pointer",
                display: "flex", alignItems: "center", gap: "6px",
                boxShadow: "0 4px 12px rgba(13, 148, 136, 0.25)"
              }}
            >
              <Building2 size={15} />
              {isBangla ? "লাইভ শয্যা ও রিসোর্স ড্যাশবোর্ড" : "Live Bed Resources"}
            </button>
          </div>
        </div>

      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalContent, document.body) : null;
}

// ═══════════════════════════════════════════════════════════════════════════
// HOSPITAL CARD COMPONENT
// ═══════════════════════════════════════════════════════════════════════════
function HospitalCard({ hospital, userCoords, onView, onOpenModal }) {
  const { isBangla, formatNumber } = useLanguage();
  const doctorCount = hospital.doctor_count || (Array.isArray(hospital.doctor_ids) ? hospital.doctor_ids.length : 0);
  const specialties = hospital.specialties || hospital.services || [];

  const distanceKm = userCoords && isValidCoord(hospital.latitude, hospital.longitude)
    ? haversineDistanceKm(userCoords.lat, userCoords.lng, hospital.latitude, hospital.longitude)
    : hospital.distanceKm;

  const distanceLabel = formatKm(distanceKm);

  const directionsTarget = {
    lat: hospital.latitude,
    lng: hospital.longitude,
    origin: userCoords,
    googleMapsUrl: hospital.google_maps_url,
    name: hospital.name,
    area: hospital.area,
    address: hospital.address
  };
  const directionsUrl = buildDirectionsUrl(directionsTarget);

  return (
    <div
      style={{
        background: "var(--bg-card)",
        border: "1.5px solid var(--border-default)",
        borderRadius: "14px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        transition: "border-color 0.2s, box-shadow 0.2s, transform 0.2s",
        cursor: "pointer",
        position: "relative"
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = "var(--primary)";
        e.currentTarget.style.boxShadow = "0 6px 24px rgba(0,0,0,0.18)";
        e.currentTarget.style.transform = "translateY(-2px)";
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = "var(--border-default)";
        e.currentTarget.style.boxShadow = "none";
        e.currentTarget.style.transform = "translateY(0)";
      }}
      onClick={() => onOpenModal && onOpenModal(hospital)}
    >
      {/* Top Row: Type & Verification Badges */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" }}>
            <span style={{
              padding: "2px 8px", borderRadius: "999px", fontSize: "0.68rem", fontWeight: 700,
              background: hospital.type === "government" ? "rgba(59,130,246,0.15)" : hospital.type === "ngo" ? "rgba(16,185,129,0.15)" : "rgba(168,85,247,0.15)",
              color: hospital.type === "government" ? "#3b82f6" : hospital.type === "ngo" ? "#10b981" : "#a855f7",
              border: `1px solid ${hospital.type === "government" ? "rgba(59,130,246,0.3)" : hospital.type === "ngo" ? "rgba(16,185,129,0.3)" : "rgba(168,85,247,0.3)"}`
            }}>
              {hospital.type === "government" ? (isBangla ? "সরকারি" : "Government") : hospital.type === "ngo" ? (isBangla ? "এনজিও" : "NGO") : (isBangla ? "বেসরকারি" : "Private")}
            </span>

            {hospital.is_verified && (
              <span style={{
                display: "flex", alignItems: "center", gap: "3px",
                padding: "2px 8px", borderRadius: "999px", fontSize: "0.68rem", fontWeight: 700,
                background: "rgba(34,197,94,0.1)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.3)"
              }}>
                <ShieldCheck size={11} /> {isBangla ? "যাচাইকৃত" : "Verified"}
              </span>
            )}

            {hospital.google_rating && (
              <span style={{
                display: "flex", alignItems: "center", gap: "3px",
                padding: "2px 8px", borderRadius: "999px", fontSize: "0.68rem", fontWeight: 800,
                background: "#fef9c3", color: "#854d0e", border: "1px solid #fde047"
              }}>
                <Star size={11} fill="#ca8a04" color="#ca8a04" />
                {hospital.google_rating} ({hospital.google_review_count || 0})
              </span>
            )}

            {doctorCount > 0 && (
              <span style={{
                display: "flex", alignItems: "center", gap: "3px",
                padding: "2px 8px", borderRadius: "999px", fontSize: "0.68rem", fontWeight: 700,
                background: "rgba(13,148,136,0.12)", color: "var(--primary)", border: "1px solid rgba(13,148,136,0.25)"
              }}>
                <Stethoscope size={11} /> {isBangla ? `${formatNumber(doctorCount)} জন চিকিৎসক` : `${doctorCount} Doctors`}
              </span>
            )}
          </div>

          <h3 style={{ fontSize: "1.08rem", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1.3 }}>
            {hospital.name}
          </h3>
        </div>
        <ChevronRight size={18} style={{ color: "var(--text-muted)", flexShrink: 0, marginTop: "4px" }} />
      </div>

      {/* Location & Contact */}
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "0.78rem", color: "var(--text-muted)" }}>
          <MapPin size={12} style={{ flexShrink: 0, color: "var(--primary)" }} />
          {hospital.address || (hospital.area ? `${hospital.area}, Rajshahi` : "Rajshahi, Bangladesh")}
        </span>
        {hospital.phone ? (
          <span style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "0.78rem", color: "var(--text-muted)" }}>
            <Phone size={12} style={{ flexShrink: 0, color: "#0284c7" }} />
            <a
              href={`tel:${hospital.phone}`}
              onClick={e => e.stopPropagation()}
              style={{ color: "inherit", textDecoration: "none", fontWeight: 600 }}
            >
              {hospital.phone}
            </a>
          </span>
        ) : (
          <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", opacity: 0.6 }}>
            {isBangla ? "ফোন নম্বর তালিকাভুক্ত নেই" : "Phone not listed"}
          </span>
        )}
      </div>

      {/* Visiting Hours if available */}
      {hospital.visiting_hours && (
        <div style={{
          display: "flex", alignItems: "center", gap: "5px",
          fontSize: "0.72rem", color: "var(--text-muted)",
          background: "var(--bg-badge)", padding: "4px 8px", borderRadius: "6px"
        }}>
          <Clock size={11} style={{ flexShrink: 0, color: "var(--primary)" }} />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {hospital.visiting_hours}
          </span>
        </div>
      )}

      {/* Specialties Pills */}
      {specialties.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
          {specialties.slice(0, 3).map(spec => (
            <span key={spec} style={{
              padding: "2px 6px", borderRadius: "4px", fontSize: "0.65rem", fontWeight: 600,
              background: "var(--bg-badge)", color: "var(--text-secondary)",
              border: "1px solid var(--border-default)"
            }}>
              {spec}
            </span>
          ))}
          {specialties.length > 3 && (
            <span style={{
              padding: "2px 6px", borderRadius: "4px", fontSize: "0.65rem", fontWeight: 700,
              background: "rgba(13,148,136,0.08)", color: "var(--primary)"
            }}>
              +{specialties.length - 3} {isBangla ? "আরও" : "more"}
            </span>
          )}
        </div>
      )}

      {/* Capability Badges */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "auto" }}>
        {[
          { key: "has_icu",        label: isBangla ? "আইসিইউ" : "ICU",         color: "#f59e0b" },
          { key: "has_ccu",        label: isBangla ? "সিসিইউ" : "CCU",         color: "#f59e0b" },
          { key: "has_nicu",       label: isBangla ? "এনআইসিইউ" : "NICU",      color: "#f59e0b" },
          { key: "has_emergency",  label: isBangla ? "জরুরী সেবা" : "Emergency",   color: "#ef4444" },
          { key: "has_blood_bank", label: isBangla ? "ব্লাড ব্যাংক" : "Blood Bank", color: "#f43f5e" },
          { key: "has_ambulance",  label: isBangla ? "অ্যাম্বুলেন্স" : "Ambulance", color: "#3b82f6" },
          { key: "has_dialysis",   label: isBangla ? "ডায়ালাইসিস" : "Dialysis",   color: "#06b6d4" },
          { key: "has_diagnostic", label: isBangla ? "ডায়াগনস্টিক" : "Diagnostic", color: "#8b5cf6" }
        ].filter(f => hospital[f.key]).map(f => (
          <span key={f.key} style={{
            padding: "2px 7px", borderRadius: "5px", fontSize: "0.65rem", fontWeight: 700,
            background: `${f.color}18`, color: f.color, border: `1px solid ${f.color}40`
          }}>{f.label}</span>
        ))}
      </div>

      {/* Bed Count */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "var(--text-muted)" }}>
        {hospital.bed_capacity_total ? (
          <span style={{ fontWeight: 700, color: "var(--primary)" }}>
            🛏️ {hospital.bed_capacity_total.toLocaleString()} {isBangla ? "টি শয্যা (অনুমোদিত)" : "Sanctioned Beds"}
          </span>
        ) : hospital.bed_count_approx ? (
          <span>
            ~{hospital.bed_count_approx.toLocaleString()} {isBangla ? "টি শয্যা (আনুমানিক)" : "beds (approx.)"}
          </span>
        ) : (
          <span style={{ opacity: 0.6 }}>
            {isBangla ? "শয্যা: যাচাই করা হয়নি" : "Beds: Not verified"}
          </span>
        )}

        {distanceLabel && (
          <span style={{
            display: "inline-flex", alignItems: "center", gap: "3px",
            fontSize: "0.74rem", fontWeight: 700, color: "#16a34a",
            background: "#f0fdf4", padding: "2px 7px", borderRadius: "6px"
          }}>
            📍 {distanceLabel}
          </span>
        )}
      </div>

      {/* Action Buttons */}
      <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
        <button
          type="button"
          onClick={e => { e.stopPropagation(); onOpenModal && onOpenModal(hospital); }}
          style={{
            flex: 1, padding: "9px 12px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 700,
            background: "var(--bg-badge)", color: "var(--text-primary)", border: "1px solid var(--border-default)",
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px"
          }}
        >
          <Info size={14} style={{ color: "var(--primary)" }} /> {isBangla ? "বিস্তারিত" : "Details"}
        </button>

        <button
          type="button"
          onClick={e => { e.stopPropagation(); onView && onView(hospital._id || hospital.id); }}
          style={{
            flex: 1, padding: "9px 12px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 700,
            background: "var(--primary)", color: "white", border: "none", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px"
          }}
        >
          <Building2 size={14} /> {isBangla ? "শয্যা ও রিসোর্স" : "Live Beds"}
        </button>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={e => { e.stopPropagation(); handleDirectionsClick(e, directionsTarget); }}
          aria-label={`Get directions to ${hospital.name}`}
          style={{
            display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "5px",
            padding: "9px 12px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 700,
            background: "#f1f5f9", color: "#1e293b", border: "1px solid var(--border-default)",
            textDecoration: "none", cursor: "pointer"
          }}
        >
          <Navigation size={13} style={{ color: "var(--primary)" }} /> {isBangla ? "ম্যাপ" : "Map"}
        </a>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN HOSPITAL SEARCH PAGE
// ═══════════════════════════════════════════════════════════════════════════
export default function HospitalSearchPage({ onViewHospital }) {
  const { isBangla, formatNumber } = useLanguage();
  const [activeHospitalId, setActiveHospitalId] = useState(null);
  const [selectedHospitalForModal, setSelectedHospitalForModal] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedArea, setSelectedArea] = useState("All Areas");
  const [selectedType, setSelectedType] = useState("All Types");
  const [selectedSpecialty, setSelectedSpecialty] = useState("All Specialties");
  const [minBeds, setMinBeds] = useState(0);
  const [sortBy, setSortBy] = useState("recommended");

  // Facility Toggles
  const [filterICU, setFilterICU] = useState(false);
  const [filterCCU, setFilterCCU] = useState(false);
  const [filterNICU, setFilterNICU] = useState(false);
  const [filterDialysis, setFilterDialysis] = useState(false);
  const [filterEmergency, setFilterEmergency] = useState(false);
  const [filterVerified, setFilterVerified] = useState(false);

  // Live Location
  const [searchParams, setSearchParams] = useSearchParams();
  const [paymentNotice, setPaymentNotice] = useState(null);
  const [userCoords, setUserCoords] = useState(() => readSavedLocation());
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState(null);

  useEffect(() => {
    const pStatus = searchParams.get("payment");
    if (!pStatus) return;
    setPaymentNotice({
      status: pStatus,
      tranId: searchParams.get("tran_id") || "",
      reason: searchParams.get("reason") || ""
    });
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("payment");
      next.delete("tran_id");
      next.delete("reason");
      return next;
    }, { replace: true });
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    hospitalsAPI.getAll({ facility_type: "hospital", limit: 300 })
      .then(res => {
        if (!mounted) return;
        if (res && res.data && Array.isArray(res.data)) {
          setHospitals(res.data);
        } else {
          setHospitals([]);
        }
      })
      .catch((err) => {
        console.error("Failed to load hospitals from MongoDB:", err);
        if (!mounted) return;
        setHospitals([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => { mounted = false; };
  }, []);

  const handleShareLocation = async () => {
    setGeoLoading(true);
    setGeoError(null);
    try {
      const coords = await requestUserLocation({ timeout: 10000, maximumAge: 60000 });
      setUserCoords(coords);
      setSortBy("distance");
    } catch (err) {
      setGeoError(formatGeolocationError(err, isBangla));
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSelectAreaPreset = (preset) => {
    const saved = saveUserLocation({
      lat: preset.lat,
      lng: preset.lng,
      presetId: preset.id,
      source: 'preset',
      labelEn: preset.labelEn,
      labelBn: preset.labelBn
    });
    if (saved) {
      setUserCoords(saved);
      setGeoError(null);
      setSortBy("distance");
    }
  };

  // Compute area distribution with center counts
  const areaCounts = useMemo(() => {
    const counts = { "All Areas": hospitals.length };
    hospitals.forEach(h => {
      const a = (h.area || "Rajshahi City").trim();
      counts[a] = (counts[a] || 0) + 1;
    });
    return counts;
  }, [hospitals]);

  const availableAreas = useMemo(() => {
    const list = Object.keys(areaCounts).filter(a => a !== "All Areas").sort();
    return ["All Areas", ...list];
  }, [areaCounts]);

  const handleHospitalSelect = (id) => {
    if (onViewHospital) {
      onViewHospital(id);
    } else {
      setActiveHospitalId(id);
    }
  };

  if (activeHospitalId) {
    return (
      <HospitalResourceDashboard
        hospitalId={activeHospitalId}
        onBack={() => setActiveHospitalId(null)}
      />
    );
  }

  // Filtering Logic
  let filtered = hospitals.filter(h => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const nameMatch = h.name && h.name.toLowerCase().includes(q);
      const areaMatch = h.area && h.area.toLowerCase().includes(q);
      const addressMatch = h.address && h.address.toLowerCase().includes(q);
      const specMatch = Array.isArray(h.specialties) && h.specialties.some(s => s.toLowerCase().includes(q));
      if (!nameMatch && !areaMatch && !addressMatch && !specMatch) return false;
    }
    if (selectedArea !== "All Areas" && h.area !== selectedArea) return false;
    if (selectedType !== "All Types" && h.type !== selectedType) return false;
    if (selectedSpecialty !== "All Specialties" && !(Array.isArray(h.specialties) && h.specialties.some(s => s.toLowerCase().includes(selectedSpecialty.toLowerCase())))) return false;
    if (minBeds > 0 && (h.bed_capacity_total || h.bed_count_approx || 0) < minBeds) return false;
    if (filterICU && !h.has_icu) return false;
    if (filterCCU && !h.has_ccu) return false;
    if (filterNICU && !h.has_nicu) return false;
    if (filterDialysis && !h.has_dialysis) return false;
    if (filterEmergency && !h.has_emergency) return false;
    if (filterVerified && !h.is_verified) return false;
    return true;
  });

  // Sorting Logic
  filtered.sort((a, b) => {
    if (sortBy === "distance" && userCoords) {
      const distA = haversineDistanceKm(userCoords.lat, userCoords.lng, a.latitude, a.longitude) ?? 9999;
      const distB = haversineDistanceKm(userCoords.lat, userCoords.lng, b.latitude, b.longitude) ?? 9999;
      return distA - distB;
    }
    if (sortBy === "rating") {
      return (b.google_rating || 0) - (a.google_rating || 0) || (b.google_review_count || 0) - (a.google_review_count || 0);
    }
    if (sortBy === "reviews") {
      return (b.google_review_count || 0) - (a.google_review_count || 0);
    }
    if (sortBy === "beds") {
      const bedsA = a.bed_capacity_total || a.bed_count_approx || 0;
      const bedsB = b.bed_capacity_total || b.bed_count_approx || 0;
      return bedsB - bedsA;
    }
    if (sortBy === "alpha") {
      return (a.name || "").localeCompare(b.name || "");
    }
    // Default recommended: verified first, doctor count, rating
    return (b.is_verified ? 1 : 0) - (a.is_verified ? 1 : 0) || (b.google_rating || 0) - (a.google_rating || 0);
  });

  const govCount = hospitals.filter(h => h.type === "government").length;
  const privateCount = hospitals.filter(h => h.type === "private").length;
  const totalVerified = hospitals.filter(h => h.is_verified).length;
  const totalDoctorsLinked = hospitals.reduce((sum, h) => sum + (h.doctor_count || h.doctor_ids?.length || 0), 0);

  return (
    <div style={{ padding: "24px", maxWidth: "1240px", margin: "0 auto" }}>
      {paymentNotice && (
        <div style={{
          marginBottom: "18px",
          padding: "14px 20px",
          borderRadius: "12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          background: paymentNotice.status === "success" ? "#ecfdf5" : "#fef2f2",
          border: `1.5px solid ${paymentNotice.status === "success" ? "#34d399" : "#fca5a5"}`,
          color: paymentNotice.status === "success" ? "#065f46" : "#991b1b",
          fontWeight: 700,
          fontSize: "0.88rem"
        }}>
          <div>
            {paymentNotice.status === "success"
              ? (isBangla
                  ? `হাসপাতাল বেড বুকিং পেমেন্ট সফল হয়েছে! (${paymentNotice.tranId}) PDF রসিদ আপনার ইমেইল ও হোয়াটসঅ্যাপে পাঠানো হয়েছে।`
                  : `Hospital bed booking payment confirmed! (${paymentNotice.tranId}) PDF receipt sent via Email & WhatsApp.`)
              : (isBangla
                  ? `পেমেন্ট সম্পন্ন হয়নি (${paymentNotice.status}${paymentNotice.reason ? `: ${paymentNotice.reason}` : ""})। আবার চেষ্টা করুন।`
                  : `Bed booking payment was not completed (${paymentNotice.status}${paymentNotice.reason ? `: ${paymentNotice.reason}` : ""}). Please try again.`)}
          </div>
          <button
            type="button"
            onClick={() => setPaymentNotice(null)}
            style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 800, color: "inherit" }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Modern Airy Hospital Hero with 1s Smooth Crossfade Animation */}
      <div
        style={{
          borderRadius: '24px',
          padding: '32px 32px 36px',
          background: 'linear-gradient(135deg, #f0fdf4 0%, #f0fdfa 45%, #f8fafc 100%)',
          border: '1px solid rgba(13, 124, 110, 0.16)',
          boxShadow: '0 12px 35px -8px rgba(13, 124, 110, 0.08), 0 4px 12px rgba(15, 23, 42, 0.03)',
          position: 'relative',
          overflow: 'hidden',
          marginBottom: '24px'
        }}
      >
        <div style={{
          position: 'absolute', top: -50, right: -50, width: 240, height: 240,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(13, 148, 136, 0.08) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} />

        <div className="niramoy-hero-split" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 0.95fr)', alignItems: 'center', gap: '32px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 14px',
                borderRadius: '9999px',
                background: '#ffffff',
                color: '#0d7c6e',
                border: '1px solid rgba(13, 124, 110, 0.22)',
                fontSize: '0.76rem',
                fontWeight: 800,
                letterSpacing: '0.03em',
                boxShadow: '0 2px 6px rgba(13, 124, 110, 0.06)'
              }}>
                <Sparkles size={13} color="#0d7c6e" />
                {isBangla ? '৮০+ ভেরিফাইড হাসপাতাল' : '80+ Verified Hospitals'}
              </span>

              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 14px',
                borderRadius: '9999px',
                background: '#ffffff',
                color: '#dc2626',
                border: '1px solid rgba(220, 38, 38, 0.22)',
                fontSize: '0.76rem',
                fontWeight: 800,
                letterSpacing: '0.03em',
                boxShadow: '0 2px 6px rgba(220, 38, 38, 0.06)'
              }}>
                <HeartPulse size={13} color="#dc2626" />
                {isBangla ? '২৪/৭ জরুরি ও আইসিইউ কেয়ার' : '24/7 Emergency & ICU'}
              </span>
            </div>

            <h1 style={{
              fontSize: 'clamp(1.85rem, 3.2vw, 2.5rem)',
              fontWeight: 900,
              fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
              color: '#0f2a42',
              lineHeight: 1.2,
              letterSpacing: '-0.03em',
              margin: '0 0 10px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <Building2 size={32} style={{ color: '#0d7c6e', flexShrink: 0 }} />
              <span>
                {isBangla ? 'রাজশাহীর হাসপাতাল ও স্বাস্থ্যকেন্দ্র' : 'Hospitals in Rajshahi'}
              </span>
            </h1>

            <p style={{
              fontSize: '0.92rem',
              color: '#475569',
              lineHeight: 1.6,
              margin: '0 0 20px',
              fontWeight: 500
            }}>
              {isBangla
                ? 'সরকারি ও বেসরকারি হাসপাতাল, মোট বেড সংখ্যা, আইসিইউ ইউনিট, ২৪/৭ জরুরি সেবা এবং লাইভ গুগল ম্যাপস নেভিগেশন এক নজরে দেখুন।'
                : 'Browse verified government & private hospitals, total bed capacity, ICU units, 24/7 emergency facilities, and live Google Maps navigation across Rajshahi.'}
            </p>

            {/* Location & Quick CTA */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                onClick={handleShareLocation}
                disabled={geoLoading}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '8px',
                  padding: '10px 18px', borderRadius: '12px', fontSize: '0.84rem', fontWeight: 800,
                  background: userCoords ? 'rgba(34,197,94,0.14)' : '#0d7c6e',
                  color: userCoords ? '#16a34a' : '#ffffff',
                  border: userCoords ? '1.5px solid #22c55e' : 'none',
                  cursor: geoLoading ? 'not-allowed' : 'pointer',
                  boxShadow: userCoords ? 'none' : '0 4px 14px rgba(13,124,110,0.25)'
                }}
              >
                <Compass size={16} className={geoLoading ? 'animate-spin' : ''} />
                {geoLoading
                  ? (isBangla ? 'অবস্থান খোঁজা হচ্ছে...' : 'Locating GPS...')
                  : userCoords
                  ? (userCoords.source === 'preset'
                    ? (isBangla ? `✓ ${userCoords.labelBn}` : `✓ Near ${userCoords.labelEn}`)
                    : (isBangla ? '✓ লাইভ লোকেশন সক্রিয়' : '✓ Live Location Active'))
                  : (isBangla ? 'আমার অবস্থান শেয়ার করুন' : 'Share My Location')}
              </button>
              {userCoords && (
                <button
                  type="button"
                  onClick={() => { clearSavedLocation(); setUserCoords(null); setSortBy("recommended"); }}
                  style={{
                    padding: '9px 14px', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 700,
                    background: '#ffffff', color: '#64748b', border: '1.5px solid #e2e8f0', cursor: 'pointer'
                  }}
                >
                  {isBangla ? 'রিসেট' : 'Reset'}
                </button>
              )}
            </div>
            <LocationFallbackBar
              errorMessage={geoError}
              isBangla={isBangla}
              locating={geoLoading}
              onRetryGps={handleShareLocation}
              onSelectPreset={handleSelectAreaPreset}
              onDismiss={() => setGeoError(null)}
              activePresetId={userCoords?.presetId || null}
            />
          </div>

          {/* Right Column: HeroImageCrossfade (4 unique hospital images, 1s smooth transition) */}
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
            <div style={{ maxWidth: '480px', width: '100%' }}>
              <HeroImageCrossfade
                images={HOSPITAL_CAROUSEL_IMAGES}
                aspectRatio="16 / 10"
                interval={4500}
                duration={1000}
                badgeIcon={Building2}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "12px", marginBottom: "24px" }}>
        {[
          { label: isBangla ? "মোট হাসপাতাল" : "Total Hospitals",  value: isBangla ? formatNumber(hospitals.length) : hospitals.length, color: "var(--primary)" },
          { label: isBangla ? "সরকারি হাসপাতাল" : "Government",    value: isBangla ? formatNumber(govCount) : govCount,     color: "#3b82f6" },
          { label: isBangla ? "বেসরকারি" : "Private",       value: isBangla ? formatNumber(privateCount) : privateCount, color: "#a855f7" },
          { label: isBangla ? "আইসিইউ ইউনিট" : "ICU Units",   value: isBangla ? formatNumber(hospitals.filter(h => h.has_icu).length) : hospitals.filter(h => h.has_icu).length, color: "#f59e0b" },
          { label: isBangla ? "যাচাইকৃত" : "Verified",      value: isBangla ? formatNumber(totalVerified) : totalVerified, color: "#22c55e" },
          { label: isBangla ? "২৪/৭ জরুরী সেবা" : "Emergency 24/7",value: isBangla ? formatNumber(hospitals.filter(h => h.has_emergency).length) : hospitals.filter(h => h.has_emergency).length, color: "#ef4444" }
        ].map(s => (
          <div key={s.label} style={{
            background: "var(--bg-card)", border: "1.5px solid var(--border-default)",
            borderRadius: "10px", padding: "14px 12px"
          }}>
            <div style={{ fontSize: "1.4rem", fontWeight: 900, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: "0.68rem", color: "var(--text-muted)", fontWeight: 700, marginTop: "3px" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Area Filter Pills */}
      <div style={{
        display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "12px",
        marginBottom: "16px", scrollbarWidth: "none"
      }}>
        {availableAreas.map(area => {
          const isSelected = selectedArea === area;
          const count = areaCounts[area] || 0;
          return (
            <button
              key={area}
              onClick={() => setSelectedArea(area)}
              style={{
                display: "inline-flex", alignItems: "center", gap: "6px",
                padding: "8px 14px", borderRadius: "999px", fontSize: "0.78rem", fontWeight: 700,
                whiteSpace: "nowrap", cursor: "pointer", transition: "all 0.15s",
                background: isSelected ? "var(--primary)" : "var(--bg-card)",
                color: isSelected ? "white" : "var(--text-secondary)",
                border: isSelected ? "1.5px solid var(--primary)" : "1.5px solid var(--border-default)",
                boxShadow: isSelected ? "0 4px 12px rgba(13,148,136,0.2)" : "none"
              }}
            >
              <span>{area}</span>
              <span style={{
                background: isSelected ? "rgba(255,255,255,0.25)" : "var(--bg-badge)",
                color: isSelected ? "white" : "var(--text-muted)",
                padding: "1px 6px", borderRadius: "999px", fontSize: "0.68rem", fontWeight: 800
              }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Advanced Filters Panel */}
      <div style={{
        background: "var(--bg-card)", border: "1.5px solid var(--border-default)",
        borderRadius: "14px", padding: "16px 20px", marginBottom: "20px",
        display: "flex", flexDirection: "column", gap: "12px"
      }}>
        {/* Search Bar & Sort Dropdown */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
          <div style={{ position: "relative", flex: "1 1 240px", minWidth: 0 }}>
            <Search size={16} style={{
              position: "absolute", left: "12px", top: "50%",
              transform: "translateY(-50%)", color: "var(--text-muted)"
            }} />
            <input
              type="text"
              placeholder={isBangla ? "হাসপাতালের নাম, এলাকা বা বিভাগ দিয়ে খুঁজুন..." : "Search hospitals by name, area, or clinical specialty..."}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: "100%", padding: "10px 12px 10px 38px", borderRadius: "10px",
                fontSize: "0.85rem", fontWeight: 500,
                background: "var(--bg-badge)", color: "var(--text-primary)",
                border: "1.5px solid var(--border-default)", outline: "none",
                boxSizing: "border-box"
              }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "0 1 auto", minWidth: 0 }}>
            <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-muted)", whiteSpace: "nowrap" }}>Sort:</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              style={{
                padding: "9px 12px", borderRadius: "8px", fontSize: "0.8rem", fontWeight: 700,
                background: "var(--bg-badge)", color: "var(--text-primary)",
                border: "1.5px solid var(--border-default)", cursor: "pointer", maxWidth: "100%"
              }}
            >
              <option value="recommended">Recommended</option>
              {userCoords && <option value="distance">Nearest First (GPS)</option>}
              <option value="rating">Rating (Highest First)</option>
              <option value="reviews">Most Reviewed</option>
              <option value="beds">Bed Capacity (Largest First)</option>
              <option value="alpha">Name (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Dropdowns Row: Type, Specialty, Bed Capacity */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
          <select value={selectedType} onChange={e => setSelectedType(e.target.value)} style={{
            padding: "7px 12px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 600,
            background: "var(--bg-badge)", color: "var(--text-secondary)",
            border: "1.5px solid var(--border-default)", cursor: "pointer"
          }}>
            {TYPE_OPTIONS.map(t => (
              <option key={t} value={t}>
                {t === "All Types"
                  ? (isBangla ? "সকল ধরন" : "All Types")
                  : t === "government"
                  ? (isBangla ? "সরকারি" : "Government")
                  : t === "ngo"
                  ? (isBangla ? "এনজিও / ট্রাস্ট" : "NGO / Trust")
                  : (isBangla ? "বেসরকারি" : "Private")}
              </option>
            ))}
          </select>

          <select value={selectedSpecialty} onChange={e => setSelectedSpecialty(e.target.value)} style={{
            padding: "7px 12px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 600,
            background: "var(--bg-badge)", color: "var(--text-secondary)",
            border: "1.5px solid var(--border-default)", cursor: "pointer"
          }}>
            {SPECIALTY_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>

          <select value={minBeds} onChange={e => setMinBeds(Number(e.target.value))} style={{
            padding: "7px 12px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 600,
            background: "var(--bg-badge)", color: "var(--text-secondary)",
            border: "1.5px solid var(--border-default)", cursor: "pointer"
          }}>
            {BED_OPTIONS.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>

          {/* Capability Toggles */}
          {[
            { label: isBangla ? "আইসিইউ" : "ICU",       state: filterICU,       set: setFilterICU },
            { label: isBangla ? "সিসিইউ" : "CCU",       state: filterCCU,       set: setFilterCCU },
            { label: isBangla ? "এনআইসিইউ" : "NICU",    state: filterNICU,      set: setFilterNICU },
            { label: isBangla ? "ডায়ালাইসিস" : "Dialysis", state: filterDialysis, set: setFilterDialysis },
            { label: isBangla ? "জরুরী" : "Emergency",   state: filterEmergency, set: setFilterEmergency },
            { label: isBangla ? "যাচাইকৃত" : "Verified",  state: filterVerified,  set: setFilterVerified }
          ].map(f => (
            <button key={f.label}
              onClick={() => f.set(!f.state)}
              style={{
                padding: "6px 12px", borderRadius: "8px", fontSize: "0.76rem", fontWeight: 700,
                cursor: "pointer", transition: "all 0.15s",
                background: f.state ? "var(--primary)" : "var(--bg-badge)",
                color: f.state ? "white" : "var(--text-secondary)",
                border: f.state ? "1.5px solid var(--primary)" : "1.5px solid var(--border-default)"
              }}
            >
              {f.label}
            </button>
          ))}

          <span style={{ marginLeft: "auto", fontSize: "0.78rem", color: "var(--text-muted)", fontWeight: 600 }}>
            {isBangla
              ? `${formatNumber(filtered.length)}টি হাসপাতাল পাওয়া গেছে`
              : `${filtered.length} hospital${filtered.length !== 1 ? "s" : ""}`}
          </span>
        </div>
      </div>

      {/* Hospital Listing Grid */}
      {loading ? (
        <div className="hospital-grid" style={{ display: "grid", gap: "16px" }}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} style={{
              background: "var(--bg-card)", border: "1.5px solid var(--border-default)",
              borderRadius: "14px", padding: "20px", height: "200px",
              opacity: 0.6, animation: "pulse 1.5s infinite"
            }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{
          textAlign: "center", padding: "60px 24px",
          background: "var(--bg-card)", borderRadius: "14px",
          border: "1.5px solid var(--border-default)", color: "var(--text-muted)"
        }}>
          <Building2 size={40} style={{ opacity: 0.3, marginBottom: "12px" }} />
          <p style={{ fontSize: "0.9rem", fontWeight: 600 }}>
            {isBangla ? "আপনার অনুসন্ধানের সাথে কোনো হাসপাতাল মেলেনি" : "No hospitals match your selected criteria"}
          </p>
          <button onClick={() => { 
            setSearchQuery(""); setSelectedArea("All Areas"); setSelectedType("All Types");
            setSelectedSpecialty("All Specialties"); setMinBeds(0);
            setFilterICU(false); setFilterCCU(false); setFilterNICU(false); setFilterDialysis(false); setFilterEmergency(false); setFilterVerified(false); 
          }}
            style={{
              marginTop: "12px", padding: "8px 20px", borderRadius: "8px", fontSize: "0.78rem", fontWeight: 700,
              background: "var(--primary)", color: "white", border: "none", cursor: "pointer"
            }}>
            {isBangla ? "সকল ফিল্টার মুছুন" : "Clear All Filters"}
          </button>
        </div>
      ) : (
        <div className="hospital-grid" style={{ display: "grid", gap: "16px" }}>
          {filtered.map(h => (
            <HospitalCard
              key={h._id || h.id}
              hospital={h}
              userCoords={userCoords}
              onView={handleHospitalSelect}
              onOpenModal={setSelectedHospitalForModal}
            />
          ))}
        </div>
      )}

      {/* Hospital Detail Modal */}
      {selectedHospitalForModal && (
        <HospitalDetailModal
          hospital={selectedHospitalForModal}
          userCoords={userCoords}
          onClose={() => setSelectedHospitalForModal(null)}
          onViewResources={handleHospitalSelect}
        />
      )}
    </div>
  );
}
