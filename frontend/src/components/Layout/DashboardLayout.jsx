import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n';
import NiramoyLogo from '../Common/NiramoyLogo';
import LanguageToggle from '../Common/LanguageToggle';
import {
  LayoutDashboard, Sparkles, UserCheck, ShoppingBag,
  FileText, Activity, Users, Lock, LogOut,
  Building2, Sliders, AlertOctagon, BarChart2, Radio, Stethoscope,
  Pill, ClipboardList, Ambulance, CreditCard, CalendarDays,
  Heart, FolderOpen, Settings, Home, ChevronRight, Menu, X,
  Bell, Clock, MessageSquare
} from 'lucide-react';

const NAV_LABELS_BN = {
  // Patient Nav
  'Health Overview': 'স্বাস্থ্য বিবরণী',
  'AI Assistant': 'এআই সহকারী',
  'Appointments': 'অ্যাপয়েন্টমেন্ট',
  'Prescriptions': 'প্রেসক্রিপশন',
  'Medical Memory': 'মেডিকেল মেমোরি',
  'Find Doctors': 'ডাক্তার খুঁজুন',
  'Pharmacies': 'ফার্মেসি সমূহ',
  'Search Medicines': 'ওষুধ খুঁজুন',
  'Medicine Cart': 'ওষুধের কার্ট',
  'Hospitals & Beds': 'হাসপাতাল ও বেড',
  'Diagnostics': 'ডায়াগনস্টিক',
  'Payments': 'পেমেন্ট',
  'Family Health': 'পারিবারিক স্বাস্থ্য',
  'Documents': 'ডকুমেন্টস',
  'Privacy & Consent': 'প্রাইভেসি ও সম্মতি',
  // Doctor Nav
  'Dashboard': 'ড্যাশবোর্ড',
  'Appointments Queue': 'অ্যাপয়েন্টমেন্ট তালিকা',
  'Patient Directory': 'রোগী ডিরেক্টরি',
  'Messages & Chat': 'বার্তা ও যোগাযোগ',
  'Chamber & Schedule': 'চেম্বার ও সময়সূচি',
  'Teleconsultation': 'টেলিকনসালটেশন',
  'Prescriptions Vault': 'প্রেসক্রিপশন ভল্ট',
  'Doctor Profile': 'ডাক্তার প্রোফাইল',
  'Practice Settings': 'প্র্যাকটিস সেটিংস',
  // Pharmacy Nav
  'Orders': 'অর্ডার সমূহ',
  'Inventory': 'ইনভেন্টরি',
  'Analytics': 'অ্যানালিটিক্স',
  // Hospital Nav
  'Command Center': 'কমান্ড সেন্টার',
  'Bed Management': 'বেড ব্যবস্থাপনা',
  'Admissions': 'ভর্তি',
  'Emergency': 'জরুরি বিভাগ',
  'Ambulances': 'অ্যাম্বুলেন্স',
  'Resources': 'রিসোর্স',
  'Forecasting': 'পূর্বাভাস',
  'What-If Simulator': 'হোয়াট-ইফ সিমুলেটর',
  'IoT Telemetry': 'আইওটি টেলিমেট্রি',
  // Admin Nav
  'Platform Overview': 'প্ল্যাটফর্ম পরিদর্শন',
  'Users': 'ব্যবহারকারী',
  'Hospitals': 'হাসপাতাল',
  'Doctors': 'ডাক্তার',
  'AI Models': 'এআই মডেল',
  'Research': 'গবেষণা',
  'Audit Logs': 'অডিট লগ',
  'Settings': 'সেটিংস'
};

const ROLE_LABELS_BN = {
  patient: 'রোগীর পোর্টাল',
  doctor: 'চিকিৎসক পোর্টাল',
  specialist_doctor: 'বিশেষজ্ঞ পোর্টাল',
  pharmacy_owner: 'ফার্মেসি মালিক',
  pharmacist: 'ফার্মাসিস্ট পোর্টাল',
  hospital_admin: 'হাসপাতাল অ্যাডমিন',
  hospital_management: 'হাসপাতাল স্টাফ',
  nurse: 'নার্সিং পোর্টাল',
  lab_tech: 'ল্যাব পোর্টাল',
  radiology_tech: 'রেডিওলজি পোর্টাল',
  receptionist: 'ফ্রন্ট ডেস্ক',
  ambulance_op: 'অ্যাম্বুলেন্স অপারেটর',
  researcher: 'গবেষণা পোর্টাল',
  compliance_auditor: 'অডিট পোর্টাল',
  super_admin: 'সুপার অ্যাডমিন'
};

const PATIENT_NAV = [
  { path: '/dashboard', label: 'Health Overview', icon: LayoutDashboard },
  { path: '/dashboard/ai-assistant', label: 'AI Assistant', icon: Sparkles },
  { path: '/dashboard/appointments', label: 'Appointments', icon: CalendarDays },
  { path: '/dashboard/prescriptions', label: 'Prescriptions', icon: ClipboardList },
  { path: '/dashboard/medical-memory', label: 'Medical Memory', icon: Heart },
  { path: '/dashboard/doctors', label: 'Find Doctors', icon: UserCheck },
  { path: '/dashboard/pharmacy', label: 'Pharmacies', icon: Pill },
  { path: '/dashboard/medicines', label: 'Search Medicines', icon: ShoppingBag },
  { path: '/dashboard/cart', label: 'Medicine Cart', icon: ShoppingBag },
  { path: '/dashboard/hospitals', label: 'Hospitals & Beds', icon: Building2 },
  { path: '/dashboard/diagnostics', label: 'Diagnostics', icon: Activity },
  { path: '/dashboard/payments', label: 'Payments', icon: CreditCard },
  { path: '/dashboard/family', label: 'Family Health', icon: Users },
  { path: '/dashboard/documents', label: 'Documents', icon: FolderOpen },
  { path: '/dashboard/privacy', label: 'Privacy & Consent', icon: Lock },
];

const DOCTOR_NAV = [
  { path: '/doctor-portal', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/doctor-portal/appointments', label: 'Appointments Queue', icon: CalendarDays },
  { path: '/doctor-portal/patients', label: 'Patient Directory', icon: Users },
  { path: '/doctor-portal/messages', label: 'Messages & Chat', icon: MessageSquare },
  { path: '/doctor-portal/schedule', label: 'Chamber & Schedule', icon: Clock },
  { path: '/doctor-portal/consultations', label: 'Teleconsultation', icon: Stethoscope },
  { path: '/doctor-portal/prescriptions', label: 'Prescriptions Vault', icon: ClipboardList },
  { path: '/doctor-portal/profile', label: 'Doctor Profile', icon: UserCheck },
  { path: '/doctor-portal/settings', label: 'Practice Settings', icon: Settings },
];

const PHARMACY_NAV = [
  { path: '/pharmacy-portal', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/pharmacy-portal/orders', label: 'Orders', icon: ShoppingBag },
  { path: '/pharmacy-portal/inventory', label: 'Inventory', icon: Pill },
  { path: '/pharmacy-portal/analytics', label: 'Analytics', icon: BarChart2 },
];

const HOSPITAL_NAV = [
  { path: '/hospital-portal', label: 'Command Center', icon: LayoutDashboard },
  { path: '/hospital-portal/beds', label: 'Bed Management', icon: Building2 },
  { path: '/hospital-portal/admissions', label: 'Admissions', icon: Users },
  { path: '/hospital-portal/emergency', label: 'Emergency', icon: AlertOctagon },
  { path: '/hospital-portal/ambulances', label: 'Ambulances', icon: Ambulance },
  { path: '/hospital-portal/resources', label: 'Resources', icon: Activity },
  { path: '/hospital-portal/forecasting', label: 'Forecasting', icon: BarChart2 },
  { path: '/hospital-portal/what-if', label: 'What-If Simulator', icon: Sliders },
  { path: '/hospital-portal/iot', label: 'IoT Telemetry', icon: Radio },
];

const ADMIN_NAV = [
  { path: '/admin', label: 'Platform Overview', icon: LayoutDashboard },
  { path: '/admin/users', label: 'Users', icon: Users },
  { path: '/admin/hospitals', label: 'Hospitals', icon: Building2 },
  { path: '/admin/pharmacies', label: 'Pharmacies', icon: Pill },
  { path: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
  { path: '/admin/payments', label: 'Payments', icon: CreditCard },
  { path: '/admin/ai', label: 'AI Models', icon: Sparkles },
  { path: '/admin/research', label: 'Research', icon: BarChart2 },
  { path: '/admin/audit', label: 'Audit Logs', icon: FileText },
  { path: '/admin/settings', label: 'Settings', icon: Settings },
];

function getNavForRole(role) {
  if (['doctor', 'specialist_doctor', 'nurse', 'lab_tech', 'radiology_tech'].includes(role)) return DOCTOR_NAV;
  if (['pharmacy_owner', 'pharmacist'].includes(role)) return PHARMACY_NAV;
  if (['hospital_admin', 'hospital_management', 'receptionist'].includes(role)) return HOSPITAL_NAV;
  if (['super_admin', 'compliance_auditor', 'researcher'].includes(role)) return ADMIN_NAV;
  return PATIENT_NAV;
}

function getRoleLabel(role, lang = 'en') {
  if (lang === 'bn') {
    return ROLE_LABELS_BN[role] || 'ড্যাশবোর্ড';
  }
  const labels = {
    patient: 'Patient Portal', doctor: 'Physician Portal', specialist_doctor: 'Specialist Portal',
    pharmacy_owner: 'Pharmacy Owner', pharmacist: 'Pharmacist Portal',
    hospital_admin: 'Hospital Admin', hospital_management: 'Hospital Staff',
    nurse: 'Nursing Portal', lab_tech: 'Lab Portal', radiology_tech: 'Radiology Portal',
    receptionist: 'Front Desk', ambulance_op: 'Ambulance Ops',
    researcher: 'Research Portal', compliance_auditor: 'Audit Portal', super_admin: 'Super Admin'
  };
  return labels[role] || 'Dashboard';
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = getNavForRole(user?.role);

  // Close mobile sidebar on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Prevent body scroll when sidebar is open on mobile
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  return (
    <div className="dashboard-layout" style={{ display: 'flex', minHeight: '100vh', background: 'var(--color-bg)' }}>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(13, 31, 30, 0.5)',
            backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)', zIndex: 90
          }}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`dashboard-sidebar ${mobileOpen ? 'open' : ''}`}
        style={{
          width: 270,
          background: 'var(--color-surface)',
          borderRight: '1px solid var(--color-border)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 'var(--sp-6) var(--sp-4)',
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 95,
          overflowY: 'auto'
        }}
      >
        <div>
          {/* Brand Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--sp-6)', padding: '0 var(--sp-2)' }}>
            <Link
              to="/"
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                textDecoration: 'none', color: 'inherit',
                minWidth: 0, overflow: 'hidden'
              }}
            >
              <NiramoyLogo size="sm" tagline={getRoleLabel(user?.role, lang)} />
            </Link>

            {mobileOpen && (
              <button
                onClick={() => setMobileOpen(false)}
                style={{
                  background: 'var(--color-bg-muted)', border: 'none', cursor: 'pointer',
                  color: 'var(--color-text-secondary)', width: 36, height: 36,
                  borderRadius: 'var(--radius-md)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}
                aria-label="Close sidebar"
              >
                <X style={{ width: 18, height: 18 }} />
              </button>
            )}
          </div>

          {/* User Card with Global Language Switcher */}
          <div style={{
            padding: '12px 14px', borderRadius: 'var(--radius-lg)',
            background: 'var(--color-primary-50)', border: '1px solid rgba(13, 124, 110, 0.1)',
            marginBottom: 'var(--sp-6)', minWidth: 0
          }}>
            <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name || (lang === 'bn' ? 'ব্যবহারকারী' : 'User')}
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.email}
            </div>
            <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid rgba(13, 124, 110, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>
                {lang === 'bn' ? 'ভাষা:' : 'Language:'}
              </span>
              <LanguageToggle variant="default" />
            </div>
          </div>

          {/* Navigation Links */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {navItems.map(item => {
              const isActive = location.pathname === item.path ||
                (item.path !== '/dashboard' && item.path !== '/doctor-portal' && item.path !== '/pharmacy-portal' && item.path !== '/hospital-portal' && item.path !== '/admin' && location.pathname.startsWith(item.path));
              const displayLabel = lang === 'bn' ? (NAV_LABELS_BN[item.label] || item.label) : item.label;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                    borderRadius: 'var(--radius-lg)', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left',
                    fontSize: 'var(--text-sm)', fontWeight: isActive ? 700 : 500,
                    background: isActive ? 'var(--color-primary)' : 'transparent',
                    color: isActive ? 'white' : 'var(--color-text-secondary)',
                    transition: 'all var(--trans-fast)',
                    boxShadow: isActive ? '0 4px 12px rgba(13, 124, 110, 0.25)' : 'none',
                    minHeight: 44
                  }}
                >
                  <item.icon style={{ width: 17, height: 17, flexShrink: 0, color: isActive ? 'white' : 'currentColor' }} />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayLabel}</span>
                  {isActive && <ChevronRight style={{ width: 14, height: 14, opacity: 0.8, flexShrink: 0 }} />}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 'var(--sp-4)', borderTop: '1px solid var(--color-border)' }}>
          <button
            onClick={() => navigate('/')}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px',
              borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer',
              fontSize: 'var(--text-sm)', fontWeight: 500, background: 'transparent',
              color: 'var(--color-text-secondary)', transition: 'background var(--trans-fast)',
              minHeight: 44
            }}
          >
            <Home style={{ width: 16, height: 16 }} /> {t('nav.home', 'Public Site')}
          </button>
          <button
            onClick={() => { logout(); navigate('/'); }}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px',
              borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer',
              fontSize: 'var(--text-sm)', fontWeight: 600, background: 'rgba(220, 38, 38, 0.05)',
              color: 'var(--color-error)', transition: 'background var(--trans-fast)',
              minHeight: 44
            }}
          >
            <LogOut style={{ width: 16, height: 16 }} /> {t('nav.signOut', 'Sign Out')}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        {/* Mobile Top bar — visible on small screens via CSS class */}
        <header
          className="dashboard-mobile-bar"
          style={{
            display: 'none', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 14px', background: 'var(--color-surface, #ffffff)',
            borderBottom: '1px solid var(--color-border, #e2e8f0)', position: 'sticky', top: 0, zIndex: 40,
            minHeight: 54, paddingTop: 'calc(8px + env(safe-area-inset-top, 0px))'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              onClick={() => setMobileOpen(true)}
              style={{
                background: 'var(--color-bg-muted, #f1f5f9)', border: 'none', cursor: 'pointer',
                color: 'var(--color-text-primary, #0f172a)', width: 44, height: 44,
                borderRadius: 'var(--radius-md, 8px)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', flexShrink: 0
              }}
              aria-label="Open navigation menu"
            >
              <Menu style={{ width: 22, height: 22 }} />
            </button>
            <Link to="/" style={{ textDecoration: 'none', minWidth: 0, display: 'flex', alignItems: 'center' }}>
              <NiramoyLogo size="sm" showTagline={false} />
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LanguageToggle variant="default" />
            <button
              onClick={() => navigate(location.pathname.startsWith('/doctor-portal') ? '/doctor-portal/messages' : '/dashboard')}
              style={{
                background: 'var(--color-bg-muted, #f1f5f9)', border: 'none', cursor: 'pointer',
                color: 'var(--color-text-secondary, #475569)', width: 44, height: 44,
                borderRadius: 'var(--radius-md, 8px)', display: 'flex',
                alignItems: 'center', justifyContent: 'center', position: 'relative'
              }}
              aria-label="Notifications"
            >
              <Bell style={{ width: 19, height: 19 }} />
              <span style={{
                position: 'absolute', top: 9, right: 9, width: 8, height: 8,
                borderRadius: '50%', background: 'var(--color-primary, #0d7c6e)'
              }} />
            </button>

            <button
              onClick={() => navigate(location.pathname.startsWith('/doctor-portal') ? '/doctor-portal/profile' : '/dashboard')}
              style={{
                background: 'var(--color-primary-50, #f0fdfa)', border: '1px solid rgba(13, 124, 110, 0.2)',
                cursor: 'pointer', color: 'var(--color-primary, #0d7c6e)', width: 44, height: 44,
                borderRadius: 'var(--radius-md, 8px)', display: 'flex', padding: 0,
                alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative'
              }}
              aria-label="Profile"
            >
              {(user?.avatar || user?.profile_picture || user?.imageUrl) ? (
                <img
                  src={user.avatar || user.profile_picture || user.imageUrl}
                  alt={user.name || 'User'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <>
                  <UserCheck style={{ width: 18, height: 18 }} />
                  <span style={{
                    position: 'absolute', bottom: 4, right: 4,
                    width: 8, height: 8, borderRadius: '50%', background: '#10b981',
                    boxShadow: '0 0 0 2px white'
                  }} />
                </>
              )}
            </button>
          </div>
        </header>

        {/* Router Outlet */}
        <main style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: 'var(--sp-6)' }}>
          <div key={location.pathname} className="niramoy-page-transition">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

