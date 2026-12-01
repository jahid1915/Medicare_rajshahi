import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { LanguageProvider } from './i18n';
import ProtectedRoute from './components/Auth/ProtectedRoute';
import ErrorBoundary from './components/Common/ErrorBoundary';
import { syncGrantedUserLocation } from './utils/geolocation';

// Layouts
import PublicLayout from './components/Layout/PublicLayout';
import DashboardLayout from './components/Layout/DashboardLayout';
const PortalLayout = React.lazy(() => import('./components/Portal/PortalLayout'));
const PatientPortal = React.lazy(() => import('./components/Portal/PatientPortal'));
const DoctorWorkspace = React.lazy(() => import('./components/Portal/DoctorWorkspace'));
const PharmacyWorkspace = React.lazy(() => import('./components/Portal/PharmacyWorkspace'));
const AmbulanceWorkspace = React.lazy(() => import('./components/Portal/AmbulanceWorkspace'));
const PublicHealthPass = React.lazy(() => import('./components/Portal/HealthPass').then(m=>({default:m.PublicHealthPass})));
const CatalogAdmin = React.lazy(() => import('./components/Portal/CatalogAdmin'));

// Public Pages
const PublicLandingPage = React.lazy(() => import('./components/Public/PublicLandingPage'));
const BloodBankPage = React.lazy(() => import('./components/BloodBank/BloodBankPage'));
const SignInPage = React.lazy(() => import('./components/Auth/SignInPage'));
const RegisterPage = React.lazy(() => import('./components/Auth/RegisterPage'));
const ForgotPasswordPage = React.lazy(() => import('./components/Auth/ForgotPasswordPage'));


// Pharmacy Ecosystem Components
const UnifiedPharmacyPage = React.lazy(() => import('./components/Pharmacy/UnifiedPharmacyPage'));
const PharmacyDirectory = React.lazy(() => import('./components/Pharmacy/PharmacyDirectory'));
const PharmacyDetail = React.lazy(() => import('./components/Pharmacy/PharmacyDetail'));
const MedicineSearch = React.lazy(() => import('./components/Pharmacy/MedicineSearch'));
const MedicineCart = React.lazy(() => import('./components/Pharmacy/MedicineCart'));
const PharmacyOwnerDashboard = React.lazy(() => import('./components/Pharmacy/PharmacyOwnerDashboard'));

// Existing Components (re-used as route targets)
const PatientDashboard = React.lazy(() => import('./components/Dashboard/PatientDashboard'));
const AIVoiceChatContainer = React.lazy(() => import('./components/AI/AIVoiceChatContainer'));
const AIReportExplainer = React.lazy(() => import('./components/AI/AIReportExplainer'));
const DoctorDiscovery = React.lazy(() => import('./components/Doctor/DoctorDiscovery'));
const DoctorProfile = React.lazy(() => import('./components/Doctor/DoctorProfile'));
const TeleconsultationRoom = React.lazy(() => import('./components/Doctor/TeleconsultationRoom'));
const PharmacyStore = React.lazy(() => import('./components/Pharmacy/PharmacyStore'));
const DiagnosticCenterView = React.lazy(() => import('./components/Diagnostic/DiagnosticCenterView'));
const PrivacyConsentCenter = React.lazy(() => import('./components/Privacy/PrivacyConsentCenter'));
const AdminDashboard = React.lazy(() => import('./components/Admin/AdminDashboard'));
const AdminLayout = React.lazy(() => import('./components/AdminPanel/AdminLayout'));
const AdminLoginPage = React.lazy(() => import('./components/AdminPanel/AdminLoginPage'));
const AdminOverview = React.lazy(() => import('./components/AdminPanel/AdminConsole').then(m => ({ default: m.AdminOverview })));
const AdminRecords = React.lazy(() => import('./components/AdminPanel/AdminConsole').then(m => ({ default: m.AdminRecords })));
const AdminRecordDetail = React.lazy(() => import('./components/AdminPanel/AdminConsole').then(m => ({ default: m.AdminRecordDetail })));
const AdminAccount = React.lazy(() => import('./components/AdminPanel/AdminConsole').then(m => ({ default: m.AdminAccount })));
const AdminFees = React.lazy(() => import('./components/AdminPanel/AdminConsole').then(m => ({ default: m.AdminFees })));
const AdminSecurity = React.lazy(() => import('./components/AdminPanel/AdminConsole').then(m => ({ default: m.AdminSecurity })));
const AdminTransactions = React.lazy(() => import('./components/Admin/AdminTransactions'));
const WhatIfSimulator = React.lazy(() => import('./components/Simulation/WhatIfSimulator'));
const EarlyWarningCenter = React.lazy(() => import('./components/Admin/EarlyWarningCenter'));
const SpecialistWorkspaces = React.lazy(() => import('./components/Doctor/SpecialistWorkspaces'));
const DoctorPortal = React.lazy(() => import('./components/Doctor/DoctorPortal'));
const MedicalMemoryTimeline = React.lazy(() => import('./components/Patient/MedicalMemoryTimeline'));
const DocumentComparisonView = React.lazy(() => import('./components/Diagnostic/DocumentComparisonView'));
const ResearchSuiteView = React.lazy(() => import('./components/Research/ResearchSuiteView'));
const IotTelemetryDashboard = React.lazy(() => import('./components/IoT/IotTelemetryDashboard'));
const HospitalResourceDashboard = React.lazy(() => import('./components/HospitalResource/HospitalResourceDashboard'));
const HospitalSearchPage = React.lazy(() => import('./components/Hospitals/HospitalSearchPage'));
const HealthcareMapPage = React.lazy(() => import('./components/Map/HealthcareMapPage'));

// Public Platform & Resource Pages
const AboutPage = React.lazy(() => import('./components/Public/AboutPage'));
const HealthTipsPage = React.lazy(() => import('./components/Public/HealthTipsPage'));
const ContactPage = React.lazy(() => import('./components/Public/ContactPage'));
const FacilityDirectoryPage = React.lazy(() => import('./components/Public/FacilityDirectoryPage'));
const AmbulancePage = React.lazy(() => import('./components/Public/AmbulancePage'));
const AIPage = React.lazy(() => import('./components/AI/AgentPage'));
const ResearchPage = React.lazy(() => import('./components/Public/ResearchPage'));

// Legal Pages
const TermsPage = React.lazy(() => import('./components/Legal/TermsPage'));
const PrivacyPolicyPage = React.lazy(() => import('./components/Legal/PrivacyPolicyPage'));
const CookiePolicyPage = React.lazy(() => import('./components/Legal/CookiePolicyPage'));
const MedicalDisclaimerPage = React.lazy(() => import('./components/Legal/MedicalDisclaimerPage'));

// Patient Family Health Timeline
const FamilyHealthTimeline = React.lazy(() => import('./components/Patient/FamilyHealthTimeline'));

// Placeholder components for routes not yet fully built
function ComingSoon({ title }) {
  return (
    <div style={{ padding: 40, textAlign: 'center' }}>
      <div style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 64, height: 64, borderRadius: 16, background: 'var(--primary-glow)',
        marginBottom: 16
      }}>
        <span style={{ fontSize: 28 }}>🚧</span>
      </div>
      <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>{title}</h2>
      <p style={{ color: 'var(--text-muted)', maxWidth: 400, margin: '0 auto' }}>
        This section is being built. The feature is part of the Niramoy platform roadmap.
      </p>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    syncGrantedUserLocation();
  }, []);
  React.useEffect(() => {
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }, [pathname]);
  return null;
}

function ClinicalLayout(){const{user}=useAuth();return ['doctor','specialist_doctor'].includes(user?.role)?<PortalLayout role="doctor"/>:<DashboardLayout/>;}
function ClinicalPage({section}){const{user}=useAuth();return ['doctor','specialist_doctor'].includes(user?.role)?<DoctorWorkspace section={section}/>:<DoctorPortal initialTab={section==='overview'?'dashboard':section}/>;}
function LegacyDoctorWorkspace(){const{tab}=useParams();return <DoctorPortal initialTab={tab||'dashboard'}/>;}

function PassportRedirect() {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (!isAuthenticated) return <Navigate to="/signin" state={{ from: '/dashboard/health-pass' }} replace />;
  if (user?.role === 'patient') {
    return <Navigate to="/dashboard/health-pass" replace />;
  }
  if (['doctor', 'specialist_doctor'].includes(user?.role)) {
    return <Navigate to="/doctor-portal" replace />;
  }
  if (['hospital_admin', 'hospital_management', 'receptionist'].includes(user?.role)) {
    return <Navigate to="/hospital-portal" replace />;
  }
  if (['pharmacy_owner', 'pharmacist'].includes(user?.role)) {
    return <Navigate to="/pharmacy-portal" replace />;
  }
  if (['super_admin', 'compliance_auditor'].includes(user?.role)) {
    return <Navigate to="/admin" replace />;
  }
  return <Navigate to="/" replace />;
}

function PageLoader() {
  return (
    <div className="niramoy-page-loader" role="status" aria-live="polite">
      <div className="niramoy-page-loader__bar" />
      <div className="niramoy-page-loader__spinner" />
      <span style={{ fontSize: '0.85rem', color: '#5eead4', fontWeight: 600, letterSpacing: '0.02em' }}>
        Loading Niramoy healthcare services...
      </span>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <LanguageProvider>
          <AuthProvider>
            <CartProvider>
            <React.Suspense fallback={<PageLoader />}>
          <Routes>
            {/* ═══ PUBLIC ROUTES (No auth required) ═══ */}
            <Route element={<PublicLayout />}>
              <Route index element={<PublicLandingPage />} />
              <Route path="doctors" element={<DoctorDiscovery />} />
              <Route path="doctors/:slug" element={<DoctorProfile />} />
              <Route path="hospitals" element={<HospitalSearchPage />} />
              <Route path="pharmacy" element={<UnifiedPharmacyPage />} />
              <Route path="pharmacies" element={<UnifiedPharmacyPage defaultTab="pharmacies" />} />
              <Route path="pharmacies/:id" element={<PharmacyDetail />} />
              <Route path="medicines" element={<UnifiedPharmacyPage defaultTab="medicines" />} />
              <Route path="medicines/:medicineId" element={<MedicineSearch />} />
              <Route path="cart" element={<MedicineCart />} />
              <Route path="diagnostics" element={<DiagnosticCenterView />} />
              <Route path="blood-bank" element={<BloodBankPage />} />
              <Route path="blood" element={<BloodBankPage />} />
              <Route path="facilities" element={<FacilityDirectoryPage />} />
              <Route path="find-facility" element={<FacilityDirectoryPage />} />
              <Route path="map" element={<HealthcareMapPage />} />
              <Route path="nearby" element={<HealthcareMapPage />} />
              <Route path="ambulance" element={<AmbulancePage />} />
              <Route path="emergency" element={<AmbulancePage />} />
              <Route path="ai" element={<AIPage />} />
              <Route path="ai-assistant" element={<AIPage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="health-tips" element={<HealthTipsPage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="research" element={<ResearchPage />} />

              {/* Legal Pages */}
              <Route path="terms" element={<TermsPage />} />
              <Route path="privacy" element={<PrivacyPolicyPage />} />
              <Route path="cookie-policy" element={<CookiePolicyPage />} />
              <Route path="disclaimer" element={<MedicalDisclaimerPage />} />

              {/* Auth & Provider Registration Paths */}
              <Route path="signin" element={<SignInPage />} />
              <Route path="login" element={<SignInPage />} />
              <Route path="register" element={<RegisterPage />} />
              <Route path="register/doctor" element={<RegisterPage />} />
              <Route path="register/facility" element={<RegisterPage />} />
              <Route path="register/diagnostic" element={<RegisterPage />} />
              <Route path="register/pharmacy" element={<RegisterPage />} />
              <Route path="register/ambulance" element={<RegisterPage />} />
              <Route path="forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            {/* ═══ PATIENT DASHBOARD (auth required, patient only) ═══ */}
            <Route element={<ProtectedRoute roles={['patient']}><PortalLayout role="patient" /></ProtectedRoute>}>
              <Route path="dashboard" element={<PatientPortal />} />
              <Route path="dashboard/legacy" element={<PatientDashboard />} />
              <Route path="dashboard/ai-assistant" element={<AIVoiceChatContainer />} />
              <Route path="dashboard/appointments" element={<PatientPortal section="appointments" />} />
              <Route path="dashboard/prescriptions" element={<PatientPortal section="prescriptions" />} />
              <Route path="dashboard/health-records" element={<PatientPortal section="records" />} />
              <Route path="dashboard/timeline" element={<PatientPortal section="timeline" />} />
              <Route path="dashboard/analytics" element={<PatientPortal section="analytics" />} />
              <Route path="dashboard/health-pass" element={<PatientPortal section="pass" />} />
              <Route path="dashboard/settings" element={<PatientPortal section="settings" />} />
              <Route path="dashboard/trips" element={<PatientPortal section="trips" />} />
              <Route path="dashboard/medical-memory" element={<MedicalMemoryTimeline />} />
              <Route path="dashboard/doctors" element={<DoctorDiscovery />} />
              <Route path="dashboard/pharmacy" element={<PharmacyDirectory />} />
              <Route path="dashboard/medicines" element={<MedicineSearch />} />
              <Route path="dashboard/cart" element={<MedicineCart />} />
              <Route path="dashboard/pharmacy-orders" element={<PatientPortal section="medicines" />} />
              <Route path="dashboard/hospitals" element={<HospitalSearchPage />} />
              <Route path="dashboard/hospital-resources/:hospitalId" element={<HospitalResourceDashboard />} />
              <Route path="dashboard/diagnostics" element={<DiagnosticCenterView />} />
              <Route path="dashboard/tests" element={<PatientPortal section="tests" />} />
              <Route path="dashboard/payments" element={<PatientPortal section="payments" />} />
              <Route path="dashboard/family" element={<FamilyHealthTimeline />} />
              <Route path="dashboard/documents" element={<DocumentComparisonView />} />
              <Route path="dashboard/privacy" element={<PrivacyConsentCenter />} />
              <Route path="dashboard/report-explainer" element={<AIReportExplainer />} />
              <Route path="dashboard/telemedicine" element={<PatientPortal section="telemedicine" />} />
              <Route path="dashboard/video-consultations" element={<PatientPortal section="telemedicine" />} />
            </Route>

            {/* ═══ DOCTOR PORTAL (auth + doctor roles) ═══ */}
            <Route element={
              <ProtectedRoute roles={['doctor', 'specialist_doctor', 'nurse', 'lab_tech', 'radiology_tech']}>
                <ClinicalLayout />
              </ProtectedRoute>
            }>
              <Route path="doctor-portal" element={<ClinicalPage section="overview" />} />
              <Route path="doctor-portal/appointments" element={<ClinicalPage section="appointments" />} />
              <Route path="doctor-portal/patients" element={<ClinicalPage section="patients" />} />
              <Route path="doctor-portal/messages" element={<DoctorPortal initialTab="messages" />} />
              <Route path="doctor-portal/schedule" element={<ClinicalPage section="schedule" />} />
              <Route path="doctor-portal/consultations" element={<ClinicalPage section="consultations" />} />
              <Route path="doctor-portal/prescriptions" element={<ClinicalPage section="prescriptions" />} />
              <Route path="doctor-portal/profile" element={<ClinicalPage section="profile" />} />
              <Route path="doctor-portal/settings" element={<ClinicalPage section="profile" />} />
              <Route path="doctor-portal/earnings" element={<ClinicalPage section="earnings" />} />
              <Route path="doctor-portal/notifications" element={<ClinicalPage section="notifications" />} />
              <Route path="doctor-portal/workspace/:tab" element={<LegacyDoctorWorkspace />} />
              <Route path="doctor-portal/ai-copilot" element={<DoctorPortal initialTab="tools" />} />
              <Route path="doctor-portal/feedback" element={<DoctorPortal initialTab="tools" />} />
            </Route>

            {/* ═══ PHARMACY PORTAL (auth + pharmacy roles) ═══ */}
            <Route element={
              <ProtectedRoute roles={['pharmacy_owner', 'pharmacist', 'super_admin']}>
                <PortalLayout role="pharmacy" />
              </ProtectedRoute>
            }>
              <Route path="pharmacy-portal" element={<PharmacyWorkspace />} />
              <Route path="pharmacy-portal/orders" element={<PharmacyWorkspace section="orders" />} />
              <Route path="pharmacy-portal/inventory" element={<PharmacyWorkspace section="inventory" />} />
              <Route path="pharmacy-portal/imports" element={<PharmacyWorkspace section="imports" />} />
              <Route path="pharmacy-portal/profile" element={<PharmacyWorkspace section="profile" />} />
              <Route path="pharmacy-portal/analytics" element={<PharmacyWorkspace section="finance" />} />
              <Route path="pharmacy-portal/workspace" element={<PharmacyOwnerDashboard />} />
            </Route>
            <Route element={<ProtectedRoute roles={['ambulance_op']}><PortalLayout role="ambulance"/></ProtectedRoute>}>
              <Route path="ambulance-portal" element={<AmbulanceWorkspace/>}/>
              {['requests','trips','history','location','profile','earnings'].map(section=><Route key={section} path={`ambulance-portal/${section}`} element={<AmbulanceWorkspace section={section}/>}/>)}
            </Route>

          {/* ═══ HOSPITAL PORTAL (auth + hospital roles) ═══ */}
          <Route element={
            <ProtectedRoute roles={['hospital_admin', 'hospital_management', 'lab_tech', 'radiology_tech', 'receptionist', 'super_admin']}>
              <DashboardLayout />
            </ProtectedRoute>
          }>
            <Route path="hospital-portal" element={<HospitalResourceDashboard />} />
            <Route path="hospital_portal" element={<HospitalResourceDashboard />} />
            <Route path="hospital-portal/beds" element={<ComingSoon title="Bed Management" />} />
            <Route path="hospital_portal/beds" element={<ComingSoon title="Bed Management" />} />
            <Route path="hospital-portal/admissions" element={<ComingSoon title="Admissions" />} />
            <Route path="hospital_portal/admissions" element={<ComingSoon title="Admissions" />} />
            <Route path="hospital-portal/emergency" element={<EarlyWarningCenter />} />
            <Route path="hospital_portal/emergency" element={<EarlyWarningCenter />} />
            <Route path="hospital-portal/ambulances" element={<ComingSoon title="Ambulance Fleet" />} />
            <Route path="hospital_portal/ambulances" element={<ComingSoon title="Ambulance Fleet" />} />
            <Route path="hospital-portal/resources" element={<HospitalResourceDashboard />} />
            <Route path="hospital_portal/resources" element={<HospitalResourceDashboard />} />
            <Route path="hospital-portal/forecasting" element={<HospitalResourceDashboard />} />
            <Route path="hospital_portal/forecasting" element={<HospitalResourceDashboard />} />
            <Route path="hospital-portal/what-if" element={<WhatIfSimulator />} />
            <Route path="hospital_portal/what-if" element={<WhatIfSimulator />} />
            <Route path="hospital-portal/iot" element={<IotTelemetryDashboard />} />
            <Route path="hospital_portal/iot" element={<IotTelemetryDashboard />} />
          </Route>

          {/* ═══ SUPER ADMIN (auth + admin roles) ═══ */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="platform-account" element={<AdminAccount />} />
            <Route path="fees" element={<AdminFees />} />
            <Route path="settings" element={<AdminSecurity />} />
            <Route path="catalog" element={<CatalogAdmin />} />
            <Route path="transactions" element={<AdminTransactions />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            {['users','doctors','hospitals','diagnostics','pharmacies','medicines','ambulances','appointments','payments','orders','inventory','refunds','audit','notifications'].map(collection => (
              <Route key={collection} path={collection} element={<AdminRecords key={collection} collection={collection}/>} />
            ))}
            <Route path=":collection/:id" element={<AdminRecordDetail />} />
          </Route>

          {/* Health Passport Navigation Aliases & Public Sharing */}
          <Route path="passport" element={<PassportRedirect />} />
          <Route path="health-pass" element={<PublicHealthPass/>}/>
          <Route path="video-consultation/:consultationId" element={<ProtectedRoute><TeleconsultationRoom /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </React.Suspense>
        </CartProvider>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}
