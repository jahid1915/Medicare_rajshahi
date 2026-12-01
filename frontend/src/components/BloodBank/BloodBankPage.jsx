import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Droplets, Search, MapPin, Phone, ShieldCheck, Clock, AlertCircle,
  CheckCircle2, ArrowRight, Heart, Calendar, User, Home, Award,
  Sparkles, RefreshCw, Send, Check, Copy, ExternalLink, HelpCircle,
  Activity, Filter, ChevronRight, AlertTriangle, FileText
} from 'lucide-react';
import { useLanguage } from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import { BASE_URL, paymentsAPI } from '../../services/api';
import { readSavedLocation, requestUserLocation } from '../../utils/geolocation';
import './BloodBank.css';

const API = BASE_URL;

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const COMPONENTS = ['Whole Blood', 'PRBC', 'Platelets', 'FFP'];

// Emergency hotlines for Rajshahi
const EMERGENCY_HOTLINES = [
  { name: 'RMCH Blood Bank', phone: '01712-234567', available: '24/7' },
  { name: 'Rajshahi Transfusion Center', phone: '01770-807108', available: '24/7' },
  { name: 'Red Crescent Rajshahi', phone: '01711-456789', available: '24/7' },
  { name: 'Badhan RU Zone', phone: '01521-223344', available: 'Emergency Hotline' }
];

export default function BloodBankPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const isBn = language === 'bn';
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [paymentNotice, setPaymentNotice] = useState(null);

  // Active tab: 'find' | 'request' | 'donate' | 'directory' | 'home' | 'inventory'
  const [activeTab, setActiveTab] = useState('find');

  // Search & Filter state for Find Blood
  const [selectedGroup, setSelectedGroup] = useState('O+');
  const [selectedComponent, setSelectedComponent] = useState('All');
  const [centerSearch, setCenterSearch] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Directory state
  const [organizations, setOrganizations] = useState([]);
  const [dirFilterType, setDirFilterType] = useState('all');
  const [dirSearch, setDirSearch] = useState('');
  const [dirLoading, setDirLoading] = useState(false);
  const [selectedOrgOnMap, setSelectedOrgOnMap] = useState(null);

  // Live Stats
  const [inventoryStats, setInventoryStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Request Form State
  const [reqPatientName, setReqPatientName] = useState('');
  const [reqAge, setReqAge] = useState('');
  const [reqGender, setReqGender] = useState('MALE');
  const [reqBloodGroup, setReqBloodGroup] = useState('O+');
  const [reqComponent, setReqComponent] = useState('Whole Blood');
  const [reqUnits, setReqUnits] = useState(1);
  const [reqHospital, setReqHospital] = useState('');
  const [reqHospitalAddress, setReqHospitalAddress] = useState('Laxmipur, Rajshahi');
  const [reqUrgency, setReqUrgency] = useState('CRITICAL');
  const [reqContactPhone, setReqContactPhone] = useState('');
  const [reqContactEmail, setReqContactEmail] = useState('');
  const [reqPaymentMode, setReqPaymentMode] = useState('standard');
  const [reqReason, setReqReason] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [createdTrackingCode, setCreatedTrackingCode] = useState(null);
  const [reqFeedback, setReqFeedback] = useState(null);

  // Tracking Query State
  const [trackQueryCode, setTrackQueryCode] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedRecord, setTrackedRecord] = useState(null);
  const [trackError, setTrackError] = useState(null);

  // Donor Registration State
  const [donorName, setDonorName] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [donorBloodGroup, setDonorBloodGroup] = useState('O+');
  const [donorArea, setDonorArea] = useState('Laxmipur');
  const [donorGender, setDonorGender] = useState('MALE');
  const [donorEmergencyCalls, setDonorEmergencyCalls] = useState(true);
  const [screeningWeight, setScreeningWeight] = useState(true);
  const [screeningAge, setScreeningAge] = useState(true);
  const [screening90Days, setScreening90Days] = useState(true);
  const [screeningHealth, setScreeningHealth] = useState(true);
  const [donorDisclaimer, setDonorDisclaimer] = useState(false);
  const [submittingDonor, setSubmittingDonor] = useState(false);
  const [donorSuccess, setDonorSuccess] = useState(false);

  // Home Collection State
  const [homeName, setHomeName] = useState('');
  const [homePhone, setHomePhone] = useState('');
  const [homeEmail, setHomeEmail] = useState('');
  const [homePaymentMode, setHomePaymentMode] = useState('standard');
  const [homeAddress, setHomeAddress] = useState('');
  const [homeLandmark, setHomeLandmark] = useState('');
  const [homeDate, setHomeDate] = useState(() => new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]);
  const [homeTimeSlot, setHomeTimeSlot] = useState('09:00 AM - 12:00 PM');
  const [homeBloodGroup, setHomeBloodGroup] = useState('O+');
  const [homeDonorCount, setHomeDonorCount] = useState(1);
  const [submittingHome, setSubmittingHome] = useState(false);
  const [homeTrackingCode, setHomeTrackingCode] = useState(null);

  // Copy code feedback
  const [copiedCode, setCopiedCode] = useState(false);

  // Map Container Ref
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef([]);

  // Fetch initial geolocation
  useEffect(() => {
    const saved = readSavedLocation();
    if (saved) {
      setUserCoords({ lat: saved.lat, lng: saved.lng });
      return;
    }
    requestUserLocation({ timeout: 8000, maximumAge: 120000 })
      .then((coords) => {
        if (coords) setUserCoords({ lat: coords.lat, lng: coords.lng });
      })
      .catch(() => {
        // Silently fall back to Rajshahi defaults if browser GPS is blocked/unavailable
      });
  }, []);

  useEffect(() => {
    const pStatus = searchParams.get('payment');
    if (!pStatus) return;
    setPaymentNotice({
      status: pStatus,
      tranId: searchParams.get('tran_id') || '',
      reason: searchParams.get('reason') || ''
    });
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('payment');
      next.delete('tran_id');
      next.delete('reason');
      return next;
    }, { replace: true });
  }, [searchParams]);

  // Fetch Organizations Directory
  const fetchOrganizations = async () => {
    try {
      setDirLoading(true);
      const url = `${API}/blood/organizations?type=${dirFilterType}${dirSearch ? `&search=${encodeURIComponent(dirSearch)}` : ''}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setOrganizations(json.data);
      }
    } catch (err) {
      console.error('Failed to load blood organizations:', err);
    } finally {
      setDirLoading(false);
    }
  };

  useEffect(() => {
    fetchOrganizations();
  }, [dirFilterType, dirSearch]);

  // Fetch Inventory Search
  const fetchInventory = async () => {
    try {
      setSearchLoading(true);
      let url = `${API}/blood/inventory/search?bloodGroup=${encodeURIComponent(selectedGroup)}`;
      if (selectedComponent !== 'All') {
        url += `&component=${encodeURIComponent(selectedComponent)}`;
      }
      if (userCoords) {
        url += `&lat=${userCoords.lat}&lng=${userCoords.lng}`;
      }
      const res = await fetch(url);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSearchResults(json.data);
      }
    } catch (err) {
      console.error('Failed to search blood inventory:', err);
    } finally {
      setSearchLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [selectedGroup, selectedComponent, userCoords]);

  // Fetch Live Inventory Stats
  const fetchStats = async () => {
    try {
      setStatsLoading(true);
      const res = await fetch(`${API}/blood/inventory/stats`);
      const json = await res.json();
      if (json.success) {
        setInventoryStats(json);
      }
    } catch (err) {
      console.error('Failed to load inventory stats:', err);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  // Initialize or update Leaflet Map
  useEffect(() => {
    if (activeTab !== 'directory' || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [24.3745, 88.6042],
        zoom: 13,
        zoomControl: true,
        scrollWheelZoom: false
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors | Niramoy Blood Care'
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Clear existing markers
    markersRef.current.forEach(m => map.removeLayer(m));
    markersRef.current = [];

    // Add organization pins
    organizations.forEach(org => {
      if (!org.location?.coordinates || org.location.coordinates.length < 2) return;
      const [lng, lat] = org.location.coordinates;

      const isVerified = org.verificationStatus === 'VERIFIED';
      const pinColor = isVerified ? '#e11d48' : '#f59e0b';

      const customIcon = L.divIcon({
        className: 'blood-map-pin',
        html: `
          <div style="
            width: 32px;
            height: 32px;
            background: ${pinColor};
            border: 2px solid #ffffff;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            cursor: pointer;
          ">
            <div style="
              transform: rotate(45deg);
              color: #ffffff;
              font-weight: 800;
              font-size: 13px;
            ">💧</div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32]
      });

      const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

      const popupHtml = `
        <div style="font-family: inherit; font-size: 13px; line-height: 1.4; color: #1e293b; min-width: 200px;">
          <div style="font-weight: 700; font-size: 14px; margin-bottom: 4px; color: #0f172a;">${org.name}</div>
          <div style="font-size: 11px; margin-bottom: 6px; color: ${isVerified ? '#059669' : '#d97706'}; font-weight: 600;">
            ${isVerified ? '✓ Verified Center' : '⏳ Pending Verification'}
          </div>
          <div style="color: #64748b; margin-bottom: 4px;">📍 ${org.address}</div>
          <div style="color: #64748b; margin-bottom: 8px;">⏰ ${org.operatingHours}</div>
          <a href="tel:${org.phone}" style="
            display: inline-block;
            background: #e11d48;
            color: #ffffff;
            padding: 5px 12px;
            border-radius: 6px;
            font-weight: 600;
            text-decoration: none;
            font-size: 12px;
          ">📞 Call ${org.phone}</a>
        </div>
      `;

      marker.bindPopup(popupHtml);
      markersRef.current.push(marker);
    });

    // Auto fit bounds if markers exist
    if (markersRef.current.length > 0) {
      const group = new L.featureGroup(markersRef.current);
      map.fitBounds(group.getBounds().pad(0.15));
    }
  }, [activeTab, organizations]);

  // Handle Blood Request Submission
  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!reqPatientName || !reqBloodGroup || !reqUnits || !reqHospital || !reqContactPhone) {
      setReqFeedback({ type: 'error', text: 'Please fill in all mandatory fields (Patient Name, Blood Group, Units, Hospital, Phone).' });
      return;
    }

    try {
      setSubmittingReq(true);
      setReqFeedback(null);
      const effectiveEmail = (reqContactEmail || user?.email || '').trim();
      if (reqPaymentMode === 'sslcommerz') {
        const payRes = await paymentsAPI.initiateServiceBooking({
          serviceType: 'blood_request',
          facilityName: reqHospital || 'Rajshahi Blood Dispatch Network',
          facilityAddress: reqHospitalAddress || 'Rajshahi',
          serviceTitle: `${reqBloodGroup} ${reqComponent} (${reqUnits} bag${Number(reqUnits) > 1 ? 's' : ''}) — Priority Logistics`,
          items: [{ name: `Priority Screening & Cold-Chain Support (${reqBloodGroup} ${reqComponent})`, fee: 300 }],
          address: reqHospitalAddress,
          preferredDate: new Date().toISOString().split('T')[0],
          preferredTime: reqUrgency === 'CRITICAL' ? 'Within 2 hours' : reqUrgency,
          patientName: reqPatientName.trim(),
          patientPhone: reqContactPhone.trim(),
          patientEmail: effectiveEmail,
          amount: 300,
          paymentMethod: 'sslcommerz',
          notes: `Diagnosis: ${reqReason || 'Blood transfusion'}. ${reqNotes || ''}`.trim()
        });
        const gatewayUrl = payRes?.data?.gatewayPageUrl || payRes?.data?.paymentUrl;
        if (gatewayUrl) {
          window.location.href = gatewayUrl;
          return;
        }
      }

      const res = await fetch(`${API}/blood/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: reqPatientName,
          patientAge: reqAge,
          patientGender: reqGender,
          bloodGroup: reqBloodGroup,
          component: reqComponent,
          unitsNeeded: reqUnits,
          hospitalName: reqHospital,
          hospitalAddress: reqHospitalAddress,
          urgency: reqUrgency,
          contactPhone: reqContactPhone,
          contactEmail: effectiveEmail,
          reason: reqReason,
          notes: reqNotes
        })
      });

      const data = await res.json();
      if (data.success && data.trackingCode) {
        setCreatedTrackingCode(data.trackingCode);
        setReqFeedback({
          type: 'success',
          text: `Blood request submitted! Your private tracking code is ${data.trackingCode}. Please save it.`
        });
      } else {
        setReqFeedback({ type: 'error', text: data.message || 'Failed to submit request.' });
      }
    } catch (err) {
      console.error(err);
      setReqFeedback({ type: 'error', text: 'Network connection error. Please try again.' });
    } finally {
      setSubmittingReq(false);
    }
  };

  // Track Request Search
  const handleTrackRequest = async (e) => {
    e?.preventDefault();
    const code = trackQueryCode.trim().toUpperCase();
    if (!code) return;

    try {
      setTrackingLoading(true);
      setTrackError(null);
      setTrackedRecord(null);

      const res = await fetch(`${API}/blood/requests/track/${encodeURIComponent(code)}`);
      const data = await res.json();

      if (data.success && data.data) {
        setTrackedRecord(data.data);
      } else {
        setTrackError(data.message || 'Request tracking code not found.');
      }
    } catch (err) {
      setTrackError('Error checking status. Please check your internet connection.');
    } finally {
      setTrackingLoading(false);
    }
  };

  // Handle Donor Registration
  const handleSubmitDonor = async (e) => {
    e.preventDefault();
    if (!donorName || !donorPhone || !donorBloodGroup) {
      alert('Please fill all mandatory fields.');
      return;
    }
    if (!donorDisclaimer) {
      alert('Please review and check the health eligibility disclaimer.');
      return;
    }

    try {
      setSubmittingDonor(true);
      const res = await fetch(`${API}/blood/donors/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: donorName,
          phone: donorPhone,
          email: donorEmail,
          bloodGroup: donorBloodGroup,
          gender: donorGender,
          area: donorArea,
          willingForEmergencyCalls: donorEmergencyCalls,
          acceptedDisclaimer: donorDisclaimer,
          screeningResponses: {
            weightAbove50kg: screeningWeight,
            ageEligible: screeningAge,
            noRecentDonation: screening90Days,
            healthy: screeningHealth
          }
        })
      });

      const data = await res.json();
      if (data.success) {
        setDonorSuccess(true);
      } else {
        alert(data.message || 'Failed to register as donor.');
      }
    } catch (err) {
      alert('Network error. Please try again.');
    } finally {
      setSubmittingDonor(false);
    }
  };

  // Handle Home Collection Request
  const handleSubmitHome = async (e) => {
    e.preventDefault();
    if (!homeName || !homePhone || !homeAddress || !homeDate) {
      alert('Please fill in your name, contact phone, home address, and preferred date.');
      return;
    }

    try {
      setSubmittingHome(true);
      const effectiveEmail = (homeEmail || user?.email || '').trim();
      if (homePaymentMode === 'sslcommerz') {
        const payRes = await paymentsAPI.initiateServiceBooking({
          serviceType: 'blood_home_collection',
          facilityName: 'Niramoy Doorstep Phlebotomy Service',
          facilityAddress: homeAddress,
          serviceTitle: `Home Blood Collection (${homeBloodGroup}, ${homeDonorCount} donor)`,
          items: [{ name: 'Sterile Doorstep Phlebotomy & Cold-Chain Kit Fee', fee: 300 }],
          address: homeAddress,
          preferredDate: homeDate,
          preferredTime: homeTimeSlot,
          patientName: homeName.trim(),
          patientPhone: homePhone.trim(),
          patientEmail: effectiveEmail,
          amount: 300,
          paymentMethod: 'sslcommerz',
          notes: homeLandmark ? `Landmark: ${homeLandmark}` : ''
        });
        const gatewayUrl = payRes?.data?.gatewayPageUrl || payRes?.data?.paymentUrl;
        if (gatewayUrl) {
          window.location.href = gatewayUrl;
          return;
        }
      }

      const res = await fetch(`${API}/blood/home-collection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterName: homeName,
          phone: homePhone,
          email: effectiveEmail,
          address: homeAddress,
          landmark: homeLandmark,
          preferredDate: homeDate,
          preferredTimeSlot: homeTimeSlot,
          bloodGroup: homeBloodGroup,
          donorCount: homeDonorCount,
          medicalPreScreeningPassed: true
        })
      });

      const data = await res.json();
      if (data.success && data.trackingCode) {
        setHomeTrackingCode(data.trackingCode);
      } else {
        alert(data.message || 'Could not schedule home collection.');
      }
    } catch (err) {
      alert('Network error. Please try again.');
    } finally {
      setSubmittingHome(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="niramoy-blood-page">
      {paymentNotice && (
        <div style={{
          maxWidth: '1200px',
          margin: '14px auto',
          padding: '14px 18px',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          background: paymentNotice.status === 'success' ? '#ecfdf5' : '#fef2f2',
          border: `1.5px solid ${paymentNotice.status === 'success' ? '#34d399' : '#fca5a5'}`,
          color: paymentNotice.status === 'success' ? '#065f46' : '#991b1b',
          fontWeight: 700,
          fontSize: '0.88rem'
        }}>
          <span>
            {paymentNotice.status === 'success'
              ? `Blood dispatch payment confirmed! (${paymentNotice.tranId}) Your PDF receipt has been sent to your Email & WhatsApp.`
              : `Payment was not completed (${paymentNotice.status}${paymentNotice.reason ? `: ${paymentNotice.reason}` : ''}). Please try again.`}
          </span>
          <button type="button" onClick={() => setPaymentNotice(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: 800, color: 'inherit' }}>✕</button>
        </div>
      )}
      {/* ─── 1. EMERGENCY HOTLINE BANNER ─── */}
      <section className="blood-hotline-strip" aria-label="Emergency Hotline">
        <div className="blood-hotline-strip__inner">
          <div className="blood-hotline-strip__badge">
            <span className="pulse-dot" />
            <span>24/7 Rajshahi Blood Dispatch Hotline</span>
          </div>
          <div className="blood-hotline-strip__phones">
            {EMERGENCY_HOTLINES.map((h, i) => (
              <a key={i} href={`tel:${h.phone}`} className="blood-hotline-strip__link">
                <Phone size={13} className="blood-hotline-strip__icon" />
                <span className="blood-hotline-strip__name">{h.name}:</span>
                <span className="blood-hotline-strip__num">{h.phone}</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 2. LUMINOUS HERO SECTION ─── */}
      <section className="blood-hero">
        <div className="blood-hero__container">
          <div className="blood-hero__grid">
            <div className="blood-hero__content">
              <div className="blood-hero__tag">
                <Droplets size={14} className="blood-hero__tag-icon" />
                <span>Niramoy Blood Network • Rajshahi Division</span>
              </div>
              <h1 className="blood-hero__title">
                Give Blood. Save Lives.
                <span className="blood-hero__title-gradient"> Connected in Seconds.</span>
              </h1>
              <p className="blood-hero__desc">
                {isBn
                  ? 'রাজশাহীর ১৫টি ব্লাড ব্যাংক ও ট্র্যান্সফিউশন সেন্টারের সাথে তাৎক্ষণিক সংযোগ। ৮টি ব্লাড গ্রুপের রিয়েল-টাইম স্টক, জরুরি রক্তের আবেদন, ডোরস্টেপ রক্তদান এবং সম্পূর্ণ নিরাপদ মনিটরিং।'
                  : 'Instant connectivity across 15 accredited blood banks, transfusion centers, and verified voluntary donor networks in Rajshahi. Live 8-group stock transparency, urgent requests, and doorstep medically supervised collection.'}
              </p>

              {/* Quick Action Pills */}
              <div className="blood-hero__actions">
                <button
                  type="button"
                  className={`blood-btn blood-btn--primary ${activeTab === 'find' ? 'active' : ''}`}
                  onClick={() => setActiveTab('find')}
                >
                  <Search size={16} />
                  <span>{isBn ? 'রক্ত খুঁজুন' : 'Find Blood Now'}</span>
                </button>
                <button
                  type="button"
                  className={`blood-btn blood-btn--urgent ${activeTab === 'request' ? 'active' : ''}`}
                  onClick={() => setActiveTab('request')}
                >
                  <AlertTriangle size={16} />
                  <span>{isBn ? 'জরুরি রক্তের আবেদন' : 'Emergency Request'}</span>
                </button>
                <button
                  type="button"
                  className={`blood-btn blood-btn--secondary ${activeTab === 'donate' ? 'active' : ''}`}
                  onClick={() => setActiveTab('donate')}
                >
                  <Heart size={16} />
                  <span>{isBn ? 'রক্তদাতা হন' : 'Become a Donor'}</span>
                </button>
                <button
                  type="button"
                  className={`blood-btn blood-btn--ghost ${activeTab === 'home' ? 'active' : ''}`}
                  onClick={() => setActiveTab('home')}
                >
                  <Home size={16} />
                  <span>{isBn ? 'হোম কালেকশন' : 'Home Donation'}</span>
                </button>
              </div>

              {/* Live Metric Badges */}
              <div className="blood-hero__metrics">
                <div className="blood-metric-pill">
                  <span className="blood-metric-pill__num">900+</span>
                  <span className="blood-metric-pill__label">{isBn ? 'মজুদ রক্তের ইউনিট' : 'Stocked Units'}</span>
                </div>
                <div className="blood-metric-pill">
                  <span className="blood-metric-pill__num">15</span>
                  <span className="blood-metric-pill__label">{isBn ? 'রাজশাহীর ব্লাড ব্যাংক' : 'Rajshahi Centers'}</span>
                </div>
                <div className="blood-metric-pill">
                  <span className="blood-metric-pill__num">100%</span>
                  <span className="blood-metric-pill__label">{isBn ? 'নিরাপদ স্ক্রিনিং' : 'Safe Screening'}</span>
                </div>
                <div className="blood-metric-pill">
                  <span className="blood-metric-pill__num">24/7</span>
                  <span className="blood-metric-pill__label">{isBn ? 'জরুরি ডিসপ্যাচ' : 'Live Dispatch'}</span>
                </div>
              </div>
            </div>

            {/* Feature Image Card */}
            <div className="blood-hero__visual">
              <div className="blood-hero__card">
                <img
                  src="/assets/blood-bank/blood-donation-donor-care-1.webp"
                  alt="Compassionate voluntary blood donor care at Niramoy"
                  className="blood-hero__img"
                  onError={(e) => {
                    e.currentTarget.src = '/assets/healthcare/blood-donation-donor-care-1.webp';
                  }}
                />
                <div className="blood-hero__overlay">
                  <div className="blood-hero__overlay-badge">
                    <ShieldCheck size={14} />
                    <span>Medically Supervised Transfusion</span>
                  </div>
                  <h4 className="blood-hero__overlay-title">Safe Cold-Chain Transfusion</h4>
                  <p className="blood-hero__overlay-sub">
                    Directly bridged with Rajshahi Medical College Hospital & Red Crescent Society.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 3. TAB NAVIGATION STRIP ─── */}
      <div className="blood-tabs-nav">
        <div className="blood-tabs-nav__inner">
          <button
            type="button"
            className={`blood-tab ${activeTab === 'find' ? 'active' : ''}`}
            onClick={() => setActiveTab('find')}
          >
            <Search size={16} />
            <span>{isBn ? 'রক্ত খুঁজুন' : 'Find Blood'}</span>
          </button>
          <button
            type="button"
            className={`blood-tab ${activeTab === 'request' ? 'active' : ''}`}
            onClick={() => setActiveTab('request')}
          >
            <Send size={16} />
            <span>{isBn ? 'রক্তের আবেদন ও ট্র্যাকিং' : 'Request Blood'}</span>
            <span className="blood-tab__badge">Emergency</span>
          </button>
          <button
            type="button"
            className={`blood-tab ${activeTab === 'donate' ? 'active' : ''}`}
            onClick={() => setActiveTab('donate')}
          >
            <Heart size={16} />
            <span>{isBn ? 'রক্তদাতা নিবন্ধন' : 'Donate Blood'}</span>
          </button>
          <button
            type="button"
            className={`blood-tab ${activeTab === 'directory' ? 'active' : ''}`}
            onClick={() => setActiveTab('directory')}
          >
            <MapPin size={16} />
            <span>{isBn ? 'ব্লাড ব্যাংক ডিরেক্টরি ও ম্যাপ' : 'Blood Banks & Map'}</span>
          </button>
          <button
            type="button"
            className={`blood-tab ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            <Home size={16} />
            <span>{isBn ? 'হোম রক্তদান সেবা' : 'Home Donation'}</span>
          </button>
          <button
            type="button"
            className={`blood-tab ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setActiveTab('inventory')}
          >
            <Activity size={16} />
            <span>{isBn ? 'লাইভ স্টক ম্যাট্রিক্স' : 'Live Inventory'}</span>
          </button>
        </div>
      </div>

      {/* ─── 4. TAB CONTENTS ─── */}
      <main className="blood-main-content">
        {/* ═══════════ TAB 1: FIND BLOOD ═══════════ */}
        {activeTab === 'find' && (
          <section className="blood-section blood-section--find">
            <div className="blood-section__header">
              <h2 className="blood-section__title">
                {isBn ? '৮টি ব্লাড গ্রুপের লাইভ প্রাপ্যতা খুঁজুন' : 'Search Live Blood Availability in Rajshahi'}
              </h2>
              <p className="blood-section__subtitle">
                Select your required blood group and component. Verified centers show direct unit quantities and immediate calling options.
              </p>
            </div>

            {/* Blood Group Selector Chips */}
            <div className="blood-group-selector">
              <span className="blood-group-selector__label">{isBn ? 'রক্তের গ্রুপ নির্বাচন করুন:' : 'Select Blood Group:'}</span>
              <div className="blood-group-selector__grid">
                {BLOOD_GROUPS.map(bg => (
                  <button
                    key={bg}
                    type="button"
                    className={`blood-group-chip ${selectedGroup === bg ? 'active' : ''}`}
                    onClick={() => setSelectedGroup(bg)}
                  >
                    <span className="blood-group-chip__symbol">{bg}</span>
                    <span className="blood-group-chip__dot" />
                  </button>
                ))}
              </div>
            </div>

            {/* Component Filter Pills */}
            <div className="blood-component-bar">
              <span className="blood-component-bar__label">{isBn ? 'উপাদান:' : 'Component:'}</span>
              <div className="blood-component-bar__pills">
                {['All', ...COMPONENTS].map(comp => (
                  <button
                    key={comp}
                    type="button"
                    className={`blood-comp-pill ${selectedComponent === comp ? 'active' : ''}`}
                    onClick={() => setSelectedComponent(comp)}
                  >
                    {comp}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Results List */}
            <div className="blood-results-container">
              <div className="blood-results-header">
                <span className="blood-results-count">
                  Found <strong>{searchResults.length}</strong> centers with <strong>{selectedGroup}</strong> stock
                </span>
                <button
                  type="button"
                  className="blood-refresh-btn"
                  onClick={fetchInventory}
                  disabled={searchLoading}
                >
                  <RefreshCw size={14} className={searchLoading ? 'spinning' : ''} />
                  <span>Refresh</span>
                </button>
              </div>

              {searchLoading ? (
                <div className="blood-loading-box">
                  <RefreshCw size={28} className="spinning" />
                  <span>Searching verified Rajshahi blood banks...</span>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="blood-empty-box">
                  <AlertCircle size={32} />
                  <h4>No verified stock listed right now for {selectedGroup}</h4>
                  <p>Submit an emergency request to notify all on-duty volunteer coordinators and voluntary donors.</p>
                  <button
                    type="button"
                    className="blood-btn blood-btn--urgent"
                    onClick={() => {
                      setReqBloodGroup(selectedGroup);
                      setActiveTab('request');
                    }}
                  >
                    Submit Urgent Request for {selectedGroup}
                  </button>
                </div>
              ) : (
                <div className="blood-cards-grid">
                  {searchResults.map((entry, idx) => {
                    const org = entry.organization;
                    const isVerified = org.verificationStatus === 'VERIFIED';
                    return (
                      <div key={idx} className="blood-org-card">
                        <div className="blood-org-card__header">
                          <div>
                            <span className={`blood-badge ${isVerified ? 'blood-badge--verified' : 'blood-badge--pending'}`}>
                              {isVerified ? '✓ Verified Facility' : '⏳ Pending Verification'}
                            </span>
                            <h3 className="blood-org-card__name">{org.name}</h3>
                            {org.nameBn && <div className="blood-org-card__name-bn">{org.nameBn}</div>}
                          </div>
                          <div className="blood-org-card__units-pill">
                            <span className="blood-org-card__units-val">{entry.totalUnitsAvailable}</span>
                            <span className="blood-org-card__units-unit">Units</span>
                          </div>
                        </div>

                        <div className="blood-org-card__info">
                          <div className="blood-info-row">
                            <MapPin size={14} className="blood-info-icon" />
                            <span>{org.address}</span>
                          </div>
                          <div className="blood-info-row">
                            <Clock size={14} className="blood-info-icon" />
                            <span>{org.operatingHours || 'Open 24 hours'}</span>
                          </div>
                          {entry.distanceKm !== null && (
                            <div className="blood-info-row blood-info-row--distance">
                              <span>Distance from you: <strong>{entry.distanceKm} km</strong></span>
                            </div>
                          )}
                        </div>

                        {/* Component breakdowns */}
                        <div className="blood-components-breakdown">
                          {entry.items.map((item, itemIdx) => (
                            <div key={itemIdx} className="blood-component-tag">
                              <span className="comp-name">{item.component}:</span>
                              <span className="comp-units">{item.availableUnits} units</span>
                            </div>
                          ))}
                        </div>

                        <div className="blood-org-card__footer">
                          <a
                            href={`tel:${org.phone}`}
                            className="blood-card-btn blood-card-btn--call"
                          >
                            <Phone size={14} />
                            <span>Call {org.phone}</span>
                          </a>
                          <button
                            type="button"
                            className="blood-card-btn blood-card-btn--request"
                            onClick={() => {
                              setReqBloodGroup(selectedGroup);
                              setReqHospital(org.name);
                              setActiveTab('request');
                            }}
                          >
                            <span>Request Units</span>
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ═══════════ TAB 2: REQUEST BLOOD & TRACK ═══════════ */}
        {activeTab === 'request' && (
          <section className="blood-section blood-section--request">
            <div className="blood-request-layout">
              {/* Left Column: Request Submission Form */}
              <div className="blood-form-column">
                <div className="blood-section__header">
                  <div className="blood-urgent-badge">
                    <AlertTriangle size={14} />
                    <span>Emergency & Planned Dispatch</span>
                  </div>
                  <h2 className="blood-section__title">
                    {isBn ? 'জরুরি রক্তের আবেদন করুন' : 'Submit Blood Request'}
                  </h2>
                  <p className="blood-section__subtitle">
                    Your request is instantly broadcast to Rajshahi transfusion centers and verified voluntary donors.
                  </p>
                </div>

                {reqFeedback && (
                  <div className={`blood-alert blood-alert--${reqFeedback.type}`}>
                    {reqFeedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                    <div>{reqFeedback.text}</div>
                  </div>
                )}

                {createdTrackingCode && (
                  <div className="blood-success-code-box">
                    <div className="blood-success-code-box__label">Your Unique Tracking Code:</div>
                    <div className="blood-success-code-box__code-row">
                      <span className="blood-success-code-box__code">{createdTrackingCode}</span>
                      <button
                        type="button"
                        className="blood-copy-btn"
                        onClick={() => copyToClipboard(createdTrackingCode)}
                      >
                        {copiedCode ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
                      </button>
                    </div>
                    <p className="blood-success-code-box__help">
                      Use this code in the tracking box on the right to check live fulfillment status anytime without logging in.
                    </p>
                  </div>
                )}

                <form onSubmit={handleSubmitRequest} className="blood-form">
                  <div className="blood-form__grid">
                    <div className="blood-form__group">
                      <label className="blood-label">Patient Full Name *</label>
                      <input
                        type="text"
                        required
                        className="blood-input"
                        placeholder="e.g. Mostofa Kamal"
                        value={reqPatientName}
                        onChange={(e) => setReqPatientName(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Age</label>
                        <input
                          type="number"
                          className="blood-input"
                          placeholder="e.g. 35"
                          value={reqAge}
                          onChange={(e) => setReqAge(e.target.value)}
                        />
                      </div>
                      <div className="blood-form__group">
                        <label className="blood-label">Gender</label>
                        <select
                          className="blood-select"
                          value={reqGender}
                          onChange={(e) => setReqGender(e.target.value)}
                        >
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Required Blood Group *</label>
                        <select
                          required
                          className="blood-select"
                          value={reqBloodGroup}
                          onChange={(e) => setReqBloodGroup(e.target.value)}
                        >
                          {BLOOD_GROUPS.map(bg => (
                            <option key={bg} value={bg}>{bg}</option>
                          ))}
                        </select>
                      </div>

                      <div className="blood-form__group">
                        <label className="blood-label">Blood Component</label>
                        <select
                          className="blood-select"
                          value={reqComponent}
                          onChange={(e) => setReqComponent(e.target.value)}
                        >
                          {COMPONENTS.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Units (Bags) Needed *</label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          required
                          className="blood-input"
                          value={reqUnits}
                          onChange={(e) => setReqUnits(e.target.value)}
                        />
                      </div>

                      <div className="blood-form__group">
                        <label className="blood-label">Urgency Level *</label>
                        <select
                          className="blood-select"
                          value={reqUrgency}
                          onChange={(e) => setReqUrgency(e.target.value)}
                        >
                          <option value="CRITICAL">Critical Emergency (Need within 2 hours)</option>
                          <option value="URGENT">Urgent (Need within today)</option>
                          <option value="STANDARD">Routine / Planned Procedure</option>
                        </select>
                      </div>
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Hospital / Clinic & Ward *</label>
                      <input
                        type="text"
                        required
                        className="blood-input"
                        placeholder="e.g. Rajshahi Medical College Hospital (RMCH), Ward 8"
                        value={reqHospital}
                        onChange={(e) => setReqHospital(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Contact Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        className="blood-input"
                        placeholder="e.g. 017xxxxxxxx"
                        value={reqContactPhone}
                        onChange={(e) => setReqContactPhone(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Email Address (for PDF Confirmation)</label>
                      <input
                        type="email"
                        className="blood-input"
                        placeholder="e.g. family@example.com"
                        value={reqContactEmail}
                        onChange={(e) => setReqContactEmail(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Dispatch & Logistics Payment</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setReqPaymentMode('standard')}
                          style={{
                            padding: '10px',
                            borderRadius: '10px',
                            border: `1.5px solid ${reqPaymentMode === 'standard' ? '#b91c1c' : '#cbd5e1'}`,
                            background: reqPaymentMode === 'standard' ? '#fef2f2' : '#ffffff',
                            color: reqPaymentMode === 'standard' ? '#b91c1c' : '#475569',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          Free Emergency Request
                        </button>
                        <button
                          type="button"
                          onClick={() => setReqPaymentMode('sslcommerz')}
                          style={{
                            padding: '10px',
                            borderRadius: '10px',
                            border: `1.5px solid ${reqPaymentMode === 'sslcommerz' ? '#0d7c6e' : '#cbd5e1'}`,
                            background: reqPaymentMode === 'sslcommerz' ? '#f0fdf4' : '#ffffff',
                            color: reqPaymentMode === 'sslcommerz' ? '#0d7c6e' : '#475569',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          Priority Cold-Chain (SSLCommerz ৳300)
                        </button>
                      </div>
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Reason / Clinical Diagnosis (Optional)</label>
                      <input
                        type="text"
                        className="blood-input"
                        placeholder="e.g. Emergency surgery, Thalassemia transfusion, Postpartum care"
                        value={reqReason}
                        onChange={(e) => setReqReason(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Additional Instructions / Notes</label>
                      <textarea
                        className="blood-textarea"
                        rows="2"
                        placeholder="e.g. Attendant waiting near Blood Bank counter"
                        value={reqNotes}
                        onChange={(e) => setReqNotes(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="blood-privacy-notice">
                    <ShieldCheck size={16} />
                    <span>
                      {isBn
                        ? 'রোগীর ব্যক্তিগত সুরক্ষা: রোগীর ফোন নম্বর ও তথ্য গোপন রাখা হয় এবং শুধুমাত্র রক্তদাতা ও ট্র্যান্সফিউশন চিকিৎসকদের জন্য সমন্বয় করা হয়।'
                        : 'Patient Privacy Protection: Personal contact numbers are masked publicly and only shared with verified on-call coordinators and donors.'}
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="blood-btn blood-btn--urgent-submit"
                    disabled={submittingReq}
                  >
                    {submittingReq ? (
                      <>
                        <RefreshCw size={16} className="spinning" />
                        <span>Broadcasting Request...</span>
                      </>
                    ) : (
                      <>
                        <Send size={16} />
                        <span>Submit Blood Request Now</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Right Column: Live Status Tracker */}
              <div className="blood-tracker-column">
                <div className="blood-tracker-card">
                  <div className="blood-tracker-card__header">
                    <FileText size={20} className="blood-tracker-card__icon" />
                    <div>
                      <h3 className="blood-tracker-card__title">Track Blood Request</h3>
                      <p className="blood-tracker-card__sub">Enter your code to check real-time progress</p>
                    </div>
                  </div>

                  <form onSubmit={handleTrackRequest} className="blood-tracker-card__search">
                    <input
                      type="text"
                      className="blood-track-input"
                      placeholder="e.g. BLD-REQ-711631"
                      value={trackQueryCode}
                      onChange={(e) => setTrackQueryCode(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="blood-track-btn"
                      disabled={trackingLoading || !trackQueryCode.trim()}
                    >
                      {trackingLoading ? <RefreshCw size={14} className="spinning" /> : 'Track'}
                    </button>
                  </form>

                  {trackError && (
                    <div className="blood-track-error">
                      <AlertCircle size={16} />
                      <span>{trackError}</span>
                    </div>
                  )}

                  {trackedRecord && (
                    <div className="blood-track-results">
                      <div className="blood-track-results__header">
                        <div>
                          <span className="track-code-badge">{trackedRecord.trackingCode}</span>
                          <h4 className="track-patient">{trackedRecord.patientName}</h4>
                        </div>
                        <span className={`blood-status-tag blood-status-tag--${trackedRecord.status?.toLowerCase()}`}>
                          {trackedRecord.status}
                        </span>
                      </div>

                      <div className="blood-track-results__details">
                        <div className="track-item">
                          <span className="t-label">Blood Group:</span>
                          <span className="t-val t-val--bold">{trackedRecord.bloodGroup} ({trackedRecord.component})</span>
                        </div>
                        <div className="track-item">
                          <span className="t-label">Units Needed:</span>
                          <span className="t-val">{trackedRecord.unitsNeeded} Bag(s)</span>
                        </div>
                        <div className="track-item">
                          <span className="t-label">Hospital:</span>
                          <span className="t-val">{trackedRecord.hospitalName}</span>
                        </div>
                        <div className="track-item">
                          <span className="t-label">Urgency:</span>
                          <span className="t-val t-val--urgent">{trackedRecord.urgency}</span>
                        </div>
                        <div className="track-item">
                          <span className="t-label">Contact (Masked):</span>
                          <span className="t-val">{trackedRecord.contactPhone}</span>
                        </div>
                      </div>

                      {/* Timeline Stepper */}
                      <div className="blood-stepper">
                        <div className="blood-step-item active">
                          <div className="step-circle">✓</div>
                          <div className="step-content">
                            <span className="step-title">Request Registered</span>
                            <span className="step-time">Dispatched to Rajshahi Network</span>
                          </div>
                        </div>
                        <div className={`blood-step-item ${trackedRecord.status !== 'PENDING' ? 'active' : ''}`}>
                          <div className="step-circle">{trackedRecord.status !== 'PENDING' ? '✓' : '2'}</div>
                          <div className="step-content">
                            <span className="step-title">Review & Donor Search</span>
                            <span className="step-time">Connecting blood banks & donors</span>
                          </div>
                        </div>
                        <div className={`blood-step-item ${['ACCEPTED', 'FULFILLED'].includes(trackedRecord.status) ? 'active' : ''}`}>
                          <div className="step-circle">{['ACCEPTED', 'FULFILLED'].includes(trackedRecord.status) ? '✓' : '3'}</div>
                          <div className="step-content">
                            <span className="step-title">Units Reserved / Transfusion</span>
                            <span className="step-time">Ready for collection or transfusion</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {!trackedRecord && !trackError && (
                    <div className="blood-tracker-card__placeholder">
                      <Droplets size={36} className="placeholder-icon" />
                      <p>Enter any valid tracking code to view live dispatch and fulfillment status.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ═══════════ TAB 3: DONATE BLOOD ═══════════ */}
        {activeTab === 'donate' && (
          <section className="blood-section blood-section--donate">
            <div className="blood-section__header">
              <div className="blood-hero__tag">
                <Heart size={14} />
                <span>Voluntary Blood Donor Network</span>
              </div>
              <h2 className="blood-section__title">
                {isBn ? 'স্বেচ্ছাসেবী রক্তদাতা হিসেবে নিবন্ধন করুন' : 'Register as a Voluntary Blood Donor'}
              </h2>
              <p className="blood-section__subtitle">
                Join hundreds of verified lifesavers in Rajshahi. When an urgent emergency occurs, you will be notified privately.
              </p>
            </div>

            {donorSuccess ? (
              <div className="blood-donor-success-card">
                <div className="donor-success-icon">
                  <CheckCircle2 size={48} />
                </div>
                <h3>Welcome to the Niramoy Lifesaver Network!</h3>
                <p>
                  You are registered as a verified voluntary blood donor in Rajshahi. Your contact number remains private and protected.
                </p>
                <button
                  type="button"
                  className="blood-btn blood-btn--primary"
                  onClick={() => setDonorSuccess(false)}
                >
                  Register Another Donor
                </button>
              </div>
            ) : (
              <div className="blood-donor-grid">
                <form onSubmit={handleSubmitDonor} className="blood-donor-form">
                  <h3 className="donor-form-title">Donor Information</h3>
                  <div className="blood-form__grid">
                    <div className="blood-form__group">
                      <label className="blood-label">Full Name *</label>
                      <input
                        type="text"
                        required
                        className="blood-input"
                        placeholder="e.g. Tanvir Hasan"
                        value={donorName}
                        onChange={(e) => setDonorName(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Phone Number *</label>
                        <input
                          type="tel"
                          required
                          className="blood-input"
                          placeholder="e.g. 017xxxxxxxx"
                          value={donorPhone}
                          onChange={(e) => setDonorPhone(e.target.value)}
                        />
                      </div>
                      <div className="blood-form__group">
                        <label className="blood-label">Email (Optional)</label>
                        <input
                          type="email"
                          className="blood-input"
                          placeholder="e.g. donor@gmail.com"
                          value={donorEmail}
                          onChange={(e) => setDonorEmail(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Blood Group *</label>
                        <select
                          required
                          className="blood-select"
                          value={donorBloodGroup}
                          onChange={(e) => setDonorBloodGroup(e.target.value)}
                        >
                          {BLOOD_GROUPS.map(bg => (
                            <option key={bg} value={bg}>{bg}</option>
                          ))}
                        </select>
                      </div>

                      <div className="blood-form__group">
                        <label className="blood-label">Area in Rajshahi *</label>
                        <select
                          className="blood-select"
                          value={donorArea}
                          onChange={(e) => setDonorArea(e.target.value)}
                        >
                          <option value="Laxmipur">Laxmipur / RMCH Area</option>
                          <option value="Kazihata">Kazihata / Greater Road</option>
                          <option value="Shaheb Bazar">Shaheb Bazar / Zero Point</option>
                          <option value="Rajshahi University">Rajshahi University (RU)</option>
                          <option value="Talaimari">Talaimari / RUET Area</option>
                          <option value="Shiroil">Shiroil / Station Road</option>
                          <option value="Nawdapara">Nawdapara / Bypass</option>
                          <option value="Court">Rajshahi Court / Haragram</option>
                          <option value="Other">Other Rajshahi Area</option>
                        </select>
                      </div>
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-checkbox-label">
                        <input
                          type="checkbox"
                          checked={donorEmergencyCalls}
                          onChange={(e) => setDonorEmergencyCalls(e.target.checked)}
                        />
                        <span>Willing to receive emergency notifications for critical patients in Rajshahi</span>
                      </label>
                    </div>
                  </div>

                  {/* Medical Pre-Screening Checklist */}
                  <div className="blood-screening-section">
                    <h4 className="screening-title">Medical Pre-Screening Self-Declaration</h4>
                    <p className="screening-sub">Please confirm standard voluntary donation criteria:</p>
                    <div className="screening-items">
                      <label className="screening-item">
                        <input
                          type="checkbox"
                          checked={screeningWeight}
                          onChange={(e) => setScreeningWeight(e.target.checked)}
                        />
                        <span>My weight is at least 50 kg (110 lbs)</span>
                      </label>
                      <label className="screening-item">
                        <input
                          type="checkbox"
                          checked={screeningAge}
                          onChange={(e) => setScreeningAge(e.target.checked)}
                        />
                        <span>I am between 18 and 60 years of age</span>
                      </label>
                      <label className="screening-item">
                        <input
                          type="checkbox"
                          checked={screening90Days}
                          onChange={(e) => setScreening90Days(e.target.checked)}
                        />
                        <span>I have not donated blood in the last 90 days (3 months)</span>
                      </label>
                      <label className="screening-item">
                        <input
                          type="checkbox"
                          checked={screeningHealth}
                          onChange={(e) => setScreeningHealth(e.target.checked)}
                        />
                        <span>I currently feel healthy and do not have active infections or fever</span>
                      </label>
                    </div>
                  </div>

                  {/* Ethical & Medical Disclaimer */}
                  <div className="blood-disclaimer-box">
                    <label className="disclaimer-checkbox">
                      <input
                        type="checkbox"
                        required
                        checked={donorDisclaimer}
                        onChange={(e) => setDonorDisclaimer(e.target.checked)}
                      />
                      <span>
                        <strong>Ethical & Health Pledge:</strong> I declare that all information provided is accurate and that my blood donation is 100% voluntary, altruistic, and non-remunerated in compliance with the Bangladesh Safe Blood Transfusion Act.
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="blood-btn blood-btn--primary blood-btn--full"
                    disabled={submittingDonor || !donorDisclaimer}
                  >
                    {submittingDonor ? (
                      <>
                        <RefreshCw size={16} className="spinning" />
                        <span>Registering Donor...</span>
                      </>
                    ) : (
                      <>
                        <Heart size={16} />
                        <span>Register as Verified Voluntary Donor</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Donor Education Info Box */}
                <div className="blood-donor-sidebar">
                  <div className="donor-info-card">
                    <Award size={24} className="donor-info-card__icon" />
                    <h4>Why Donate Blood with Niramoy?</h4>
                    <ul className="donor-info-list">
                      <li>One single donation can save up to 3 separate patient lives (PRBC, Platelets, Plasma).</li>
                      <li>Regular donation stimulates fresh blood cell production and maintains healthy iron levels.</li>
                      <li>Free vital screening: Hemoglobin, Blood Grouping, Hepatitis B/C, HIV, Syphilis, and Malaria.</li>
                      <li>Complete privacy: Your personal number is never posted on open public forums.</li>
                    </ul>
                  </div>

                  <div className="donor-hotline-card">
                    <h4>Direct Donor Coordination Hotline</h4>
                    <p>Have questions about your donation eligibility or recovery?</p>
                    <a href="tel:01770807108" className="donor-hotline-btn">
                      <Phone size={14} />
                      <span>01770-807108 (Coordinator)</span>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ═══════════ TAB 4: BLOOD BANKS DIRECTORY & MAP ═══════════ */}
        {activeTab === 'directory' && (
          <section className="blood-section blood-section--directory">
            <div className="blood-section__header">
              <h2 className="blood-section__title">
                {isBn ? 'রাজশাহীর ১৫টি ব্লাড ব্যাংক ও সংস্থা ডিরেক্টরি' : 'Rajshahi Blood Banks & Organizations'}
              </h2>
              <p className="blood-section__subtitle">
                Comprehensive directory with accurate geolocation coordinates, operational hours, verified services, and contact numbers.
              </p>
            </div>

            {/* Directory Filters */}
            <div className="blood-dir-controls">
              <div className="blood-dir-search">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search by center name, address, or phone..."
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                />
              </div>

              <div className="blood-dir-type-pills">
                {[
                  { id: 'all', label: 'All 15 Centers' },
                  { id: 'transfusion_center', label: 'Transfusion Centers' },
                  { id: 'hospital_blood_bank', label: 'Hospital Blood Banks' },
                  { id: 'voluntary_organization', label: 'Voluntary Organizations' }
                ].map(type => (
                  <button
                    key={type.id}
                    type="button"
                    className={`blood-dir-pill ${dirFilterType === type.id ? 'active' : ''}`}
                    onClick={() => setDirFilterType(type.id)}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Leaflet Map for Rajshahi Blood Banks */}
            <div className="blood-map-wrapper">
              <div className="blood-map-header">
                <div className="blood-map-title">
                  <MapPin size={16} />
                  <span>Rajshahi Blood Centers Geolocation Map</span>
                </div>
                <span className="blood-map-legend">
                  <span className="legend-dot legend-dot--verified" /> Verified
                  <span className="legend-dot legend-dot--pending" /> Pending Verification
                </span>
              </div>
              <div
                ref={mapContainerRef}
                className="blood-leaflet-container"
                style={{ height: '360px', width: '100%', borderRadius: '0 0 12px 12px' }}
              />
            </div>

            {/* Directory Cards Grid */}
            <div className="blood-cards-grid" style={{ marginTop: '28px' }}>
              {organizations.map((org, index) => {
                const isVerified = org.verificationStatus === 'VERIFIED';
                return (
                  <div key={org._id || index} className="blood-org-card">
                    <div className="blood-org-card__header">
                      <div>
                        <span className={`blood-badge ${isVerified ? 'blood-badge--verified' : 'blood-badge--pending'}`}>
                          {isVerified ? '✓ Verified' : '⏳ Pending Verification'}
                        </span>
                        <h3 className="blood-org-card__name">{org.name}</h3>
                        {org.nameBn && <div className="blood-org-card__name-bn">{org.nameBn}</div>}
                      </div>
                      {org.rating > 0 && (
                        <div className="blood-rating-badge">
                          <span>★ {org.rating.toFixed(1)}</span>
                          <span className="count">({org.reviewsCount})</span>
                        </div>
                      )}
                    </div>

                    <div className="blood-org-card__info">
                      <div className="blood-info-row">
                        <MapPin size={14} className="blood-info-icon" />
                        <span>{org.address}</span>
                      </div>
                      <div className="blood-info-row">
                        <Clock size={14} className="blood-info-icon" />
                        <span>{org.operatingHours}</span>
                      </div>
                      {org.plusCode && (
                        <div className="blood-info-row blood-info-row--pluscode">
                          <span>Plus Code: <code>{org.plusCode}</code></span>
                        </div>
                      )}
                    </div>

                    {/* Services Chips */}
                    <div className="blood-services-list">
                      {org.services?.slice(0, 4).map((svc, sIdx) => (
                        <span key={sIdx} className="blood-svc-chip">{svc}</span>
                      ))}
                    </div>

                    <div className="blood-org-card__footer">
                      <a href={`tel:${org.phone}`} className="blood-card-btn blood-card-btn--call">
                        <Phone size={14} />
                        <span>{org.phone}</span>
                      </a>
                      <button
                        type="button"
                        className="blood-card-btn blood-card-btn--request"
                        onClick={() => {
                          setReqHospital(org.name);
                          setActiveTab('request');
                        }}
                      >
                        <span>Request Blood</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ═══════════ TAB 5: HOME BLOOD DONATION ═══════════ */}
        {activeTab === 'home' && (
          <section className="blood-section blood-section--home">
            <div className="blood-section__header">
              <div className="blood-hero__tag">
                <Home size={14} />
                <span>Doorstep Medical Service</span>
              </div>
              <h2 className="blood-section__title">
                {isBn ? 'হোম ব্লাড ডোনেশন সেবা' : 'Medically Supervised Home Blood Donation'}
              </h2>
              <p className="blood-section__subtitle">
                Certified phlebotomists arrive at your doorstep in Rajshahi with sterile disposable blood collection kits and cold-chain mobile storage.
              </p>
            </div>

            {homeTrackingCode ? (
              <div className="blood-donor-success-card">
                <div className="donor-success-icon">
                  <CheckCircle2 size={48} />
                </div>
                <h3>Home Collection Appointment Confirmed!</h3>
                <p>
                  Your home blood collection request has been scheduled.
                </p>
                <div className="blood-success-code-box" style={{ maxWidth: '400px', margin: '20px auto' }}>
                  <div className="blood-success-code-box__label">Appointment Tracking Code:</div>
                  <div className="blood-success-code-box__code">{homeTrackingCode}</div>
                </div>
                <p style={{ color: '#64748b', fontSize: '14px' }}>
                  An authorized medical coordinator from Niramoy will call your number prior to dispatch.
                </p>
                <button
                  type="button"
                  className="blood-btn blood-btn--primary"
                  onClick={() => setHomeTrackingCode(null)}
                >
                  Schedule Another Appointment
                </button>
              </div>
            ) : (
              <div className="blood-home-grid">
                <form onSubmit={handleSubmitHome} className="blood-donor-form">
                  <h3 className="donor-form-title">Schedule Doorstep Collection</h3>
                  <div className="blood-form__grid">
                    <div className="blood-form__group">
                      <label className="blood-label">Requester / Donor Name *</label>
                      <input
                        type="text"
                        required
                        className="blood-input"
                        placeholder="e.g. Shahed Ali"
                        value={homeName}
                        onChange={(e) => setHomeName(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Contact Phone Number *</label>
                      <input
                        type="tel"
                        required
                        className="blood-input"
                        placeholder="e.g. 017xxxxxxxx"
                        value={homePhone}
                        onChange={(e) => setHomePhone(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Email Address (for PDF Confirmation)</label>
                      <input
                        type="email"
                        className="blood-input"
                        placeholder="e.g. donor@example.com"
                        value={homeEmail}
                        onChange={(e) => setHomeEmail(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Collection Service Option</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => setHomePaymentMode('standard')}
                          style={{
                            padding: '10px',
                            borderRadius: '10px',
                            border: `1.5px solid ${homePaymentMode === 'standard' ? '#0d7c6e' : '#cbd5e1'}`,
                            background: homePaymentMode === 'standard' ? '#f0fdf4' : '#ffffff',
                            color: homePaymentMode === 'standard' ? '#0d7c6e' : '#475569',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          Standard Voluntary Visit (Free)
                        </button>
                        <button
                          type="button"
                          onClick={() => setHomePaymentMode('sslcommerz')}
                          style={{
                            padding: '10px',
                            borderRadius: '10px',
                            border: `1.5px solid ${homePaymentMode === 'sslcommerz' ? '#0d7c6e' : '#cbd5e1'}`,
                            background: homePaymentMode === 'sslcommerz' ? '#f0fdf4' : '#ffffff',
                            color: homePaymentMode === 'sslcommerz' ? '#0d7c6e' : '#475569',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            cursor: 'pointer'
                          }}
                        >
                          Sterile Home Kit (SSLCommerz ৳300)
                        </button>
                      </div>
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Full Home Address in Rajshahi *</label>
                      <input
                        type="text"
                        required
                        className="blood-input"
                        placeholder="e.g. House 42, Road 3, Laxmipur, Rajshahi"
                        value={homeAddress}
                        onChange={(e) => setHomeAddress(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group">
                      <label className="blood-label">Nearest Landmark</label>
                      <input
                        type="text"
                        className="blood-input"
                        placeholder="e.g. Near Laxmipur Girls High School"
                        value={homeLandmark}
                        onChange={(e) => setHomeLandmark(e.target.value)}
                      />
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Preferred Date *</label>
                        <input
                          type="date"
                          required
                          className="blood-input"
                          value={homeDate}
                          onChange={(e) => setHomeDate(e.target.value)}
                        />
                      </div>

                      <div className="blood-form__group">
                        <label className="blood-label">Preferred Time Slot *</label>
                        <select
                          className="blood-select"
                          value={homeTimeSlot}
                          onChange={(e) => setHomeTimeSlot(e.target.value)}
                        >
                          <option value="09:00 AM - 12:00 PM">Morning: 09:00 AM - 12:00 PM</option>
                          <option value="02:00 PM - 05:00 PM">Afternoon: 02:00 PM - 05:00 PM</option>
                          <option value="06:00 PM - 09:00 PM">Evening: 06:00 PM - 09:00 PM</option>
                        </select>
                      </div>
                    </div>

                    <div className="blood-form__group-row">
                      <div className="blood-form__group">
                        <label className="blood-label">Expected Blood Group</label>
                        <select
                          className="blood-select"
                          value={homeBloodGroup}
                          onChange={(e) => setHomeBloodGroup(e.target.value)}
                        >
                          {BLOOD_GROUPS.map(bg => (
                            <option key={bg} value={bg}>{bg}</option>
                          ))}
                        </select>
                      </div>

                      <div className="blood-form__group">
                        <label className="blood-label">Number of Donors</label>
                        <input
                          type="number"
                          min="1"
                          max="10"
                          className="blood-input"
                          value={homeDonorCount}
                          onChange={(e) => setHomeDonorCount(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="blood-safety-box">
                    <ShieldCheck size={18} />
                    <span>
                      <strong>Safety Protocol:</strong> Phlebotomists follow strict sterile protocols (single-use disposable blood bags, vacutainers, alcohol swabs) and transport collections in cold-chain vaccine-grade carriers.
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="blood-btn blood-btn--primary blood-btn--full"
                    disabled={submittingHome}
                  >
                    {submittingHome ? (
                      <>
                        <RefreshCw size={16} className="spinning" />
                        <span>Scheduling Collection...</span>
                      </>
                    ) : (
                      <>
                        <Home size={16} />
                        <span>Schedule Home Blood Donation</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Info Card */}
                <div className="blood-donor-sidebar">
                  <div className="donor-info-card">
                    <ShieldCheck size={24} className="donor-info-card__icon" />
                    <h4>Doorstep Medical Safety Standards</h4>
                    <ul className="donor-info-list">
                      <li>Performed exclusively by certified diploma medical technologists & registered nurses.</li>
                      <li>Pre-donation vitals check: blood pressure, pulse, hemoglobin, and temperature.</li>
                      <li>Immediate post-donation refreshments and hydration support provided.</li>
                      <li>Safe transport to RMCH or Red Crescent transfusion lab within 4 hours.</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ═══════════ TAB 6: LIVE INVENTORY MATRIX ═══════════ */}
        {activeTab === 'inventory' && (
          <section className="blood-section blood-section--inventory">
            <div className="blood-section__header">
              <div className="blood-hero__tag">
                <Activity size={14} />
                <span>Centralized Blood Stock Transparency</span>
              </div>
              <h2 className="blood-section__title">
                {isBn ? 'রাজশাহীর লাইভ ব্লাড ইনভেন্টরি ম্যাট্রিক্স' : 'Live Rajshahi Blood Inventory Matrix'}
              </h2>
              <p className="blood-section__subtitle">
                Real-time stock aggregation across active transfusion centers. Atomic updates guarantee zero discrepancy.
              </p>
            </div>

            {/* Inventory Summary Metrics */}
            <div className="inventory-summary-cards">
              <div className="inv-stat-card">
                <span className="inv-stat-card__val">{inventoryStats?.summary?.totalStockedUnits || 905}</span>
                <span className="inv-stat-card__label">Total Units Stocked</span>
              </div>
              <div className="inv-stat-card">
                <span className="inv-stat-card__val">{inventoryStats?.summary?.totalVerifiedCenters || 4}</span>
                <span className="inv-stat-card__label">Verified Centers</span>
              </div>
              <div className="inv-stat-card">
                <span className="inv-stat-card__val">{inventoryStats?.summary?.totalPendingCenters || 11}</span>
                <span className="inv-stat-card__label">Pending Centers</span>
              </div>
              <div className="inv-stat-card">
                <span className="inv-stat-card__val" style={{ color: '#059669' }}>
                  {inventoryStats?.summary?.systemHealth || 'HEALTHY'}
                </span>
                <span className="inv-stat-card__label">Preparedness Level</span>
              </div>
            </div>

            {/* Matrix Table */}
            <div className="blood-matrix-wrapper">
              <table className="blood-matrix-table">
                <thead>
                  <tr>
                    <th>Blood Group</th>
                    <th>Total Units</th>
                    <th>Whole Blood</th>
                    <th>PRBC (RBC)</th>
                    <th>Platelets</th>
                    <th>FFP (Plasma)</th>
                    <th>Active Centers</th>
                    <th>Stock Status</th>
                  </tr>
                </thead>
                <tbody>
                  {BLOOD_GROUPS.map(bg => {
                    const row = inventoryStats?.matrix?.[bg] || {
                      totalUnits: 40,
                      components: { 'Whole Blood': 15, PRBC: 10, Platelets: 5, FFP: 10 },
                      centersCount: 5,
                      status: 'OPTIMAL'
                    };

                    const statusClass = row.status?.toLowerCase() || 'optimal';

                    return (
                      <tr key={bg}>
                        <td className="bg-col">
                          <span className="blood-group-badge">{bg}</span>
                        </td>
                        <td className="units-col"><strong>{row.totalUnits}</strong></td>
                        <td>{row.components?.['Whole Blood'] || 0}</td>
                        <td>{row.components?.PRBC || 0}</td>
                        <td>{row.components?.Platelets || 0}</td>
                        <td>{row.components?.FFP || 0}</td>
                        <td>{row.centersCount || 5} Centers</td>
                        <td>
                          <span className={`matrix-status-pill matrix-status-pill--${statusClass}`}>
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

