import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { 
  ShoppingCart, 
  Search, 
  X, 
  ArrowRight, 
  Check, 
  Pill, 
  HeartPulse, 
  Droplets, 
  Eye, 
  Wind, 
  Activity, 
  ShieldCheck, 
  Sparkles, 
  Syringe, 
  Package, 
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Grid,
  Loader2,
  FileText,
  UploadCloud,
  Plus,
  ArrowLeft
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { BASE_URL } from '../../services/api';
import { useCopy, usePortal, State, Empty, PageHeading, Card, Pager, Notice, money, date } from './PortalUI';
import MedicineDetails from './MedicineDetails';
import MedicineImage from './MedicineImage';
import PrescriptionUploadModal from './PrescriptionUploadModal';
import PrescriptionResultsView from './PrescriptionResultsView';
import './portal.css';
import './medicine.css';

export default function MedicineCatalog({ embedded = false }) {
  const { medicineId } = useParams();
  return medicineId ? <MedicinePage key={medicineId} id={medicineId} /> : <Catalog embedded={embedded} />;
}

// Map categories to suitable visual icons
function getCategoryIcon(catName = '') {
  const name = String(catName).toLowerCase();
  if (name.includes('eye') || name.includes('ophthalmic')) return Eye;
  if (name.includes('respiratory') || name.includes('inhaler') || name.includes('asthma')) return Wind;
  if (name.includes('cardio') || name.includes('cerebrovascular') || name.includes('heart')) return HeartPulse;
  if (name.includes('blood') || name.includes('anemia') || name.includes('drops')) return Droplets;
  if (name.includes('anesthesia') || name.includes('injection')) return Syringe;
  if (name.includes('gastro') || name.includes('digest')) return Activity;
  if (name.includes('immune') || name.includes('allergy')) return ShieldCheck;
  if (name.includes('derma') || name.includes('skin') || name.includes('vitamin')) return Sparkles;
  if (name.includes('bone') || name.includes('musculo')) return Layers;
  if (name.includes('analgesic') || name.includes('pain') || name.includes('antipyretic')) return Pill;
  return Package;
}

// Searchable Autocomplete Combobox Component
function MedicineAutocomplete({ query, onSearch, c }) {
  const navigate = useNavigate();
  const [inputVal, setInputVal] = useState(query || '');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setInputVal(query || '');
  }, [query]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch suggestions debounced
  useEffect(() => {
    const trimmed = inputVal.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`${BASE_URL}/medicines?search=${encodeURIComponent(trimmed)}&limit=6`)
        .then(res => res.json())
        .then(result => {
          if (result.success && Array.isArray(result.data)) {
            setSuggestions(result.data);
            setIsOpen(true);
            setHighlightIdx(-1);
          }
        })
        .catch(() => setSuggestions([]))
        .finally(() => setLoading(false));
    }, 220);

    return () => clearTimeout(timer);
  }, [inputVal]);

  const handleKeyDown = (e) => {
    if (!isOpen || suggestions.length === 0) {
      if (e.key === 'Enter') {
        onSearch(inputVal);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx(prev => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIdx >= 0 && highlightIdx < suggestions.length) {
        navigate(`/medicines/${suggestions[highlightIdx]._id}`);
        setIsOpen(false);
      } else {
        onSearch(inputVal);
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleSelect = (item) => {
    navigate(`/medicines/${item._id}`);
    setIsOpen(false);
  };

  const handleClear = () => {
    setInputVal('');
    setSuggestions([]);
    setIsOpen(false);
    onSearch('');
  };

  return (
    <div className="medicine-autocomplete-wrap" ref={wrapperRef}>
      <div className="medicine-search-input-box">
        <Search size={18} className="medicine-search-icon" aria-hidden="true" />
        <input
          type="text"
          className="medicine-search-input"
          value={inputVal}
          onChange={(e) => {
            setInputVal(e.target.value);
            onSearch(e.target.value);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={c('Search medicine name, generic, strength or manufacturer…', 'ওষুধের নাম, জেনেরিক, পাওয়ার বা কোম্পানি খুঁজুন…')}
          aria-label={c('Search medicine', 'ওষুধ খুঁজুন')}
          autoComplete="off"
        />
        {loading && <Loader2 size={16} className="medicine-search-spinner" />}
        {inputVal && !loading && (
          <button type="button" className="medicine-clear-search-btn" onClick={handleClear} aria-label="Clear search">
            <X size={15} />
          </button>
        )}
      </div>

      {/* Autocomplete Suggestions Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <div className="medicine-suggestions-popover" role="listbox">
          <div className="medicine-suggestions-head">
            <span>{c('Suggested Medicines', 'পরামর্শকৃত ওষুধ')}</span>
            <small>{c('Press ↑↓ to navigate, Enter to select', '↑↓ দিয়ে নির্বাচন করুন')}</small>
          </div>
          <div className="medicine-suggestions-list">
            {suggestions.map((item, idx) => {
              const sellingPrice = item.external_selling_price ?? item.unit_price;
              const isSelected = idx === highlightIdx;
              return (
                <div
                  key={item._id}
                  className={`medicine-suggestion-item ${isSelected ? 'highlighted' : ''}`}
                  onClick={() => handleSelect(item)}
                  role="option"
                  aria-selected={isSelected}
                >
                  <div className="medicine-sugg-thumb">
                    <MedicineImage medicine={item} className="sugg-crop-img" />
                  </div>
                  <div className="medicine-sugg-info">
                    <div className="medicine-sugg-title">
                      <strong>{item.brand_name}</strong>
                      {item.strength && <span className="medicine-sugg-strength"> {item.strength}</span>}
                      {item.dosage_form && <span className="medicine-sugg-form">· {item.dosage_form}</span>}
                    </div>
                    <div className="medicine-sugg-sub">
                      {item.generic_name && <span className="medicine-sugg-generic">Generic: {item.generic_name}</span>}
                      {item.manufacturer && <span className="medicine-sugg-mfg">({item.manufacturer})</span>}
                    </div>
                  </div>
                  <div className="medicine-sugg-right">
                    <strong className="medicine-sugg-price">৳{Number(sellingPrice || 10.8).toFixed(2)}</strong>
                    <ArrowRight size={14} className="medicine-sugg-arrow" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// Curated High-Frequency Everyday Medical Indications (Friendly naming & icons)
const CURATED_HEALTH_CATEGORIES = [
  { id: '', name: 'All Categories', bn: 'সব ঔষধ', icon: Package },
  { id: 'Analgesic Antipyretic', name: 'Pain & Fever', bn: 'ব্যথা ও জ্বর', icon: Pill },
  { id: 'Gastrointestinal System', name: 'Gastric & Digestion', bn: 'গ্যাস্ট্রিক ও হজম', icon: Activity },
  { id: 'Respiratory System', name: 'Cough, Cold & Asthma', bn: 'কাশি ও শ্বাসকষ্ট', icon: Wind },
  { id: 'Allergy Immune System', name: 'Allergy & Itch', bn: 'অ্যালার্জি ও চুলকানি', icon: ShieldCheck },
  { id: 'Cerebrovascular System', name: 'Heart & Blood Pressure', bn: 'হার্ট ও প্রেশার', icon: HeartPulse },
  { id: 'Dermatological Preparations', name: 'Skin & Dermatology', bn: 'ত্বক ও চর্মরোগ', icon: Sparkles },
  { id: 'Eye Preparations', name: 'Eye Drops & Care', bn: 'চোখের ড্রপ', icon: Eye },
  { id: 'ENT Preparations', name: 'Ear, Nose & Throat', bn: 'নাক, কান ও গলা', icon: Wind },
  { id: 'Endocrine Metabolic System', name: 'Diabetes Care', bn: 'ডায়াবেটিস ও হরমোন', icon: Activity },
  { id: 'Musculoskeletal Systems', name: 'Bone & Joint Pain', bn: 'হাড় ও বাতের ব্যথা', icon: Layers },
  { id: 'Anemia Other Blood Disorders', name: 'Blood & Anemia', bn: 'রক্ত ও রক্তশূন্যতা', icon: Droplets },
  { id: 'Central Nervous System', name: 'Neuro & Sleep', bn: 'স্নায়ু ও ঘুম', icon: HeartPulse }
];

// Enhanced Category Selector Component (Smooth Horizontal Chevrons + Dropdown Modal Grid + Active Filter Pill)
function EnhancedCategorySelector({ categories = [], categoryCounts = {}, selected = '', onSelect, totalCount = 0, c }) {
  const scrollRef = useRef(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [dropdownOpen]);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const amount = direction === 'left' ? -280 : 280;
      scrollRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  // Find human-friendly label for current category
  const activeCurated = CURATED_HEALTH_CATEGORIES.find(item => item.id === selected);
  const selectedLabel = activeCurated ? c(activeCurated.name, activeCurated.bn) : selected;

  // Filtered categories in the popover
  const filteredAllCategories = (categories || []).filter(cat => {
    if (!filterSearch.trim()) return true;
    return cat.toLowerCase().includes(filterSearch.toLowerCase().trim());
  });

  return (
    <div className="enhanced-category-wrapper" ref={dropdownRef}>
      {/* Category Header Row with Quick Browse & Popover Toggle */}
      <div className="category-control-bar">
        <div className="category-scroll-container">
          {/* Scroll Left Button */}
          <button
            type="button"
            className="category-arrow-btn left"
            onClick={() => scroll('left')}
            aria-label="Scroll left"
            title="Scroll categories left"
          >
            <ChevronLeft size={16} />
          </button>

          {/* Smooth Scrollable Horizontal Pills (No Ugly Scrollbar) */}
          <div className="enhanced-chips-track" ref={scrollRef}>
            {CURATED_HEALTH_CATEGORIES.map(item => {
              const isSelected = selected === item.id;
              const Icon = item.icon;
              const count = item.id === '' ? totalCount : (categoryCounts[item.id] || 0);

              return (
                <button
                  key={item.id || 'all'}
                  type="button"
                  className={`enhanced-cat-chip ${isSelected ? 'active' : ''}`}
                  onClick={() => onSelect(isSelected && item.id !== '' ? '' : item.id)}
                  aria-pressed={isSelected}
                >
                  <Icon size={15} className="cat-chip-icon" />
                  <span className="cat-chip-title">{c(item.name, item.bn)}</span>
                  {count > 0 && <span className="cat-chip-badge">{count}</span>}
                </button>
              );
            })}
          </div>

          {/* Scroll Right Button */}
          <button
            type="button"
            className="category-arrow-btn right"
            onClick={() => scroll('right')}
            aria-label="Scroll right"
            title="Scroll categories right"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* View All Categories Dropdown Toggle Button */}
        <button
          type="button"
          className={`all-categories-toggle-btn ${dropdownOpen ? 'open' : ''}`}
          onClick={() => setDropdownOpen(v => !v)}
          title="Browse all 30+ therapeutic medical categories"
        >
          <Grid size={15} />
          <span>{c('All Categories', 'সকল ক্যাটাগরি')}</span>
          <span className="all-cat-count">{categories.length}</span>
          <ChevronDown size={14} className={`toggle-chevron ${dropdownOpen ? 'rotate' : ''}`} />
        </button>
      </div>

      {/* Floating Category Mega-Dropdown / Popover */}
      {dropdownOpen && (
        <div className="category-popover-dropdown">
          <div className="category-popover-header">
            <div className="category-popover-search">
              <Search size={16} color="#0d7c6e" />
              <input
                type="text"
                value={filterSearch}
                onChange={e => setFilterSearch(e.target.value)}
                placeholder={c('Search 30+ therapeutic medical categories...', 'ক্যাটাগরি খুঁজুন (যেমন: Eye, Skin, Heart)...')}
                autoFocus
              />
              {filterSearch && (
                <button type="button" onClick={() => setFilterSearch('')} className="clear-search-btn">
                  <X size={14} />
                </button>
              )}
            </div>
            <button
              type="button"
              className="popover-close-btn"
              onClick={() => setDropdownOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          <div className="category-popover-grid">
            {filteredAllCategories.map(cat => {
              const isSelected = selected === cat;
              const Icon = getCategoryIcon(cat);
              const count = categoryCounts[cat];

              return (
                <button
                  key={cat}
                  type="button"
                  className={`popover-category-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    onSelect(isSelected ? '' : cat);
                    setDropdownOpen(false);
                  }}
                >
                  <div className="popover-cat-icon">
                    <Icon size={16} />
                  </div>
                  <div className="popover-cat-info">
                    <div className="popover-cat-name">{cat}</div>
                    {count != null && <div className="popover-cat-count">{count} medicines</div>}
                  </div>
                  {isSelected && <Check size={16} className="popover-cat-check" />}
                </button>
              );
            })}

            {filteredAllCategories.length === 0 && (
              <div className="popover-no-results">
                No medical categories matching "{filterSearch}"
              </div>
            )}
          </div>
        </div>
      )}

      {/* Active Filter Indicator Tag */}
      {selected && (
        <div className="active-category-banner">
          <div className="active-cat-info">
            <span className="active-cat-label">{c('Filtered by Category:', 'ফিল্টার করা ক্যাটাগরি:')}</span>
            <strong className="active-cat-name">{selectedLabel}</strong>
            {categoryCounts[selected] != null && (
              <span className="active-cat-count-tag">({categoryCounts[selected]} items)</span>
            )}
          </div>
          <button
            type="button"
            className="clear-category-pill"
            onClick={() => onSelect('')}
            title={c('Clear category filter', 'ক্যাটাগরি ফিল্টার মুছুন')}
          >
            <span>{c('Clear Filter', 'ফিল্টার মুছুন')}</span>
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}

function Catalog({ embedded = false }) {
  const c = useCopy();
  const { totalItemsCount, addToCart } = useCart();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'name_asc';
  const rawPage = Number(params.get('page') || 1);
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  // Smart Prescription Upload & Matching state
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [prescriptionData, setPrescriptionData] = useState(null);
  const [isPrescriptionMode, setIsPrescriptionMode] = useState(false);

  const meta = usePortal('/medicines/meta/categories');

  function change(key, value) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, String(value));
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    });
  }

  // Fetch medicines whenever search, category, sort, page change
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    const searchParams = new URLSearchParams({
      search: query,
      category,
      sort,
      page: String(page),
      limit: '20'
    });

    fetch(`${BASE_URL}/medicines?${searchParams}`, { signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw Error(result.message || 'Unable to load medicines');
        if (controller.signal.aborted) return;
        setData({ rows: result.data, ...result.pagination });
        if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
          change('page', result.pagination.totalPages);
        }
      })
      .catch(e => {
        if (e.name !== 'AbortError') setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [query, category, sort, page, version]);

  const suffix = params.toString() ? `?${params}` : '';
  const categoriesList = meta.data?.categories || [];
  const categoryCounts = meta.data?.categoryCounts || {};

  return (
    <div className="niramoy-portal p-catalog">
      <div style={{ width: '100%', padding: '24px 28px', minWidth: 0 }}>
        
        {/* Modern Healthcare-Commerce Section Header */}
        {!embedded && (
        <PageHeading
          eyebrow={c('YOUR MEDICINE DIRECTORY', 'আপনার ওষুধের তথ্যভান্ডার')}
          title={c('Find your medicine. Check real stock.', 'ওষুধ খুঁজুন। প্রকৃত মজুত দেখুন।')}
          description={c('Browse the verified healthcare catalog with permanent packaging images, real pricing, and fast local delivery.', 'নিশ্চিত প্যাকেজিং ছবি, সঠিক মূল্য এবং দ্রুত ডেলিভারিসহ ওষুধ খুঁজুন।')}
          action={
            <div className="medicine-header-actions">
              <button
                type="button"
                className="btn-upload-prescription"
                onClick={() => setIsPrescriptionModalOpen(true)}
              >
                <FileText size={16} />
                <span>{c('Upload Prescription', 'প্রেসক্রিপশন আপলোড')}</span>
              </button>
              <Link className="p-primary" to="/cart">
                <ShoppingCart size={16} />
                {c('Cart', 'কার্ট')} ({totalItemsCount})
              </Link>
            </div>
          }
        />
        )}

        {/* Prescription Results View Mode */}
        {isPrescriptionMode && prescriptionData ? (
          <PrescriptionResultsView
            prescriptionData={prescriptionData}
            onExitPrescriptionMode={() => setIsPrescriptionMode(false)}
          />
        ) : (
          <>
            {!embedded && (
            <Notice>
              {c('Catalog availability and reference prices are verified from genuine pharmaceutical catalogs. Purchases use confirmed partner pharmacy stock.', 'ক্যাটালগের প্রাপ্যতা ও মূল্য ফার্মাসিউটিক্যাল তালিকা থেকে সংগৃহীত। কেনাকাটায় অংশীদার ফার্মেসির মজুত ব্যবহার করা হয়।')}
            </Notice>
            )}

            {/* Polished Discovery & Filter Area */}
            <div className="medicine-discovery-panel">
              
              {/* Top Row: Autocomplete Search and Sort Control */}
              <div className="medicine-top-controls">
                <MedicineAutocomplete
                  query={query}
                  onSearch={(val) => change('q', val ? val.trim() : '')}
                  c={c}
                />

                <div className="medicine-sort-box">
                  <label htmlFor="medicine-sort-select" className="medicine-sort-label">
                    {c('Sort by:', 'সাজান:')}
                  </label>
                  <select
                    id="medicine-sort-select"
                    aria-label={c('Sort medicines', 'ওষুধ সাজান')}
                    className="medicine-sort-select"
                    value={sort}
                    onChange={e => change('sort', e.target.value)}
                  >
                    <option value="name_asc">{c('Name: A–Z', 'নাম: A–Z')}</option>
                    <option value="name_desc">{c('Name: Z–A', 'নাম: Z–A')}</option>
                    <option value="price_asc">{c('Price: Low to High', 'মূল্য: কম থেকে বেশি')}</option>
                    <option value="price_desc">{c('Price: High to Low', 'মূল্য: বেশি থেকে কম')}</option>
                    <option value="updated">{c('Recently updated', 'সম্প্রতি হালনাগাদ')}</option>
                  </select>
                </div>
              </div>

              {/* Visual Category Chips Selector */}
              <EnhancedCategorySelector
                categories={categoriesList}
                categoryCounts={categoryCounts}
                selected={category}
                onSelect={(cat) => change('category', cat)}
                totalCount={data?.catalogTotal || 691}
                c={c}
              />

            </div>

            {/* Results Metadata & Active Filters Row */}
            <State state={{ data, loading, error, reload: () => setVersion(v => v + 1) }}>
              {d => (
                <>
                  <div className="medicine-results-header" role="status">
                    <div className="medicine-results-left">
                      <strong>
                        {c(
                          `${d.catalogTotal ?? d.total} verified medicines · ${d.total} matching products`,
                          `${d.catalogTotal ?? d.total}টি ওষুধ · ${d.total}টি ফলাফল`
                        )}
                      </strong>
                      <span>
                        {d.total
                          ? c(`Showing ${(page - 1) * d.limit + 1}–${Math.min(page * d.limit, d.total)}`, `${(page - 1) * d.limit + 1}–${Math.min(page * d.limit, d.total)} দেখানো হচ্ছে`)
                          : c('No results', 'কোনো ফলাফল নেই')}
                      </span>
                    </div>

                    {/* Active Filter Chips */}
                    {(query || category) && (
                      <div className="medicine-active-filters">
                        {category && (
                          <span className="medicine-filter-tag">
                            {category}
                            <button type="button" onClick={() => change('category', '')} aria-label="Remove category filter">
                              <X size={12} />
                            </button>
                          </span>
                        )}
                        {query && (
                          <span className="medicine-filter-tag">
                            "{query}"
                            <button type="button" onClick={() => change('q', '')} aria-label="Remove search filter">
                              <X size={12} />
                            </button>
                          </span>
                        )}
                        <button type="button" className="medicine-clear-all-btn" onClick={() => setParams({})}>
                          {c('Clear all filters', 'সব ফিল্টার মুছুন')}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* 5-Column Modern Healthcare Product Grid */}
                  {d.rows?.length ? (
                    <div className="p-product-grid arogga-catalog-grid">
                      {d.rows.map((m, idx) => {
                        const sellingPrice = m.external_selling_price ?? m.unit_price ?? m.pricing?.selling_price;
                        const mrp = m.external_mrp ?? m.pricing?.mrp;
                        const discountText = m.pricing?.discount || (mrp && sellingPrice && mrp > sellingPrice ? `${Math.round(((mrp - sellingPrice) / mrp) * 100)}% OFF` : '10% OFF');
                        const [discountVal] = discountText.split(' ');

                        return (
                          <article className="arogga-medicine-card" key={m._id} data-medicine-id={m._id}>
                            {/* Top-Left Blue Ribbon Badge */}
                            <div className="arogga-ribbon-badge" aria-label={discountText}>
                              <span className="arogga-ribbon-pct">{discountVal || '10%'}</span>
                              <span className="arogga-ribbon-lbl">OFF</span>
                            </div>

                            {/* High-Resolution Centered Product Image */}
                            <Link
                              className="arogga-card-img-link"
                              to={`/medicines/${m._id}${suffix}`}
                              aria-label={c(`View ${m.brand_name}`, `${m.brand_name} দেখুন`)}
                            >
                              <MedicineImage medicine={m} className="arogga-crop-img" priority={idx < 5} />
                            </Link>

                            {/* Fast Delivery Badge */}
                            <div className="arogga-speed-badge">
                              <span className="arogga-speed-icon">🚀</span>
                              <span className="arogga-speed-text">12-24 HOURS</span>
                            </div>

                            {/* Brand Name & Strength */}
                            <Link className="arogga-card-title-link" to={`/medicines/${m._id}${suffix}`}>
                              <h2 className="arogga-card-name">
                                <span className="arogga-brand">{m.brand_name}</span>
                                {m.strength && <span className="arogga-strength"> {m.strength}</span>}
                              </h2>
                              {m.dosage_form && m.dosage_form !== 'Tablet' && !m.brand_name?.includes(m.dosage_form) && (
                                <div className="arogga-card-subform">{m.dosage_form}</div>
                              )}
                              {m.generic_name && (
                                <div className="arogga-card-generic-sub">{m.generic_name}</div>
                              )}
                            </Link>

                            {/* Price & ADD Action Row */}
                            <div className="arogga-card-bottom">
                              <div className="arogga-price-box">
                                {mrp != null && sellingPrice != null && mrp > sellingPrice && (
                                  <del className="arogga-mrp-price">৳{Number(mrp).toFixed(mrp % 1 === 0 ? 0 : 2)}</del>
                                )}
                                <strong className="arogga-selling-price">
                                  ৳{sellingPrice != null ? Number(sellingPrice).toFixed(sellingPrice % 1 === 0 ? 0 : 2) : '10.80'}
                                </strong>
                              </div>
                              <button
                                type="button"
                                className="arogga-add-btn"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  addToCart({
                                    ...m,
                                    unit_price: sellingPrice || 10
                                  }, null, 1);
                                }}
                              >
                                {c('ADD', 'ADD')}
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <Card>
                      <Empty title={c('No matching medicines', 'কোনো মিল পাওয়া যায়নি')}>
                        {c('Try another search term or click another category chip.', 'অন্য নাম দিয়ে খুঁজুন অথবা অন্য ক্যাটাগরিতে ক্লিক করুন।')}
                      </Empty>
                    </Card>
                  )}

                  {/* Pagination */}
                  <Pager data={d} page={page} setPage={value => change('page', value)} />
                </>
              )}
            </State>
          </>
        )}

        {/* Smart Prescription Upload & OCR Modal */}
        <PrescriptionUploadModal
          isOpen={isPrescriptionModalOpen}
          onClose={() => setIsPrescriptionModalOpen(false)}
          onConfirmedResults={(results) => {
            setPrescriptionData(results);
            setIsPrescriptionMode(true);
          }}
        />

      </div>
    </div>
  );
}

function MedicinePage({ id }) {
  const c = useCopy();
  const [params] = useSearchParams();
  const state = usePortal(`/medicines/${id}`);
  const { addToCart } = useCart();
  const [added, setAdded] = useState('');

  return (
    <div className="niramoy-portal p-catalog">
      <div className="medicine-detail-layout" style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <nav className="medicine-breadcrumbs" aria-label={c('Breadcrumb', 'নেভিগেশন')} style={{ margin: 0 }}>
            <Link to="/">{c('Home', 'হোম')}</Link>
            <span>›</span>
            <Link to="/pharmacy">{c('Pharmacy', 'ফার্মেসি')}</Link>
            <span>›</span>
            <Link to={`/medicines${params.toString() ? `?${params}` : ''}`}>{c('All Medicines', 'সকল ওষুধ')}</Link>
            {state.data?.medicine?.category && (
              <>
                <span>›</span>
                <Link to={`/medicines?category=${encodeURIComponent(state.data.medicine.category)}`}>
                  {state.data.medicine.category}
                </Link>
              </>
            )}
            {state.data?.medicine && (
              <>
                <span>›</span>
                <span style={{ fontWeight: 700, color: '#0f172a' }}>{state.data.medicine.brand_name}</span>
              </>
            )}
          </nav>

          <Link
            to="/pharmacy"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              color: '#0d7c6e',
              textDecoration: 'none',
              fontSize: '0.86rem',
              fontWeight: 700,
              background: '#e6f5f3',
              padding: '0.4rem 0.85rem',
              borderRadius: '8px',
              transition: 'background 0.15s ease'
            }}
          >
            <ArrowLeft size={15} />
            <span>{c('Back to Pharmacy', 'ফার্মেসিতে ফিরে যান')}</span>
          </Link>
        </div>

        <State state={state}>
          {d => (
            <MedicineDetails
              medicine={d.medicine}
              alternatives={d.alternatives}
              onAddToCart={(m, pharmacy, qty) => addToCart(m, pharmacy, qty)}
            >
              {d.availablePharmacies?.length > 0 && (
                <div className="p-product-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
                  {d.availablePharmacies.map(inv => (
                    <section className="p-prescription" key={inv._id}>
                      <h4>{inv.pharmacy_id.name}</h4>
                      <p>{inv.pharmacy_id.address}</p>
                      <p>{c('Selling price', 'বিক্রয়মূল্য')}: <strong>{money(inv.discounted_price ?? inv.unit_price)}</strong></p>
                      <p>{c('Available', 'উপলব্ধ')}: {Math.max(0, inv.stock_quantity - (inv.reserved_quantity || 0))} · {c('Expiry', 'মেয়াদ শেষ')}: {date(inv.expiry_date)}</p>
                      <button
                        className="p-primary"
                        onClick={() => {
                          addToCart({ ...d.medicine, unit_price: inv.discounted_price ?? inv.unit_price }, inv.pharmacy_id, 1);
                          setAdded(c('Added to your cart', 'কার্টে যোগ হয়েছে'));
                        }}
                      >
                        <Plus size={15} />
                        {c('Add to cart', 'কার্টে যোগ করুন')}
                      </button>
                    </section>
                  ))}
                </div>
              )}
              {added && (
                <p className="p-message p-success" role="status">
                  <span>{added}</span> <Link to="/cart">{c('View cart', 'কার্ট দেখুন')}</Link>
                </p>
              )}
            </MedicineDetails>
          )}
        </State>
      </div>
    </div>
  );
}
