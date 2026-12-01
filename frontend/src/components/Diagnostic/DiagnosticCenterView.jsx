import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Home,
  MapPin,
  Search,
  Calendar,
  CheckCircle2,
  Clock,
  Phone,
  ShieldCheck,
  Stethoscope,
  Building2,
  TestTube2,
  Navigation,
  ExternalLink,
  Star,
  Compass,
  X,
  Share2,
  ChevronDown,
  Filter,
  Info,
  Sparkles,
  Layers,
  ArrowRight,
  Droplet,
  HeartPulse,
  Scan,
  Radio,
  Heart,
  Shield,
  FileText,
  AlertCircle,
  Check,
  ChevronRight,
  SlidersHorizontal,
  DollarSign,
  UserCheck,
  Package,
  Zap,
  Award,
  CreditCard,
  Lock,
  KeyRound,
  Loader2,
  AlertTriangle
} from 'lucide-react';
import { useLanguage } from '../../i18n';
import { useAuth } from '../../context/AuthContext';
import confetti from 'canvas-confetti';
import { diagnosticsAPI, appointmentsAPI, paymentsAPI } from '../../services/api';
import { useNavigate, useSearchParams } from 'react-router-dom';
import HeroImageCrossfade from '../Common/HeroImageCrossfade';
import LocationFallbackBar from '../Common/LocationFallbackBar';
import {
  buildDirectionsUrl,
  clearSavedLocation,
  formatGeolocationError,
  handleDirectionsClick,
  haversineDistanceKm as sharedHaversineKm,
  isValidCoord,
  readSavedLocation,
  requestUserLocation,
  saveUserLocation
} from '../../utils/geolocation';
import './DiagnosticCenterView.css';

const DIAGNOSTIC_CAROUSEL_IMAGES = [
  {
    src: '/assets/healthcare/diagnostic-lab-microscope-1.webp',
    alt: 'Pathologist examining microscopic cellular specimens',
    badge: 'Microscopic & Clinical Pathology',
    subtext: 'NABL Certified'
  },
  {
    src: '/assets/healthcare/diagnostic-blood-samples-2.webp',
    alt: 'Barcoded clinical hematology and blood test tubes',
    badge: 'Precision Blood & Hematology',
    subtext: 'Barcoded Tracking'
  },
  {
    src: '/assets/healthcare/diagnostic-automated-analyzer-3.jpg',
    alt: 'Automated biochemistry and immuno-assay analyzer',
    badge: 'Automated Diagnostic Analyzer',
    subtext: 'High-Throughput'
  },
  {
    src: '/assets/healthcare/diagnostic-clinical-team-4.jpg',
    alt: 'Laboratory clinical specialists reviewing diagnostic data',
    badge: 'Expert Clinical Diagnostics',
    subtext: 'Rajshahi Labs'
  }
];

const DEFAULT_TESTS = [
  { id: 't-1', name: 'Complete Blood Count (CBC)', category: 'Blood Tests & Hematology', categoryKey: 'blood', price: 400, fee: 400, sample: 'Blood', sampleType: 'Blood', preparation: 'No special fasting needed', turnaround: '4-6 Hours', description: 'Measures RBC, WBC, Platelets, Hemoglobin, Hematocrit and ESR.' },
  { id: 't-2', name: 'Lipid Profile (Full)', category: 'Liver & Lipid Profile', categoryKey: 'lipid', price: 1200, fee: 1200, sample: 'Blood (Fasting)', sampleType: 'Blood (Fasting)', preparation: '10-12 hours overnight fasting required', turnaround: '8-12 Hours', description: 'Evaluates Total Cholesterol, HDL, LDL, VLDL and Triglycerides.' },
  { id: 't-3', name: 'HbA1c (Diabetes Index)', category: 'Diabetes & Endocrinology', categoryKey: 'diabetes', price: 800, fee: 800, sample: 'Blood', sampleType: 'Blood', preparation: 'Can be done anytime, fasting not mandatory', turnaround: '4-6 Hours', description: 'Monitors average blood glucose levels over the last 3 months.' },
  { id: 't-4', name: 'Fasting Blood Sugar (FBS)', category: 'Diabetes & Endocrinology', categoryKey: 'diabetes', price: 150, fee: 150, sample: 'Blood (Fasting)', sampleType: 'Blood (Fasting)', preparation: '8-10 hours overnight fasting required before sample', turnaround: '2-3 Hours', description: 'Diagnoses and monitors prediabetes and diabetes mellitus.' },
  { id: 't-5', name: 'Serum Creatinine & Electrolytes', category: 'Kidney Function & Electrolytes', categoryKey: 'kidney', price: 750, fee: 750, sample: 'Blood', sampleType: 'Blood', preparation: 'Stay normally hydrated; avoid heavy exertion', turnaround: '4 Hours', description: 'Tests renal filtration function and sodium/potassium balance.' },
  { id: 't-6', name: 'Liver Function Test (LFT - SGPT, SGOT, Bilirubin)', category: 'Liver & Lipid Profile', categoryKey: 'lipid', price: 1100, fee: 1100, sample: 'Blood', sampleType: 'Blood', preparation: 'Fasting preferred; avoid alcohol and fatty meals 24h prior', turnaround: '6-8 Hours', description: 'Comprehensive liver enzyme assay (SGPT/ALT, SGOT/AST, Bilirubin, ALP).' },
  { id: 't-7', name: 'Digital Chest X-Ray (PA View)', category: 'Digital X-Ray & Radiology', categoryKey: 'xray', price: 600, fee: 600, sample: 'Imaging', sampleType: 'Imaging', preparation: 'Remove metal necklaces, pins, and jewelry', turnaround: '1-2 Hours', description: 'High-resolution digital radiology examination of lungs, heart and ribs.' },
  { id: 't-8', name: 'Thyroid Function Test (TSH, FT4)', category: 'Diabetes & Endocrinology', categoryKey: 'diabetes', price: 1100, fee: 1100, sample: 'Blood', sampleType: 'Blood', preparation: 'Morning sample preferred before taking thyroid medication', turnaround: '8-12 Hours', description: 'Assesses thyroid gland activity, hypothyroidism or hyperthyroidism.' },
  { id: 't-9', name: 'Ultrasonography (Whole Abdomen)', category: 'Ultrasonography', categoryKey: 'usg', price: 1500, fee: 1500, sample: 'Ultrasound', sampleType: 'Ultrasound', preparation: 'Full urinary bladder required; 4-6 hours fasting recommended', turnaround: '2-3 Hours', description: 'High-frequency 3D ultrasound scanning of liver, kidneys, pancreas, spleen.' },
  { id: 't-10', name: 'Urine Routine & Microscopic (R/E)', category: 'Urine & Clinical Pathology', categoryKey: 'urine', price: 250, fee: 250, sample: 'Urine', sampleType: 'Urine', preparation: 'Clean-catch midstream urine sample collected in sterile container', turnaround: '2 Hours', description: 'Detects urinary tract infections (UTI), proteinuria, pus cells and crystals.' },
  { id: 't-11', name: '12-Lead Electrocardiogram (ECG)', category: 'Cardiology & ECG', categoryKey: 'cardiac', price: 350, fee: 350, sample: 'Electrophysiology', sampleType: 'Electrophysiology', preparation: 'Wear comfortable loose clothing; relax 10 minutes prior', turnaround: '30 Minutes', description: 'Records electrical impulses of heart to detect arrhythmia and ischemia.' },
  { id: 't-12', name: '2D Echocardiogram with Color Doppler', category: 'Cardiology & ECG', categoryKey: 'cardiac', price: 2200, fee: 2200, sample: 'Ultrasound', sampleType: 'Ultrasound', preparation: 'No fasting required; bring previous heart reports if available', turnaround: '1-2 Hours', description: 'Detailed heart ultrasound assessing ejection fraction and valve function.' },
  { id: 't-13', name: 'Serum Uric Acid', category: 'Kidney Function & Electrolytes', categoryKey: 'kidney', price: 350, fee: 350, sample: 'Blood', sampleType: 'Blood', preparation: 'Overnight fasting recommended; avoid high-purine foods', turnaround: '3-4 Hours', description: 'Screens for gout, joint inflammation and kidney stones risk.' },
  { id: 't-14', name: 'Serum Calcium & Vitamin D3 (25-OH)', category: 'Diabetes & Endocrinology', categoryKey: 'diabetes', price: 2500, fee: 2500, sample: 'Blood', sampleType: 'Blood', preparation: 'No special fasting needed', turnaround: '12-24 Hours', description: 'Evaluates bone mineralization, calcium homeostasis and immune health.' },
  { id: 't-15', name: 'Dengue NS1 Antigen & Antibody', category: 'Blood Tests & Hematology', categoryKey: 'blood', price: 800, fee: 800, sample: 'Blood', sampleType: 'Blood', preparation: 'Can be done at any time during fever', turnaround: '1-2 Hours', description: 'Rapid diagnostic detection for acute Dengue viral infection and antibodies.' },
  { id: 't-16', name: 'C-Reactive Protein (CRP) Quantitative', category: 'Blood Tests & Hematology', categoryKey: 'blood', price: 500, fee: 500, sample: 'Blood', sampleType: 'Blood', preparation: 'No fasting required', turnaround: '2-4 Hours', description: 'Sensitive biological marker for acute inflammation and systemic infection.' },
  { id: 't-17', name: 'Stool Routine & Occult Blood', category: 'Urine & Clinical Pathology', categoryKey: 'urine', price: 250, fee: 250, sample: 'Stool', sampleType: 'Stool', preparation: 'Collect fresh sample in clean dry container provided by lab', turnaround: '2-3 Hours', description: 'Screens for gastrointestinal parasites, amoeba and occult gastrointestinal bleeding.' },
  { id: 't-18', name: 'Executive Full Body Health Checkup', category: 'Health Screening Packages', categoryKey: 'package', price: 3800, fee: 3800, sample: 'Blood + Urine', sampleType: 'Blood + Urine', preparation: '10-12 hours overnight fasting mandatory; drink water only', turnaround: 'Same Day Digital', isPackage: true, description: 'Includes 68 Vital Parameters: CBC, LFT, KFT (Creatinine, Urea), Lipid Profile, Fasting Sugar, Urine R/E.' },
  { id: 't-19', name: 'Comprehensive Diabetes Wellness Package', category: 'Health Screening Packages', categoryKey: 'package', price: 1800, fee: 1800, sample: 'Blood + Urine', sampleType: 'Blood + Urine', preparation: 'Overnight 10 hours fasting required', turnaround: 'Same Day Digital', isPackage: true, description: 'Includes HbA1c (3-Month Average), Fasting Blood Sugar, Lipid Profile, Serum Creatinine and Urine Microalbumin.' },
  { id: 't-20', name: 'Heart Health & Screening Package', category: 'Health Screening Packages', categoryKey: 'package', price: 2600, fee: 2600, sample: 'Blood + ECG', sampleType: 'Blood + ECG', preparation: '10-12 hours fasting for lipid assay', turnaround: 'Same Day Digital', isPackage: true, description: 'Includes Lipid Profile, 12-Lead Digital ECG, Serum Electrolytes, Blood Glucose and Cardiac Review.' },
  { id: 't-21', name: 'Women’s Wellness & Thyroid Care Package', category: 'Health Screening Packages', categoryKey: 'package', price: 2400, fee: 2400, sample: 'Blood', sampleType: 'Blood', preparation: 'Morning sample preferred', turnaround: 'Same Day Digital', isPackage: true, description: 'Includes Thyroid Panel (TSH, FT4), Complete Blood Count (CBC with Hemoglobin), Serum Calcium and Vitamin D3.' }
];

const DEFAULT_CENTER = {
  id: 'popular-rajshahi',
  name: 'Popular Diagnostic Center Ltd, Rajshahi',
  area: 'Laxmipur',
  address: 'Medical College More, Laxmipur, Rajshahi',
  phone: '01711000005',
  homeCollectionFee: 150,
  openStatus: 'Open 24 Hours',
  rating: 4.8,
  tests: DEFAULT_TESTS
};

const CATEGORY_ICONS = {
  all: Layers,
  package: Package,
  blood: Droplet,
  diabetes: Activity,
  kidney: Shield,
  lipid: HeartPulse,
  cardiac: Heart,
  xray: Scan,
  usg: Radio,
  urine: TestTube2,
  general: TestTube2
};

const CATEGORIES_LIST = [
  { key: 'all', name: 'All Categories', nameBn: 'সকল ক্যাটাগরি', icon: Layers },
  { key: 'package', name: 'Health Packages', nameBn: 'হেলথ প্যাকেজ', icon: Package, highlight: true },
  { key: 'blood', name: 'Blood & Hematology', nameBn: 'রক্ত ও হেমাটোলজি', icon: Droplet },
  { key: 'diabetes', name: 'Diabetes & Hormones', nameBn: 'ডায়াবেটিস ও হরমোন', icon: Activity },
  { key: 'kidney', name: 'Kidney & Electrolytes', nameBn: 'কিডনি ও ইলেক্ট্রোলাইটস', icon: Shield },
  { key: 'lipid', name: 'Lipid & Liver', nameBn: 'লিপিড ও লিভার', icon: HeartPulse },
  { key: 'cardiac', name: 'Cardiology & ECG', nameBn: 'কার্ডিওলোজি ও ইসিজি', icon: Heart },
  { key: 'xray', name: 'Digital X-Ray', nameBn: 'ডিজিটাল এক্স-রে', icon: Scan },
  { key: 'usg', name: 'Ultrasonography (USG)', nameBn: 'আল্ট্রাসনোগ্রাফি (USG)', icon: Radio },
  { key: 'urine', name: 'Urine & Pathology', nameBn: 'প্রস্রাব ও প্যাথলজি', icon: TestTube2 }
];

// Haversine distance
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const dist = sharedHaversineKm(lat1, lon1, lat2, lon2);
  return dist === null ? null : parseFloat(dist.toFixed(2));
}

export default function DiagnosticCenterView() {
  const { isBangla, formatCurrency, formatNumber } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Navigation tab: 'tests' (Find tests & compare) | 'directory' (Browse centers) | 'booking' (Lab & Home collection)
  const initialTab = searchParams.get('tab') || 'tests';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Synchronize activeTab with URL
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams(prev => {
      const p = new URLSearchParams(prev);
      p.set('tab', tab);
      return p;
    });
  };

  // Center directory state
  const [centers, setCenters] = useState([]);
  const [centersLoading, setCentersLoading] = useState(true);

  // Test catalog state
  const [testsCatalog, setTestsCatalog] = useState([]);
  const [testsLoading, setTestsLoading] = useState(true);

  // Test Catalog Search & Filters
  const [testSearchQuery, setTestSearchQuery] = useState(searchParams.get('test') || '');
  const [selectedTestCategory, setSelectedTestCategory] = useState('all');
  const [testSortBy, setTestSortBy] = useState('popular'); // 'popular' | 'price_asc' | 'price_desc' | 'alpha'
  const [testMaxPrice, setTestMaxPrice] = useState('');
  const [filterHomeOnly, setFilterHomeOnly] = useState(false);

  // Center Directory Search & Filters
  const [centerSearchQuery, setCenterSearchQuery] = useState('');
  const [selectedArea, setSelectedArea] = useState('All Areas');
  const [filterVerified, setFilterVerified] = useState(false);
  const [filterOpenNow, setFilterOpenNow] = useState(false);
  const [centerSortBy, setCenterSortBy] = useState('recommended'); // 'recommended' | 'distance' | 'rating' | 'reviews' | 'alpha'

  // User Live Geolocation
  const [userLocation, setUserLocation] = useState(() => readSavedLocation());
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);

  // Modals
  const [detailModalCenter, setDetailModalCenter] = useState(null);
  const [compareModalTest, setCompareModalTest] = useState(null);
  const [compareAreaFilter, setCompareAreaFilter] = useState('All Areas');
  const [compareSortBy, setCompareSortBy] = useState('price_asc'); // 'price_asc' | 'rating' | 'distance'

  // Auth context
  const { user, isAuthenticated } = useAuth();

  // Booking states
  const [selectedCenter, setSelectedCenter] = useState(DEFAULT_CENTER);
  const [isHomeCollection, setIsHomeCollection] = useState(true);
  const [selectedTests, setSelectedTests] = useState([DEFAULT_TESTS[0]]);
  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [preferredTime, setPreferredTime] = useState('08:30 AM');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [collectionAddress, setCollectionAddress] = useState('');
  const [bookingConfirmed, setBookingConfirmed] = useState(null);
  const [bookingError, setBookingError] = useState('');

  // Checkout & Payment Modals
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('sslcommerz');
  const [mobilePaymentNumber, setMobilePaymentNumber] = useState('');
  const [paymentProcessing, setPaymentProcessing] = useState(false);

  // Handle SSLCommerz return callback on /diagnostics?payment=success|failed|cancelled&tran_id=...
  useEffect(() => {
    const paymentStatusParam = searchParams.get('payment');
    const tranIdParam = searchParams.get('tran_id');
    if (!paymentStatusParam) return;

    setActiveTab('booking');
    if (paymentStatusParam === 'success') {
      let draft = null;
      if (tranIdParam && typeof window !== 'undefined') {
        try {
          const raw = window.sessionStorage.getItem(`niramoy_diag_pending_${tranIdParam}`);
          if (raw) {
            draft = JSON.parse(raw);
            window.sessionStorage.removeItem(`niramoy_diag_pending_${tranIdParam}`);
          }
        } catch (_) {}
      }
      setBookingError('');
      setBookingConfirmed({
        id: tranIdParam || 'SSL-VERIFIED',
        centerName: draft?.centerName || selectedCenter?.name || 'Diagnostic Center',
        patientName: draft?.patientName || user?.name || (isBangla ? 'রোগী' : 'Patient'),
        patientPhone: draft?.patientPhone || user?.phone || '',
        collectionAddress: draft?.collectionAddress || '',
        tests: draft?.tests || [],
        isHomeCollection: draft?.isHomeCollection ?? true,
        preferredDate: draft?.preferredDate || preferredDate,
        preferredTime: draft?.preferredTime || preferredTime,
        totalAmount: draft?.totalAmount ?? 0,
        paymentMethod: 'sslcommerz',
        paymentStatus: isBangla ? 'পরিশোধিত (SSLCommerz যাচাইকৃত)' : 'Paid Online (SSLCommerz Verified)',
        transactionId: tranIdParam || 'SSL-VERIFIED',
        status: 'Confirmed'
      });
    } else if (paymentStatusParam === 'failed' || paymentStatusParam === 'cancelled') {
      const reason = searchParams.get('reason');
      setBookingError(
        paymentStatusParam === 'cancelled'
          ? (isBangla ? 'SSLCommerz পেমেন্ট বাতিল করা হয়েছে। বুকিং নিশ্চিত হয়নি।' : 'SSLCommerz payment was cancelled. Your booking was not confirmed.')
          : (reason || (isBangla ? 'SSLCommerz পেমেন্ট ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।' : 'SSLCommerz payment failed. Please try again.'))
      );
    }

    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('payment');
      next.delete('tran_id');
      next.delete('reason');
      return next;
    }, { replace: true });
  }, [searchParams]);

  // Sync patient info from authenticated user
  useEffect(() => {
    if (user) {
      setPatientName(prev => prev || user.name || '');
      setPatientPhone(prev => prev || user.phone || '');
      setCollectionAddress(prev => prev || user.address || '');
      setMobilePaymentNumber(prev => prev || user.phone || '01711000005');
    }
  }, [user]);

  // Lock body scroll and handle ESC key when any modal is open
  useEffect(() => {
    if (detailModalCenter || compareModalTest || showAuthModal || showPaymentModal) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          if (!paymentProcessing) {
            setDetailModalCenter(null);
            setCompareModalTest(null);
            setShowAuthModal(false);
            setShowPaymentModal(false);
          }
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [detailModalCenter, compareModalTest, showAuthModal, showPaymentModal, paymentProcessing]);

  // 1. Fetch Diagnostic Centers
  useEffect(() => {
    let mounted = true;
    setCentersLoading(true);

    diagnosticsAPI.getAll({ limit: 300 })
      .then(res => {
        if (!mounted) return;
        if (res && res.data && res.data.length > 0) {
          setCenters(res.data);
          if (!selectedCenter) {
            setSelectedCenter({
              id: res.data[0]._id,
              name: res.data[0].name,
              area: res.data[0].area || 'Rajshahi',
              address: res.data[0].address || `${res.data[0].area}, Rajshahi`,
              phone: res.data[0].phone,
              homeCollectionFee: 150,
              openStatus: res.data[0].open_status || 'Open Today',
              tests: res.data[0].diagnostic_tests && res.data[0].diagnostic_tests.length > 0
                ? res.data[0].diagnostic_tests.map((t, idx) => ({
                    id: t._id || `dt-${idx}`,
                    name: t.name,
                    category: t.category || 'Diagnostic Test',
                    price: t.fee,
                    fee: t.fee,
                    sample: 'Clinical Sample',
                    preparation: t.preparation || 'No special fasting needed',
                    turnaround: 'Same Day'
                  }))
                : DEFAULT_TESTS
            });
          }
        } else {
          setCenters([]);
        }
      })
      .catch((err) => {
        console.error("Failed to load diagnostics from MongoDB:", err);
        if (!mounted) return;
        setCenters([]);
      })
      .finally(() => {
        if (mounted) setCentersLoading(false);
      });

    return () => { mounted = false; };
  }, []);

  // 2. Fetch Aggregated Test Catalog
  const fetchTestCatalog = useCallback(() => {
    setTestsLoading(true);
    const params = {};
    if (userLocation) {
      params.userLat = userLocation.lat;
      params.userLng = userLocation.lng;
    }

    diagnosticsAPI.getTestsCatalog(params)
      .then(res => {
        if (res && res.data && res.data.tests) {
          setTestsCatalog(res.data.tests);
        } else {
          setTestsCatalog(DEFAULT_TESTS);
        }
      })
      .catch(() => {
        setTestsCatalog(DEFAULT_TESTS);
      })
      .finally(() => {
        setTestsLoading(false);
      });
  }, [userLocation]);

  useEffect(() => {
    fetchTestCatalog();
  }, [fetchTestCatalog]);

  // Request browser geolocation for live distance & navigation
  const handleRequestLocation = async () => {
    setLocating(true);
    setLocationError(null);

    try {
      const coords = await requestUserLocation({ timeout: 10000, maximumAge: 60000 });
      setUserLocation(coords);
      setCenterSortBy('distance');
    } catch (err) {
      setLocationError(formatGeolocationError(err, isBangla));
    } finally {
      setLocating(false);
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
      setUserLocation(saved);
      setLocationError(null);
      setCenterSortBy('distance');
    }
  };

  // Generate directions URL
  const getDirectionsUrl = (center) => {
    if (!center) return buildDirectionsUrl({ origin: userLocation });
    return buildDirectionsUrl({
      lat: center.latitude,
      lng: center.longitude,
      origin: userLocation,
      googleMapsUrl: center.google_maps_url,
      name: center.name || center.centerName,
      area: center.area,
      address: center.address
    });
  };

  // Calculate live distances for centers
  const centersWithDistance = useMemo(() => {
    return centers.map(c => {
      let dist = null;
      if (userLocation && isValidCoord(c.latitude, c.longitude)) {
        dist = calculateDistanceKm(userLocation.lat, userLocation.lng, c.latitude, c.longitude);
      }
      return {
        ...c,
        calculatedDistance: dist
      };
    });
  }, [centers, userLocation]);

  // Compute available areas with center counts
  const areaCounts = useMemo(() => {
    const counts = {};
    centersWithDistance.forEach(c => {
      const a = (c.area && c.area.trim()) || 'Rajshahi';
      counts[a] = (counts[a] || 0) + 1;
    });
    return counts;
  }, [centersWithDistance]);

  const availableAreas = useMemo(() => {
    const list = Object.keys(areaCounts).sort((a, b) => areaCounts[b] - areaCounts[a]);
    return ['All Areas', ...list];
  }, [areaCounts]);

  // Compute dynamic test counts per category
  const testCategoryCounts = useMemo(() => {
    const counts = { all: testsCatalog.length };
    testsCatalog.forEach(t => {
      const k = t.categoryKey || 'general';
      counts[k] = (counts[k] || 0) + 1;
    });
    return counts;
  }, [testsCatalog]);

  // Filtered & Sorted Tests
  const filteredTests = useMemo(() => {
    return testsCatalog.filter(test => {
      if (testSearchQuery) {
        const q = testSearchQuery.toLowerCase().trim();
        const nameMatch = test.name && test.name.toLowerCase().includes(q);
        const catMatch = test.category && test.category.toLowerCase().includes(q);
        const synMatch = Array.isArray(test.synonyms) && test.synonyms.some(s => s.toLowerCase().includes(q));
        if (!nameMatch && !catMatch && !synMatch) return false;
      }
      if (selectedTestCategory !== 'all') {
        if (test.categoryKey !== selectedTestCategory && !test.category?.toLowerCase().includes(selectedTestCategory)) {
          return false;
        }
      }
      if (testMaxPrice && !isNaN(Number(testMaxPrice))) {
        if ((test.minFee || test.price || 0) > Number(testMaxPrice)) return false;
      }
      if (filterHomeOnly) {
        const s = (test.sampleType || '').toLowerCase();
        if (/imaging|x-?ray|ultrasound|ecg|echo|scan/i.test(s)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (testSortBy === 'price_asc') {
        return (a.minFee || a.price || 0) - (b.minFee || b.price || 0);
      }
      if (testSortBy === 'price_desc') {
        return (b.minFee || b.price || 0) - (a.minFee || a.price || 0);
      }
      if (testSortBy === 'alpha') {
        return a.name.localeCompare(b.name);
      }
      return (b.centersCount || 0) - (a.centersCount || 0) || a.name.localeCompare(b.name);
    });
  }, [testsCatalog, testSearchQuery, selectedTestCategory, testSortBy, testMaxPrice, filterHomeOnly]);

  // Filtered and sorted centers
  const filteredCenters = useMemo(() => {
    let result = centersWithDistance.filter(c => {
      if (centerSearchQuery) {
        const q = centerSearchQuery.toLowerCase().trim();
        const nameMatch = c.name && c.name.toLowerCase().includes(q);
        const areaMatch = c.area && c.area.toLowerCase().includes(q);
        const addressMatch = c.address && c.address.toLowerCase().includes(q);
        const phoneMatch = c.phone && c.phone.includes(q);
        const specMatch = Array.isArray(c.services) && c.services.some(s => s.toLowerCase().includes(q));
        const testMatch = Array.isArray(c.diagnostic_tests) && c.diagnostic_tests.some(t => t.name.toLowerCase().includes(q));
        if (!nameMatch && !areaMatch && !addressMatch && !phoneMatch && !specMatch && !testMatch) return false;
      }
      if (selectedArea !== 'All Areas' && c.area !== selectedArea) return false;
      if (filterVerified && !c.is_verified) return false;
      if (filterOpenNow) {
        if (!c.open_status || !/open/i.test(c.open_status)) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      if (centerSortBy === 'distance') {
        if (a.calculatedDistance === null && b.calculatedDistance === null) return 0;
        if (a.calculatedDistance === null) return 1;
        if (b.calculatedDistance === null) return -1;
        return a.calculatedDistance - b.calculatedDistance;
      }
      if (centerSortBy === 'rating') {
        const rA = a.google_rating || a.rating || 0;
        const rB = b.google_rating || b.rating || 0;
        const cA = a.google_review_count || a.review_count || 0;
        const cB = b.google_review_count || b.review_count || 0;
        return rB - rA || cB - cA;
      }
      if (centerSortBy === 'reviews') {
        const cA = a.google_review_count || a.review_count || 0;
        const cB = b.google_review_count || b.review_count || 0;
        return cB - cA;
      }
      if (centerSortBy === 'alpha') {
        return a.name.localeCompare(b.name);
      }
      if (a.is_verified !== b.is_verified) return b.is_verified ? 1 : -1;
      const rA = a.google_rating || a.rating || 0;
      const rB = b.google_rating || b.rating || 0;
      return rB - rA;
    });

    return result;
  }, [centersWithDistance, centerSearchQuery, selectedArea, filterVerified, filterOpenNow, centerSortBy]);

  // Group by area when viewing All Areas without query
  const isGroupingByArea = selectedArea === 'All Areas' && !centerSearchQuery && centerSortBy === 'recommended';
  const groupedCenters = useMemo(() => {
    if (!isGroupingByArea) return null;
    const groups = {};
    filteredCenters.forEach(c => {
      const a = c.area || 'Rajshahi';
      if (!groups[a]) groups[a] = [];
      groups[a].push(c);
    });
    return groups;
  }, [isGroupingByArea, filteredCenters]);

  // Booking handlers
  const handleToggleTest = (test) => {
    const isMatch = (t) => t.name === test.name || (t.id && test.id && t.id === test.id);
    const exists = selectedTests.find(isMatch);
    if (exists) {
      setSelectedTests(selectedTests.filter(t => !isMatch(t)));
    } else {
      setSelectedTests([...selectedTests, test]);
    }
  };

  const handleStartBookingForCenter = (center) => {
    setSelectedCenter({
      id: center._id || center.id,
      name: center.name,
      area: center.area || 'Rajshahi',
      address: center.address || `${center.area}, Rajshahi`,
      phone: center.phone,
      homeCollectionFee: 150,
      openStatus: center.open_status || center.visiting_hours || 'Open Today',
      tests: center.diagnostic_tests && center.diagnostic_tests.length > 0
        ? center.diagnostic_tests.map((t, idx) => ({
            id: t._id || `dt-${idx}`,
            name: t.name,
            category: t.category || 'Diagnostic Test',
            price: t.fee,
            fee: t.fee,
            sample: 'Clinical Sample',
            preparation: t.preparation || 'No special fasting needed',
            turnaround: 'Same Day'
          }))
        : DEFAULT_TESTS
    });
    handleTabChange('booking');
    setBookingConfirmed(null);
    if (detailModalCenter) setDetailModalCenter(null);
    if (compareModalTest) setCompareModalTest(null);
  };

  const handleBookTestDirectly = (test, preferredCenter = null) => {
    if (preferredCenter) {
      handleStartBookingForCenter(preferredCenter);
      setSelectedTests([test]);
    } else {
      setSelectedTests([test]);
      handleTabChange('booking');
    }
    if (compareModalTest) setCompareModalTest(null);
  };

  const testsSubtotal = selectedTests.reduce((acc, t) => acc + (t.price || t.fee || 0), 0);
  const collectionFee = isHomeCollection ? (selectedCenter?.homeCollectionFee || 150) : 0;
  const total = testsSubtotal + collectionFee;

  const handleBookDiagnostic = () => {
    const effectiveCenter = selectedCenter || (centers && centers.length > 0 ? {
      id: centers[0]._id || centers[0].id,
      name: centers[0].name,
      area: centers[0].area || 'Rajshahi',
      address: centers[0].address || `${centers[0].area}, Rajshahi`,
      phone: centers[0].phone || '01711000005',
      homeCollectionFee: 150,
      tests: DEFAULT_TESTS
    } : DEFAULT_CENTER);

    if (!selectedCenter) {
      setSelectedCenter(effectiveCenter);
    }

    if (selectedTests.length === 0) {
      setBookingError(isBangla ? 'অনুগ্রহ করে অন্তত একটি টেস্ট নির্বাচন করুন।' : 'Please select at least one diagnostic test.');
      return;
    }

    const activeName = patientName.trim() || user?.name || '';
    const activePhone = patientPhone.trim() || user?.phone || '';
    const activeAddress = collectionAddress.trim() || user?.address || '';

    // If contact info or home address is missing: open Auth / Guest Details modal
    if (!activeName || !activePhone || (isHomeCollection && !activeAddress)) {
      setBookingError('');
      setShowAuthModal(true);
      return;
    }

    setBookingError('');
    setShowPaymentModal(true);
  };

  const handleExecutePaymentAndConfirm = async () => {
    try {
      setBookingError('');
      setPaymentProcessing(true);
      const activeName = patientName.trim() || user?.name || '';
      const activePhone = patientPhone.trim() || user?.phone || mobilePaymentNumber.trim() || '';
      const activeAddress = isHomeCollection ? (collectionAddress.trim() || user?.address || 'Rajshahi') : (selectedCenter.address || 'Rajshahi');

      if (!activeName || !activePhone) {
        setBookingError(isBangla ? 'রোগীর নাম এবং মোবাইল নম্বর আবশ্যক।' : 'Patient name and mobile number are required.');
        return;
      }

      if (paymentMethod !== 'cod') {
        const payRes = await paymentsAPI.initiateDiagnosticSslCommerz({
          centerId: selectedCenter?._id || selectedCenter?.id,
          centerName: selectedCenter?.name,
          tests: selectedTests.map(t => ({
            id: t._id || t.id,
            name: t.name,
            fee: Number(t.price || t.fee || 0)
          })),
          isHomeCollection,
          preferredDate,
          preferredTime,
          patientName: activeName,
          patientPhone: activePhone,
          patientEmail: patientEmail.trim() || user?.email || '',
          collectionAddress: activeAddress
        });

        const gatewayUrl = payRes?.data?.gatewayPageUrl || payRes?.data?.paymentUrl;
        if (!gatewayUrl) {
          throw new Error(isBangla ? 'SSLCommerz গেটওয়ে URL পাওয়া যায়নি।' : 'SSLCommerz gateway URL unavailable.');
        }

        if (payRes?.data?.transactionId && typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(
              `niramoy_diag_pending_${payRes.data.transactionId}`,
              JSON.stringify({
                centerName: selectedCenter?.name,
                patientName: activeName,
                patientPhone: activePhone,
                collectionAddress: activeAddress,
                tests: selectedTests.map(t => ({ name: t.name, fee: t.price || t.fee || 0 })),
                isHomeCollection,
                preferredDate,
                preferredTime,
                totalAmount: payRes?.data?.amount ?? total
              })
            );
          } catch (_) {}
        }

        window.location.href = gatewayUrl;
        return;
      }

      const codRes = await paymentsAPI.initiateServiceBooking({
        serviceType: 'diagnostic_test',
        centerId: selectedCenter?._id || selectedCenter?.id,
        facilityName: selectedCenter?.name,
        facilityAddress: selectedCenter?.address,
        tests: selectedTests.map(t => ({ name: t.name, fee: Number(t.price || t.fee || 0) })),
        items: selectedTests.map(t => ({ name: t.name, fee: Number(t.price || t.fee || 0) })),
        isHomeService: isHomeCollection,
        preferredDate,
        preferredTime,
        address: activeAddress,
        patientName: activeName,
        patientPhone: activePhone,
        patientEmail: patientEmail.trim() || user?.email || '',
        amount: total,
        paymentMethod: 'cod'
      });

      const bookingId = codRes?.data?.bookingRef || `DIAG-${Date.now().toString().slice(-6)}`;
      const newBooking = {
        id: bookingId,
        centerName: selectedCenter.name,
        patientName: activeName,
        patientPhone: activePhone,
        collectionAddress: activeAddress,
        tests: selectedTests.map(t => ({ name: t.name, fee: t.price || t.fee || 0 })),
        isHomeCollection,
        preferredDate,
        preferredTime,
        totalAmount: total,
        paymentMethod: 'cod',
        paymentStatus: isBangla ? 'নগদ সংগ্রহকালে প্রদেয়' : 'Cash on Collection',
        transactionId: 'COD-DIRECT',
        date: new Date().toISOString().split('T')[0],
        status: 'Confirmed'
      };

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (_) {}

      setBookingConfirmed(newBooking);
      setShowPaymentModal(false);
    } catch (err) {
      setBookingError(err.message || (isBangla ? 'SSLCommerz পেমেন্ট সেশন শুরু করা যায়নি।' : 'Failed to initialize SSLCommerz payment session.'));
    } finally {
      setPaymentProcessing(false);
    }
  };

  return (
    <div className="diag-page-container space-y-6">
      {/* ═══ 1. MODERN AIRY DIAGNOSTICS HERO ═══ */}
      <div
        style={{
          borderRadius: '28px',
          padding: '36px 36px 40px',
          background: 'linear-gradient(135deg, #f0fdfa 0%, #ecfeff 45%, #f8fafc 100%)',
          border: '1px solid rgba(13, 124, 110, 0.16)',
          boxShadow: '0 12px 35px -8px rgba(13, 124, 110, 0.08), 0 4px 12px rgba(15, 23, 42, 0.03)',
          position: 'relative',
          overflow: 'hidden'
        }}
      >
        {/* Subtle decorative background gradient glow */}
        <div style={{
          position: 'absolute', top: -60, right: -60, width: 280, height: 280,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(13, 124, 110, 0.08) 0%, transparent 70%)',
          pointerEvents: 'none'
        }} />

        <div className="niramoy-hero-split" style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.95fr', alignItems: 'center', gap: '32px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '9999px',
                background: '#ffffff',
                color: '#0d7c6e',
                border: '1px solid rgba(13, 124, 110, 0.22)',
                fontSize: '0.78rem',
                fontWeight: 800,
                letterSpacing: '0.03em',
                boxShadow: '0 2px 6px rgba(13, 124, 110, 0.06)'
              }}>
                <Sparkles size={14} color="#0d7c6e" />
                {isBangla ? '১৭০+ নিবন্ধিত ও যাচাইকৃত ল্যাব' : '170+ Verified Pathology Labs'}
              </span>

              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: '9999px',
                background: '#ffffff',
                color: '#0284c7',
                border: '1px solid rgba(2, 132, 199, 0.22)',
                fontSize: '0.78rem',
                fontWeight: 800,
                letterSpacing: '0.03em',
                boxShadow: '0 2px 6px rgba(2, 132, 199, 0.06)'
              }}>
                <CheckCircle2 size={14} color="#0284c7" />
                {isBangla ? 'স্বচ্ছ মূল্যতালিকা ও প্রস্তুতি নির্দেশিকা' : 'Transparent Pricing & Preparation'}
              </span>
            </div>

            <h1 style={{
              fontSize: 'clamp(1.9rem, 3.4vw, 2.6rem)',
              fontWeight: 900,
              fontFamily: 'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
              color: '#0f2a42',
              lineHeight: 1.18,
              letterSpacing: '-0.03em',
              margin: '0 0 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <Activity size={32} style={{ color: '#0d7c6e', flexShrink: 0 }} />
              <span>
                {isBangla ? 'নিরাময় ডায়াগনস্টিক ও প্যাথলজি হাব' : 'Niramoy Diagnostics & Pathology Hub'}
              </span>
            </h1>

            <p style={{
              fontSize: '0.96rem',
              color: '#475569',
              lineHeight: 1.65,
              margin: '0 0 20px',
              fontWeight: 500
            }}>
              {isBangla
                ? 'রাজশাহীর ১০০+ শীর্ষ ল্যাবের প্যাথলজি টেস্ট অনুসন্ধান করুন, টেস্টের প্রস্তুতি ও ফি তুলনা করুন এবং হোম স্যাম্পল কালেকশন নিশ্চিত করুন।'
                : 'Search certified medical tests across Rajshahi, compare laboratory test fees, review sample preparations, and request verified home sample collection.'}
            </p>

            {/* Quick GPS Location & Common Test Shortcuts */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <button
                onClick={handleRequestLocation}
                disabled={locating}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '11px 22px',
                  borderRadius: '12px',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                  background: userLocation ? 'rgba(13, 124, 110, 0.15)' : '#0d7c6e',
                  color: userLocation ? '#0d7c6e' : '#ffffff',
                  border: userLocation ? '1.5px solid #0d7c6e' : 'none',
                  cursor: 'pointer',
                  boxShadow: userLocation ? 'none' : '0 4px 14px rgba(13, 124, 110, 0.25)',
                  transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                }}
              >
                <Compass size={17} className={locating ? 'animate-spin' : ''} />
                <span>
                  {locating
                    ? (isBangla ? 'অবস্থান খোঁজা হচ্ছে...' : 'Locating GPS...')
                    : userLocation
                    ? (userLocation.source === 'preset'
                      ? (isBangla ? `✓ ${userLocation.labelBn}` : `✓ Near ${userLocation.labelEn}`)
                      : (isBangla ? '✓ নিকটবর্তী দূরত্ব সক্রিয়' : '✓ Live GPS Distance'))
                    : (isBangla ? 'আমার অবস্থান ব্যবহার করুন' : 'Share My Location')}
                </span>
              </button>

              {userLocation && (
                <button
                  onClick={() => { clearSavedLocation(); setUserLocation(null); setCenterSortBy('recommended'); }}
                  title="Reset location"
                  style={{
                    padding: '11px 18px',
                    borderRadius: '12px',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    background: '#FFFFFF',
                    color: '#64748b',
                    border: '1.5px solid #e2e8f0',
                    cursor: 'pointer'
                  }}
                >
                  {isBangla ? 'রিসেট' : 'Reset'}
                </button>
              )}
            </div>
          </div>

          {/* High-Resolution Diagnostic Lab Visual Right Column with 1s Smooth Crossfade Animation */}
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
            <div style={{ maxWidth: '480px', width: '100%' }}>
              <HeroImageCrossfade
                images={DIAGNOSTIC_CAROUSEL_IMAGES}
                aspectRatio="16 / 10"
                interval={4500}
                duration={1000}
                badgeIcon={ShieldCheck}
              />
            </div>

            {/* 4 Clean Luminous Stat Badges */}
            <div className="niramoy-4col-to-2col" style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '8px',
              width: '100%',
              maxWidth: '480px'
            }}>
              {[
                { label: isBangla ? 'যাচাইকৃত ল্যাব' : 'Verified Labs', val: '170+', color: '#087F8C' },
                { label: isBangla ? 'মেডিকেল টেস্ট' : 'Medical Tests', val: '80+', color: '#1677C8' },
                { label: isBangla ? 'এমআরআই ও সিটি' : 'MRI & Imaging', val: '14+', color: '#20B486' },
                { label: isBangla ? 'হোম স্যাম্পল' : 'Home Sample', val: '24/7', color: '#7C3AED' }
              ].map(s => (
                <div key={s.label} style={{
                  background: '#FFFFFF',
                  borderRadius: '12px',
                  padding: '8px 10px',
                  textAlign: 'center',
                  border: '1px solid rgba(8, 127, 140, 0.14)',
                  boxShadow: '0 2px 6px rgba(8, 127, 140, 0.04)'
                }}>
                  <div style={{ fontSize: '1.05rem', fontWeight: 900, color: s.color, lineHeight: 1.1 }}>{s.val}</div>
                  <div style={{ fontSize: '0.64rem', fontWeight: 700, color: '#627D98', marginTop: 2, whiteSpace: 'nowrap' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Location Notice / Error Alert & Rajshahi Area Fallback */}
        <LocationFallbackBar
          errorMessage={locationError}
          isBangla={isBangla}
          locating={locating}
          onRetryGps={handleRequestLocation}
          onSelectPreset={handleSelectAreaPreset}
          onDismiss={() => setLocationError(null)}
          activePresetId={userLocation?.presetId || null}
        />
      </div>

      {/* ═══ 2. MODERN FLOATING CAPSULE TABS ═══ */}
      <div className="diag-nav-tabs-wrapper">
        <button
          type="button"
          onClick={() => handleTabChange('tests')}
          className={`diag-nav-tab-btn ${activeTab === 'tests' ? 'active' : ''}`}
        >
          <TestTube2 size={16} />
          <span>{isBangla ? 'টেস্ট খুঁজুন ও ফি তুলনা' : 'Find Tests & Compare Prices'}</span>
          <span className="diag-nav-tab-badge">
            {formatNumber(testsCatalog.length || 21)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('directory')}
          className={`diag-nav-tab-btn ${activeTab === 'directory' ? 'active' : ''}`}
        >
          <Building2 size={16} />
          <span>{isBangla ? 'ডায়াগনস্টিক সেন্টার ডিরেক্টরি' : 'Browse Diagnostic Centers'}</span>
          <span className="diag-nav-tab-badge">
            {formatNumber(centers.length || 191)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('booking')}
          className={`diag-nav-tab-btn ${activeTab === 'booking' ? 'active' : ''}`}
        >
          <Calendar size={16} />
          <span>{isBangla ? 'টেস্ট বুকিং ও হোম কালেকশন' : 'Book Lab & Home Collection'}</span>
        </button>
      </div>

      {/* ═══ TAB 1: FIND TESTS & COMPARE PRICES ═══ */}
      {activeTab === 'tests' && (
        <div className="space-y-6">
          {/* Luminous Search Bar & Integrated Filter Panel */}
          <div className="diag-filter-panel">
            {/* 1. Search Bar */}
            <div className="diag-search-input-box">
              <Search size={19} className="diag-search-icon" />
              <input
                type="text"
                placeholder={
                  isBangla
                    ? 'টেস্টের নাম দিয়ে খুঁজুন (যেমন CBC, লিপিড প্রোফাইল, HbA1c, ক্রিয়েটিনিন, এক্স-রে, ইউএসজি)...'
                    : 'Search test name or acronym (e.g. CBC, Lipid Profile, HbA1c, Creatinine, X-Ray, USG)...'
                }
                value={testSearchQuery}
                onChange={e => setTestSearchQuery(e.target.value)}
              />
              {testSearchQuery && (
                <button
                  type="button"
                  onClick={() => setTestSearchQuery('')}
                  className="diag-search-clear-btn"
                  title="Clear search"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            {/* 2. Quick Search Keyword Chips */}
            <div className="diag-quick-chips">
              <span className="diag-quick-chip-label">
                {isBangla ? 'জনপ্রিয় সার্চ:' : 'Quick Search:'}
              </span>
              {[
                { label: 'CBC', q: 'CBC' },
                { label: 'Lipid Profile', q: 'Lipid' },
                { label: 'HbA1c', q: 'HbA1c' },
                { label: 'Creatinine', q: 'Creatinine' },
                { label: 'Chest X-Ray', q: 'X-Ray' },
                { label: 'USG Abdomen', q: 'Ultrasonography' },
                { label: 'ECG', q: 'ECG' },
                { label: 'Full Body Checkup', q: 'Full Body' },
                { label: 'Thyroid', q: 'Thyroid' },
                { label: 'Dengue', q: 'Dengue' }
              ].map(chip => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setTestSearchQuery(chip.q)}
                  className="diag-quick-chip-btn"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* 3. Category Horizontal Slider */}
            <div className="diag-category-slider-wrapper">
              <div className="diag-category-header">
                <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                  <Layers size={14} className="text-teal-600" />
                  {isBangla ? 'ক্যাটাগরি নির্বাচন করুন:' : 'Filter by Category:'}
                </span>
                {selectedTestCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedTestCategory('all')}
                    className="text-xs font-bold text-teal-700 hover:underline"
                  >
                    {isBangla ? 'সকল ক্যাটাগরি দেখুন' : 'Show All Categories'}
                  </button>
                )}
              </div>

              <div className="diag-category-slider">
                {CATEGORIES_LIST.map(cat => {
                  const Icon = cat.icon || TestTube2;
                  const isSelected = selectedTestCategory === cat.key;
                  const count = cat.key === 'all'
                    ? testsCatalog.length
                    : (testCategoryCounts[cat.key] || 0);

                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setSelectedTestCategory(cat.key)}
                      className={`diag-cat-pill ${isSelected ? 'active' : ''}`}
                    >
                      <Icon size={14} />
                      <span>{isBangla ? cat.nameBn : cat.name}</span>
                      <span className="diag-cat-pill-count">
                        {formatNumber(count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Filter and Sort Toolbar */}
            <div className="diag-control-toolbar">
              <div className="diag-toolbar-left">
                {/* Sort selector */}
                <div className="diag-select-control">
                  <span className="diag-select-label">{isBangla ? 'সাজান:' : 'Sort by:'}</span>
                  <select
                    value={testSortBy}
                    onChange={e => setTestSortBy(e.target.value)}
                    className="diag-styled-select"
                  >
                    <option value="popular">{isBangla ? 'জনপ্রিয়তা ও প্রাপ্যতা' : 'Most Available First'}</option>
                    <option value="price_asc">{isBangla ? 'ফি: সর্বনিম্ন আগে' : 'Price: Low to High'}</option>
                    <option value="price_desc">{isBangla ? 'ফি: সর্বোচ্চ আগে' : 'Price: High to Low'}</option>
                    <option value="alpha">{isBangla ? 'নাম: বর্ণানুক্রমিক (A-Z)' : 'Alphabetical (A-Z)'}</option>
                  </select>
                </div>

                {/* Max Price quick filter */}
                <div className="diag-select-control">
                  <span className="diag-select-label">{isBangla ? 'সর্বোচ্চ ফি:' : 'Max Fee:'}</span>
                  <select
                    value={testMaxPrice}
                    onChange={e => setTestMaxPrice(e.target.value)}
                    className="diag-styled-select"
                  >
                    <option value="">{isBangla ? 'যে কোনো ফি' : 'Any Fee'}</option>
                    <option value="500">৳500 এর মধ্যে</option>
                    <option value="1000">৳1,000 এর মধ্যে</option>
                    <option value="1500">৳1,500 এর মধ্যে</option>
                    <option value="2500">৳2,500 এর মধ্যে</option>
                  </select>
                </div>

                {/* Home Sample Collection Quick Filter Toggle */}
                <button
                  type="button"
                  onClick={() => setFilterHomeOnly(!filterHomeOnly)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '10px',
                    fontSize: '0.80rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    background: filterHomeOnly ? 'rgba(13, 124, 110, 0.12)' : '#f8fafc',
                    color: filterHomeOnly ? '#0d7c6e' : '#334155',
                    border: filterHomeOnly ? '1.5px solid #0d7c6e' : '1.5px solid #cbd5e1',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <span>🏡</span>
                  <span>{filterHomeOnly ? '✓ ' : ''}{isBangla ? 'হোম স্যাম্পল কালেকশন' : 'Home Collection Only'}</span>
                </button>
              </div>

              {/* Reset & Live Results Count */}
              <div className="flex items-center gap-3">
                {(testSearchQuery || selectedTestCategory !== 'all' || testMaxPrice || filterHomeOnly || testSortBy !== 'popular') && (
                  <button
                    type="button"
                    onClick={() => {
                      setTestSearchQuery('');
                      setSelectedTestCategory('all');
                      setTestMaxPrice('');
                      setFilterHomeOnly(false);
                      setTestSortBy('popular');
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-teal-700 hover:underline"
                  >
                    {isBangla ? 'ফিল্টার রিসেট' : 'Reset Filters'}
                  </button>
                )}

                <span className="diag-results-counter">
                  {isBangla
                    ? `${formatNumber(filteredTests.length)}টি টেস্ট ও প্যাকেজ পাওয়া গেছে`
                    : `${filteredTests.length} Test${filteredTests.length !== 1 ? 's' : ''} & Packages Found`}
                </span>
              </div>
            </div>
          </div>

          {/* Tests Grid */}
          {testsLoading ? (
            <div className="diag-tests-grid">
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div
                  key={i}
                  style={{
                    background: '#FFFFFF',
                    border: '1.5px solid #e2e8f0',
                    borderRadius: '22px',
                    padding: '24px',
                    height: '260px',
                    opacity: 0.6,
                    animation: 'pulse 1.5s infinite'
                  }}
                />
              ))}
            </div>
          ) : filteredTests.length === 0 ? (
            <div
              className="text-center space-y-4"
              style={{
                borderRadius: '24px',
                padding: '70px 24px',
                background: '#FFFFFF',
                border: '1.5px solid #e2e8f0',
                boxShadow: 'var(--diag-shadow-sm)'
              }}
            >
              <TestTube2 size={48} style={{ opacity: 0.35, margin: '0 auto', color: '#0d7c6e' }} />
              <h3 className="font-extrabold text-lg text-slate-800">
                {isBangla ? 'কোনো ডায়াগনস্টিক টেস্ট মেলেনি' : 'No diagnostic tests match your criteria'}
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {isBangla ? 'বানান বা সার্চ কিওয়ার্ড পরিবর্তন করে অথবা ক্যাটাগরি রিসেট করে পুনরায় চেষ্টা করুন।' : 'Try adjusting your search terms, changing the maximum fee limit, or clearing the active category filters.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setTestSearchQuery('');
                  setSelectedTestCategory('all');
                  setTestMaxPrice('');
                  setFilterHomeOnly(false);
                  setTestSortBy('popular');
                }}
                className="diag-btn-book"
                style={{ margin: '8px auto 0', padding: '10px 22px' }}
              >
                {isBangla ? 'সকল টেস্ট দেখুন' : 'View All Tests'}
              </button>
            </div>
          ) : (
            <div className="diag-tests-grid">
              {filteredTests.map((test, idx) => {
                const CategoryIcon = CATEGORY_ICONS[test.categoryKey] || TestTube2;
                const minPrice = test.minFee || test.price || 0;
                const maxPrice = test.maxFee || test.price || 0;
                const centersCount = test.centersCount || (test.centers?.length || centers.length || 191);
                const isPackage = test.isPackage || test.categoryKey === 'package';
                const canHomeCollect = !/imaging|x-?ray|ultrasound|ecg|echo|scan/i.test(test.sampleType || '');

                return (
                  <div
                    key={test.name || idx}
                    className={`diag-test-card ${isPackage ? 'is-package' : ''}`}
                  >
                    <div>
                      {/* Popular Package Ribbon */}
                      {isPackage && (
                        <div className="diag-package-ribbon">
                          ⭐ {isBangla ? 'জনপ্রিয় হেলথ প্যাকেজ' : 'Health Package'}
                        </div>
                      )}

                      {/* Category Badge & Sample Type */}
                      <div className="diag-card-top-badges">
                        <span className={`diag-category-badge ${test.categoryKey || 'general'}`}>
                          <CategoryIcon size={13} />
                          <span>{test.category || 'Diagnostic'}</span>
                        </span>

                        <span className="diag-sample-badge">
                          {test.sampleType || 'Clinical Sample'}
                        </span>

                        {canHomeCollect && (
                          <span className="diag-home-collect-pill">
                            🏡 {isBangla ? 'হোম কালেকশন' : 'Home Sample'}
                          </span>
                        )}
                      </div>

                      {/* Test Title */}
                      <h3 className="diag-test-title">
                        {test.name}
                      </h3>

                      {/* Test Description / Parameters */}
                      {test.description && (
                        <p className="diag-test-desc">
                          {test.description}
                        </p>
                      )}

                      {/* Preparation & Turnaround Info Grid */}
                      <div className="diag-meta-grid">
                        <div className="diag-meta-item">
                          <Info size={14} className="diag-meta-icon text-teal-600" />
                          <span>
                            <strong>{isBangla ? 'প্রস্তুতি:' : 'Prep:'}</strong>{' '}
                            {test.preparation || (isBangla ? 'সাধারণ নিয়মে স্যাম্পল প্রদান করা যাবে' : 'Standard sample guidelines apply')}
                          </span>
                        </div>

                        <div className="diag-meta-item">
                          <Clock size={14} className="diag-meta-icon text-emerald-600" />
                          <span>
                            <strong>{isBangla ? 'রিপোর্ট:' : 'Report:'}</strong>{' '}
                            {test.turnaround || 'Same Day (Digital)'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Price & Center Availability Footer */}
                    <div className="diag-card-footer">
                      <div className="diag-price-strip">
                        <div>
                          <div className="diag-rate-label">
                            {isBangla ? 'যাচাইকৃত ল্যাব রেট' : 'Standard Rate'}
                          </div>
                          <div className="diag-rate-amount">
                            {minPrice === maxPrice
                              ? formatCurrency(minPrice)
                              : `${formatCurrency(minPrice)} - ${formatCurrency(maxPrice)}`}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="diag-labs-availability">
                            ✓ {isBangla ? `${formatNumber(centersCount)}টি ল্যাবে উপলব্ধ` : `${centersCount} Labs Available`}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="diag-card-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareModalTest(test);
                            setCompareAreaFilter('All Areas');
                          }}
                          className="diag-btn-compare"
                        >
                          <Building2 size={14} />
                          <span>{isBangla ? 'ফি ও ল্যাব তুলনা' : 'Compare Labs'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleBookTestDirectly(test)}
                          className="diag-btn-book"
                        >
                          <TestTube2 size={14} />
                          <span>{isBangla ? 'টেস্ট বুক করুন' : 'Book Test'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══ TAB 2: BROWSE DIAGNOSTIC CENTERS DIRECTORY ═══ */}
      {activeTab === 'directory' && (
        <div className="space-y-6">
          {/* Summary Stats Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
            {[
              { label: isBangla ? 'মোট ডায়াগনস্টিক' : 'Total Centers', value: formatNumber(centers.length), color: 'var(--primary)' },
              { label: isBangla ? 'যাচাইকৃত অবস্থান' : 'Verified Coordinates', value: formatNumber(centers.filter(c => c.latitude).length), color: '#10b981' },
              { label: isBangla ? 'গুগল রেটিংসহ' : 'Rated Facilities', value: formatNumber(centers.filter(c => c.google_rating).length), color: '#f59e0b' },
              { label: isBangla ? 'আওতাভুক্ত এলাকা' : 'Mapped Areas', value: formatNumber(availableAreas.length - 1), color: '#3b82f6' }
            ].map(s => (
              <div
                key={s.label}
                style={{
                  background: 'var(--bg-card)',
                  border: '1.5px solid var(--border-default)',
                  borderRadius: '14px',
                  padding: '14px 16px'
                }}
              >
                <div style={{ fontSize: '1.45rem', fontWeight: 900, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 700, marginTop: '2px' }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Area Filter Tabs / Horizontal Pills */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.80rem', fontWeight: 800, color: 'var(--diag-text-main)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={15} style={{ color: 'var(--diag-primary)' }} />
                {isBangla ? 'এলাকা অনুযায়ী ফিল্টার করুন:' : 'Browse by Area / Neighborhood:'}
              </span>
              {selectedArea !== 'All Areas' && (
                <button
                  type="button"
                  onClick={() => setSelectedArea('All Areas')}
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    color: 'var(--diag-primary)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    textDecoration: 'underline'
                  }}
                >
                  {isBangla ? 'সকল এলাকা দেখুন' : 'View All Areas'}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px', scrollbarWidth: 'thin' }}>
              {availableAreas.map(area => {
                const isSelected = selectedArea === area;
                const count = area === 'All Areas' ? centers.length : (areaCounts[area] || 0);

                return (
                  <button
                    key={area}
                    onClick={() => setSelectedArea(area)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '999px',
                      fontSize: '0.80rem',
                      fontWeight: isSelected ? 800 : 600,
                      whiteSpace: 'nowrap',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
                      background: isSelected ? 'linear-gradient(135deg, #0d7c6e 0%, #0284c7 100%)' : '#FFFFFF',
                      color: isSelected ? '#FFFFFF' : '#334155',
                      border: isSelected ? '1.5px solid #0d7c6e' : '1.5px solid #e2e8f0',
                      boxShadow: isSelected ? '0 4px 12px rgba(13, 124, 110, 0.22)' : '0 1px 3px rgba(0,0,0,0.04)'
                    }}
                  >
                    <span>{area === 'All Areas' ? (isBangla ? 'সকল এলাকা' : 'All Areas') : area}</span>
                    <span
                      style={{
                        padding: '1px 8px',
                        borderRadius: '999px',
                        fontSize: '0.70rem',
                        fontWeight: 800,
                        background: isSelected ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                        color: isSelected ? '#FFFFFF' : '#64748b'
                      }}
                    >
                      {formatNumber(count)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search, Sort & Toggle Toolbar */}
          <div
            style={{
              background: 'var(--bg-card)',
              border: '1.5px solid var(--border-default)',
              borderRadius: '18px',
              padding: '16px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            {/* Search Input */}
            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)'
                }}
              />
              <input
                type="text"
                placeholder={
                  isBangla
                    ? 'ডায়াগনস্টিক সেন্টারের নাম, এলাকা (যেমন লক্ষ্মীপুর, কাজলা), বা ফোন নম্বর দিয়ে খুঁজুন...'
                    : 'Search diagnostic centers by name, area (e.g. Laxmipur, Kazla), or phone...'
                }
                value={centerSearchQuery}
                onChange={e => setCenterSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '11px 14px 11px 40px',
                  borderRadius: '10px',
                  fontSize: '0.88rem',
                  fontWeight: 500,
                  background: 'var(--bg-badge)',
                  color: 'var(--text-primary)',
                  border: '1.5px solid var(--border-default)',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
              {centerSearchQuery && (
                <button
                  onClick={() => setCenterSearchQuery('')}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer'
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Filter Pills & Sort Row */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              {/* Sort By Dropdown */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  {isBangla ? 'সাজান:' : 'Sort by:'}
                </span>
                <select
                  value={centerSortBy}
                  onChange={e => setCenterSortBy(e.target.value)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    background: 'var(--bg-badge)',
                    color: 'var(--text-primary)',
                    border: '1.5px solid var(--border-default)',
                    cursor: 'pointer'
                  }}
                >
                  <option value="recommended">{isBangla ? 'যাচাইকৃত ও রেকমেন্ডেড' : 'Recommended & Verified'}</option>
                  <option value="distance" disabled={!userLocation}>
                    {isBangla ? 'দূরত্ব: নিকটতম আগে' : 'Distance: Nearest First'} {!userLocation ? `(${isBangla ? 'অবস্থান দিন' : 'requires GPS'})` : ''}
                  </option>
                  <option value="rating">{isBangla ? 'রেটিং: সর্বোচ্চ আগে' : 'Rating: High to Low'}</option>
                  <option value="reviews">{isBangla ? 'রিভিউ: সর্বাধিক রিভিউ' : 'Reviews: Most Reviewed'}</option>
                  <option value="alpha">{isBangla ? 'নাম: বর্ণানুক্রমিক (A-Z)' : 'Name: Alphabetical'}</option>
                </select>
              </div>

              {/* Open Now Filter Toggle */}
              <button
                onClick={() => setFilterOpenNow(!filterOpenNow)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  background: filterOpenNow ? 'rgba(16, 185, 129, 0.15)' : 'var(--bg-badge)',
                  color: filterOpenNow ? '#10b981' : 'var(--text-secondary)',
                  border: filterOpenNow ? '1.5px solid #10b981' : '1.5px solid var(--border-default)'
                }}
              >
                {filterOpenNow ? '✓ ' : ''}{isBangla ? 'এখন খোলা আছে' : 'Open Now'}
              </button>

              {/* Verified Filter Toggle */}
              <button
                onClick={() => setFilterVerified(!filterVerified)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  background: filterVerified ? 'rgba(13, 148, 136, 0.15)' : 'var(--bg-badge)',
                  color: filterVerified ? 'var(--primary)' : 'var(--text-secondary)',
                  border: filterVerified ? '1.5px solid var(--primary)' : '1.5px solid var(--border-default)'
                }}
              >
                {filterVerified ? '✓ ' : ''}{isBangla ? 'যাচাইকৃত সেন্টার' : 'Verified Only'}
              </button>

              {/* Clear Filters if active */}
              {(centerSearchQuery || selectedArea !== 'All Areas' || filterVerified || filterOpenNow || centerSortBy !== 'recommended') && (
                <button
                  onClick={() => {
                    setCenterSearchQuery('');
                    setSelectedArea('All Areas');
                    setFilterVerified(false);
                    setFilterOpenNow(false);
                    setCenterSortBy('recommended');
                  }}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '8px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    background: 'transparent',
                    color: 'var(--text-muted)',
                    border: '1px dashed var(--border-default)',
                    cursor: 'pointer'
                  }}
                >
                  {isBangla ? 'ফিল্টার মুছুন' : 'Clear Filters'}
                </button>
              )}

              {/* Result Count */}
              <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                {isBangla
                  ? `${formatNumber(filteredCenters.length)}টি ডায়াগনস্টিক সেন্টার`
                  : `${filteredCenters.length} diagnostic center${filteredCenters.length !== 1 ? 's' : ''}`}
              </span>
            </div>
          </div>

          {/* Diagnostic Centers Content */}
          {centersLoading ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '16px' }}>
              {[1, 2, 3, 4, 5, 6].map(i => (
                <div
                  key={i}
                  style={{
                    background: 'var(--bg-card)',
                    border: '1.5px solid var(--border-default)',
                    borderRadius: '16px',
                    padding: '20px',
                    height: '240px',
                    opacity: 0.6,
                    animation: 'pulse 1.5s infinite'
                  }}
                />
              ))}
            </div>
          ) : filteredCenters.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px 24px',
                background: 'var(--bg-card)',
                borderRadius: '18px',
                border: '1.5px solid var(--border-default)',
                color: 'var(--text-muted)'
              }}
            >
              <Activity size={44} style={{ opacity: 0.3, marginBottom: '14px', margin: '0 auto' }} />
              <p style={{ fontSize: '0.95rem', fontWeight: 700 }}>
                {isBangla ? 'আপনার অনুসন্ধানের সাথে কোনো ডায়াগনস্টিক সেন্টার মেলেনি' : 'No diagnostic centers match your criteria'}
              </p>
              <p style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                {isBangla ? 'অনুসন্ধান বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।' : 'Try adjusting your search query, area selection, or active filters.'}
              </p>
              <button
                onClick={() => {
                  setCenterSearchQuery('');
                  setSelectedArea('All Areas');
                  setFilterVerified(false);
                  setFilterOpenNow(false);
                  setCenterSortBy('recommended');
                }}
                style={{
                  marginTop: '16px',
                  padding: '9px 22px',
                  borderRadius: '10px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  background: 'var(--primary)',
                  color: 'white',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                {isBangla ? 'সকল সেন্টার দেখুন' : 'Show All Centers'}
              </button>
            </div>
          ) : isGroupingByArea && groupedCenters ? (
            <div className="diag-area-section">
              {Object.entries(groupedCenters).map(([areaName, areaList]) => (
                <div key={areaName} className="diag-area-group">
                  <div className="diag-area-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', borderBottom: '1.5px solid var(--border-default)', paddingBottom: '10px' }}>
                    <h2 className="diag-area-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                      <span className="diag-area-dot" style={{ display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%', background: 'var(--diag-primary, #0d7c6e)' }} />
                      <span>{areaName}</span>
                      <span className="diag-area-count-badge" style={{ display: 'inline-block', fontSize: '0.74rem', fontWeight: 700, padding: '2px 9px', borderRadius: '999px', background: 'var(--bg-badge, #f1f5f9)', color: 'var(--text-secondary, #475569)', border: '1px solid var(--border-default, #e2e8f0)' }}>
                        {formatNumber(areaList.length)} {isBangla ? 'টি সেন্টার' : 'centers'}
                      </span>
                    </h2>

                    <button
                      type="button"
                      onClick={() => setSelectedArea(areaName)}
                      className="diag-area-view-btn"
                      style={{
                        background: 'var(--bg-badge, #f1f5f9)',
                        border: '1px solid var(--border-default, #cbd5e1)',
                        borderRadius: '8px',
                        padding: '6px 12px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'var(--diag-primary, #0d7c6e)',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>{isBangla ? 'এই এলাকার সব' : 'View only this area'}</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>

                  <div className="diag-centers-grid">
                    {areaList.map(renderCenterCard)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="diag-centers-grid">
              {filteredCenters.map(renderCenterCard)}
            </div>
          )}
        </div>
      )}

      {/* ═══ TAB 3: BOOK LAB & HOME COLLECTION STEPPER ═══ */}
      {activeTab === 'booking' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Active Diagnostic Center Selector Banner */}
          <div className="diag-booking-banner">
            <div className="diag-booking-banner-top">
              <div>
                <span className="diag-booking-subtext">
                  {isBangla ? 'নির্বাচিত ডায়াগনস্টিক পার্টনার:' : 'Selected Diagnostic Lab:'}
                </span>
                <h2 className="diag-booking-center-name">
                  <Building2 size={22} style={{ color: 'var(--diag-primary)', flexShrink: 0 }} />
                  <span>{selectedCenter ? selectedCenter.name : (isBangla ? 'একটি সেন্টার বেছে নিন' : 'Choose a Center')}</span>
                </h2>
                <p className="diag-booking-center-address">
                  {selectedCenter?.address || `${selectedCenter?.area || 'Rajshahi'}, Bangladesh`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleTabChange('directory')}
                className="diag-btn-change-center"
              >
                <span>{isBangla ? 'সেন্টার পরিবর্তন করুন' : 'Change Center'}</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Quick Horizontal Carousel of Diagnostic Centers */}
            <div className="diag-center-carousel">
              {centers.slice(0, 16).map(c => {
                const isSelected = selectedCenter && (selectedCenter.id === (c._id || c.id) || selectedCenter.name === c.name);
                return (
                  <button
                    key={c._id || c.id}
                    type="button"
                    onClick={() => handleStartBookingForCenter(c)}
                    className={`diag-center-chip ${isSelected ? 'active' : ''}`}
                  >
                    <div className="diag-center-chip-name">{c.name}</div>
                    <div className="diag-center-chip-area">📍 {c.area || 'Rajshahi'}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stepper Grid: Left (Test Selection & Patient Info) | Right (Summary & Confirmation) */}
          <div className="diag-booking-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {/* Step 1: Tests Selection */}
              <div className="diag-step-card">
                <div className="diag-step-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '14px' }}>
                  <h3 className="diag-step-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                    <span className="diag-step-number" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%', background: 'var(--diag-primary, #0d7c6e)', color: '#ffffff', fontSize: '0.85rem', fontWeight: 800, flexShrink: 0 }}>1</span>
                    <span>{isBangla ? 'টেস্ট নির্বাচন করুন:' : 'Select Tests to Perform:'}</span>
                  </h3>
                  <span className="diag-step-count-badge" style={{ display: 'inline-block', fontSize: '0.74rem', fontWeight: 700, padding: '2px 9px', borderRadius: '999px', background: 'var(--bg-badge, #f1f5f9)', color: 'var(--text-secondary, #475569)', border: '1px solid var(--border-default, #e2e8f0)' }}>
                    {formatNumber(selectedTests.length)} {isBangla ? 'টি নির্বাচিত' : 'Selected'}
                  </span>
                </div>

                <div className="diag-test-select-list">
                  {(selectedCenter?.tests || DEFAULT_TESTS).map(test => {
                    const isSelected = selectedTests.some(t => t.name === test.name || t.id === test.id);
                    return (
                      <div
                        key={test.id || test.name}
                        onClick={() => handleToggleTest(test)}
                        className={`diag-test-select-item ${isSelected ? 'selected' : ''}`}
                      >
                        <div className="diag-test-select-info">
                          <div className="diag-test-select-name" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span>{test.name}</span>
                            <span className="diag-test-cat-tag" style={{ display: 'inline-block', fontSize: '0.70rem', fontWeight: 700, padding: '2px 7px', borderRadius: '6px', background: '#f1f5f9', color: '#64748b' }}>
                              {test.category || 'Diagnostic'}
                            </span>
                          </div>
                          <div className="diag-test-select-prep">
                            {test.preparation || (isBangla ? 'সাধারণ নির্দেশাবলী' : 'Standard preparation guidelines')}
                          </div>
                        </div>

                        <div className="diag-test-select-action">
                          <span className="diag-test-select-price">
                            {formatCurrency(test.price || test.fee || 500)}
                          </span>
                          <span className={`diag-test-select-btn ${isSelected ? 'selected' : 'unselected'}`}>
                            {isSelected ? (isBangla ? '✓ নির্বাচিত' : '✓ Selected') : (isBangla ? '+ নির্বাচন' : '+ Add')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Mode & Patient Information Form */}
              <div className="diag-step-card">
                <div className="diag-step-header">
                  <h3 className="diag-step-title">
                    <span className="diag-step-number">2</span>
                    <span>{isBangla ? 'পদ্ধতি ও রোগীর বিবরণ:' : 'Collection Mode & Patient Info:'}</span>
                  </h3>
                </div>

                {/* Collection Mode Tabs */}
                <div className="diag-mode-grid">
                  <button
                    type="button"
                    onClick={() => setIsHomeCollection(true)}
                    className={`diag-mode-btn ${isHomeCollection ? 'active' : ''}`}
                  >
                    <span className="diag-mode-icon">🏡</span>
                    <span className="diag-mode-title">{isBangla ? 'হোম স্যাম্পল কালেকশন' : 'Home Sample Collection'}</span>
                    <span className="diag-mode-desc">
                      {isBangla ? 'বাসায় টেকনিশিয়ান আগমন (৳১৫০)' : 'Doorstep phlebotomist (৳150)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsHomeCollection(false)}
                    className={`diag-mode-btn ${!isHomeCollection ? 'active' : ''}`}
                  >
                    <span className="diag-mode-icon">🏥</span>
                    <span className="diag-mode-title">{isBangla ? 'সরাসরি ল্যাব পরিদর্শন' : 'Direct Lab Visit'}</span>
                    <span className="diag-mode-desc">
                      {isBangla ? 'ল্যাবে গিয়ে স্যাম্পল প্রদান (৳০)' : 'Walk in to certified lab (৳0)'}
                    </span>
                  </button>
                </div>

                {/* Patient Form Fields */}
                <div className="diag-patient-form-grid">
                  <div className="diag-form-group">
                    <label className="diag-form-label">
                      {isBangla ? 'রোগীর পূর্ণ নাম *' : 'Patient Full Name *'}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Tanvir Ahmed"
                      value={patientName}
                      onChange={e => setPatientName(e.target.value)}
                      className="diag-form-input"
                    />
                  </div>

                  <div className="diag-form-group">
                    <label className="diag-form-label">
                      {isBangla ? 'মোবাইল / WhatsApp নম্বর *' : 'Contact / WhatsApp Number *'}
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 01712345678"
                      value={patientPhone}
                      onChange={e => setPatientPhone(e.target.value)}
                      className="diag-form-input"
                    />
                  </div>

                  <div className="diag-form-group">
                    <label className="diag-form-label">
                      {isBangla ? 'ইমেইল (PDF ভাউচার ও রিপোর্টের জন্য)' : 'Email (for PDF Receipt & Lab Report)'}
                    </label>
                    <input
                      type="email"
                      placeholder={user?.email || 'e.g. patient@gmail.com'}
                      value={patientEmail || user?.email || ''}
                      onChange={e => setPatientEmail(e.target.value)}
                      className="diag-form-input"
                    />
                  </div>

                  <div className="diag-form-group">
                    <label className="diag-form-label">
                      {isBangla ? 'পছন্দের তারিখ *' : 'Preferred Date *'}
                    </label>
                    <input
                      type="date"
                      value={preferredDate}
                      onChange={e => setPreferredDate(e.target.value)}
                      className="diag-form-input"
                    />
                  </div>

                  <div className="diag-form-group">
                    <label className="diag-form-label">
                      {isBangla ? 'পছন্দের সময় *' : 'Preferred Time Slot *'}
                    </label>
                    <select
                      value={preferredTime}
                      onChange={e => setPreferredTime(e.target.value)}
                      className="diag-form-select"
                    >
                      <option value="07:30 AM">07:30 AM (Fasting Sample)</option>
                      <option value="08:30 AM">08:30 AM (Morning)</option>
                      <option value="10:00 AM">10:00 AM</option>
                      <option value="02:00 PM">02:00 PM (Afternoon)</option>
                      <option value="06:00 PM">06:00 PM (Evening)</option>
                    </select>
                  </div>

                  {isHomeCollection && (
                    <div className="diag-form-group full-width">
                      <label className="diag-form-label">
                        {isBangla ? 'স্যাম্পল কালেকশনের ঠিকানা *' : 'Sample Collection Address *'}
                      </label>
                      <textarea
                        rows={2}
                        placeholder={isBangla ? 'বাড়ি নং, রোড নং, এলাকা (যেমন লক্ষ্মীপুর, রাজশাহী)...' : 'House no, road, neighborhood (e.g. Laxmipur, Rajshahi)...'}
                        value={collectionAddress}
                        onChange={e => setCollectionAddress(e.target.value)}
                        className="diag-form-textarea"
                      />
                    </div>
                  )}
                </div>

                {bookingError && (
                  <div style={{
                    padding: '12px 16px',
                    borderRadius: '12px',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#dc2626',
                    fontSize: '0.82rem',
                    fontWeight: 700
                  }}>
                    ⚠️ {bookingError}
                  </div>
                )}
              </div>
            </div>

            {/* Right Summary & Checkout Box */}
            <div>
              <div className="diag-summary-card">
                <div className="diag-summary-header">
                  <h3 className="diag-summary-title">
                    {isBangla ? 'অর্ডার সারাংশ' : 'Order Summary'}
                  </h3>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--diag-primary)' }}>
                    {selectedCenter?.name}
                  </span>
                </div>

                {bookingConfirmed ? (
                  <div
                    className="diag-confirmed-card"
                    style={{
                      padding: '20px',
                      borderRadius: '16px',
                      background: 'rgba(16, 185, 129, 0.08)',
                      border: '1.5px solid rgba(16, 185, 129, 0.25)',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <CheckCircle2 size={42} style={{ color: '#059669', margin: '0 auto' }} />
                    <div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 900, color: 'var(--diag-text-main)', margin: 0 }}>
                        {isBangla ? 'ল্যাব টেস্ট বুকিং সম্পন্ন হয়েছে!' : 'Booking Confirmed!'}
                      </h4>
                      <p style={{ fontSize: '0.74rem', fontFamily: 'monospace', color: '#64748b', marginTop: '4px' }}>
                        Ref: <strong>{bookingConfirmed.id}</strong>
                      </p>
                    </div>

                    <div style={{
                      padding: '12px',
                      borderRadius: '12px',
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      textAlign: 'left',
                      fontSize: '0.76rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}>
                      <div><strong>{isBangla ? 'রোগী:' : 'Patient:'}</strong> {bookingConfirmed.patientName} ({bookingConfirmed.patientPhone})</div>
                      <div><strong>{isBangla ? 'তারিখ ও সময়:' : 'Schedule:'}</strong> {bookingConfirmed.preferredDate} at {bookingConfirmed.preferredTime}</div>
                      <div><strong>{isBangla ? 'মোড:' : 'Mode:'}</strong> {bookingConfirmed.isHomeCollection ? 'Home Sample Collection' : 'Lab Visit'}</div>
                      <div><strong>{isBangla ? 'মোট প্রদেয়:' : 'Total Amount:'}</strong> {formatCurrency(bookingConfirmed.totalAmount)}</div>
                    </div>

                    <p style={{ fontSize: '0.74rem', color: '#64748b', lineHeight: 1.45, margin: 0 }}>
                      {isBangla
                        ? 'আপনার অ্যাপয়েন্টমেন্ট হেলথ টাইমলাইনে সংরক্ষিত হয়েছে। ল্যাব প্রতিনিধি নির্ধারিত সময়ে যোগাযোগ করবেন।'
                        : 'Your lab appointment is logged in your timeline. A laboratory representative will call to confirm dispatch.'}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setBookingConfirmed(null);
                        setPatientName('');
                        setPatientPhone('');
                        setCollectionAddress('');
                      }}
                      className="diag-btn-confirm-order"
                      style={{ marginTop: '6px' }}
                    >
                      {isBangla ? 'আরেকটি টেস্ট বুক করুন' : 'Book Another Test'}
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Selected Tests List */}
                    <div className="diag-summary-selected-list">
                      {selectedTests.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '16px', color: '#94a3b8', fontSize: '0.78rem' }}>
                          {isBangla ? 'কোনো টেস্ট নির্বাচিত হয়নি' : 'No tests selected yet'}
                        </div>
                      ) : (
                        selectedTests.map((t, idx) => (
                          <div key={idx} className="diag-summary-item">
                            <span className="diag-summary-item-name">{t.name}</span>
                            <span className="diag-summary-item-fee">{formatCurrency(t.price || t.fee || 500)}</span>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Breakdown */}
                    <div className="diag-summary-breakdown">
                      <div className="diag-summary-row">
                        <span>{isBangla ? `টেস্টের সাবটোটাল (${formatNumber(selectedTests.length)}টি):` : `Tests Subtotal (${selectedTests.length}):`}</span>
                        <strong>{formatCurrency(testsSubtotal)}</strong>
                      </div>

                      <div className="diag-summary-row">
                        <span>{isBangla ? 'স্যাম্পল কালেকশন চার্জ:' : 'Sample Collection Charge:'}</span>
                        <strong style={{ color: isHomeCollection ? 'var(--diag-text-main)' : '#059669' }}>
                          {isHomeCollection ? formatCurrency(collectionFee) : (isBangla ? 'ফ্রি (৳০)' : 'Free (৳0)')}
                        </strong>
                      </div>

                      <div className="diag-summary-total-row">
                        <span>{isBangla ? 'সর্বমোট প্রদেয়:' : 'Total Payable:'}</span>
                        <span className="diag-summary-total-amount">{formatCurrency(total)}</span>
                      </div>
                    </div>

                    {bookingError && (
                      <div
                        style={{
                          margin: '14px 0 4px',
                          padding: '10px 14px',
                          borderRadius: '10px',
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          color: '#dc2626',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                        <span>{bookingError}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleBookDiagnostic}
                      disabled={selectedTests.length === 0}
                      className="diag-btn-confirm-order"
                    >
                      <CheckCircle2 size={18} />
                      <span>{isBangla ? `বুকিং নিশ্চিত করুন (${formatCurrency(total)})` : `Confirm Booking (${formatCurrency(total)})`}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ RICH CENTER DETAIL MODAL ═══ */}
      {detailModalCenter && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 999999,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px 16px',
            boxSizing: 'border-box',
            overflowY: 'auto'
          }}
          onClick={() => setDetailModalCenter(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              border: '1.5px solid var(--border-default)',
              borderRadius: '24px',
              maxWidth: '680px',
              width: '100%',
              maxHeight: 'min(90vh, 850px)',
              margin: 'auto',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1.5px solid var(--border-default)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
                flexShrink: 0
              }}
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '999px',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: 'rgba(16, 185, 129, 0.1)',
                      color: '#10b981',
                      border: '1px solid rgba(16, 185, 129, 0.25)'
                    }}
                  >
                    📍 {detailModalCenter.area || 'Rajshahi'}
                  </span>

                  {detailModalCenter.is_verified && (
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        background: 'rgba(13, 148, 136, 0.1)',
                        color: 'var(--primary)',
                        border: '1px solid rgba(13, 148, 136, 0.25)'
                      }}
                    >
                      ✓ {isBangla ? 'যাচাইকৃত ডায়াগনস্টিক' : 'Google Maps Verified'}
                    </span>
                  )}

                  {detailModalCenter.open_status && (
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '999px',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        background: /open/i.test(detailModalCenter.open_status) ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        color: /open/i.test(detailModalCenter.open_status) ? '#16a34a' : '#dc2626'
                      }}
                    >
                      {detailModalCenter.open_status}
                    </span>
                  )}
                </div>

                <h2 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                  {detailModalCenter.name}
                </h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {detailModalCenter.address || `${detailModalCenter.area}, Rajshahi, Bangladesh`}
                </p>
              </div>

              <button
                onClick={() => setDetailModalCenter(null)}
                style={{
                  background: 'var(--bg-badge)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '10px',
                  padding: '6px',
                  color: 'var(--text-muted)',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Rating & Reviews Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  background: 'var(--bg-badge)',
                  border: '1px solid var(--border-default)'
                }}
              >
                <div className="flex items-center gap-2">
                  <Star size={18} fill="#f59e0b" color="#f59e0b" />
                  <span style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                    {detailModalCenter.google_rating ? detailModalCenter.google_rating.toFixed(1) : (isBangla ? 'নতুন ল্যাব' : 'Verified Facility')}
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {detailModalCenter.google_review_count ? `(${formatNumber(detailModalCenter.google_review_count)} ${isBangla ? 'টি গুগল রিভিউ' : 'Google Reviews'})` : ''}
                  </span>
                </div>

                {detailModalCenter.google_maps_url && (
                  <a
                    href={detailModalCenter.google_maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    <span>{isBangla ? 'গুগল ম্যাপসে রিভিউ দেখুন' : 'View on Google Maps'}</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>

              {/* Action Buttons Row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                {detailModalCenter.phone && (
                  <a
                    href={`tel:${detailModalCenter.phone}`}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: 'rgba(34, 197, 94, 0.1)',
                      color: '#16a34a',
                      border: '1.5px solid rgba(34, 197, 94, 0.3)',
                      textDecoration: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    <Phone size={14} />
                    <span>{isBangla ? 'কল করুন' : 'Call Now'}</span>
                  </a>
                )}

                <a
                  href={getDirectionsUrl(detailModalCenter)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => handleDirectionsClick(e, {
                    lat: detailModalCenter?.latitude,
                    lng: detailModalCenter?.longitude,
                    origin: userLocation,
                    googleMapsUrl: detailModalCenter?.google_maps_url,
                    name: detailModalCenter?.name,
                    area: detailModalCenter?.area,
                    address: detailModalCenter?.address
                  })}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    background: 'rgba(37, 99, 235, 0.1)',
                    color: '#2563eb',
                    border: '1.5px solid rgba(37, 99, 235, 0.3)',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <Navigation size={14} />
                  <span>{isBangla ? 'দিকনির্দেশনা' : 'Get Directions'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleStartBookingForCenter(detailModalCenter)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    background: 'var(--primary)',
                    color: 'white',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <TestTube2 size={14} />
                  <span>{isBangla ? 'টেস্ট বুকিং' : 'Book Lab Test'}</span>
                </button>
              </div>

              {/* Available Tests Menu */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {isBangla ? 'উপলব্ধ প্যাথলজি ও ডায়াগনস্টিক টেস্ট:' : 'Available Tests & Verified Pricing:'}
                  </h4>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {isBangla ? 'যাচাইকৃত মূল্যতালিকা' : 'Verified Rates'}
                  </span>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {(detailModalCenter.diagnostic_tests && detailModalCenter.diagnostic_tests.length > 0
                    ? detailModalCenter.diagnostic_tests
                    : DEFAULT_TESTS
                  ).map((t, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'var(--bg-badge)',
                        border: '1px solid var(--border-default)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.8rem'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{t.name}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {t.preparation || (isBangla ? 'ডিজিটাল রিপোর্ট প্রদান' : 'Same day digital report')}
                        </div>
                      </div>

                      <div style={{ fontWeight: 800, color: 'var(--primary)' }}>
                        {formatCurrency(t.fee || t.price || 500)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Geographic Coordinates & Details */}
              <div
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  background: 'var(--bg-badge)',
                  border: '1px solid var(--border-default)',
                  fontSize: '0.78rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  📍 {isBangla ? 'ভৌগোলিক স্থানাঙ্ক ও অবস্থান:' : 'Geographic Coordinates & Details:'}
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {isBangla ? 'অক্ষাংশ (Lat):' : 'Latitude:'} <code>{detailModalCenter.latitude || 'N/A'}</code> | {isBangla ? 'দ্রাঘিমাংশ (Lng):' : 'Longitude:'} <code>{detailModalCenter.longitude || 'N/A'}</code>
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                  {isBangla
                    ? 'গুগল ম্যাপস ডিরেক্টরি অনুযায়ী ভৌগোলিক স্থানাঙ্ক সার্বক্ষণিকভাবে যাচাইকৃত।'
                    : 'Coordinates verified from Google Maps Place Identifier for live turn-by-turn navigation.'}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ═══ COMPARE CENTERS MODAL FOR SPECIFIC TEST ═══ */}
      {compareModalTest && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 999999,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px 16px',
            boxSizing: 'border-box',
            overflowY: 'auto'
          }}
          onClick={() => setCompareModalTest(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              border: '1.5px solid var(--border-default)',
              borderRadius: '24px',
              maxWidth: '720px',
              width: '100%',
              maxHeight: 'min(90vh, 850px)',
              margin: 'auto',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.5)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1.5px solid var(--border-default)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
                flexShrink: 0
              }}
            >
              <div>
                <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full border border-primary/20">
                  {compareModalTest.category || 'Diagnostic'}
                </span>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', marginTop: '6px' }}>
                  {compareModalTest.name}
                </h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {isBangla ? 'প্রস্তুতি:' : 'Preparation:'} {compareModalTest.preparation} • {isBangla ? 'রিপোর্ট:' : 'Turnaround:'} {compareModalTest.turnaround}
                </p>
              </div>

              <button
                onClick={() => setCompareModalTest(null)}
                style={{
                  background: 'var(--bg-badge)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '10px',
                  padding: '6px',
                  color: 'var(--text-muted)',
                  cursor: 'pointer'
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Controls */}
            <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-default)', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-muted">{isBangla ? 'এলাকা:' : 'Area:'}</span>
                <select
                  value={compareAreaFilter}
                  onChange={e => setCompareAreaFilter(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    background: 'var(--bg-badge)',
                    color: 'var(--text-primary)',
                    border: '1.5px solid var(--border-default)',
                    cursor: 'pointer'
                  }}
                >
                  {availableAreas.map(a => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </div>

              <span className="text-xs font-bold text-muted">
                {isBangla ? 'যাচাইকৃত মূল্যতালিকা' : 'Transparent Lab Rates'}
              </span>
            </div>

            {/* Centers Table / List */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {((compareModalTest.centers || []).length > 0 ? compareModalTest.centers : centers.slice(0, 10).map(c => ({
                centerId: c._id,
                centerName: c.name,
                area: c.area || 'Rajshahi',
                address: c.address || `${c.area}, Rajshahi`,
                phone: c.phone,
                fee: compareModalTest.minFee || compareModalTest.price || 400,
                google_rating: c.google_rating,
                distanceKm: c.calculatedDistance,
                navigationUrl: getDirectionsUrl(c)
              })))
                .filter(c => compareAreaFilter === 'All Areas' || c.area === compareAreaFilter)
                .map((c, idx) => (
                  <div
                    key={c.centerId || idx}
                    style={{
                      padding: '12px 16px',
                      borderRadius: '12px',
                      background: 'var(--bg-badge)',
                      border: '1px solid var(--border-default)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-bold text-sm text-main">{c.centerName}</div>
                        <div className="text-[11px] text-muted flex items-center gap-2 mt-0.5">
                          <span>📍 {c.area || 'Rajshahi'}</span>
                          {c.distanceKm !== null && c.distanceKm !== undefined && (
                            <span className="text-primary font-bold">({c.distanceKm} km away)</span>
                          )}
                          {c.google_rating && (
                            <span className="text-amber-500 font-bold">★ {c.google_rating.toFixed(1)}</span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-base font-black text-primary">{formatCurrency(c.fee)}</div>
                        <div className="text-[10px] text-emerald-600 font-bold">{isBangla ? 'ল্যাব রেট' : 'Verified Fee'}</div>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-card-border/50">
                      {c.phone && (
                        <a
                          href={`tel:${c.phone}`}
                          className="btn btn-secondary text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 font-bold"
                        >
                          <Phone size={11} />
                          <span>{isBangla ? 'কল করুন' : 'Call'}</span>
                        </a>
                      )}

                      {(() => {
                        const compNavUrl = buildDirectionsUrl({
                          lat: c.latitude,
                          lng: c.longitude,
                          origin: userLocation,
                          googleMapsUrl: c.navigationUrl,
                          name: c.centerName,
                          area: c.area,
                          address: c.address
                        });
                        return compNavUrl ? (
                          <a
                            href={compNavUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => handleDirectionsClick(e, {
                              lat: c.latitude,
                              lng: c.longitude,
                              origin: userLocation,
                              googleMapsUrl: c.navigationUrl,
                              name: c.centerName,
                              area: c.area,
                              address: c.address
                            })}
                            className="btn btn-secondary text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 font-bold text-blue-600"
                          >
                            <Navigation size={11} />
                            <span>{isBangla ? 'দিকনির্দেশনা' : 'Directions'}</span>
                          </a>
                        ) : null;
                      })()}

                      <button
                        onClick={() => handleBookTestDirectly(compareModalTest, c)}
                        className="btn btn-primary text-xs py-1.5 px-3 rounded-lg flex items-center gap-1 font-bold ml-auto"
                      >
                        <TestTube2 size={11} />
                        <span>{isBangla ? 'এখানে বুক করুন' : 'Book Here'}</span>
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ═══ AUTH / PATIENT DETAILS MODAL ═══ */}
      {showAuthModal && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 999999,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px 16px',
            boxSizing: 'border-box',
            overflowY: 'auto'
          }}
          onClick={() => setShowAuthModal(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--bg-card, #ffffff)',
              borderRadius: '20px',
              maxWidth: '520px',
              width: '100%',
              maxHeight: 'min(92vh, 700px)',
              margin: 'auto',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.5)',
              border: '1.5px solid var(--border-default)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid var(--border-default)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexShrink: 0
            }}>
              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--diag-primary, #0d7c6e)', letterSpacing: '0.05em' }}>
                  {isBangla ? 'বুকিং ভেরিফিকেশন' : 'Booking Verification'}
                </span>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--text-primary)', margin: '2px 0 0 0' }}>
                  {isBangla ? 'রোগীর বিবরণ অথবা সাইন ইন' : 'Patient Details or Sign In'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                style={{ background: 'var(--bg-badge)', border: '1px solid var(--border-default)', borderRadius: '10px', padding: '6px', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Option A: Quick Sign In */}
              <div style={{ background: 'rgba(13, 124, 110, 0.05)', border: '1.5px solid rgba(13, 124, 110, 0.2)', borderRadius: '14px', padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <ShieldCheck size={18} color="var(--diag-primary, #0d7c6e)" />
                  <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    {isBangla ? 'নিরাময় অ্যাকাউন্টে সাইন ইন করুন' : 'Sign in with Niramoy Account'}
                  </strong>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 12px 0', lineHeight: 1.4 }}>
                  {isBangla ? 'পূর্ববর্তী রিপোর্ট ও অটোমেটিক হেলথ পাসপোর্ট সিঙ্ক করতে আপনার অ্যাকাউন্টে লগইন করুন।' : 'Automatically sync lab results to your universal health passport card.'}
                </p>
                <a
                  href={`/signin?returnTo=${encodeURIComponent('/diagnostics?tab=booking')}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    width: '100%',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    background: 'var(--diag-primary, #0d7c6e)',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    textDecoration: 'none',
                    boxShadow: '0 4px 12px rgba(13, 124, 110, 0.25)'
                  }}
                >
                  <Lock size={15} />
                  <span>{isBangla ? 'সাইন ইন করে বুকিং করুন' : 'Sign In to Proceed'}</span>
                </a>
              </div>

              {/* Divider */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '2px 0' }}>
                <div style={{ flex: 1, height: '1px', background: 'var(--border-default)' }} />
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  {isBangla ? 'অথবা গেস্ট বুকিং' : 'Or Continue as Guest'}
                </span>
                <div style={{ flex: 1, height: '1px', background: 'var(--border-default)' }} />
              </div>

              {/* Guest Form */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '5px' }}>
                    {isBangla ? 'রোগীর পূর্ণ নাম *' : 'Patient Full Name *'}
                  </label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={e => setPatientName(e.target.value)}
                    placeholder={isBangla ? 'উদাঃ তানভীর আহমেদ' : 'e.g. Tanvir Ahmed'}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.5px solid var(--border-default)', fontSize: '0.85rem', background: 'var(--bg-input, #ffffff)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '5px' }}>
                    {isBangla ? 'মোবাইল নম্বর *' : 'Contact Mobile Number *'}
                  </label>
                  <input
                    type="tel"
                    value={patientPhone}
                    onChange={e => setPatientPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.5px solid var(--border-default)', fontSize: '0.85rem', background: 'var(--bg-input, #ffffff)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                  />
                </div>

                {isHomeCollection && (
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '5px' }}>
                      {isBangla ? 'স্যাম্পল সংগ্রহের ঠিকানা *' : 'Sample Collection Address *'}
                    </label>
                    <input
                      type="text"
                      value={collectionAddress}
                      onChange={e => setCollectionAddress(e.target.value)}
                      placeholder={isBangla ? 'বাড়ি/ফ্ল্যাট, রোড, এলাকা (রাজশাহী)' : 'House, Road, Area, Rajshahi'}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '10px', border: '1.5px solid var(--border-default)', fontSize: '0.85rem', background: 'var(--bg-input, #ffffff)', color: 'var(--text-primary)', boxSizing: 'border-box' }}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-default)', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: 'var(--bg-card)', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                style={{ padding: '9px 18px', borderRadius: '10px', border: '1px solid var(--border-default)', background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}
              >
                {isBangla ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={!patientName.trim() || !patientPhone.trim() || (isHomeCollection && !collectionAddress.trim())}
                onClick={() => {
                  setShowAuthModal(false);
                  setShowPaymentModal(true);
                }}
                style={{
                  padding: '9px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  background: (!patientName.trim() || !patientPhone.trim() || (isHomeCollection && !collectionAddress.trim())) ? '#94a3b8' : 'var(--diag-primary, #0d7c6e)',
                  color: '#ffffff',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: (!patientName.trim() || !patientPhone.trim() || (isHomeCollection && !collectionAddress.trim())) ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>{isBangla ? 'পেমেন্টে এগিয়ে যান' : 'Continue to Payment'}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ═══ PAYMENT CHECKOUT MODAL ═══ */}
      {showPaymentModal && typeof document !== 'undefined' && createPortal(
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 999999,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px 16px',
            boxSizing: 'border-box',
            overflowY: 'auto'
          }}
          onClick={() => !paymentProcessing && setShowPaymentModal(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--bg-card, #ffffff)',
              borderRadius: '20px',
              maxWidth: '580px',
              width: '100%',
              maxHeight: 'min(92vh, 760px)',
              margin: 'auto',
              boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.5)',
              border: '1.5px solid var(--border-default)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* Header */}
            <div style={{
              padding: '20px 24px',
              borderBottom: '1px solid var(--border-default)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexShrink: 0
            }}>
              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--diag-primary, #0d7c6e)', letterSpacing: '0.05em' }}>
                  {isBangla ? 'পেমেন্ট গেটওয়ে' : 'Secure Payment Checkout'}
                </span>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--text-primary)', margin: '2px 0 0 0' }}>
                  {isBangla ? 'পেমেন্ট পদ্ধতি ও বুকিং নিশ্চিতকরণ' : 'Select Payment & Complete Booking'}
                </h3>
              </div>
              <button
                type="button"
                disabled={paymentProcessing}
                onClick={() => setShowPaymentModal(false)}
                style={{ background: 'var(--bg-badge)', border: '1px solid var(--border-default)', borderRadius: '10px', padding: '6px', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Order Summary Strip */}
              <div style={{ background: 'var(--bg-badge, #f8fafc)', border: '1px solid var(--border-default)', borderRadius: '14px', padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {selectedCenter?.name}
                    </h4>
                    <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {isHomeCollection ? (isBangla ? 'হোম স্যাম্পল কালেকশন' : 'Home Sample Collection') : (isBangla ? 'ল্যাব ভিজিট' : 'Direct Lab Visit')} · {preferredDate}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block' }}>{isBangla ? 'সর্বমোট' : 'Total'}</span>
                    <strong style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--diag-primary, #0d7c6e)' }}>
                      {formatCurrency(total)}
                    </strong>
                  </div>
                </div>

                <div style={{ borderTop: '1px dashed var(--border-default)', paddingTop: '8px', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  <strong>{isBangla ? 'নির্বাচিত টেস্ট:' : 'Selected Tests:'} </strong>
                  {selectedTests.map(t => t.name).join(', ')}
                </div>
              </div>

              {/* Payment Methods */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '10px' }}>
                  {isBangla ? 'পেমেন্ট পদ্ধতি নির্বাচন করুন:' : 'Select Payment Method:'}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                  {[
                    { id: 'sslcommerz', name: 'Card / Net Banking', color: '#0284c7', badge: 'SSLCommerz', desc: isBangla ? 'ভিসা, মাস্টারকার্ড (SSLCommerz)' : 'Cards & Banking · SSLCommerz' },
                    { id: 'bkash', name: 'bKash', color: '#e2136e', badge: 'SSLCommerz', desc: isBangla ? 'বিকাশ ওয়ালেট (SSLCommerz)' : 'Mobile Wallet · SSLCommerz' },
                    { id: 'nagad', name: 'Nagad', color: '#f7941d', badge: 'SSLCommerz', desc: isBangla ? 'নগদ ওয়ালেট (SSLCommerz)' : 'Postal Wallet · SSLCommerz' },
                    { id: 'cod', name: isBangla ? 'ক্যাশ অন কালেকশন' : 'Cash on Collection', color: '#059669', badge: 'Cash', desc: isBangla ? 'নমুনা দেওয়ার সময় নগদ প্রদান' : 'Pay cash at sample collection' }
                  ].map(pm => {
                    const isChosen = paymentMethod === pm.id;
                    return (
                      <div
                        key={pm.id}
                        onClick={() => setPaymentMethod(pm.id)}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '12px',
                          border: isChosen ? `2px solid ${pm.color}` : '1.5px solid var(--border-default)',
                          background: isChosen ? 'rgba(13, 124, 110, 0.05)' : 'var(--bg-card)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <strong style={{ fontSize: '0.88rem', color: isChosen ? pm.color : 'var(--text-primary)' }}>
                            {pm.name}
                          </strong>
                          <span style={{ fontSize: '0.65rem', fontWeight: 800, padding: '2px 6px', borderRadius: '999px', background: pm.color, color: '#ffffff' }}>
                            {pm.badge}
                          </span>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{pm.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SSLCommerz Online Checkout Info */}
              {paymentMethod !== 'cod' && (
                <div style={{ background: 'rgba(2, 132, 199, 0.06)', border: '1px solid rgba(2, 132, 199, 0.25)', borderRadius: '12px', padding: '14px' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0369a1', marginBottom: '4px' }}>
                    {isBangla ? 'SSLCommerz নিরাপদ পেমেন্ট গেটওয়ে' : 'SSLCommerz Secure Checkout Gateway'}
                  </div>
                  <small style={{ display: 'block', fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {isBangla
                      ? 'বুকিং নিশ্চিত করার আগে কার্ড, বিকাশ, নগদ বা নেট ব্যাংকিংয়ের মাধ্যমে পেমেন্ট করতে আপনাকে SSLCommerz-এ নিয়ে যাওয়া হবে।'
                      : 'You will be redirected to SSLCommerz (Cards, bKash, Nagad, Rocket & Net Banking) to complete payment before booking confirmation.'}
                  </small>
                </div>
              )}

              {bookingError && (
                <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '0.8rem', fontWeight: 700 }}>
                  ⚠️ {bookingError}
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-default)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-card)', flexShrink: 0 }}>
              <button
                type="button"
                disabled={paymentProcessing}
                onClick={() => setShowPaymentModal(false)}
                style={{ padding: '10px 18px', borderRadius: '10px', border: '1px solid var(--border-default)', background: 'transparent', color: 'var(--text-secondary)', fontSize: '0.84rem', fontWeight: 700, cursor: 'pointer' }}
              >
                {isBangla ? 'ফিরে যান' : 'Back'}
              </button>

              <button
                type="button"
                disabled={paymentProcessing}
                onClick={handleExecutePaymentAndConfirm}
                style={{
                  padding: '11px 24px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'var(--diag-primary, #0d7c6e)',
                  color: '#ffffff',
                  fontSize: '0.88rem',
                  fontWeight: 900,
                  cursor: paymentProcessing ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(13, 124, 110, 0.3)'
                }}
              >
                {paymentProcessing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{isBangla ? 'প্রসেসিং হচ্ছে...' : 'Processing Payment...'}</span>
                  </>
                ) : (
                  <>
                    <Lock size={15} />
                    <span>{isBangla ? `পেমেন্ট সম্পন্ন করুন (${formatCurrency(total)})` : `Confirm & Pay ${formatCurrency(total)}`}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );

  // Render a Single Diagnostic Center Card
  function renderCenterCard(center) {
    const rating = center.google_rating || center.rating;
    const reviewCount = center.google_review_count || center.review_count || 0;
    const services = center.services || [];
    const dist = center.calculatedDistance;

    return (
      <div
        key={center._id || center.id || center.name}
        onClick={() => setDetailModalCenter(center)}
        className="diag-center-card"
      >
        <div>
          {/* Top Badges */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span
                style={{
                  padding: '3px 8px',
                  borderRadius: '999px',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  background: 'rgba(16, 185, 129, 0.1)',
                  color: '#10b981',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                📍 {center.area || 'Rajshahi'}
              </span>

              {center.is_verified && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    padding: '3px 8px',
                    borderRadius: '999px',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    background: 'rgba(13, 148, 136, 0.1)',
                    color: 'var(--primary)',
                    border: '1px solid rgba(13, 148, 136, 0.25)'
                  }}
                >
                  <ShieldCheck size={11} /> {isBangla ? 'যাচাইকৃত' : 'Google Verified'}
                </span>
              )}

              {center.open_status && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '3px 8px',
                    borderRadius: '999px',
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    background: /open/i.test(center.open_status) ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                    color: /open/i.test(center.open_status) ? '#16a34a' : '#dc2626',
                    border: /open/i.test(center.open_status) ? '1px solid rgba(34, 197, 94, 0.25)' : '1px solid rgba(239, 68, 68, 0.25)'
                  }}
                >
                  <Clock size={10} />
                  {center.open_status}
                </span>
              )}
            </div>

            {/* Google Rating Pill */}
            {rating ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '8px',
                  background: 'rgba(245, 158, 11, 0.12)',
                  color: '#d97706',
                  fontWeight: 800,
                  fontSize: '0.75rem',
                  border: '1px solid rgba(245, 158, 11, 0.3)'
                }}
              >
                <Star size={12} fill="#d97706" />
                <span>{rating.toFixed(1)}</span>
                <span style={{ fontSize: '0.65rem', opacity: 0.8, fontWeight: 600 }}>
                  ({formatNumber(reviewCount)})
                </span>
              </div>
            ) : (
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                {isBangla ? 'নতুন ল্যাব' : 'Verified Listing'}
              </span>
            )}
          </div>

          {/* Center Name */}
          <h3
            style={{
              fontSize: '1.05rem',
              fontWeight: 800,
              color: 'var(--text-primary)',
              lineHeight: 1.35,
              marginBottom: '6px'
            }}
          >
            {center.name}
          </h3>

          {/* Full Address */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            <MapPin size={13} style={{ flexShrink: 0, marginTop: '3px', color: 'var(--primary)' }} />
            <span style={{ lineHeight: 1.4 }}>{center.address || `${center.area}, Rajshahi`}</span>
          </div>

          {/* Phone Helpline */}
          {center.phone && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              <Phone size={12} style={{ flexShrink: 0, color: '#3b82f6' }} />
              <a
                href={`tel:${center.phone}`}
                onClick={e => e.stopPropagation()}
                style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}
              >
                {center.phone}
              </a>
            </div>
          )}

          {/* Live Calculated Distance Badge */}
          {dist !== null && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                marginTop: '8px',
                padding: '3px 8px',
                borderRadius: '6px',
                background: 'rgba(59, 130, 246, 0.1)',
                color: '#2563eb',
                fontSize: '0.72rem',
                fontWeight: 700
              }}
            >
              <Compass size={12} />
              <span>{isBangla ? `আপনার থেকে প্রায় ${dist} কি.মি.` : `Approx. ${dist} km from you`}</span>
            </div>
          )}
        </div>

        {/* Services / Tests Preview */}
        {services.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
            {services.slice(0, 3).map(spec => (
              <span
                key={spec}
                style={{
                  padding: '2px 7px',
                  borderRadius: '5px',
                  fontSize: '0.65rem',
                  fontWeight: 600,
                  background: 'var(--bg-badge)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-default)'
                }}
              >
                {spec}
              </span>
            ))}
            {services.length > 3 && (
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: '5px',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  background: 'rgba(13, 148, 136, 0.08)',
                  color: 'var(--primary)'
                }}
              >
                +{services.length - 3} {isBangla ? 'আরও' : 'more'}
              </span>
            )}
          </div>
        )}

        {/* Action Buttons Row */}
        <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-default)' }}>
          <a
            href={getDirectionsUrl(center)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              handleDirectionsClick(e, {
                lat: center?.latitude,
                lng: center?.longitude,
                origin: userLocation,
                googleMapsUrl: center?.google_maps_url,
                name: center?.name,
                area: center?.area,
                address: center?.address
              });
            }}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '9px',
              fontSize: '0.75rem',
              fontWeight: 700,
              background: 'rgba(37, 99, 235, 0.1)',
              color: '#2563eb',
              border: '1px solid rgba(37, 99, 235, 0.25)',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              transition: 'background 0.15s'
            }}
          >
            <Navigation size={13} />
            <span>{isBangla ? 'দিকনির্দেশনা' : 'Directions'}</span>
          </a>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleStartBookingForCenter(center);
            }}
            style={{
              flex: 1,
              padding: '8px 10px',
              borderRadius: '9px',
              fontSize: '0.75rem',
              fontWeight: 700,
              background: 'var(--primary)',
              color: 'white',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px'
            }}
          >
            <TestTube2 size={13} />
            <span>{isBangla ? 'বুকিং' : 'Book Test'}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDetailModalCenter(center);
            }}
            style={{
              padding: '8px 10px',
              borderRadius: '9px',
              fontSize: '0.75rem',
              fontWeight: 700,
              background: 'var(--bg-badge)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-default)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>{isBangla ? 'বিস্তারিত' : 'Details'}</span>
          </button>
        </div>
      </div>
    );
  }
}
