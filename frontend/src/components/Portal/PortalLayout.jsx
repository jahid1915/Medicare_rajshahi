import React, { useState, useEffect } from "react";
import { Outlet, NavLink, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  Pill,
  FolderHeart,
  Activity,
  QrCode,
  Settings,
  Stethoscope,
  FileText,
  Wallet,
  Truck,
  Package,
  Boxes,
  Bell,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  ChevronRight,
  ShieldCheck,
  ArrowUpRight,
  MapPin,
  Video,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n";
import NiramoyLogo from "../Common/NiramoyLogo";
import PharmacyNotificationBell from "../Pharmacy/PharmacyNotificationBell";
import { useCopy } from "./PortalUI";
import "./portal.css";
const nav = {
  patient: [
    ["", "Overview", "এক নজরে", LayoutDashboard],
    ["telemedicine", "Video consultations", "ভিডিও কনসাল্টেশন", Video],
    ["appointments", "My appointments", "আমার অ্যাপয়েন্টমেন্ট", CalendarDays],
    ["tests", "Diagnostic tests", "ডায়াগনস্টিক টেস্ট", Activity],
    ["pharmacy-orders", "My medicines", "আমার ওষুধ", Pill],
    ["health-records", "Health records", "স্বাস্থ্য রেকর্ড", FolderHeart],
    ["timeline", "Health timeline", "স্বাস্থ্য টাইমলাইন", Activity],
    ["analytics", "Health analytics", "স্বাস্থ্য বিশ্লেষণ", Activity],
    ["health-pass", "QR health pass", "কিউআর হেলথ পাস", QrCode],
    ["payments", "Payments", "পেমেন্ট", Wallet],
    ["trips", "Ambulance trips", "অ্যাম্বুলেন্স যাত্রা", Truck],
    ["settings", "Profile & privacy", "প্রোফাইল ও গোপনীয়তা", Settings],
  ],
  doctor: [
    ["", "Overview", "এক নজরে", LayoutDashboard],
    ["appointments", "Appointments", "অ্যাপয়েন্টমেন্ট", CalendarDays],
    ["patients", "Patient records", "রোগীর রেকর্ড", FolderHeart],
    ["prescriptions", "Prescriptions", "প্রেসক্রিপশন", Pill],
    ["consultations", "Consultation history", "পরামর্শের ইতিহাস", Stethoscope],
    ["schedule", "Schedule", "সময়সূচি", CalendarDays],
    ["earnings", "Earnings & payments", "আয় ও পেমেন্ট", Wallet],
    ["notifications", "Notifications", "বিজ্ঞপ্তি", Bell],
    ["profile", "Professional profile", "পেশাগত প্রোফাইল", Settings],
  ],
  pharmacy: [
    ["", "Overview", "এক নজরে", LayoutDashboard],
    ["orders", "Orders", "অর্ডার", Package],
    ["inventory", "Medicine Corner", "মেডিসিন কর্নার", Boxes],
    ["imports", "Import & export", "আমদানি ও রপ্তানি", FileText],
    ["analytics", "Revenue & payments", "বিক্রয় ও পেমেন্ট", Wallet],
    ["profile", "Pharmacy profile", "ফার্মেসি প্রোফাইল", Settings],
  ],
  ambulance: [
    ["", "Overview", "এক নজরে", LayoutDashboard],
    ["requests", "Booking requests", "বুকিং অনুরোধ", Bell],
    ["trips", "Active trips", "চলমান যাত্রা", Truck],
    ["location", "Location sharing", "অবস্থান শেয়ার", MapPin],
    ["history", "Trip history", "যাত্রার ইতিহাস", CalendarDays],
    ["earnings", "Earnings & payments", "আয় ও পেমেন্ট", Wallet],
    ["profile", "Driver & vehicle", "চালক ও গাড়ি", Settings],
  ],
};
const base = {
  patient: "/dashboard",
  doctor: "/doctor-portal",
  pharmacy: "/pharmacy-portal",
  ambulance: "/ambulance-portal",
};
export default function PortalLayout({ role }) {
  const { user, logout } = useAuth(),
    { lang, setLanguage } = useLanguage(),
    c = useCopy(),
    location = useLocation();
  const [open, setOpen] = useState(false),
    [dark, setDark] = useState(
      () =>
        localStorage.getItem("niramoy_portal_theme") === "dark" ||
        (!localStorage.getItem("niramoy_portal_theme") &&
          localStorage.getItem("theme") === "dark"),
    );
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    localStorage.setItem("niramoy_portal_theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    if (!open) return;
    const key = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", key);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = old;
    };
  }, [open]);
  const active =
      nav[role].find(
        (n) => location.pathname === `${base[role]}${n[0] ? "/" + n[0] : ""}`,
      ) || nav[role][0],
    roleName = {
      patient: c("Patient workspace", "রোগীর কর্মক্ষেত্র"),
      doctor: c("Clinical workspace", "চিকিৎসকের কর্মক্ষেত্র"),
      pharmacy: c("Pharmacy workspace", "ফার্মেসির কর্মক্ষেত্র"),
      ambulance: c("Ambulance workspace", "অ্যাম্বুলেন্স কর্মক্ষেত্র"),
    }[role];
  return (
    <div
      className="niramoy-portal"
      data-role={role}
      data-portal-theme={dark ? "dark" : "light"}
    >
      <a className="p-skip" href="#portal-main">
        {c("Skip to content", "মূল বিষয়বস্তুতে যান")}
      </a>
      {open && (
        <button
          className="p-backdrop"
          onClick={() => setOpen(false)}
          aria-label={c("Close navigation", "নেভিগেশন বন্ধ করুন")}
        />
      )}
      <aside
        className={`p-sidebar ${open ? "p-sidebar-open" : ""}`}
        id="portal-navigation"
      >
        <div className="p-brand">
          <Link to="/" aria-label="Niramoy">
            <NiramoyLogo size="sm" />
          </Link>
          <button
            className="p-mobile p-icon-button"
            onClick={() => setOpen(false)}
            aria-label={c("Close navigation", "নেভিগেশন বন্ধ করুন")}
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-workspace-label">
          <span className="p-dot" />
          {roleName}
        </div>
        <p className="p-nav-caption">
          {c("YOUR WORKSPACE", "আপনার কর্মক্ষেত্র")}
        </p>
        <nav aria-label={c("Workspace navigation", "কর্মক্ষেত্র নেভিগেশন")}>
          {nav[role].map(([path, en, bn, Icon]) => (
            <NavLink
              end
              key={path}
              to={`${base[role]}${path ? "/" + path : ""}`}
            >
              <Icon size={19} />
              <span>{c(en, bn)}</span>
            </NavLink>
          ))}
        </nav>
        <div className="p-sidebar-bottom">
          <div className="p-sidebar-help">
            <ShieldCheck size={24} />
            <strong>{c("Care, connected.", "সেবায় সংযুক্ত।")}</strong>
            <p>
              {c(
                "Your information stays within your authorized workspace.",
                "আপনার তথ্য অনুমোদিত কর্মক্ষেত্রের মধ্যেই থাকে।",
              )}
            </p>
            <Link to="/privacy">
              {c("Privacy & consent", "গোপনীয়তা ও সম্মতি")}
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <button onClick={logout} className="p-signout">
            <LogOut size={18} />
            {c("Sign out", "সাইন আউট")}
          </button>
        </div>
      </aside>
      <div className="p-workspace">
        <header className="p-topbar">
          <div className="p-breadcrumb">
            <button
              className="p-mobile p-icon-button"
              aria-label={c("Open navigation", "নেভিগেশন খুলুন")}
              aria-expanded={open}
              aria-controls="portal-navigation"
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span>{roleName}</span>
            <ChevronRight size={14} />
            <strong>{c(active[1], active[2])}</strong>
          </div>
          <div className="p-top-actions">
            {role === "pharmacy" && <PharmacyNotificationBell />}
            <button
              className="p-language"
              onClick={() => setLanguage(lang === "bn" ? "en" : "bn")}
            >
              {lang === "bn" ? "EN" : "বাংলা"}
            </button>
            <button
              className="p-icon-button"
              onClick={() => setDark(!dark)}
              aria-label={c("Switch color theme", "থিম পরিবর্তন করুন")}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link
              to={
                role === "doctor"
                  ? "/doctor-portal/profile"
                  : `${base[role]}/${role === "patient" ? "settings" : "profile"}`
              }
              className="p-avatar"
              aria-label={c("Account profile", "অ্যাকাউন্ট প্রোফাইল")}
              style={{ overflow: 'hidden', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {(user?.avatar || user?.profile_picture || user?.imageUrl) ? (
                <img
                  src={user.avatar || user.profile_picture || user.imageUrl}
                  alt={user?.name || 'Doctor'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }}
                />
              ) : (
                user?.name?.slice(0, 1) || "N"
              )}
            </Link>
            <div className="p-account-name">
              <strong>{user?.name || "Member"}</strong>
              <div className="p-account-sub">
                <small>{roleName}</small>
                {(user?.address || user?.city) && (
                  <>
                    <span className="p-account-dot">•</span>
                    <small className="p-account-address" title={user.address || user.city}>
                      <MapPin size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: '2px' }} />
                      {user.address || user.city}
                    </small>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>
        <main id="portal-main" className="p-main" tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="p-footer">
          <span>© {new Date().getFullYear()} Niramoy</span>
          <span>
            {c(
              "Thoughtfully connected healthcare",
              "সুপরিকল্পিত সংযুক্ত স্বাস্থ্যসেবা",
            )}
          </span>
        </footer>
      </div>
    </div>
  );
}
