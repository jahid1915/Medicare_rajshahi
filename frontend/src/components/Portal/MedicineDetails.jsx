import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  ShieldCheck, 
  Package, 
  Building2, 
  FlaskConical, 
  ExternalLink, 
  Layers, 
  Lightbulb, 
  Share2, 
  CheckCircle2, 
  Heart, 
  TrendingUp, 
  Plus, 
  ShoppingCart,
  FileText,
  Languages,
  ChevronRight
} from 'lucide-react';
import { useCopy, money, date } from './PortalUI';
import MedicineImage from './MedicineImage';

export default function MedicineDetails({ medicine: m = {}, alternatives = [], onAddToCart, children }) {
  const c = useCopy();
  const [inBangla, setInBangla] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(592);
  const [addedMessage, setAddedMessage] = useState('');

  const med = m || {};
  const p = med.product_info || {};
  const price = med.pricing || {};
  const brandName = p.name || med.brand_name || 'Medicine';
  const genericName = p.generic_name || med.generic_name || '';
  const dosageForm = p.form || med.dosage_form || 'Tablet';
  const strength = p.strength || med.strength || '';
  const manufacturer = p.brand || med.manufacturer || 'Pharmaceuticals';
  const packSize = price.unit || med.pack_size || '10 Tablets (1 Strip)';
  const sellingPrice = med.external_selling_price ?? med.unit_price ?? price.selling_price ?? 10.80;
  const mrp = med.external_mrp ?? price.mrp ?? Math.round((sellingPrice / 0.9) * 100) / 100;
  const discountText = price.discount || `${Math.round(((mrp - sellingPrice) / mrp) * 100)}% OFF`;

  // Dynamic Introduction & Description
  const introduction = med.overview?.about || med.description || 
    `${brandName} is a ${strength} ${dosageForm.toLowerCase()} manufactured by ${manufacturer}. It contains active ingredient ${genericName || brandName} indicated for therapeutic symptom relief, clinical care, and patient wellbeing.`;

  // Indications & Uses
  const uses = med.overview?.uses?.length ? med.overview.uses : 
    (med.indications ? med.indications.split(';').map(s => s.trim()).filter(Boolean) : ['Pain relief', 'Fever & inflammatory reduction', 'Clinical symptom management']);

  // Side Effects
  const sideEffects = med.overview?.common_side_effects?.length ? med.overview.common_side_effects :
    (med.side_effects ? med.side_effects.split(';').map(s => s.trim()).filter(Boolean) : ['No common side effects seen under recommended dosages']);

  // How to use
  const howToUse = med.overview?.how_to_use || med.dosage_guidelines || 
    `Take ${brandName} ${strength} medicine in the exact dose and duration as advised by your registered physician. Swallow it whole with a glass of water. Do not chew, crush, or break it unless specifically directed.`;

  // How it works
  const howItWorks = med.overview?.how_it_works || 
    `${brandName} works through pharmacological mechanisms of ${genericName || 'the active compound'}, modulating biological receptor pathways to reduce distress and promote clinical healing.`;

  // Missed dose
  const missedDose = med.overview?.missed_dose || 
    `If you miss a dose of ${brandName}, take it as soon as possible. However, if it is almost time for your next scheduled dose, skip the missed dose and resume your normal dosing schedule. Do not take a double dose.`;

  // Quick Tips
  const quickTips = med.overview?.quick_tips?.length ? med.overview.quick_tips : [
    `${brandName} should be taken with or after meals to minimize any gastric discomfort.`,
    `Take it exactly as per the dose and schedule prescribed by your healthcare provider.`,
    `Store in a cool, dry place away from direct heat, sunlight, and moisture.`,
    `Inform your doctor if symptoms persist or if you have known hepatic/renal sensitivities.`
  ];

  const handleLike = () => {
    if (liked) {
      setLiked(false);
      setLikeCount(prev => prev - 1);
    } else {
      setLiked(true);
      setLikeCount(prev => prev + 1);
    }
  };

  const handleAddToCart = () => {
    if (onAddToCart) {
      onAddToCart(m, null, 1);
      setAddedMessage(c('Added to your cart!', 'কার্টে যোগ হয়েছে!'));
      setTimeout(() => setAddedMessage(''), 3000);
    }
  };

  return (
    <div className="arogga-detail-page">
      {/* Two-Column Grid: Left Column (Gallery & Overview) / Right Column (Hero, Purchase, Alternatives) */}
      <div className="arogga-details-grid">
        
        {/* ── LEFT COLUMN ────────────────────────────────────────────── */}
        <div className="arogga-details-left">
          
          {/* Main Packaging Image Gallery Box */}
          <section className="arogga-gallery-box">
            <div className="arogga-gallery-img-wrap">
              <MedicineImage medicine={m} className="arogga-gallery-img" />
            </div>
            <div className="arogga-gallery-foot">
              <div className="arogga-speed-pill">
                <span className="arogga-speed-icon">🚀</span>
                <span className="arogga-speed-text">12-24 HOURS</span>
              </div>
              <button 
                type="button" 
                className={`arogga-heart-btn ${liked ? 'liked' : ''}`} 
                onClick={handleLike}
                aria-label="Wishlist"
              >
                <Heart size={18} fill={liked ? '#ef4444' : 'none'} color={liked ? '#ef4444' : '#6b7280'} />
                <span>{likeCount}</span>
              </button>
            </div>
          </section>

          {/* Medicine Overview Card */}
          <section className="arogga-info-card">
            <div className="arogga-card-header">
              <div className="arogga-header-title">
                <FileText size={18} className="arogga-header-icon" />
                <h3>{c(`Medicine Overview of ${brandName} ${strength} ${dosageForm}`, `${brandName} ${strength} ${dosageForm}-এর পরিচিতি`)}</h3>
              </div>
              <button 
                type="button" 
                className={`arogga-lang-btn ${inBangla ? 'active' : ''}`}
                onClick={() => setInBangla(!inBangla)}
              >
                <Languages size={15} />
                <span>{inBangla ? 'English' : 'বাংলা'}</span>
              </button>
            </div>

            <div className="arogga-card-content">
              {/* Introduction */}
              <div className="arogga-section-block">
                <h4>{c('Introduction', 'পরিচিতি')}</h4>
                <p>{introduction}</p>
              </div>

              {/* Uses */}
              <div className="arogga-section-block">
                <h4>{c(`Uses of ${brandName}`, `${brandName}-এর ব্যবহার`)}</h4>
                <ul className="arogga-uses-list">
                  {uses.map((use, i) => (
                    <li key={i}>{use}</li>
                  ))}
                </ul>
              </div>

              {/* Side effects */}
              <div className="arogga-section-block">
                <h4>{c(`Side effects of ${brandName}`, `${brandName}-এর পার্শ্বপ্রতিক্রিয়া`)}</h4>
                <div className="arogga-side-effect-item">
                  <strong>{c('Common', 'সাধারণ')}</strong>
                  <p>{Array.isArray(sideEffects) ? sideEffects.join(', ') : sideEffects}</p>
                </div>
              </div>

              {/* How to use */}
              <div className="arogga-section-block">
                <h4>{c(`How to use ${brandName}`, `${brandName} ব্যবহারের নিয়ম`)}</h4>
                <p>{howToUse}</p>
              </div>

              {/* How it works */}
              <div className="arogga-section-block">
                <h4>{c(`How ${brandName} works`, `${brandName} যেভাবে কাজ করে`)}</h4>
                <p>{howItWorks}</p>
              </div>

              {/* What if you forget */}
              <div className="arogga-section-block">
                <h4>{c(`What if you forget to take ${brandName}?`, `${brandName} খেতে ভুলে গেলে কি করবেন?`)}</h4>
                <p>{missedDose}</p>
              </div>

              {/* Quick Tips */}
              <div className="arogga-section-block arogga-quick-tips">
                <div className="arogga-tips-header">
                  <Lightbulb size={18} className="arogga-tip-icon" />
                  <h4>{c('Quick Tips', 'পরামর্শ')}</h4>
                </div>
                <ul className="arogga-tips-list">
                  {quickTips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {/* Brief Description / Clinical Specs Card */}
          <section className="arogga-info-card">
            <div className="arogga-card-header">
              <div className="arogga-header-title">
                <FileText size={18} className="arogga-header-icon" />
                <h3>{c('Brief Description', 'সংক্ষিপ্ত বিবরণ')}</h3>
              </div>
            </div>

            <div className="arogga-card-content">
              <div className="arogga-spec-item">
                <h4>{c('Indication', 'নির্দেশনা')}</h4>
                <p>{med.medical_description?.indication || uses.join('; ')}</p>
              </div>
              <div className="arogga-spec-item">
                <h4>{c('Administration', 'প্রয়োগবিধি')}</h4>
                <p>{med.medical_description?.administration || c('May be taken with or without food.', 'খাবারের সাথে বা খাবার ছাড়া গ্রহণ করা যেতে পারে।')}</p>
              </div>
              <div className="arogga-spec-item">
                <h4>{c('Adult Dose', 'প্রাপ্তবয়স্কের ডোজ')}</h4>
                <p>{med.medical_description?.adult_dose || c('As advised by registered medical practitioner.', 'চিকিৎসকের পরামর্শ অনুযায়ী।')}</p>
              </div>
              <div className="arogga-spec-item">
                <h4>{c('Contraindication', 'প্রতিনির্দেশনা')}</h4>
                <p>{med.medical_description?.contraindication || c('Known hypersensitivity to active pharmaceutical ingredients.', 'ওষুধের উপাদানের প্রতি অতিসংবেদনশীলতা থাকলে বর্জনীয়।')}</p>
              </div>
              <div className="arogga-spec-item">
                <h4>{c('Precautions', 'সতর্কতা')}</h4>
                <p>{med.medical_description?.precaution || c('Caution advised in patients with chronic medical conditions.', 'দীর্ঘস্থায়ী অসুস্থতায় সতর্কতার সাথে সেব্য।')}</p>
              </div>
              <div className="arogga-spec-item">
                <h4>{c('Side Effects', 'পার্শ্বপ্রতিক্রিয়া')}</h4>
                <p>{med.medical_description?.side_effects || c('Mild nausea, dizziness or digestive sensitivity.', 'বমি বমি ভাব, হালকা মাথা ঘোরা।')}</p>
              </div>
              <div className="arogga-spec-item">
                <h4>{c('Storage', 'সংরক্ষণ')}</h4>
                <p>{c('Store below 30°C in a dry place protected from light. Keep out of reach of children.', 'আলো থেকে দূরে, ৩০ ডিগ্রি সেলসিয়াসের নিচে শুষ্ক স্থানে রাখুন। শিশুদের নাগালের বাইরে রাখুন।')}</p>
              </div>
            </div>
          </section>

          {/* Frequently Asked Questions (if available) */}
          {med.faqs?.length > 0 && (
            <section className="arogga-info-card">
              <div className="arogga-card-header">
                <div className="arogga-header-title">
                  <Lightbulb size={18} className="arogga-header-icon" />
                  <h3>{c('Frequently Asked Questions', 'সাধারণ প্রশ্নোত্তর')}</h3>
                </div>
              </div>
              <div className="arogga-card-content">
                {med.faqs.map((faq, i) => (
                  <div key={i} className="arogga-faq-row">
                    <strong>{faq.question}</strong>
                    <p>{faq.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Partner Pharmacy Stock (Rajshahi In-Store Availability) */}
          {children && (
            <section className="arogga-info-card">
              <div className="arogga-card-header">
                <div className="arogga-header-title">
                  <Package size={18} className="arogga-header-icon" />
                  <h3>{c('Local Rajshahi Partner Pharmacies', 'রাজশাহীর অংশীদার ফার্মেসির মজুত')}</h3>
                </div>
              </div>
              <div className="arogga-card-content">
                {children}
              </div>
            </section>
          )}

        </div>

        {/* ── RIGHT COLUMN ───────────────────────────────────────────── */}
        <div className="arogga-details-right">
          
          {/* Main Purchase & Identification Card */}
          <section className="arogga-purchase-card">
            
            {/* View Count & Share Banner */}
            <div className="arogga-view-banner">
              <div className="arogga-view-count">
                <TrendingUp size={15} className="arogga-trend-icon" />
                <span>794252 people viewed this</span>
              </div>
              <div className="arogga-social-icons">
                <span className="arogga-badge-pill" title="Verified medicine">
                  <ShieldCheck size={16} />
                </span>
                <button type="button" className="arogga-share-btn" title="Share">
                  <Share2 size={16} />
                </button>
              </div>
            </div>

            {/* Title & Verified Checkmark */}
            <div className="arogga-title-section">
              <h1 className="arogga-brand-header">
                {brandName}
                <CheckCircle2 size={20} className="arogga-verified-badge" fill="#00a699" color="#ffffff" />
              </h1>
              <div className="arogga-form-strength-sub">
                {dosageForm}-({strength})
              </div>
            </div>

            {/* Manufacturer Row */}
            <div className="arogga-detail-row">
              <span className="arogga-mfg-logo">🏢</span>
              <span className="arogga-mfg-name">{manufacturer}</span>
              <ChevronRight size={14} className="arogga-mfg-arrow" />
            </div>

            {/* Generic Link */}
            <div className="arogga-detail-row">
              <span className="arogga-generic-label">Generic:</span>
              <Link to={`/medicines?q=${encodeURIComponent(genericName)}`} className="arogga-generic-val">
                {genericName || brandName}
              </Link>
            </div>

            {/* Stock Status */}
            <div className="arogga-detail-row">
              <Package size={16} className="arogga-stock-icon" />
              <span className="arogga-stock-label">Stock:</span>
              <span className="arogga-stock-val">Available</span>
            </div>

            {/* Pricing & Add To Cart Box */}
            <div className="arogga-buy-box">
              <div className="arogga-pack-title">{packSize}</div>
              <div className="arogga-price-action-row">
                <div className="arogga-price-group">
                  <span className="arogga-big-price">৳{Number(sellingPrice).toFixed(sellingPrice % 1 === 0 ? 0 : 2)}</span>
                  {mrp != null && mrp > sellingPrice && (
                    <del className="arogga-detail-mrp">৳{Number(mrp).toFixed(mrp % 1 === 0 ? 0 : 2)}</del>
                  )}
                  <span className="arogga-discount-tag">{discountText}</span>
                </div>
                <button 
                  type="button" 
                  className="arogga-cart-btn" 
                  onClick={handleAddToCart}
                >
                  <ShoppingCart size={16} />
                  <span>{c('Add To Cart', 'Add To Cart')}</span>
                </button>
              </div>
              {addedMessage && (
                <div className="arogga-added-toast" role="status">
                  {addedMessage}
                </div>
              )}
            </div>

            {/* About This Item */}
            <div className="arogga-about-block">
              <h3>{c('About this item', 'এই পণ্য সম্পর্কে')}</h3>
              <p>{introduction}</p>
            </div>
          </section>

          {/* Alternative Brands List */}
          <section className="arogga-alt-card">
            <div className="arogga-alt-head">
              <h3>{c(`Alternative Brands For ${brandName}`, `${brandName}-এর বিকল্প ব্র্যান্ডসমূহ`)}</h3>
              <span className="arogga-alt-sort">Sort By: Relevance ⌄</span>
            </div>

            <div className="arogga-alt-items">
              {alternatives?.length > 0 ? (
                alternatives.map((alt) => (
                  <Link to={`/medicines/${alt._id}`} key={alt._id} className="arogga-alt-row">
                    <div className="arogga-alt-thumb">
                      {alt.image ? (
                        <img src={alt.image} alt={alt.name} />
                      ) : (
                        <Package size={22} color="#94a3b8" />
                      )}
                    </div>
                    <div className="arogga-alt-meta">
                      <div className="arogga-alt-name-line">
                        <span className="arogga-alt-rocket">🚀</span>
                        <strong>{alt.name}</strong>
                      </div>
                      <span className="arogga-alt-mfg-text">By {alt.manufacturer || 'Pharmaceuticals PLC'}</span>
                    </div>
                    <div className="arogga-alt-price-col">
                      <span className="arogga-alt-amount">৳{Number(alt.price || 1.08).toFixed(2)}/Unit</span>
                      <span className={`arogga-diff-badge ${alt.diffLabel?.includes('costlier') ? 'costlier' : alt.diffLabel?.includes('Save') ? 'save' : 'same'}`}>
                        {alt.diffLabel || 'same price'}
                      </span>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="arogga-alt-empty">
                  <p>{c('No alternative brands found in this strength.', 'এই শক্তির কোনো বিকল্প ব্র্যান্ড পাওয়া যায়নি।')}</p>
                </div>
              )}
            </div>
          </section>

        </div>

      </div>
    </div>
  );
}
