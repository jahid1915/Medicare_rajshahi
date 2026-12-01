import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Store,
  Search,
  MapPin,
  Phone,
  Clock,
  Truck,
  Star,
  CheckCircle2,
  ChevronRight,
  Filter,
  Sparkles,
  AlertCircle,
  Navigation,
  Compass,
  X,
  ExternalLink,
  ChevronLeft,
  Info,
  Building2,
  Pill,
  ShieldCheck,
  Eye,
  Check
} from "lucide-react";
import { pharmaciesAPI } from "../../services/api";
import { useLanguage } from "../../i18n";
import LocationFallbackBar from "../Common/LocationFallbackBar";
import {
  buildDirectionsUrl,
  clearSavedLocation,
  formatGeolocationError,
  handleDirectionsClick,
  isValidCoord,
  readSavedLocation,
  requestUserLocation,
  saveUserLocation
} from "../../utils/geolocation";

export default function PharmacyDirectory() {
  const { isBangla, formatNumber } = useLanguage();
  
  // Data state
  const [pharmacies, setPharmacies] = useState([]);
  const [areas, setAreas] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 24, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [areasLoading, setAreasLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters state
  const [search, setSearch] = useState("");
  const [selectedArea, setSelectedArea] = useState("All Areas");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [filter247, setFilter247] = useState(false);
  const [filterOpenNow, setFilterOpenNow] = useState(false);
  const [filterDelivery, setFilterDelivery] = useState(false);
  const [sortBy, setSortBy] = useState("default");
  const [currentPage, setCurrentPage] = useState(1);

  // Geolocation state
  const [userLocation, setUserLocation] = useState(() => readSavedLocation());
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState("");

  // Quick preview modal state
  const [activeModalPharmacy, setActiveModalPharmacy] = useState(null);

  // Fetch dynamic areas on mount
  useEffect(() => {
    let isMounted = true;
    setAreasLoading(true);
    pharmaciesAPI
      .getAreas()
      .then((res) => {
        if (!isMounted) return;
        if (res.data && Array.isArray(res.data.areas)) {
          setAreas(res.data.areas);
        }
      })
      .catch(() => {
        // Fallback default areas
        if (isMounted) {
          setAreas([
            { id: "All Areas", en: "All Areas", bn: "সব এলাকা", count: 0 },
            { id: "Laxmipur", en: "Laxmipur", bn: "লক্ষ্মীপুর", count: 0 },
            { id: "Shaheb Bazar", en: "Shaheb Bazar", bn: "সাহেব বাজার", count: 0 },
            { id: "Talaimari", en: "Talaimari", bn: "তালাইমারী", count: 0 },
            { id: "Sheroil", en: "Sheroil", bn: "শিরোইল", count: 0 }
          ]);
        }
      })
      .finally(() => {
        if (isMounted) setAreasLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch pharmacies when filters change
  useEffect(() => {
    fetchPharmacies(currentPage, userLocation);
  }, [selectedArea, selectedCategory, filter247, filterOpenNow, filterDelivery, sortBy, currentPage]);

  const fetchPharmacies = async (page = 1, coords = userLocation) => {
    setLoading(true);
    setError("");
    try {
      const params = {
        city: "Rajshahi",
        page,
        limit: 24
      };

      if (selectedArea && selectedArea !== "All Areas") {
        params.area = selectedArea;
      }
      if (selectedCategory && selectedCategory !== "All") {
        params.category = selectedCategory;
      }
      if (filter247) params.is_24_7 = "true";
      if (filterOpenNow) params.open_now = "true";
      if (filterDelivery) params.delivery_available = "true";
      if (search && search.trim()) params.search = search.trim();
      if (sortBy && sortBy !== "default") params.sort = sortBy;

      if (coords && coords.latitude && coords.longitude) {
        params.userLat = coords.latitude;
        params.userLng = coords.longitude;
      }

      const res = await pharmaciesAPI.getAll(params);
      if (res && res.data) {
        const list = Array.isArray(res.data) ? res.data : (res.data.data || []);
        setPharmacies(list);
        setPagination({
          total: res.total ?? list.length,
          page: res.page ?? page,
          limit: res.limit ?? 24,
          totalPages: res.totalPages ?? Math.ceil((res.total ?? list.length) / 24)
        });
      } else {
        setPharmacies([]);
      }
    } catch (err) {
      setPharmacies([]);
      setError(err.message || (isBangla ? "ফার্মেসি তালিকা লোড করা যায়নি।" : "Unable to load pharmacy directory."));
    } finally {
      setLoading(false);
    }
  };

  // "Share My Location" Handler (Phase 6)
  const handleShareLocation = async () => {
    setGeoError("");
    setGeoLoading(true);
    try {
      const coords = await requestUserLocation({ timeout: 12000, maximumAge: 60000 });
      setUserLocation(coords);
      setSortBy("nearest");
      fetchPharmacies(1, coords);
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
      setUserLocation(saved);
      setGeoError("");
      setSortBy("nearest");
      fetchPharmacies(1, saved);
    }
  };

  const handleClearLocation = () => {
    clearSavedLocation();
    setUserLocation(null);
    setSortBy("default");
    fetchPharmacies(1, null);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchPharmacies(1, userLocation);
  };

  const handleClearSearch = () => {
    setSearch("");
    setCurrentPage(1);
    fetchPharmacies(1, userLocation);
  };

  // Build Directions URL (Phase 8)
  const getDirectionsUrl = (pharmacy) => {
    const hasCoords = (pharmacy.hasVerifiedCoordinates ?? true) && isValidCoord(pharmacy.latitude, pharmacy.longitude);
    return buildDirectionsUrl({
      lat: hasCoords ? pharmacy.latitude : null,
      lng: hasCoords ? pharmacy.longitude : null,
      origin: userLocation,
      googleMapsUrl: pharmacy.google_maps_url,
      name: pharmacy.name,
      area: pharmacy.area,
      address: pharmacy.address
    });
  };

  // Categories list
  const CATEGORIES = [
    { id: "All", en: "All Categories", bn: "সব ক্যাটাগরি" },
    { id: "Pharmacy", en: "Pharmacy", bn: "ফার্মেসি" },
    { id: "Homeopathic pharmacy", en: "Homeopathic", bn: "হোমিওপ্যাথিক" },
    { id: "Veterinary pharmacy", en: "Veterinary", bn: "ভেটেরিনারি" },
    { id: "Herbal medicine store", en: "Herbal / Unani", bn: "হার্বাল ও ইউনানী" }
  ];

  return (
    <div className="pharmacy-directory-page" style={{ padding: "2rem 1.5rem", maxWidth: "1320px", margin: "0 auto" }}>
      
      {/* ── 1. Hero & Navigation Banner ─────────────────────────────────── */}
      <div
        style={{
          background: "linear-gradient(135deg, rgba(8, 127, 131, 0.08) 0%, rgba(52, 197, 181, 0.06) 100%)",
          border: "1px solid var(--color-border, #e2eceb)",
          borderRadius: "16px",
          padding: "2rem",
          marginBottom: "1.75rem",
          position: "relative",
          overflow: "hidden"
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                background: "rgba(8, 127, 131, 0.12)",
                border: "1px solid rgba(8, 127, 131, 0.25)",
                padding: "0.3rem 0.85rem",
                borderRadius: "999px",
                color: "var(--color-primary, #087f83)",
                fontSize: "0.82rem",
                fontWeight: 700,
                marginBottom: "0.75rem"
              }}
            >
              <Sparkles size={14} /> {isBangla ? "রাজশাহী অনুমোদিত ফার্মেসি নেটওয়ার্ক" : "Rajshahi Verified Pharmacy Directory"}
            </div>
            <h1 style={{ fontSize: "2.1rem", fontWeight: 800, margin: "0 0 0.5rem 0", color: "var(--color-text, #142422)", letterSpacing: "-0.02em" }}>
              {isBangla ? "রাজশাহী ফার্মেসি ডিরেক্টরি ও নেভিগেশন" : "Rajshahi Pharmacy Directory & Live Routes"}
            </h1>
            <p style={{ color: "var(--color-text-secondary, #2f4847)", margin: 0, maxWidth: "680px", lineHeight: 1.55, fontSize: "0.95rem" }}>
              {isBangla
                ? "রাজশাহী মহানগরের সব এলাকার ফার্মেসিসমূহ এলাকাভিত্তিকভাবে খুঁজুন, সরাসরি দূরত্ব পরিমাপ করুন এবং গুগল ম্যাপসের মাধ্যমে সঠিক দিকনির্দেশনা পান।"
                : "Browse community pharmacies across every Rajshahi neighborhood. Share your live location to calculate straight-line distances and launch 1-click Google Maps driving navigation."}
            </p>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
            <Link
              to="/medicines"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.7rem 1.25rem",
                borderRadius: "10px",
                background: "#ffffff",
                border: "1.5px solid var(--color-border, #e2eceb)",
                color: "var(--color-text, #142422)",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "0.9rem",
                boxShadow: "0 2px 6px rgba(0,0,0,0.03)"
              }}
            >
              <Search size={16} /> {isBangla ? "ওষুধ খুঁজুন" : "Search Medicines"}
            </Link>
            <Link
              to="/pharmacy-portal"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "0.7rem 1.25rem",
                borderRadius: "10px",
                background: "var(--color-primary, #087f83)",
                color: "#fff",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "0.9rem",
                boxShadow: "0 4px 12px rgba(8, 127, 131, 0.25)"
              }}
            >
              <Store size={16} /> {isBangla ? "ফার্মেসি পোর্টাল" : "Pharmacy Portal"}
            </Link>
          </div>
        </div>
      </div>

      {/* ── 2. Search, Location & Control Panel ──────────────────────────── */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid var(--color-border, #e2eceb)",
          borderRadius: "16px",
          padding: "1.25rem",
          marginBottom: "1.75rem",
          boxShadow: "0 2px 8px rgba(0,0,0,0.03)"
        }}
      >
        {/* Top Row: Search Input + Location Sharing Button */}
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", alignItems: "center", marginBottom: "1.25rem" }}>
          <form onSubmit={handleSearchSubmit} style={{ flex: "1 1 320px", display: "flex", gap: "0.5rem" }}>
            <div style={{ position: "relative", flex: 1 }}>
              <Search
                size={18}
                style={{
                  position: "absolute",
                  left: "1rem",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--color-text-muted, #47615f)"
                }}
              />
              <input
                type="text"
                placeholder={
                  isBangla
                    ? "ফার্মেসির নাম, এলাকা বা ঠিকানা দিয়ে খুঁজুন (উদাঃ লক্ষ্মীপুর, তালাইমারী)..."
                    : "Search by pharmacy name, area, or street (e.g. Laxmipur, Talaimari)..."
                }
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: "100%",
                  padding: "0.75rem 2.5rem 0.75rem 2.75rem",
                  borderRadius: "10px",
                  border: "1.5px solid var(--color-border, #e2eceb)",
                  background: "#f8fafc",
                  color: "var(--color-text, #142422)",
                  fontSize: "0.95rem",
                  outline: "none"
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  style={{
                    position: "absolute",
                    right: "0.75rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "#94a3b8"
                  }}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <button
              type="submit"
              style={{
                padding: "0.75rem 1.4rem",
                borderRadius: "10px",
                background: "var(--color-primary, #087f83)",
                border: "none",
                color: "#fff",
                fontWeight: 700,
                fontSize: "0.9rem",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(8, 127, 131, 0.2)"
              }}
            >
              {isBangla ? "অনুসন্ধান" : "Search"}
            </button>
          </form>

          {/* "Share My Location" Button (Phase 6) */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            {!userLocation ? (
              <button
                type="button"
                onClick={handleShareLocation}
                disabled={geoLoading}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.75rem 1.25rem",
                  borderRadius: "10px",
                  background: "#087f83",
                  color: "#ffffff",
                  border: "none",
                  fontWeight: 700,
                  fontSize: "0.9rem",
                  cursor: geoLoading ? "wait" : "pointer",
                  boxShadow: "0 2px 8px rgba(8, 127, 131, 0.25)",
                  transition: "all 0.15s ease"
                }}
                title={isBangla ? "লাইভ দূরত্ব দেখতে লোকেশন শেয়ার করুন" : "Share your location to see live distance"}
              >
                <Compass size={16} className={geoLoading ? "spin" : ""} />
                {geoLoading
                  ? (isBangla ? "অবস্থান শনাক্ত হচ্ছে..." : "Detecting location...")
                  : (isBangla ? "📍 আমার লোকেশন শেয়ার করুন" : "📍 Share My Location")}
              </button>
            ) : (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.6rem",
                  background: "#f0fdf4",
                  border: "1.5px solid #86efac",
                  padding: "0.6rem 1rem",
                  borderRadius: "10px",
                  fontSize: "0.85rem",
                  color: "#166534"
                }}
              >
                <CheckCircle2 size={16} color="#16a34a" />
                <span style={{ fontWeight: 700 }}>
                  {userLocation.source === 'preset'
                    ? (isBangla ? `${userLocation.labelBn} (নিকটবর্তী আগে)` : `Near ${userLocation.labelEn} (Nearest First)`)
                    : (isBangla ? "লোকেশন শেয়ার করা হয়েছে (নিকটবর্তী আগে)" : "Location Shared (Nearest First)")}
                </span>
                <button
                  type="button"
                  onClick={handleClearLocation}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "#dc2626",
                    padding: "2px 4px",
                    fontWeight: 700,
                    fontSize: "0.8rem"
                  }}
                  title={isBangla ? "লোকেশন সরানো" : "Clear location"}
                >
                  ✕
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Location Notification Alert */}
        {geoError && (
          <div style={{ marginBottom: "1rem" }}>
            <LocationFallbackBar
              errorMessage={geoError}
              isBangla={isBangla}
              locating={geoLoading}
              onRetryGps={handleShareLocation}
              onSelectPreset={handleSelectAreaPreset}
              onDismiss={() => setGeoError("")}
              activePresetId={userLocation?.presetId || null}
              tone="warning"
            />
          </div>
        )}

        {/* ── 3. Dynamic Area Selector Bar (Phase 3) ────────────────────── */}
        <div style={{ marginBottom: "1.25rem", borderTop: "1px solid #f1f5f9", paddingTop: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.6rem" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--color-text, #142422)" }}>
              {isBangla ? "এলাকা নির্বাচন করুন:" : "Filter by Rajshahi Area:"}
            </span>
            <span style={{ fontSize: "0.8rem", color: "#64748b" }}>
              {areas.length} {isBangla ? "টি এলাকা উপলব্ধ" : "areas listed"}
            </span>
          </div>

          <div
            className="medicine-chips-scroll"
            style={{
              display: "flex",
              gap: "0.5rem",
              overflowX: "auto",
              paddingBottom: "0.4rem"
            }}
          >
            {areas.map((areaObj) => {
              const isSelected = selectedArea === areaObj.id;
              return (
                <button
                  key={areaObj.id}
                  onClick={() => {
                    setSelectedArea(areaObj.id);
                    setCurrentPage(1);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "0.45rem 0.95rem",
                    borderRadius: "999px",
                    fontSize: "0.82rem",
                    fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                    border: isSelected
                      ? "1.5px solid var(--color-primary, #087f83)"
                      : "1px solid var(--color-border, #e2eceb)",
                    background: isSelected
                      ? "var(--color-primary, #087f83)"
                      : "#ffffff",
                    color: isSelected ? "#ffffff" : "var(--color-text-secondary, #2f4847)",
                    boxShadow: isSelected ? "0 2px 6px rgba(8, 127, 131, 0.25)" : "none",
                    transition: "all 0.15s ease"
                  }}
                >
                  <MapPin size={12} />
                  <span>{isBangla ? (areaObj.bn || areaObj.en) : areaObj.en}</span>
                  {areaObj.count != null && (
                    <span
                      style={{
                        fontSize: "0.75rem",
                        padding: "1px 6px",
                        borderRadius: "10px",
                        background: isSelected ? "rgba(255, 255, 255, 0.25)" : "#f1f5f9",
                        color: isSelected ? "#ffffff" : "#475569"
                      }}
                    >
                      {formatNumber(areaObj.count)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ── 4. Secondary Filters: Category, Hours, Delivery & Sort ────── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "0.75rem",
            borderTop: "1px solid #f1f5f9",
            paddingTop: "0.85rem"
          }}
        >
          {/* Category Chips */}
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: "0.3rem 0.75rem",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer",
                    border: isSelected ? "1px solid #087f83" : "1px solid #e2e8f0",
                    background: isSelected ? "#e6f4f4" : "#ffffff",
                    color: isSelected ? "#087f83" : "#64748b"
                  }}
                >
                  {isBangla ? cat.bn : cat.en}
                </button>
              );
            })}
          </div>

          {/* Quick Toggles */}
          <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", fontSize: "0.84rem", fontWeight: 600, color: "#334155" }}>
              <input
                type="checkbox"
                checked={filterOpenNow}
                onChange={(e) => {
                  setFilterOpenNow(e.target.checked);
                  setCurrentPage(1);
                }}
              />
              <Clock size={14} color="#16a34a" /> {isBangla ? "এখন খোলা" : "Open Now"}
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", fontSize: "0.84rem", fontWeight: 600, color: "#334155" }}>
              <input
                type="checkbox"
                checked={filter247}
                onChange={(e) => {
                  setFilter247(e.target.checked);
                  setCurrentPage(1);
                }}
              />
              ⚡ {isBangla ? "২৪/৭ খোলা" : "24/7 Open"}
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", cursor: "pointer", fontSize: "0.84rem", fontWeight: 600, color: "#334155" }}>
              <input
                type="checkbox"
                checked={filterDelivery}
                onChange={(e) => {
                  setFilterDelivery(e.target.checked);
                  setCurrentPage(1);
                }}
              />
              <Truck size={14} color="#087f83" /> {isBangla ? "হোম ডেলিভারি" : "Home Delivery"}
            </label>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                padding: "0.4rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                fontSize: "0.82rem",
                color: "#1e293b",
                background: "#f8fafc",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              <option value="default">{isBangla ? "ডিফল্ট সাজানো" : "Default: Verified First"}</option>
              {userLocation && (
                <option value="nearest">{isBangla ? "নিকটবর্তী দূরত্ব আগে" : "Nearest Distance"}</option>
              )}
              <option value="rating">{isBangla ? "সর্বোচ্চ রেটিং" : "Highest Rating"}</option>
              <option value="name_asc">{isBangla ? "নাম: A–Z" : "Name: A–Z"}</option>
              <option value="name_desc">{isBangla ? "নাম: Z–A" : "Name: Z–A"}</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── 5. Results Counter & Active Filters ─────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", marginBottom: "1.25rem" }}>
        <div>
          <strong style={{ fontSize: "1.1rem", color: "#0f172a" }}>
            {formatNumber(pagination.total)} {isBangla ? "টি ফার্মেসি তালিকাভুক্ত" : "pharmacies found"}
          </strong>
          {selectedArea !== "All Areas" && (
            <span style={{ fontSize: "0.88rem", color: "#64748b", marginLeft: "0.5rem" }}>
              • {selectedArea}
            </span>
          )}
        </div>

        {/* Clear Filters CTA if any filter active */}
        {(selectedArea !== "All Areas" || selectedCategory !== "All" || filter247 || filterOpenNow || filterDelivery || search) && (
          <button
            type="button"
            onClick={() => {
              setSelectedArea("All Areas");
              setSelectedCategory("All");
              setFilter247(false);
              setFilterOpenNow(false);
              setFilterDelivery(false);
              setSearch("");
              setCurrentPage(1);
            }}
            style={{
              background: "none",
              border: "none",
              color: "#dc2626",
              fontSize: "0.85rem",
              fontWeight: 600,
              cursor: "pointer",
              textDecoration: "underline"
            }}
          >
            {isBangla ? "সব ফিল্টার রিসেট করুন" : "Reset all filters"}
          </button>
        )}
      </div>

      {/* ── 6. Pharmacy Grid (Phase 4 Cards) ────────────────────────────── */}
      {error && (
        <div style={{ padding: "1.5rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "12px", color: "#991b1b", marginBottom: "1.5rem" }}>
          <p style={{ margin: "0 0 0.5rem" }}>{error}</p>
          <button onClick={() => fetchPharmacies(currentPage, userLocation)} style={{ padding: "6px 14px", borderRadius: "6px", background: "#dc2626", color: "#fff", border: "none", cursor: "pointer" }}>
            {isBangla ? "পুনরায় চেষ্টা করুন" : "Try again"}
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: "center", padding: "5rem 2rem" }}>
          <div className="spinner" style={{ margin: "0 auto 1rem", width: "36px", height: "36px" }} />
          <p style={{ color: "#64748b", fontSize: "0.95rem" }}>
            {isBangla ? "রাজশাহীর ফার্মেসিসমূহ লোড হচ্ছে..." : "Loading Rajshahi verified pharmacies..."}
          </p>
        </div>
      ) : pharmacies.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 2rem", background: "#ffffff", borderRadius: "16px", border: "1px solid #e2eceb" }}>
          <AlertCircle size={44} style={{ color: "#94a3b8", margin: "0 auto 1rem" }} />
          <h3 style={{ color: "#1e293b", margin: "0 0 0.5rem", fontSize: "1.25rem" }}>
            {isBangla ? "কোনো ফার্মেসি পাওয়া যায়নি" : "No pharmacies match your criteria"}
          </h3>
          <p style={{ color: "#64748b", margin: "0 0 1.25rem", fontSize: "0.9rem" }}>
            {isBangla ? "অন্য এলাকা নির্বাচন করে বা অনুসন্ধান পরিবর্তন করে দেখুন।" : "Try clearing filters, searching for a different street, or choosing All Areas."}
          </p>
          <button
            onClick={() => {
              setSelectedArea("All Areas");
              setSelectedCategory("All");
              setSearch("");
              setFilter247(false);
              setFilterOpenNow(false);
            }}
            style={{
              padding: "0.6rem 1.4rem",
              borderRadius: "8px",
              background: "#087f83",
              color: "#fff",
              border: "none",
              fontWeight: 700,
              cursor: "pointer"
            }}
          >
            {isBangla ? "সব এলাকা দেখুন" : "View All Areas"}
          </button>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))",
            gap: "1.25rem"
          }}
        >
          {pharmacies.map((pharmacy) => {
            const live = pharmacy.liveStatus || {};
            const directionsUrl = getDirectionsUrl(pharmacy);

            return (
              <article
                key={pharmacy._id || pharmacy.id}
                style={{
                  background: "#ffffff",
                  border: "1px solid #e2eceb",
                  borderRadius: "14px",
                  padding: "1.4rem",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                  transition: "transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease"
                }}
              >
                <div>
                  {/* Top Badges Row */}
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.85rem" }}>
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
                      
                      {/* Open / Closed Live Badge (Phase 4) */}
                      <span
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          padding: "0.22rem 0.65rem",
                          borderRadius: "6px",
                          background: live.status === 'open_now' ? "#dcfce7" : (live.status === 'open_24_7' ? "#e6f4f4" : (live.status === 'closed_now' ? "#fee2e2" : "#f1f5f9")),
                          color: live.color || "#64748b",
                          border: `1px solid ${live.color ? live.color + '40' : '#cbd5e1'}`,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem"
                        }}
                      >
                        <span
                          style={{
                            width: "7px",
                            height: "7px",
                            borderRadius: "50%",
                            background: live.color || "#64748b"
                          }}
                        />
                        {isBangla ? live.badgeTextBn : live.badgeTextEn}
                      </span>

                      {/* Distance Badge (Phase 6) */}
                      {pharmacy.distanceLabel ? (
                        <span
                          style={{
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            padding: "0.22rem 0.65rem",
                            borderRadius: "6px",
                            background: "#f0fdf4",
                            color: "#15803d",
                            border: "1px solid #bbf7d0",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.3rem"
                          }}
                          title={isBangla ? "সরাসরি ভৌগোলিক দূরত্ব" : "Straight-line geographic distance"}
                        >
                          📍 {pharmacy.distanceLabel}
                        </span>
                      ) : (
                        !pharmacy.hasVerifiedCoordinates && (
                          <span
                            style={{
                              fontSize: "0.72rem",
                              fontWeight: 600,
                              padding: "0.2rem 0.5rem",
                              borderRadius: "4px",
                              background: "#fef3c7",
                              color: "#92400e",
                              border: "1px solid #fde68a"
                            }}
                          >
                            {isBangla ? "লোকেশন অপ্রমাণিত" : "Location unverified"}
                          </span>
                        )
                      )}

                      {/* Category Pill */}
                      {pharmacy.category && pharmacy.category !== "Pharmacy" && (
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 600,
                            padding: "0.2rem 0.5rem",
                            borderRadius: "4px",
                            background: "#f1f5f9",
                            color: "#475569"
                          }}
                        >
                          {pharmacy.category}
                        </span>
                      )}
                    </div>

                    {/* Rating Pill */}
                    <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#c25e00", fontWeight: 800, fontSize: "0.88rem" }}>
                      <Star size={14} fill="#c25e00" />
                      <span>{formatNumber(pharmacy.rating || 4.8)}</span>
                      {pharmacy.review_count > 0 && (
                        <span style={{ fontSize: "0.75rem", color: "#94a3b8", fontWeight: 500 }}>
                          ({formatNumber(pharmacy.review_count)})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pharmacy Name */}
                  <h3
                    style={{
                      fontSize: "1.2rem",
                      fontWeight: 800,
                      margin: "0 0 0.5rem 0",
                      color: "#0f172a",
                      lineHeight: 1.3
                    }}
                  >
                    {pharmacy.name}
                  </h3>

                  {/* Area Badge & Address */}
                  <div style={{ display: "flex", alignItems: "flex-start", gap: "0.4rem", marginBottom: "0.75rem", fontSize: "0.86rem", color: "#475569" }}>
                    <MapPin size={15} style={{ flexShrink: 0, marginTop: "2px", color: "#087f83" }} />
                    <span style={{ lineHeight: 1.45 }}>
                      <strong style={{ color: "#087f83" }}>{pharmacy.area}:</strong> {pharmacy.address}
                    </span>
                  </div>

                  {/* Operating Hours line */}
                  <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.5rem", fontSize: "0.82rem", color: "#475569" }}>
                    <Clock size={14} color="#087f83" style={{ flexShrink: 0 }} />
                    <span>
                      {pharmacy.is_24_7
                        ? (isBangla ? "সার্বক্ষণিক ২৪ ঘণ্টা খোলা" : "Open 24 Hours")
                        : (live.scheduleText || (pharmacy.raw_opening_hours ? pharmacy.raw_opening_hours : (isBangla ? "সময়সূচী অপ্রাপ্য" : "Hours not available")))}
                    </span>
                  </div>

                  {/* Phone Line */}
                  {pharmacy.phone && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.75rem", fontSize: "0.82rem", color: "#475569" }}>
                      <Phone size={14} color="#087f83" style={{ flexShrink: 0 }} />
                      <a href={`tel:${pharmacy.phone}`} style={{ color: "#087f83", textDecoration: "none", fontWeight: 600 }}>
                        {pharmacy.phone}
                      </a>
                    </div>
                  )}

                  {/* Delivery Pill */}
                  {pharmacy.delivery_available && (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", fontSize: "0.78rem", color: "#059669", background: "#ecfdf5", padding: "2px 8px", borderRadius: "4px", marginBottom: "0.5rem" }}>
                      <Truck size={12} /> {isBangla ? "হোম ডেলিভারি উপলব্ধ (~৩০ মিনিট)" : "Home Delivery Available (~30m)"}
                    </div>
                  )}
                </div>

                {/* ── Actions Footer ── */}
                <div
                  style={{
                    display: "flex",
                    gap: "0.6rem",
                    marginTop: "1.25rem",
                    paddingTop: "0.95rem",
                    borderTop: "1px solid #f1f5f9"
                  }}
                >
                  {/* View Details CTA */}
                  <Link
                    to={`/pharmacies/${pharmacy._id || pharmacy.id}`}
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.4rem",
                      padding: "0.65rem 0.9rem",
                      borderRadius: "8px",
                      background: "#087f83",
                      color: "#fff",
                      textDecoration: "none",
                      fontWeight: 700,
                      fontSize: "0.85rem",
                      boxShadow: "0 2px 6px rgba(8, 127, 131, 0.2)",
                      transition: "opacity 0.15s ease"
                    }}
                  >
                    <Eye size={14} /> {isBangla ? "বিস্তারিত দেখুন" : "View Details"}
                  </Link>

                  {/* Call Pharmacy Icon */}
                  {pharmacy.phone && (
                    <a
                      href={`tel:${pharmacy.phone}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "0.65rem 0.85rem",
                        borderRadius: "8px",
                        background: "#f8fafc",
                        border: "1px solid #cbd5e1",
                        color: "#1e293b",
                        textDecoration: "none"
                      }}
                      title={isBangla ? "ফার্মেসিতে কল করুন" : "Call Pharmacy"}
                    >
                      <Phone size={15} />
                    </a>
                  )}

                  {/* Get Directions (Phase 8) */}
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => handleDirectionsClick(e, {
                      lat: isValidCoord(pharmacy.latitude, pharmacy.longitude) ? pharmacy.latitude : null,
                      lng: isValidCoord(pharmacy.latitude, pharmacy.longitude) ? pharmacy.longitude : null,
                      origin: userLocation,
                      googleMapsUrl: pharmacy.google_maps_url,
                      name: pharmacy.name,
                      area: pharmacy.area,
                      address: pharmacy.address
                    })}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "0.35rem",
                      padding: "0.65rem 0.95rem",
                      borderRadius: "8px",
                      background: pharmacy.hasVerifiedCoordinates ? "#f0fdf4" : "#fefce8",
                      border: pharmacy.hasVerifiedCoordinates ? "1px solid #86efac" : "1px solid #fde047",
                      color: pharmacy.hasVerifiedCoordinates ? "#166534" : "#854d0e",
                      textDecoration: "none",
                      fontWeight: 700,
                      fontSize: "0.82rem"
                    }}
                    title={
                      pharmacy.hasVerifiedCoordinates
                        ? (isBangla ? "গুগল ম্যাপসে ড্রাইভিং দিকনির্দেশনা পান" : "Get Google Maps driving directions")
                        : (isBangla ? "গুগল ম্যাপসে অনুসন্ধান করুন (লোকেশন অপ্রমাণিত)" : "Search on Google Maps (Location unverified)")
                    }
                  >
                    <Navigation size={14} />
                    <span>{isBangla ? "দিকনির্দেশনা" : "Directions"}</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── 7. Pagination Controls ──────────────────────────────────────── */}
      {pagination.totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", marginTop: "2.5rem" }}>
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => {
              setCurrentPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 300, behavior: "smooth" });
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.25rem",
              padding: "0.5rem 1rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              background: currentPage <= 1 ? "#f1f5f9" : "#ffffff",
              color: currentPage <= 1 ? "#94a3b8" : "#1e293b",
              fontWeight: 600,
              cursor: currentPage <= 1 ? "not-allowed" : "pointer"
            }}
          >
            <ChevronLeft size={16} /> {isBangla ? "পূর্ববর্তী" : "Previous"}
          </button>

          <span style={{ fontSize: "0.9rem", color: "#64748b", margin: "0 0.5rem" }}>
            {isBangla
              ? `পৃষ্ঠা ${formatNumber(currentPage)} / ${formatNumber(pagination.totalPages)}`
              : `Page ${currentPage} of ${pagination.totalPages}`}
          </span>

          <button
            type="button"
            disabled={currentPage >= pagination.totalPages}
            onClick={() => {
              setCurrentPage((p) => Math.min(pagination.totalPages, p + 1));
              window.scrollTo({ top: 300, behavior: "smooth" });
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.25rem",
              padding: "0.5rem 1rem",
              borderRadius: "8px",
              border: "1px solid #cbd5e1",
              background: currentPage >= pagination.totalPages ? "#f1f5f9" : "#ffffff",
              color: currentPage >= pagination.totalPages ? "#94a3b8" : "#1e293b",
              fontWeight: 600,
              cursor: currentPage >= pagination.totalPages ? "not-allowed" : "pointer"
            }}
          >
            {isBangla ? "পরবর্তী" : "Next"} <ChevronRight size={16} />
          </button>
        </div>
      )}

    </div>
  );
}
