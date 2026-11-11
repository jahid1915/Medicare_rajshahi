import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ShoppingCart,
  Plus,
  Minus,
  Check,
  ShieldCheck,
  Store,
  Info,
  Clock,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useCopy } from './PortalUI';
import MedicineImage from './MedicineImage';

export default function PrescriptionResultsView({
  prescriptionData,
  onExitPrescriptionMode
}) {
  const c = useCopy();
  const { addToCart, items } = useCart();

  // Track quantity per item and added states
  const [quantities, setQuantities] = useState({});
  const [addedMap, setAddedMap] = useState({});

  const detectedList = prescriptionData?.detectedMedicines || [];
  const fileName = prescriptionData?.fileName || 'Prescription';

  const getQty = (id) => quantities[id] || 1;
  const setQty = (id, delta) => {
    setQuantities(prev => ({
      ...prev,
      [id]: Math.max(1, Math.min(20, (prev[id] || 1) + delta))
    }));
  };

  const handleAddToCart = (medicine, isAlternative = false, prescribedName = '') => {
    const qty = getQty(medicine._id);
    const sellingPrice = medicine.unit_price ?? medicine.external_selling_price ?? 10.8;

    addToCart(
      {
        ...medicine,
        unit_price: sellingPrice
      },
      medicine.defaultPharmacy || null,
      qty,
      {
        isAlternative,
        prescribedName: prescribedName || medicine.brand_name
      }
    );

    setAddedMap(prev => ({ ...prev, [medicine._id]: true }));
    setTimeout(() => {
      setAddedMap(prev => ({ ...prev, [medicine._id]: false }));
    }, 1800);
  };

  const totalDetected = detectedList.length;
  const matchedCount = detectedList.filter(d => d.matchedMedicine).length;
  const inStockCount = detectedList.filter(d => d.inStock || (d.alternatives && d.alternatives.some(a => a.in_stock))).length;

  return (
    <div className="prescription-results-container">
      {/* Top Banner */}
      <div className="prescription-banner">
        <div className="prescription-banner-left">
          <div className="rx-banner-badge">
            <FileText size={18} />
            <span>{c('Prescription Analysis Mode', 'প্রেসক্রিপশন ফলাফল মোড')}</span>
          </div>
          <h2 className="rx-banner-title">
            {c(`Showing ${totalDetected} medicines detected in "${fileName}"`, `"${fileName}"-এ শনাক্তকৃত ${totalDetected}টি ওষুধ প্রদর্শিত হচ্ছে`)}
          </h2>
          <p className="rx-banner-meta">
            <span>{matchedCount} {c('catalog matches found', 'ক্যাটালগ পণ্য পাওয়া গেছে')}</span> ·{' '}
            <span className="rx-stock-count">{inStockCount} {c('available in partner pharmacies', 'অংশীদার ফার্মেসিতে মজুত আছে')}</span>
          </p>
        </div>

        <button
          type="button"
          className="btn-exit-rx-mode"
          onClick={onExitPrescriptionMode}
        >
          <ArrowLeft size={16} />
          <span>{c('Exit Prescription Mode / Full Catalog', 'প্রেসক্রিপশন মোড বন্ধ করুন / পুরো ক্যাটালগ')}</span>
        </button>
      </div>

      {/* Safety Notice */}
      <div className="prescription-clinical-disclaimer">
        <ShieldCheck size={18} color="var(--color-primary, #087f83)" style={{ flexShrink: 0 }} />
        <p>
          {c(
            'Clinical Safety Notice: Medicine matches are based on active ingredients, dosage forms, and strengths. If an original brand is out of stock, verified therapeutic alternatives are suggested below. Please consult your prescribing doctor or a licensed pharmacist before altering your medication schedule.',
            'নিরাপত্তা সতর্কতা: ওষুধের সক্রিয় উপাদান ও মাত্রার ওপর ভিত্তি করে ফলাফল দেখানো হয়েছে। মূল ব্র্যান্ডের স্টক না থাকলে বিকল্প ওষুধের পরামর্শ দেওয়া হয়েছে। কোনো পরিবর্তনের পূর্বে চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন।'
          )}
        </p>
      </div>

      {/* List of Detected Medicine Cards */}
      <div className="prescription-cards-list">
        {detectedList.map((item, index) => {
          const m = item.matchedMedicine;
          const extracted = item.extracted || {};
          const isExact = item.matchType === 'exact';
          const inStock = item.inStock;
          const alternatives = item.alternatives || [];
          const hasAlternatives = alternatives.length > 0;
          const isAdded = m ? addedMap[m._id] : false;

          return (
            <div className="prescription-item-card" key={item.id || index}>
              
              {/* Card Header: Extracted Doctor's Prescription Line */}
              <div className="rx-item-header">
                <div className="rx-header-left">
                  <span className="rx-order-number">#{index + 1}</span>
                  <div className="rx-prescription-line">
                    <span className="rx-label">{c('Prescribed item:', 'প্রেসক্রিপশনে উল্লেখিত ওষুধ:')}</span>
                    <strong className="rx-prescribed-text">
                      {extracted.rawLine || extracted.extractedName}
                    </strong>
                    {extracted.extractedStrength && (
                      <span className="rx-strength-chip">{extracted.extractedStrength}</span>
                    )}
                    {extracted.dosageForm && (
                      <span className="rx-form-chip">{extracted.dosageForm}</span>
                    )}
                  </div>
                </div>

                {/* Match Status Badge */}
                <div className="rx-match-badge-wrap">
                  {isExact ? (
                    <span className="rx-badge-exact">
                      <CheckCircle2 size={13} /> {c('Exact Catalog Match', 'সঠিক ক্যাটালগ মিল')}
                    </span>
                  ) : m ? (
                    <span className="rx-badge-likely">
                      <Sparkles size={13} /> {c('Likely Match', 'সম্ভাব্য মিল')}
                    </span>
                  ) : (
                    <span className="rx-badge-none">
                      <AlertTriangle size={13} /> {c('No Direct Catalog Match', 'সরাসরি ক্যাটালগ মিল নেই')}
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body: Confirmed Catalog Product */}
              {m ? (
                <div className="rx-product-row">
                  {/* Image Link */}
                  <div className="rx-product-img-box">
                    <MedicineImage medicine={m} className="rx-card-thumb" />
                    {m.mrp && m.unit_price && m.mrp > m.unit_price && (
                      <span className="rx-img-discount-badge">10% OFF</span>
                    )}
                  </div>

                  {/* Medicine Details */}
                  <div className="rx-product-details">
                    <div className="rx-brand-line">
                      <h3 className="rx-product-title">{m.brand_name}</h3>
                      {m.strength && <span className="rx-prod-strength">{m.strength}</span>}
                      {m.dosage_form && <span className="rx-prod-form">· {m.dosage_form}</span>}
                    </div>

                    <p className="rx-prod-generic">
                      <strong>Generic:</strong> {m.generic_name || 'Active component'}
                    </p>

                    {m.manufacturer && (
                      <p className="rx-prod-mfg">
                        <strong>Manufacturer:</strong> {m.manufacturer}
                      </p>
                    )}

                    {/* Extracted Dosage instructions */}
                    {(extracted.frequency || extracted.duration || extracted.instructions) && (
                      <div className="rx-instructions-pill">
                        <Clock size={13} />
                        <span>
                          {extracted.frequency && `${extracted.frequency} `}
                          {extracted.duration && `· ${extracted.duration} `}
                          {extracted.instructions && `· ${extracted.instructions}`}
                        </span>
                      </div>
                    )}

                    {/* Stock & Pharmacy Info */}
                    <div className="rx-stock-row">
                      {inStock ? (
                        <span className="rx-stock-tag in-stock">
                          <CheckCircle2 size={13} />
                          {c(
                            `In Stock at ${item.availablePharmaciesCount || 1} partner pharmacies in Rajshahi`,
                            `রাজশাহীর ${item.availablePharmaciesCount || 1}টি অংশীদার ফার্মেসিতে মজুত আছে`
                          )}
                        </span>
                      ) : (
                        <span className="rx-stock-tag out-of-stock">
                          <AlertTriangle size={13} />
                          {c('Currently out of stock in partner pharmacies', 'অংশীদার ফার্মেসিতে সাময়িকভাবে মজুত নেই')}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Price & Action Right Box */}
                  <div className="rx-product-action-box">
                    <div className="rx-price-area">
                      {m.mrp && m.unit_price && m.mrp > m.unit_price && (
                        <del className="rx-mrp-price">৳{Number(m.mrp).toFixed(2)}</del>
                      )}
                      <strong className="rx-current-price">৳{Number(m.unit_price || 10.8).toFixed(2)}</strong>
                      <span className="rx-price-unit">{c('/ unit price', '/ প্রতি পিস')}</span>
                    </div>

                    {inStock ? (
                      <div className="rx-qty-cart-wrap">
                        <div className="rx-qty-picker" aria-label="Quantity picker">
                          <button
                            type="button"
                            className="rx-qty-btn"
                            onClick={() => setQty(m._id, -1)}
                            disabled={getQty(m._id) <= 1}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="rx-qty-val">{getQty(m._id)}</span>
                          <button
                            type="button"
                            className="rx-qty-btn"
                            onClick={() => setQty(m._id, 1)}
                            disabled={getQty(m._id) >= 20}
                            aria-label="Increase quantity"
                          >
                            <Plus size={14} />
                          </button>
                        </div>

                        <button
                          type="button"
                          className={`rx-add-cart-btn ${isAdded ? 'added' : ''}`}
                          onClick={() => handleAddToCart(m, false, extracted.extractedName)}
                        >
                          {isAdded ? (
                            <>
                              <Check size={16} />
                              <span>{c('Added to Cart', 'যোগ করা হয়েছে')}</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart size={16} />
                              <span>{c('Add to Cart', 'কার্টে যোগ করুন')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <span className="rx-check-alt-notice">
                        {hasAlternatives ? c('See alternatives below', 'নিচে বিকল্প দেখুন') : c('Check back soon', 'শীঘ্রই মজুত হবে')}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                /* No Catalog Match Fallback */
                <div className="rx-no-match-box">
                  <HelpCircle size={24} color="#64748b" />
                  <div>
                    <h4>{c('No direct catalog match found', 'ক্যাটালগে কোনো সরাসরি মিল পাওয়া যায়নি')}</h4>
                    <p>
                      {c(
                        `We could not find "${extracted.extractedName}" in the 691 verified medicines catalog. You can search manually with common brand spelling.`,
                        `"${extracted.extractedName}" নামটি ক্যাটালগে মেলেনি। অন্য বানানে খুঁজে দেখতে পারেন।`
                      )}
                    </p>
                  </div>
                </div>
              )}

              {/* Alternative Recommendations Section (when original is out of stock or requested) */}
              {(!inStock || !m) && hasAlternatives && (
                <div className="prescription-alternatives-section">
                  <div className="rx-alt-header">
                    <AlertTriangle size={15} color="#ca8a04" />
                    <h4>
                      {c('Requested medicine unavailable — possible alternatives', 'অনুরোধকৃত ওষুধ অনুপলব্ধ — সম্ভাব্য বিকল্প')}
                    </h4>
                  </div>

                  <p className="rx-alt-desc">
                    {c(
                      'The following brands contain the identical active ingredient, strength, and dosage form with verified Rajshahi partner pharmacy availability:',
                      'নিচের বিকল্প ব্র্যান্ডগুলোতে একই সক্রিয় উপাদান, শক্তি ও মাত্রা রয়েছে এবং রাজশাহীর ফার্মেসিতে মজুত পাওয়া গেছে:'
                    )}
                  </p>

                  <div className="rx-alternatives-grid">
                    {alternatives.map((alt) => {
                      const isAltAdded = addedMap[alt._id];
                      return (
                        <div className="rx-alt-card" key={alt._id}>
                          <div className="rx-alt-thumb">
                            <MedicineImage medicine={alt} className="alt-crop-img" />
                          </div>

                          <div className="rx-alt-info">
                            <div className="rx-alt-title-row">
                              <h5 className="rx-alt-name">{alt.brand_name}</h5>
                              <span className="rx-alt-pill">Alternative Brand</span>
                            </div>

                            <p className="rx-alt-generic">
                              <strong>Generic:</strong> {alt.generic_name} ({alt.strength} · {alt.dosage_form})
                            </p>
                            <p className="rx-alt-mfg">{alt.manufacturer}</p>

                            <div className="rx-alt-stock-tag">
                              <CheckCircle2 size={12} color="#16a34a" />
                              <span>{alt.in_stock ? c('In Stock at Partner Pharmacy', 'ফার্মেসিতে মজুত আছে') : c('Limited Stock', 'সীমিত মজুত')}</span>
                            </div>

                            <div className="rx-alt-bottom">
                              <div className="rx-alt-price">
                                <strong>৳{Number(alt.unit_price || 10).toFixed(2)}</strong>
                              </div>

                              <button
                                type="button"
                                className={`rx-alt-add-btn ${isAltAdded ? 'added' : ''}`}
                                onClick={() => handleAddToCart(alt, true, extracted.extractedName)}
                              >
                                {isAltAdded ? (
                                  <>
                                    <Check size={14} />
                                    <span>{c('Added', 'যোগ হয়েছে')}</span>
                                  </>
                                ) : (
                                  <>
                                    <ShoppingCart size={14} />
                                    <span>{c('Add Alternative', 'বিকল্প যোগ করুন')}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          );
        })}
      </div>
    </div>
  );
}

