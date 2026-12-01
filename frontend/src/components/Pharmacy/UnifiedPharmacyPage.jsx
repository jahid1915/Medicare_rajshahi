import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Pill,
  Store,
  FileText,
  Clock,
  ShoppingBag,
  ShoppingCart,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Search,
  MapPin,
  Truck,
  Calendar,
  Bell,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Star,
  UploadCloud,
  RefreshCw,
  Eye,
  HeartPulse,
  Activity,
  Phone,
  Info,
  Check,
  X,
  CreditCard,
  Building2,
  ArrowLeft
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../i18n';
import { pharmaciesAPI, medicinesAPI, paymentsAPI, BASE_URL } from '../../services/api';
import MedicineCatalog from '../Portal/MedicineCatalog';
import PharmacyDirectory from './PharmacyDirectory';
import MedicineCart from './MedicineCart';
import PrescriptionUploadModal from '../Portal/PrescriptionUploadModal';
import PrescriptionResultsView from '../Portal/PrescriptionResultsView';
import HeroImageCrossfade from '../Common/HeroImageCrossfade';
import OrderStageTracker from './OrderStageTracker';
import './UnifiedPharmacy.css';

const MEDICINE_CAROUSEL_IMAGES = [
  {
    src: '/assets/healthcare/pharmacy-pharmacist-1.jpg',
    alt: 'Licensed Niramoy Partner Pharmacist dispensing medications',
    badge: '100% DGDA Compliant Medicines',
    subtext: 'Licensed Dispensary'
  },
  {
    src: '/assets/healthcare/pharmacy-medicines-1.jpg',
    alt: 'Authentic sealed blister pack medications and pharmaceuticals',
    badge: 'Genuine Brand & Generic Medicines',
    subtext: 'Cold-Chain Stored'
  },
  {
    src: '/assets/healthcare/pharmacy-dispensary-shelves-1.jpg',
    alt: 'Organized pharmaceutical dispensary shelves with certified stock',
    badge: 'Real-Time Inventory Stock',
    subtext: 'Rajshahi Network'
  },
  {
    src: '/assets/healthcare/patient-prescription-consult-1.jpg',
    alt: 'Pharmacist providing prescription dosage advice to patient',
    badge: 'Expert Clinical Guidance',
    subtext: 'Dose Verification'
  }
];

const POPULAR_CATEGORIES = [
  { id: 'Antibiotic', name: 'Antibiotics', bn: 'অ্যান্টিবায়োটিক', icon: Pill },
  { id: 'Gastrointestinal', name: 'Gastric & Acidity', bn: 'গ্যাস্ট্রিক ও এসিডিটি', icon: Activity },
  { id: 'Analgesic & Antipyretic', name: 'Pain & Fever', bn: 'ব্যথা ও জ্বর', icon: HeartPulse },
  { id: 'Cerebrovascular System', name: 'Cardiac & Stroke', bn: 'হার্ট ও রক্তচাপ', icon: HeartPulse },
  { id: 'Vitamin Mineral Nutritional Deficiency', name: 'Vitamins & Minerals', bn: 'ভিটামিন ও পুষ্টি', icon: Sparkles },
  { id: 'Antidiabetic', name: 'Diabetes Care', bn: 'ডায়াবেটিস', icon: Activity },
  { id: 'Respiratory System', name: 'Cough & Cold', bn: 'সর্দি ও কাশি', icon: Pill },
  { id: 'Antihistamine', name: 'Allergy & Itch', bn: 'অ্যালার্জি ও চুলকানি', icon: ShieldCheck }
];

export default function UnifiedPharmacyPage({ defaultTab }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cartItems = [], items = [], addToCart, updateQuantity, removeFromCart, totalItemsCount = 0, totalRawPrice = 0 } = useCart();
  const { isBangla } = useLanguage();

  // Instant card add feedback and cart notification
  const [addedFeedbackId, setAddedFeedbackId] = useState(null);
  const [cartToast, setCartToast] = useState(null);

  // Tab State: 'home', 'medicines', 'pharmacies', 'prescription', 'orders', 'prescriptions', 'reminders'
  const activeTab = searchParams.get('tab') || defaultTab || 'home';

  const setTab = (tabName) => {
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      p.set('tab', tabName);
      return p;
    });
  };

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchRef = useRef(null);

  // Home Featured Data
  const [popularMedicines, setPopularMedicines] = useState([]);
  const [nearbyPharmacies, setNearbyPharmacies] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);

  // Modals & Drawers
  const [selectedMedicineModal, setSelectedMedicineModal] = useState(null);
  const [modalDetailsLoading, setModalDetailsLoading] = useState(false);
  const [modalFullData, setModalFullData] = useState(null);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [prescriptionResults, setPrescriptionResults] = useState(null);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [safetyAnalysis, setSafetyAnalysis] = useState(null);
  const [safetyLoading, setSafetyLoading] = useState(false);

  // Reminders State
  const [reminders, setReminders] = useState([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [showAddReminderForm, setShowAddReminderForm] = useState(false);
  const [reminderForm, setReminderForm] = useState({
    medicine_name: '',
    dosage: '1 Tablet',
    frequency: 'Once daily',
    time_slots: '08:00 AM',
    meal_timing: 'After meal',
    current_supply_count: 30,
    daily_consumption: 1,
    refill_reminder_days: 3,
    notes: ''
  });

  // Patient Orders State
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [reviewOrder, setReviewOrder] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, review_text: '', delivery_rating: 5, product_availability_rating: 5 });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState('');

  // Patient Prescriptions State
  const [patientPrescriptions, setPatientPrescriptions] = useState([]);
  const [prescriptionsLoading, setPrescriptionsLoading] = useState(false);

  // Close search dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchResults(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load home data
  useEffect(() => {
    let mounted = true;
    async function loadHomeData() {
      setFeaturedLoading(true);
      try {
        const [medsRes, pharmRes] = await Promise.all([
          fetch(`${BASE_URL}/medicines?limit=8`).then(r => r.json()).catch(() => ({ data: [] })),
          fetch(`${BASE_URL}/pharmacies?limit=4`).then(r => r.json()).catch(() => ({ pharmacies: [] }))
        ]);

        if (mounted) {
          const meds = medsRes.data || medsRes.medicines || [];
          const pharms = pharmRes.pharmacies || pharmRes.data || [];
          setPopularMedicines(meds);
          setNearbyPharmacies(pharms);
        }
      } catch (err) {
        console.error('Error loading pharmacy marketplace preview:', err);
      } finally {
        if (mounted) setFeaturedLoading(false);
      }
    }
    loadHomeData();
    return () => { mounted = false; };
  }, []);

  // Fetch full clinical details whenever a medicine modal is opened
  useEffect(() => {
    if (!selectedMedicineModal) {
      setModalFullData(null);
      setModalQuantity(1);
      return;
    }
    const medId = selectedMedicineModal._id || selectedMedicineModal.id;
    if (!medId) return;
    setModalDetailsLoading(true);
    fetch(`${BASE_URL}/medicines/${medId}`)
      .then(r => r.json())
      .then(res => {
        if (res && res.data) {
          setModalFullData(res.data);
        }
      })
      .catch(err => {
        console.warn('Could not fetch full medicine details:', err);
      })
      .finally(() => {
        setModalDetailsLoading(false);
      });
  }, [selectedMedicineModal]);

  // Debounced Search Handler
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(`${BASE_URL}/medicines?search=${encodeURIComponent(searchQuery)}&limit=5`);
        const data = await res.json();
        setSearchResults(data.data || data.medicines || []);
        setShowSearchResults(true);
      } catch (e) {
        console.error('Search failed:', e);
      } finally {
        setSearchLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load reminders when reminders tab active
  useEffect(() => {
    if (activeTab === 'reminders' && user) {
      fetchReminders();
    }
  }, [activeTab, user]);

  const fetchReminders = async () => {
    setRemindersLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth_token');
      const res = await fetch(`${BASE_URL}/medicine-reminders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setReminders(data.data || []);
      }
    } catch (e) {
      console.error('Failed to load medicine reminders:', e);
    } finally {
      setRemindersLoading(false);
    }
  };

  // Load orders when orders tab active
  useEffect(() => {
    if (activeTab === 'orders' && user) {
      fetchOrders();
    }
  }, [activeTab, user]);

  const fetchOrders = async () => {
    setOrdersLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth_token');
      const res = await fetch(`${BASE_URL}/pharmacy-orders/my-orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setOrders(data.data || data.orders || []);
      }
    } catch (e) {
      console.error('Failed to load patient orders:', e);
    } finally {
      setOrdersLoading(false);
    }
  };

  // Load prescriptions when prescriptions tab active
  useEffect(() => {
    if (activeTab === 'prescriptions' && user) {
      fetchPatientPrescriptions();
    }
  }, [activeTab, user]);

  const fetchPatientPrescriptions = async () => {
    setPrescriptionsLoading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth_token');
      const res = await fetch(`${BASE_URL}/prescriptions/my-prescriptions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setPatientPrescriptions(data.data || data.prescriptions || []);
      }
    } catch (e) {
      console.error('Failed to load patient prescriptions:', e);
    } finally {
      setPrescriptionsLoading(false);
    }
  };

  // Run Medicine Safety Analysis
  const runSafetyScan = async () => {
    setShowSafetyModal(true);
    setSafetyLoading(true);
    try {
      const medIds = (items || []).map(i => i.medicineId || i._id || i.id).filter(Boolean);
      const res = await fetch(`${BASE_URL}/medicines/safety-check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ medicineIds: medIds })
      });
      const data = await res.json();
      if (data.success) {
        setSafetyAnalysis(data.data);
      }
    } catch (err) {
      console.error('Safety scan failed:', err);
    } finally {
      setSafetyLoading(false);
    }
  };

  // Submit Reminder Form
  const handleCreateReminder = async (e) => {
    e.preventDefault();
    if (!reminderForm.medicine_name.trim()) return;

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth_token');
      const payload = {
        ...reminderForm,
        time_slots: reminderForm.time_slots.split(',').map(s => s.trim()).filter(Boolean)
      };

      const res = await fetch(`${BASE_URL}/medicine-reminders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setShowAddReminderForm(false);
        setReminderForm({
          medicine_name: '',
          dosage: '1 Tablet',
          frequency: 'Once daily',
          time_slots: '08:00 AM',
          meal_timing: 'After meal',
          current_supply_count: 30,
          daily_consumption: 1,
          refill_reminder_days: 3,
          notes: ''
        });
        fetchReminders();
      }
    } catch (err) {
      console.error('Error creating reminder:', err);
    }
  };

  // Delete Reminder
  const handleDeleteReminder = async (id) => {
    if (!window.confirm('Delete this dose reminder?')) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth_token');
      await fetch(`${BASE_URL}/medicine-reminders/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchReminders();
    } catch (err) {
      console.error('Error deleting reminder:', err);
    }
  };

  // Initiate SSLCommerz Payment for Order
  const handlePayOrder = async (orderId) => {
    try {
      const res = await paymentsAPI.initiateSslCommerz({ pharmacyOrderId: orderId });
      const gatewayUrl = res?.data?.gatewayPageUrl || res?.data?.paymentUrl;
      if (res?.success && gatewayUrl) {
        window.location.href = gatewayUrl;
      } else {
        alert(res?.message || 'Unable to connect to SSLCOMMERZ gateway.');
      }
    } catch (e) {
      alert('Payment initialization failed: ' + (e.message || 'Unknown error'));
    }
  };

  // Submit Verified Pharmacy Review
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewOrder) return;
    setSubmittingReview(true);
    setReviewSuccessMsg('');
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth_token');
      const pharmacyId = reviewOrder.pharmacy_id?._id || reviewOrder.pharmacy_id;
      const res = await fetch(`${BASE_URL}/pharmacies/${pharmacyId}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          order_id: reviewOrder._id,
          rating: reviewForm.rating,
          review_text: reviewForm.review_text,
          delivery_rating: reviewForm.delivery_rating,
          product_availability_rating: reviewForm.product_availability_rating
        })
      });
      const data = await res.json();
      if (data.success) {
        setReviewSuccessMsg('Review recorded successfully! Thank you for your feedback.');
        setTimeout(() => {
          setReviewOrder(null);
          setReviewSuccessMsg('');
        }, 1500);
      } else {
        alert(data.message || 'Could not submit review');
      }
    } catch (err) {
      alert('Review submission failed: ' + err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="unified-pharmacy-wrapper">
      {/* ─── Hero Section ─── */}
      <section className="pharmacy-hero" style={{ position: 'relative' }}>
        <div className="pharmacy-hero-inner">
          <div className="pharmacy-hero-content">
            <div className="pharmacy-hero-badge">
              <Sparkles size={14} />
              <span>Verified Medicine Network</span>
            </div>

            <h1 className="pharmacy-hero-title">
              Find Medicines & <span>Pharmacies in Rajshahi</span>
            </h1>

            <p className="pharmacy-hero-subtitle">
              Check real-time stock across verified local pharmacies with authentic pricing and fast 30-minute delivery.
            </p>

            {/* Live Autocomplete Search Bar */}
            <div className="pharmacy-search-box" ref={searchRef}>
              <Search size={20} color="var(--pharm-primary)" />
              <input
                type="text"
                className="pharmacy-search-input"
                placeholder="Search medicine brand, generic name, or pharmacy..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => { if (searchResults.length > 0) setShowSearchResults(true); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setTab('medicines');
                  }
                }}
              />
              <button
                className="pharmacy-search-btn"
                onClick={() => setTab('medicines')}
              >
                <span>Search</span>
                <ArrowRight size={16} />
              </button>

              {/* Autocomplete Dropdown */}
              {showSearchResults && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '8px',
                  background: '#ffffff',
                  borderRadius: '14px',
                  boxShadow: '0 12px 30px rgba(0,0,0,0.2)',
                  border: '1px solid #e2e8f0',
                  overflow: 'hidden',
                  zIndex: 50,
                  maxHeight: '320px',
                  overflowY: 'auto'
                }}>
                  {searchResults.length === 0 ? (
                    <div style={{ padding: '1rem', color: '#64748b', textAlign: 'center', fontSize: '0.88rem' }}>
                      No medicines found matching "{searchQuery}"
                    </div>
                  ) : (
                    searchResults.map(item => (
                      <div
                        key={item._id}
                        onClick={() => {
                          setShowSearchResults(false);
                          navigate(`/medicines/${item._id}`);
                        }}
                        style={{
                          padding: '0.75rem 1rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          borderBottom: '1px solid #f1f5f9',
                          cursor: 'pointer',
                          transition: 'background 0.15s ease'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.background = '#f0fdfa'}
                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                      >
                        <div>
                          <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                            {item.brand_name}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {item.generic_name} • {item.dosage_form} {item.strength}
                          </div>
                        </div>
                        <div style={{ fontWeight: 800, color: 'var(--pharm-primary)', fontSize: '0.9rem' }}>
                          ৳{item.unit_price}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Quick Popular Searches (High utility, zero feature repetition) */}
            <div className="pharmacy-quick-chips">
              <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>Quick Search:</span>
              {['Napa', 'Omeprazole', 'Azithromycin', 'Insulin', 'Ceevit', 'Maxpro'].map(term => (
                <button
                  key={term}
                  type="button"
                  className="pharmacy-quick-tag"
                  onClick={() => {
                    setSearchQuery(term);
                    setTab('medicines');
                  }}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          {/* Hero Visual Card Right with 1s Smooth Crossfade Animation */}
          <div className="pharmacy-hero-visual">
            <div style={{ position: 'relative', width: '100%', maxWidth: '440px' }}>
              <HeroImageCrossfade
                images={MEDICINE_CAROUSEL_IMAGES}
                aspectRatio="16 / 11"
                interval={4500}
                duration={1000}
                badgeIcon={ShieldCheck}
              />
              <div className="pharmacy-hero-floating-stat">
                <ShieldCheck size={26} color="var(--pharm-primary)" />
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--pharm-text-muted)', fontWeight: 600 }}>100% Genuine Care</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 900, color: 'var(--pharm-text-dark)' }}>DGDA Compliant</div>
                </div>
              </div>

              <div className="pharmacy-hero-floating-stat-2">
                <Truck size={24} color="#2563eb" />
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--pharm-text-muted)', fontWeight: 600 }}>Rajshahi Delivery</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 900, color: 'var(--pharm-text-dark)' }}>30-45 Mins ETA</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Navigation Tabs Bar ─── */}
      <div className="pharmacy-nav-container">
        <div className="pharmacy-tabs-card">
          <div className="pharmacy-tab-list">
            <button
              className={`pharmacy-tab-btn ${activeTab === 'home' ? 'active' : ''}`}
              onClick={() => setTab('home')}
            >
              <Sparkles size={16} />
              <span>Home & Highlights</span>
            </button>

            <button
              className={`pharmacy-tab-btn ${activeTab === 'medicines' ? 'active' : ''}`}
              onClick={() => setTab('medicines')}
            >
              <Pill size={16} />
              <span>All Medicines</span>
              <span className="pharmacy-tab-badge">690+</span>
            </button>

            <button
              className={`pharmacy-tab-btn ${activeTab === 'pharmacies' ? 'active' : ''}`}
              onClick={() => setTab('pharmacies')}
            >
              <Store size={16} />
              <span>Find Pharmacies</span>
              <span className="pharmacy-tab-badge">Rajshahi</span>
            </button>

            <button
              className={`pharmacy-tab-btn ${activeTab === 'prescription' ? 'active' : ''}`}
              onClick={() => setTab('prescription')}
            >
              <FileText size={16} />
              <span>Prescription Orders</span>
            </button>

            {user && (
              <>
                <button
                  className={`pharmacy-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
                  onClick={() => setTab('orders')}
                >
                  <ShoppingBag size={16} />
                  <span>My Orders</span>
                </button>

                <button
                  className={`pharmacy-tab-btn ${activeTab === 'prescriptions' ? 'active' : ''}`}
                  onClick={() => setTab('prescriptions')}
                >
                  <FileText size={16} />
                  <span>My Prescriptions</span>
                </button>

                <button
                  className={`pharmacy-tab-btn ${activeTab === 'reminders' ? 'active' : ''}`}
                  onClick={() => setTab('reminders')}
                >
                  <Bell size={16} />
                  <span>Medicine Reminders</span>
                </button>
              </>
            )}
          </div>

          {/* Right Action: Clean Upload Prescription & Cart (Zero Clipped Buttons) */}
          <div className="pharmacy-nav-right-actions">
            <button
              onClick={() => setShowPrescriptionModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#0d7c6e',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                padding: '8px 14px',
                fontSize: '0.84rem',
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(13, 124, 110, 0.25)',
                whiteSpace: 'nowrap'
              }}
              title="Upload prescription photo to auto-detect medicines via AI OCR"
            >
              <UploadCloud size={15} />
              <span>Upload Prescription</span>
            </button>

            <button
              className="cart-float-btn"
              onClick={() => setShowCartDrawer(true)}
            >
              <ShoppingCart size={17} />
              <span>Cart</span>
              {totalItemsCount > 0 && (
                <span className="cart-badge-count">{totalItemsCount}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ─── Main Content Tabs Switcher ─── */}
      <main className="pharmacy-main-content">

        {/* ═══════════ TAB 1: HOME & HIGHLIGHTS ═══════════ */}
        {activeTab === 'home' && (
          <div>
            {/* Trust Guarantees Bar */}
            <div className="pharmacy-trust-grid">
              <div className="pharmacy-trust-card">
                <div className="pharmacy-trust-icon teal">
                  <ShieldCheck size={24} />
                </div>
                <div className="pharmacy-trust-text">
                  <h4>100% Genuine Medicines</h4>
                  <p>Verified batches directly from DGDA licensed pharmaceuticals.</p>
                </div>
              </div>

              <div className="pharmacy-trust-card">
                <div className="pharmacy-trust-icon blue">
                  <Truck size={24} />
                </div>
                <div className="pharmacy-trust-text">
                  <h4>Express Rajshahi Delivery</h4>
                  <p>Dispatched from your nearest local pharmacy within 30-45 mins.</p>
                </div>
              </div>

              <div className="pharmacy-trust-card">
                <div className="pharmacy-trust-icon amber">
                  <CreditCard size={24} />
                </div>
                <div className="pharmacy-trust-text">
                  <h4>Transparent MRP Pricing</h4>
                  <p>Official government-set pricing with verified batch manufacturing rates.</p>
                </div>
              </div>

              <div className="pharmacy-trust-card">
                <div className="pharmacy-trust-icon purple">
                  <Building2 size={24} />
                </div>
                <div className="pharmacy-trust-text">
                  <h4>110+ Verified Pharmacies</h4>
                  <p>Licensed dispensaries across all Rajshahi city wards.</p>
                </div>
              </div>
            </div>

            {/* Quick Category Grid */}
            <div className="pharmacy-section-header">
              <div>
                <h3>Explore Therapeutic Categories</h3>
                <p>Browse essential medications cataloged by therapeutic indication</p>
              </div>
              <button className="pharmacy-view-all-btn" onClick={() => setTab('medicines')}>
                <span>View Full Catalog</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div className="pharmacy-categories-grid">
              {POPULAR_CATEGORIES.map(cat => {
                const CatIcon = cat.icon;
                return (
                  <div
                    key={cat.id}
                    className="pharmacy-cat-item"
                    onClick={() => {
                      setSearchParams({ tab: 'medicines', category: cat.id });
                    }}
                  >
                    <div className="pharmacy-cat-icon">
                      <CatIcon size={20} />
                    </div>
                    <span className="pharmacy-cat-name">{cat.name}</span>
                  </div>
                );
              })}
            </div>

            {/* Popular Medicines Grid */}
            <div className="pharmacy-section-header">
              <div>
                <h3>Popular Everyday Medications</h3>
                <p>Fast-moving, verified essentials ready for immediate pharmacy dispatch</p>
              </div>
              <button className="pharmacy-view-all-btn" onClick={() => setTab('medicines')}>
                <span>Browse All (690+)</span>
                <ArrowRight size={15} />
              </button>
            </div>

            {featuredLoading ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                <RefreshCw size={28} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                <p>Loading popular medications...</p>
              </div>
            ) : (
              <div className="pharmacy-popular-grid">
                {popularMedicines.map(med => {
                  const cartItem = items.find(i => (i.medicineId === med._id || i.medicineId === med.id));
                  const isJustAdded = addedFeedbackId === med._id;

                  return (
                    <div
                      key={med._id}
                      className="pharm-med-card"
                      onClick={() => setSelectedMedicineModal(med)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelectedMedicineModal(med);
                      }}
                      title={`Click to view full clinical details of ${med.brand_name}`}
                    >
                      <div className="pharm-med-thumb">
                        <img
                          src={med.image_url || med.images?.thumbnailUrl || '/assets/healthcare/pharmacy-medicines-1.jpg'}
                          alt={med.brand_name}
                          onError={(e) => {
                            e.target.src = '/assets/healthcare/pharmacy-medicines-1.jpg';
                          }}
                        />
                        {med.requires_prescription && (
                          <div className="pharm-med-rx-badge">Rx Required</div>
                        )}
                        <div className="pharm-med-view-hint">
                          <span>View Details</span>
                          <ArrowRight size={12} />
                        </div>
                      </div>

                      <div className="pharm-med-body">
                        <h4 className="pharm-med-brand">{med.brand_name}</h4>
                        <p className="pharm-med-generic">{med.generic_name || 'Generic Formulation'}</p>
                        
                        <div className="pharm-med-meta">
                          <span className="pharm-med-tag">{med.dosage_form || 'Tablet'}</span>
                          {med.strength && <span className="pharm-med-tag">{med.strength}</span>}
                        </div>

                        <div className="pharm-med-footer" onClick={(e) => e.stopPropagation()}>
                          <div className="pharm-med-price">
                            ৳{med.unit_price} <small>/ unit</small>
                          </div>

                          {cartItem ? (
                            <div className="pharm-qty-stepper">
                              <button
                                type="button"
                                className="pharm-qty-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (cartItem.quantity <= 1) {
                                    removeFromCart(cartItem.medicineId, cartItem.pharmacyId);
                                  } else {
                                    updateQuantity(cartItem.medicineId, cartItem.pharmacyId, cartItem.quantity - 1);
                                  }
                                }}
                                aria-label="Decrease quantity"
                                title="Decrease quantity"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="pharm-qty-num">{cartItem.quantity}</span>
                              <button
                                type="button"
                                className="pharm-qty-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateQuantity(cartItem.medicineId, cartItem.pharmacyId, cartItem.quantity + 1);
                                }}
                                aria-label="Increase quantity"
                                title="Increase quantity"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className={`pharm-add-btn ${isJustAdded ? 'just-added' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                addToCart(med, null, 1);
                                setAddedFeedbackId(med._id);
                                setCartToast({ name: med.brand_name });
                                setTimeout(() => setAddedFeedbackId(null), 1400);
                                setTimeout(() => setCartToast(null), 4000);
                              }}
                              title={`Add ${med.brand_name} to cart`}
                            >
                              {isJustAdded ? (
                                <>
                                  <Check size={14} />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingCart size={14} />
                                  <span>Add</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}



            {/* Verified Rajshahi Pharmacies Preview */}
            <div className="pharmacy-section-header">
              <div>
                <h3>Verified Rajshahi Pharmacies</h3>
                <p>Licensed pharmacy partners providing authenticated cold-chain storage and delivery</p>
              </div>
              <button className="pharmacy-view-all-btn" onClick={() => setTab('pharmacies')}>
                <span>View All Rajshahi Stores</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem', marginBottom: '3rem' }}>
              {nearbyPharmacies.map(pharm => (
                <div
                  key={pharm._id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--pharm-border)',
                    borderRadius: '16px',
                    padding: '1.25rem',
                    boxShadow: 'var(--pharm-shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '1rem'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                      <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--pharm-text-dark)' }}>
                        {pharm.name}
                      </h4>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        background: '#fef3c7',
                        color: '#b45309',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 800
                      }}>
                        <Star size={12} fill="#b45309" />
                        {pharm.rating || 4.8}
                      </span>
                    </div>

                    <p style={{ margin: '0 0 0.5rem', fontSize: '0.82rem', color: 'var(--pharm-text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <MapPin size={14} color="var(--pharm-primary)" />
                      {pharm.address || pharm.area || 'Rajshahi'}
                    </p>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', fontSize: '0.75rem' }}>
                      <span style={{ background: '#e6f5f3', color: 'var(--pharm-primary)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700 }}>
                        {pharm.is_24_7 ? '24/7 Open' : 'Open Today'}
                      </span>
                      {pharm.delivery_available && (
                        <span style={{ background: '#eff6ff', color: '#2563eb', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700 }}>
                          Express Delivery ({pharm.delivery_eta_mins || 30} mins)
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      navigate(`/pharmacies/${pharm._id}`);
                    }}
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: '10px',
                      padding: '0.55rem',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: 'var(--pharm-text-dark)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.4rem',
                      transition: 'all 0.15s ease'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#e6f5f3'; e.currentTarget.style.borderColor = 'var(--pharm-primary)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.borderColor = '#cbd5e1'; }}
                  >
                    <span>View Inventory & Stock</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══════════ TAB 2: ALL MEDICINES ═══════════ */}
        {activeTab === 'medicines' && (
          <div>
            <MedicineCatalog embedded={true} />
          </div>
        )}

        {/* ═══════════ TAB 3: FIND PHARMACIES ═══════════ */}
        {activeTab === 'pharmacies' && (
          <div>
            <PharmacyDirectory />
          </div>
        )}

        {/* ═══════════ TAB 4: PRESCRIPTION ORDERS & OCR ═══════════ */}
        {activeTab === 'prescription' && (
          <div style={{ maxWidth: '900px', margin: '0 auto', padding: '1rem 0 3rem' }}>
            <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
              <div style={{ display: 'inline-flex', padding: '0.8rem', background: '#e6f5f3', borderRadius: '16px', color: 'var(--pharm-primary)', marginBottom: '1rem' }}>
                <UploadCloud size={36} />
              </div>
              <h2 style={{ fontSize: '1.8rem', fontWeight: 900, margin: '0 0 0.5rem' }}>
                AI Prescription Digitizer & Stock Matcher
              </h2>
              <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.95rem', maxWidth: '600px', margin: '0 auto' }}>
                Upload any medical prescription image or PDF. Our medical OCR extracts all prescribed medications,
                cross-references with Rajshahi pharmacy inventories, and prepares your order.
              </p>
            </div>

            {prescriptionResults ? (
              <div>
                <PrescriptionResultsView results={prescriptionResults} />
                <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
                  <button
                    className="pharmacy-quick-btn highlight"
                    onClick={() => setPrescriptionResults(null)}
                  >
                    <RefreshCw size={15} />
                    <span>Upload Another Prescription</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                style={{
                  background: '#ffffff',
                  border: '2px dashed #0d7c6e',
                  borderRadius: '24px',
                  padding: '3.5rem 2rem',
                  textAlign: 'center',
                  boxShadow: 'var(--pharm-shadow-md)',
                  cursor: 'pointer'
                }}
                onClick={() => setShowPrescriptionModal(true)}
              >
                <UploadCloud size={52} color="var(--pharm-primary)" style={{ margin: '0 auto 1.25rem' }} />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 0.5rem' }}>
                  Click to Upload or Drag Prescription Here
                </h3>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: '0 0 1.5rem' }}>
                  Supports JPEG, PNG, WEBP, and PDF files up to 10MB
                </p>
                <button className="pharmacy-search-btn" style={{ margin: '0 auto' }}>
                  <span>Select File from Device</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ═══════════ TAB 5: MY ORDERS ═══════════ */}
        {activeTab === 'orders' && (
          <div style={{ maxWidth: '960px', margin: '0 auto', paddingBottom: '3rem' }}>
            {searchParams.get('payment') && (
              <div
                style={{
                  marginBottom: '1.25rem',
                  padding: '1rem 1.25rem',
                  borderRadius: '14px',
                  border: `1.5px solid ${searchParams.get('payment') === 'success' ? '#22c55e' : '#ef4444'}`,
                  background: searchParams.get('payment') === 'success' ? '#f0fdf4' : '#fef2f2',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '1rem'
                }}
              >
                <div>
                  <strong style={{ color: searchParams.get('payment') === 'success' ? '#15803d' : '#b91c1c', display: 'block', marginBottom: 2 }}>
                    {searchParams.get('payment') === 'success'
                      ? 'Pharmacy Payment Confirmed via SSLCOMMERZ'
                      : searchParams.get('payment') === 'cancelled'
                        ? 'Payment Cancelled'
                        : 'Payment Verification Failed'}
                  </strong>
                  <span style={{ fontSize: '0.84rem', color: '#475569' }}>
                    {searchParams.get('payment') === 'success'
                      ? `Transaction ${searchParams.get('tran_id') || ''} completed successfully.`
                      : searchParams.get('reason') || 'You can retry online payment directly from your order card below.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('payment');
                    next.delete('tran_id');
                    next.delete('orderId');
                    next.delete('reason');
                    setSearchParams(next);
                  }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontWeight: 700 }}
                >
                  ✕
                </button>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 900, margin: '0 0 0.35rem' }}>
                  My Pharmacy Orders
                </h2>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: 0 }}>
                  Track order dispatch, view digital receipts, pay via SSLCOMMERZ, and submit verified feedback
                </p>
              </div>
              <button
                className="pharmacy-quick-btn"
                style={{ background: '#ffffff', color: 'var(--pharm-primary)', border: '1px solid var(--pharm-primary)' }}
                onClick={fetchOrders}
              >
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>
            </div>

            {ordersLoading ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: '#64748b' }}>
                <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 0.75rem' }} />
                <p>Retrieving your order history...</p>
              </div>
            ) : orders.length === 0 ? (
              <div style={{ background: '#ffffff', border: '1px solid var(--pharm-border)', borderRadius: '18px', padding: '3.5rem', textAlign: 'center' }}>
                <ShoppingBag size={48} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.5rem' }}>No orders placed yet</h3>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: '0 0 1.5rem' }}>
                  Search medicines or explore nearby Rajshahi pharmacies to place your first order.
                </p>
                <button className="pharmacy-search-btn" onClick={() => setTab('medicines')} style={{ margin: '0 auto' }}>
                  <span>Browse Medicines</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                {orders.map(order => (
                  <div
                    key={order._id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid var(--pharm-border)',
                      borderRadius: '16px',
                      padding: '1.5rem',
                      boxShadow: 'var(--pharm-shadow-sm)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                          <span style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--pharm-text-dark)' }}>
                            {order.order_number || order._id}
                          </span>
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            padding: '0.2rem 0.5rem',
                            borderRadius: '6px',
                            textTransform: 'uppercase',
                            background: order.status === 'delivered' ? '#d1fae5' : order.status === 'confirmed' ? '#e6f5f3' : '#fef3c7',
                            color: order.status === 'delivered' ? '#065f46' : order.status === 'confirmed' ? '#0d7c6e' : '#92400e'
                          }}>
                            {order.status}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--pharm-text-muted)' }}>
                          Pharmacy: <strong style={{ color: 'var(--pharm-text-dark)' }}>{order.pharmacy_name || order.pharmacy_id?.name || 'Rajshahi Partner Pharmacy'}</strong> • {new Date(order.createdAt).toLocaleDateString()}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--pharm-primary)' }}>
                          ৳{order.total_amount}
                        </div>
                        <span style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: order.payment_status === 'paid' ? '#059669' : '#d97706'
                        }}>
                          Payment: {order.payment_method?.toUpperCase()} ({order.payment_status})
                        </span>
                      </div>
                    </div>

                    {/* Order items preview */}
                    <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '0.75rem 1rem', marginBottom: '0.85rem' }}>
                      {(order.items || []).map((item, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', padding: '0.25rem 0' }}>
                          <span>{item.brand_name} × {item.quantity}</span>
                          <span style={{ fontWeight: 700 }}>৳{item.total_price || (item.unit_price * item.quantity)}</span>
                        </div>
                      ))}
                    </div>

                    {/* Live Stage Stepper, Location, Rider & Transfer Trail */}
                    <div style={{ marginBottom: '1rem' }}>
                      <OrderStageTracker order={order} lang={lang} />
                      {(order.timeline?.length > 0 || order.transfer_history?.length > 0) && (
                        <details style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: '#475569' }}>
                          <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#0f766e' }}>
                            {isBn ? 'অর্ডারের সম্পূর্ণ ইতিহাস দেখুন' : 'View Full Order & Transfer Timeline'}
                          </summary>
                          <div style={{ marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.25rem', paddingLeft: '0.5rem', borderLeft: '2px solid #cbd5e1' }}>
                            {(order.timeline || []).map((t, idx) => (
                              <div key={idx}>
                                <strong>{t.status}</strong> · {new Date(t.timestamp || order.createdAt).toLocaleString()}
                                {t.note ? ` — ${t.note}` : ''}
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </div>

                    {/* Actions: Pay Online or Leave Review */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
                      {order.payment_status !== 'paid' && order.payment_method === 'sslcommerz' && (
                        <button
                          onClick={() => handlePayOrder(order._id)}
                          style={{
                            background: '#10b981',
                            color: '#ffffff',
                            border: 'none',
                            padding: '0.5rem 1rem',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer'
                          }}
                        >
                          <CreditCard size={14} />
                          <span>Pay with SSLCOMMERZ</span>
                        </button>
                      )}

                      {(order.status === 'delivered' || order.status === 'confirmed') && (
                        <button
                          onClick={() => setReviewOrder(order)}
                          style={{
                            background: '#ffffff',
                            border: '1px solid #cbd5e1',
                            color: 'var(--pharm-text-dark)',
                            padding: '0.5rem 1rem',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Star size={14} color="#f59e0b" />
                          <span>Rate Pharmacy Service</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══════════ TAB 6: MY PRESCRIPTIONS ═══════════ */}
        {activeTab === 'prescriptions' && (
          <div style={{ maxWidth: '960px', margin: '0 auto', paddingBottom: '3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem' }}>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 900, margin: '0 0 0.35rem' }}>
                  My Saved Prescriptions
                </h2>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: 0 }}>
                  View past uploaded prescriptions, extracted treatments, and order refills
                </p>
              </div>
              <button
                className="pharmacy-quick-btn highlight"
                onClick={() => setShowPrescriptionModal(true)}
              >
                <Plus size={15} />
                <span>Upload New</span>
              </button>
            </div>

            {prescriptionsLoading ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: '#64748b' }}>
                <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 0.75rem' }} />
                <p>Retrieving your prescription history...</p>
              </div>
            ) : patientPrescriptions.length === 0 ? (
              <div style={{ background: '#ffffff', border: '1px solid var(--pharm-border)', borderRadius: '18px', padding: '3.5rem', textAlign: 'center' }}>
                <FileText size={48} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.5rem' }}>No prescriptions saved</h3>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: '0 0 1.5rem' }}>
                  Upload your doctor's prescription to digitize medications and keep them securely stored in your profile.
                </p>
                <button className="pharmacy-search-btn" onClick={() => setShowPrescriptionModal(true)} style={{ margin: '0 auto' }}>
                  <span>Upload Prescription</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>
                {patientPrescriptions.map(rx => (
                  <div
                    key={rx._id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid var(--pharm-border)',
                      borderRadius: '16px',
                      padding: '1.25rem',
                      boxShadow: 'var(--pharm-shadow-sm)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>{rx.prescription_number || 'Rx Record'}</span>
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        padding: '0.15rem 0.5rem',
                        borderRadius: '6px',
                        background: '#d1fae5',
                        color: '#065f46'
                      }}>
                        {rx.status || 'Active'}
                      </span>
                    </div>

                    <p style={{ fontSize: '0.82rem', color: 'var(--pharm-text-muted)', margin: '0 0 1rem' }}>
                      Uploaded on: {new Date(rx.createdAt).toLocaleDateString()}
                    </p>

                    <div style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>
                      <strong>Prescribed Items ({rx.medicines?.length || 0}):</strong>
                      <div style={{ marginTop: '0.4rem', color: '#475569', fontSize: '0.8rem' }}>
                        {(rx.medicines || []).slice(0, 3).map((m, idx) => (
                          <div key={idx}>• {m.medicine_name || m.brand_name || m.name}</div>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => setTab('medicines')}
                      className="pharmacy-view-all-btn"
                      style={{ padding: 0 }}
                    >
                      <span>Find in Pharmacy Catalog</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══════════ TAB 7: MEDICINE REMINDERS ═══════════ */}
        {activeTab === 'reminders' && (
          <div style={{ maxWidth: '960px', margin: '0 auto', paddingBottom: '3rem' }}>
            <div className="reminder-dashboard-header">
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 900, margin: '0 0 0.35rem' }}>
                  Daily Medicine & Refill Reminders
                </h2>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: 0 }}>
                  Stay on track with doctor-prescribed doses and receive automatic alerts before your supply runs out
                </p>
              </div>

              <button
                className="pharmacy-quick-btn highlight"
                onClick={() => setShowAddReminderForm(prev => !prev)}
              >
                <Plus size={16} />
                <span>{showAddReminderForm ? 'Cancel' : 'Add Dose Reminder'}</span>
              </button>
            </div>

            {/* Add Reminder Form */}
            {showAddReminderForm && (
              <form className="reminder-add-card" onSubmit={handleCreateReminder}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 1.25rem' }}>
                  Create Patient Dose Reminder
                </h3>

                <div className="reminder-form-grid">
                  <div className="reminder-field">
                    <label>Medicine Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Napa Extra 500mg"
                      value={reminderForm.medicine_name}
                      onChange={(e) => setReminderForm({ ...reminderForm, medicine_name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="reminder-field">
                    <label>Dosage</label>
                    <input
                      type="text"
                      placeholder="e.g. 1 Tablet"
                      value={reminderForm.dosage}
                      onChange={(e) => setReminderForm({ ...reminderForm, dosage: e.target.value })}
                    />
                  </div>

                  <div className="reminder-field">
                    <label>Frequency</label>
                    <select
                      value={reminderForm.frequency}
                      onChange={(e) => setReminderForm({ ...reminderForm, frequency: e.target.value })}
                    >
                      <option value="Once daily">Once daily</option>
                      <option value="Twice daily">Twice daily</option>
                      <option value="Three times daily">Three times daily</option>
                      <option value="Four times daily">Four times daily</option>
                      <option value="Every 8 hours">Every 8 hours</option>
                      <option value="Every 12 hours">Every 12 hours</option>
                      <option value="As needed">As needed</option>
                    </select>
                  </div>

                  <div className="reminder-field">
                    <label>Time Slots (Comma separated)</label>
                    <input
                      type="text"
                      placeholder="08:00 AM, 08:00 PM"
                      value={reminderForm.time_slots}
                      onChange={(e) => setReminderForm({ ...reminderForm, time_slots: e.target.value })}
                    />
                  </div>

                  <div className="reminder-field">
                    <label>Meal Timing</label>
                    <select
                      value={reminderForm.meal_timing}
                      onChange={(e) => setReminderForm({ ...reminderForm, meal_timing: e.target.value })}
                    >
                      <option value="After meal">After meal</option>
                      <option value="Before meal">Before meal</option>
                      <option value="With meal">With meal</option>
                      <option value="Empty stomach">Empty stomach</option>
                      <option value="Anytime">Anytime</option>
                    </select>
                  </div>

                  <div className="reminder-field">
                    <label>Current Stock (Pills remaining)</label>
                    <input
                      type="number"
                      min="1"
                      value={reminderForm.current_supply_count}
                      onChange={(e) => setReminderForm({ ...reminderForm, current_supply_count: parseInt(e.target.value) || 1 })}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="pharmacy-quick-btn"
                    style={{ background: '#f1f5f9', color: '#475569' }}
                    onClick={() => setShowAddReminderForm(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="pharmacy-search-btn">
                    <span>Save Reminder</span>
                    <Check size={16} />
                  </button>
                </div>
              </form>
            )}

            {/* Reminders List */}
            {remindersLoading ? (
              <div style={{ textAlign: 'center', padding: '4rem', color: '#64748b' }}>
                <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 0.75rem' }} />
                <p>Loading your dosage schedule...</p>
              </div>
            ) : reminders.length === 0 ? (
              <div style={{ background: '#ffffff', border: '1px solid var(--pharm-border)', borderRadius: '18px', padding: '3.5rem', textAlign: 'center' }}>
                <Bell size={48} color="#94a3b8" style={{ margin: '0 auto 1rem' }} />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.5rem' }}>No dose reminders set</h3>
                <p style={{ color: 'var(--pharm-text-muted)', fontSize: '0.88rem', margin: '0 0 1.5rem' }}>
                  Set up medication reminders to receive timely notifications and automatic refill reminders before your pills run out.
                </p>
                <button
                  className="pharmacy-search-btn"
                  onClick={() => setShowAddReminderForm(true)}
                  style={{ margin: '0 auto' }}
                >
                  <Plus size={16} />
                  <span>Create First Reminder</span>
                </button>
              </div>
            ) : (
              <div>
                {reminders.map(rem => (
                  <div
                    key={rem._id}
                    className={`reminder-item-card ${rem.isRefillDue ? 'refill-due' : ''}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div className="reminder-pill-icon">
                        <Pill size={22} />
                      </div>
                      <div className="reminder-item-main">
                        <h4>{rem.medicine_name}</h4>
                        <div className="reminder-item-meta">
                          <span>{rem.dosage}</span>
                          <span>•</span>
                          <span>{rem.frequency}</span>
                          <span>•</span>
                          <span>{(rem.time_slots || []).join(', ') || '08:00 AM'}</span>
                          <span>•</span>
                          <span style={{ fontWeight: 600, color: 'var(--pharm-primary)' }}>{rem.meal_timing}</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                      <div style={{ textAlign: 'right' }}>
                        <span className={`reminder-supply-badge ${rem.isRefillDue ? 'warning' : 'safe'}`}>
                          {rem.isRefillDue ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                          <span>{rem.current_supply_count} pills left ({rem.daysUntilRefill ?? 14} days)</span>
                        </span>
                        {rem.isRefillDue && (
                          <div style={{ fontSize: '0.72rem', color: '#b45309', fontWeight: 700, marginTop: '0.2rem' }}>
                            Refill Due Soon!
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => handleDeleteReminder(rem._id)}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.4rem' }}
                        title="Delete reminder"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* ─── Cart Slide-out Drawer Modal ─── */}
      {showCartDrawer && typeof document !== 'undefined' && createPortal(
        <div
          onClick={() => setShowCartDrawer(false)}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 999999,
            display: 'flex',
            justifyContent: 'flex-end',
            boxSizing: 'border-box'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              width: '100%',
              maxWidth: '560px',
              height: '100%',
              overflowY: 'auto',
              padding: '1.5rem',
              boxShadow: '-10px 0 35px rgba(0,0,0,0.25)',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <ShoppingCart size={22} color="var(--pharm-primary)" />
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Pharmacy Cart</h3>
              </div>
              <button
                onClick={() => setShowCartDrawer(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                aria-label="Close Cart Drawer"
              >
                <X size={18} />
              </button>
            </div>

            <MedicineCart isDrawer={true} onCloseDrawer={() => setShowCartDrawer(false)} />
          </div>
        </div>,
        document.body
      )}

      {/* ─── Interactive Medicine Clinical Details Modal ─── */}
      {selectedMedicineModal && (() => {
        const fullMed = modalFullData?.medicine || selectedMedicineModal;
        const alts = modalFullData?.alternatives || fullMed.alternative_brands || [];
        const partnerPharmacies = modalFullData?.availablePharmacies || [];
        const sellingPrice = fullMed.external_selling_price ?? fullMed.unit_price ?? fullMed.pricing?.selling_price ?? 0;
        const mrp = fullMed.external_mrp ?? fullMed.pricing?.mrp ?? Math.round((sellingPrice / 0.9) * 100) / 100;
        const usesList = fullMed.overview?.uses?.length ? fullMed.overview.uses : (fullMed.indications ? fullMed.indications.split(';').map(s => s.trim()).filter(Boolean) : []);
        const sideEffectsList = fullMed.overview?.common_side_effects?.length ? fullMed.overview.common_side_effects : (fullMed.side_effects ? fullMed.side_effects.split(';').map(s => s.trim()).filter(Boolean) : []);
        const inCartItem = items.find(i => (i.medicineId === fullMed._id || i.medicineId === fullMed.id));

        const modalContent = (
          <div
            onClick={() => setSelectedMedicineModal(null)}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(6px)',
              zIndex: 999999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1rem',
              overflowY: 'auto',
              boxSizing: 'border-box'
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: '#ffffff',
                borderRadius: '20px',
                width: '100%',
                maxWidth: '780px',
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: '0 25px 60px -15px rgba(0,0,0,0.3)',
                border: '1px solid #e2e8f0',
                position: 'relative',
                animation: 'modalSlideIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              {/* Modal Top Header */}
              <div style={{
                position: 'sticky',
                top: 0,
                background: '#ffffff',
                zIndex: 10,
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '1rem'
              }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, color: '#0f172a' }}>
                      {fullMed.brand_name}
                    </h3>
                    {fullMed.strength && (
                      <span style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.8rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                        {fullMed.strength}
                      </span>
                    )}
                    <span style={{ background: '#f1f5f9', color: '#475569', fontSize: '0.8rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                      {fullMed.dosage_form || 'Tablet'}
                    </span>
                    {fullMed.requires_prescription && (
                      <span style={{ background: '#fef2f2', color: '#dc2626', fontSize: '0.75rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '6px', border: '1px solid #fecaca' }}>
                        Rx Required
                      </span>
                    )}
                  </div>
                  <p style={{ margin: 0, color: '#0d7c6e', fontSize: '0.92rem', fontWeight: 600 }}>
                    {fullMed.generic_name || 'Generic Formulation'}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedMedicineModal(null)}
                  style={{
                    background: '#f1f5f9',
                    border: 'none',
                    borderRadius: '50%',
                    width: '36px',
                    height: '36px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#64748b'
                  }}
                  aria-label="Close details"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div style={{ padding: '1.5rem' }}>
                {modalDetailsLoading && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#0d7c6e', fontSize: '0.85rem', marginBottom: '1rem' }}>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Loading verified clinical monograph & Rajshahi partner inventory...</span>
                  </div>
                )}

                {/* Hero Showcase: Image + Quick Purchase Card */}
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '1.25rem',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '16px',
                  padding: '1.1rem',
                  marginBottom: '1.5rem'
                }}>
                  {/* Image View */}
                  <div style={{ flex: '1 1 180px', maxWidth: '100%', background: '#ffffff', borderRadius: '12px', padding: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0', minHeight: '150px' }}>
                    <img
                      src={fullMed.image_url || fullMed.images?.primary?.url || fullMed.images?.thumbnailUrl || '/assets/healthcare/pharmacy-medicines-1.jpg'}
                      alt={fullMed.brand_name}
                      style={{ maxWidth: '100%', maxHeight: '150px', objectFit: 'contain' }}
                      onError={(e) => { e.target.src = '/assets/healthcare/pharmacy-medicines-1.jpg'; }}
                    />
                  </div>

                  {/* Pricing & Cart Action */}
                  <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem 0.65rem', marginBottom: '0.5rem' }}>
                        <span style={{ fontSize: '1.8rem', fontWeight: 900, color: '#0d7c6e' }}>
                          ৳{sellingPrice}
                        </span>
                        {mrp > sellingPrice && (
                          <span style={{ textDecoration: 'line-through', color: '#94a3b8', fontSize: '1rem', fontWeight: 600 }}>
                            ৳{mrp}
                          </span>
                        )}
                        {mrp > sellingPrice && (
                          <span style={{ background: '#ecfdf5', color: '#059669', fontSize: '0.8rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px' }}>
                            {Math.round(((mrp - sellingPrice) / mrp) * 100)}% OFF
                          </span>
                        )}
                        <span style={{ color: '#64748b', fontSize: '0.85rem' }}>/ {fullMed.unit || 'unit'}</span>
                      </div>

                      <div style={{ fontSize: '0.86rem', color: '#475569', marginBottom: '0.25rem' }}>
                        <strong>Manufacturer:</strong> {fullMed.manufacturer || fullMed.product_info?.brand || 'Verified Pharma Ltd.'}
                      </div>
                      <div style={{ fontSize: '0.86rem', color: '#475569', marginBottom: '0.75rem' }}>
                        <strong>Category:</strong> {fullMed.category || 'Essential Medicine'}
                      </div>
                    </div>

                    {/* Interactive Quantity & Add to Cart */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', border: '1.5px solid #cbd5e1', borderRadius: '10px', background: '#ffffff', overflow: 'hidden' }}>
                        <button
                          type="button"
                          onClick={() => setModalQuantity(q => Math.max(1, q - 1))}
                          style={{ padding: '0.45rem 0.75rem', background: 'transparent', border: 'none', cursor: 'pointer', color: '#334155' }}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={14} />
                        </button>
                        <span style={{ minWidth: '32px', textAlign: 'center', fontWeight: 700, fontSize: '0.92rem' }}>
                          {modalQuantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setModalQuantity(q => q + 1)}
                          style={{ padding: '0.45rem 0.75rem', background: 'transparent', border: 'none', cursor: 'pointer', color: '#334155' }}
                          aria-label="Increase quantity"
                        >
                          <Plus size={14} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          addToCart(fullMed, null, modalQuantity);
                          setCartToast({ name: fullMed.brand_name, show: true });
                          setTimeout(() => setCartToast(null), 3500);
                        }}
                        style={{
                          background: 'linear-gradient(135deg, #0d7c6e 0%, #086156 100%)',
                          color: '#ffffff',
                          border: 'none',
                          padding: '0.65rem 1.4rem',
                          borderRadius: '10px',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          cursor: 'pointer',
                          boxShadow: '0 4px 12px rgba(13, 124, 110, 0.25)'
                        }}
                      >
                        <ShoppingCart size={16} />
                        <span>Add {modalQuantity} to Cart</span>
                      </button>

                      {inCartItem && (
                        <span style={{ fontSize: '0.82rem', color: '#059669', fontWeight: 600 }}>
                          ✓ {inCartItem.quantity} currently in cart
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section: Clinical Information */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                  {/* Indications / Uses */}
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#0f172a', fontWeight: 700 }}>
                      <Activity size={16} color="#0d7c6e" />
                      <span>Indications & Clinical Uses (ব্যবহার ও নির্দেশিকা)</span>
                    </div>
                    {usesList.length > 0 ? (
                      <ul style={{ margin: 0, paddingLeft: '1.25rem', color: '#334155', fontSize: '0.88rem', lineHeight: '1.6' }}>
                        {usesList.map((u, i) => <li key={i}>{u}</li>)}
                      </ul>
                    ) : (
                      <p style={{ margin: 0, color: '#475569', fontSize: '0.88rem', lineHeight: '1.5' }}>
                        {fullMed.overview?.about || fullMed.description || `${fullMed.brand_name} is formulated with ${fullMed.generic_name || 'verified active ingredients'} for primary symptom relief and clinical maintenance.`}
                      </p>
                    )}
                  </div>

                  {/* Dosage & Administration */}
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#0f172a', fontWeight: 700 }}>
                      <FileText size={16} color="#0d7c6e" />
                      <span>Dosage & Administration (সেবনবিধি ও সেবনমাত্রা)</span>
                    </div>
                    <p style={{ margin: 0, color: '#334155', fontSize: '0.88rem', lineHeight: '1.5' }}>
                      {fullMed.medical_description?.administration || fullMed.overview?.how_to_use || 'Take in the exact dose and duration as advised by a registered physician. Swallow whole with a glass of water.'}
                    </p>
                    {fullMed.medical_description?.adult_dose && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.84rem', color: '#047857', background: '#ecfdf5', padding: '0.4rem 0.75rem', borderRadius: '8px' }}>
                        <strong>Adult Dose:</strong> {fullMed.medical_description.adult_dose}
                      </div>
                    )}
                  </div>

                  {/* Precautions & Side Effects */}
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: '#0f172a', fontWeight: 700 }}>
                      <ShieldCheck size={16} color="#0d7c6e" />
                      <span>Safety Precautions & Side Effects (পার্শ্বপ্রতিক্রিয়া ও সতর্কতা)</span>
                    </div>
                    <p style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.86rem', lineHeight: '1.5' }}>
                      {fullMed.medical_description?.contraindication || 'Contraindicated in individuals with known hypersensitivity to the active substance.'}
                    </p>
                    {sideEffectsList.length > 0 && (
                      <div style={{ fontSize: '0.84rem', color: '#b45309', background: '#fffbeb', padding: '0.4rem 0.75rem', borderRadius: '8px', border: '1px solid #fef3c7' }}>
                        <strong>Common Side Effects:</strong> {sideEffectsList.join(', ')}
                      </div>
                    )}
                  </div>
                </div>

                {/* Section: Partner Pharmacies in Rajshahi */}
                {partnerPharmacies.length > 0 && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Store size={16} color="#0d7c6e" />
                      <span>Available in Verified Rajshahi Partner Pharmacies</span>
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.75rem' }}>
                      {partnerPharmacies.map(inv => (
                        <div key={inv._id} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem', background: '#ffffff' }}>
                          <strong style={{ fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>{inv.pharmacy_id?.name}</strong>
                          <span style={{ fontSize: '0.8rem', color: '#64748b', display: 'block', marginBottom: '0.35rem' }}>{inv.pharmacy_id?.area || 'Rajshahi'}</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 800, color: '#0d7c6e', fontSize: '0.95rem' }}>৳{inv.discounted_price ?? inv.unit_price}</span>
                            <button
                              type="button"
                              onClick={() => {
                                addToCart({ ...fullMed, unit_price: inv.discounted_price ?? inv.unit_price }, inv.pharmacy_id, 1);
                                setCartToast({ name: `${fullMed.brand_name} (${inv.pharmacy_id?.name})`, show: true });
                              }}
                              style={{ background: '#e6f5f3', border: 'none', color: '#0d7c6e', padding: '0.3rem 0.65rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                            >
                              + Add from here
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Section: Cheaper Alternative Brands */}
                {alts.length > 0 && (
                  <div style={{ marginBottom: '1rem' }}>
                    <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Sparkles size={16} color="#0d7c6e" />
                      <span>Equivalent Brands (Same Generic {fullMed.generic_name})</span>
                    </h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem' }}>
                      {alts.slice(0, 4).map((alt, idx) => (
                        <div key={idx} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '0.75rem', background: '#f8fafc' }}>
                          <strong style={{ fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>{alt.name || alt.brand_name}</strong>
                          <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: '0.35rem' }}>{alt.manufacturer}</span>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 800, color: '#0d7c6e' }}>৳{alt.price || alt.unit_price}</span>
                            {alt.diffLabel && (
                              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: alt.diffLabel.includes('Save') ? '#059669' : '#475569' }}>
                                {alt.diffLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div style={{
                position: 'sticky',
                bottom: 0,
                background: '#ffffff',
                zIndex: 10,
                padding: '1rem 1.5rem',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem'
              }}>
                <button
                  type="button"
                  onClick={() => {
                    navigate(`/medicines/${fullMed._id || fullMed.slug}`);
                    setSelectedMedicineModal(null);
                  }}
                  style={{
                    background: '#f1f5f9',
                    border: 'none',
                    color: '#334155',
                    padding: '0.6rem 1rem',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    flex: '1 1 200px',
                    maxWidth: '100%',
                    cursor: 'pointer'
                  }}
                >
                  <ExternalLink size={14} />
                  <span>Open Dedicated Product Page</span>
                </button>

                <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', width: '100%', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedMedicineModal(null)}
                    style={{
                      background: '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      color: '#475569',
                      padding: '0.6rem 1.15rem',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer'
                    }}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCartDrawer(true);
                      setSelectedMedicineModal(null);
                    }}
                    style={{
                      background: '#0d7c6e',
                      color: '#ffffff',
                      border: 'none',
                      padding: '0.6rem 1.25rem',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      cursor: 'pointer'
                    }}
                  >
                    <ShoppingCart size={15} />
                    <span>View Cart & Checkout</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );

        return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
      })()}

      {/* ─── Instant Cart Notification Toast ─── */}
      {cartToast && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 999,
            background: '#0f172a',
            color: '#ffffff',
            borderRadius: '12px',
            padding: '0.85rem 1.25rem',
            boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            animation: 'fadeInUp 0.25s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={18} color="#10b981" />
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              <strong>{cartToast.name}</strong> added to cart
            </span>
          </div>
          <button
            onClick={() => {
              setShowCartDrawer(true);
              setCartToast(null);
            }}
            style={{
              background: 'var(--pharm-primary)',
              color: '#ffffff',
              border: 'none',
              padding: '0.4rem 0.85rem',
              borderRadius: '8px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            View Cart
          </button>
          <button
            onClick={() => setCartToast(null)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: 'pointer',
              padding: 0,
              display: 'flex'
            }}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* ─── Medicine Safety Assistant Modal ─── */}
      {showSafetyModal && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          zIndex: 999999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          boxSizing: 'border-box'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            maxWidth: '620px',
            width: '100%',
            padding: '2rem',
            boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <ShieldAlert size={24} color="#d97706" />
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900 }}>Medicine Safety Assistant</h3>
              </div>
              <button
                onClick={() => setShowSafetyModal(false)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {safetyLoading ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                <RefreshCw size={32} className="animate-spin" style={{ margin: '0 auto 0.75rem' }} />
                <p>Running automated clinical safety analysis on your active items...</p>
              </div>
            ) : safetyAnalysis ? (
              <div>
                <div style={{
                  padding: '1rem',
                  borderRadius: '12px',
                  marginBottom: '1.25rem',
                  background: safetyAnalysis.status === 'SAFE' ? '#ecfdf5' : safetyAnalysis.status === 'CRITICAL_WARNING' ? '#fef2f2' : '#fffbeb',
                  border: `1.5px solid ${safetyAnalysis.status === 'SAFE' ? '#a7f3d0' : safetyAnalysis.status === 'CRITICAL_WARNING' ? '#fca5a5' : '#fde68a'}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem'
                }}>
                  {safetyAnalysis.status === 'SAFE' ? (
                    <CheckCircle2 size={24} color="#059669" />
                  ) : (
                    <AlertTriangle size={24} color={safetyAnalysis.status === 'CRITICAL_WARNING' ? '#dc2626' : '#d97706'} />
                  )}
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>
                      Safety Status: {safetyAnalysis.status}
                    </h4>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#475569' }}>
                      {safetyAnalysis.guidance}
                    </p>
                  </div>
                </div>

                {/* Duplicates */}
                {safetyAnalysis.duplicates && safetyAnalysis.duplicates.length > 0 && (
                  <div style={{ marginBottom: '1.25rem' }}>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#b91c1c', marginBottom: '0.5rem' }}>
                      Duplicate Generic Warnings ({safetyAnalysis.duplicates.length}):
                    </h4>
                    {safetyAnalysis.duplicates.map((dup, idx) => (
                      <div key={idx} style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: '10px', padding: '0.75rem', marginBottom: '0.5rem', fontSize: '0.84rem' }}>
                        <div style={{ fontWeight: 700, color: '#9f1239' }}>{dup.message}</div>
                        {dup.message_bn && <div style={{ fontSize: '0.78rem', color: '#be123c', marginTop: '0.25rem' }}>{dup.message_bn}</div>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Interactions */}
                {safetyAnalysis.interactions && safetyAnalysis.interactions.length > 0 && (
                  <div style={{ marginBottom: '1.25rem' }}>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#c2410c', marginBottom: '0.5rem' }}>
                      Known Adverse Interactions ({safetyAnalysis.interactions.length}):
                    </h4>
                    {safetyAnalysis.interactions.map((inter, idx) => (
                      <div key={idx} style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '10px', padding: '0.75rem', marginBottom: '0.5rem', fontSize: '0.84rem' }}>
                        <div style={{ fontWeight: 700, color: '#9a3412' }}>{inter.explanation}</div>
                        {inter.explanation_bn && <div style={{ fontSize: '0.78rem', color: '#c2410c', marginTop: '0.25rem' }}>{inter.explanation_bn}</div>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Prescription Required list */}
                {safetyAnalysis.prescriptionRequired && safetyAnalysis.prescriptionRequired.length > 0 && (
                  <div style={{ marginBottom: '1.25rem' }}>
                    <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1e3a8a', marginBottom: '0.5rem' }}>
                      Prescription Required ({safetyAnalysis.prescriptionRequired.length}):
                    </h4>
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '0.75rem', fontSize: '0.84rem' }}>
                      The following items require a verified prescription before pharmacy dispatch:
                      <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
                        {safetyAnalysis.prescriptionRequired.map(rxItem => (
                          <li key={rxItem.id}><strong>{rxItem.name}</strong> ({rxItem.generic})</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                <button
                  className="pharmacy-search-btn"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '1rem' }}
                  onClick={() => setShowSafetyModal(false)}
                >
                  Understood & Continue
                </button>
              </div>
            ) : null}
          </div>
        </div>,
        document.body
      )}

      {/* ─── Rate Pharmacy Review Modal ─── */}
      {reviewOrder && typeof document !== 'undefined' && createPortal(
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          zIndex: 999999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          boxSizing: 'border-box'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            maxWidth: '520px',
            width: '100%',
            padding: '2rem',
            boxShadow: '0 25px 50px rgba(0,0,0,0.25)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900 }}>Rate Pharmacy Service</h3>
              <button
                onClick={() => setReviewOrder(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {reviewSuccessMsg ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#059669' }}>
                <CheckCircle2 size={40} style={{ margin: '0 auto 0.75rem' }} />
                <p style={{ fontWeight: 800 }}>{reviewSuccessMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview}>
                <p style={{ fontSize: '0.88rem', color: 'var(--pharm-text-muted)', margin: '0 0 1.25rem' }}>
                  Your verified review for <strong>{reviewOrder.pharmacy_name || 'Rajshahi Pharmacy'}</strong> will help other patients find reliable medical care.
                </p>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Overall Rating (1 - 5 Stars)
                  </label>
                  <select
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #cbd5e1' }}
                  >
                    <option value={5}>⭐⭐⭐⭐⭐ (5 Stars - Excellent)</option>
                    <option value={4}>⭐⭐⭐⭐ (4 Stars - Good)</option>
                    <option value={3}>⭐⭐⭐ (3 Stars - Average)</option>
                    <option value={2}>⭐⭐ (2 Stars - Needs Improvement)</option>
                    <option value={1}>⭐ (1 Star - Poor)</option>
                  </select>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Written Feedback
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Share details on packaging quality, medicine genuineness, or delivery timing..."
                    value={reviewForm.review_text}
                    onChange={(e) => setReviewForm({ ...reviewForm, review_text: e.target.value })}
                    style={{ width: '100%', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #cbd5e1', resize: 'vertical' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button
                    type="button"
                    className="pharmacy-quick-btn"
                    style={{ background: '#f1f5f9', color: '#475569' }}
                    onClick={() => setReviewOrder(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="pharmacy-search-btn"
                    disabled={submittingReview}
                  >
                    {submittingReview ? 'Submitting...' : 'Submit Verified Review'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* ─── Prescription Upload Modal ─── */}
      {showPrescriptionModal && (
        <PrescriptionUploadModal
          isOpen={showPrescriptionModal}
          onClose={() => setShowPrescriptionModal(false)}
          onSuccess={(results) => {
            setShowPrescriptionModal(false);
            setPrescriptionResults(results);
            setTab('prescription');
          }}
        />
      )}
    </div>
  );
}

