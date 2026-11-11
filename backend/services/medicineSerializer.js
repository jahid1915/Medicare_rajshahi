const nil = v => v === undefined || v === '' ? null : v;
const medicalKeys = ['indication','administration','adult_dose','contraindication','mode_of_action','precaution','side_effects','interaction'];
const safetyKeys = ['alcohol','pregnancy','breastfeeding','driving','kidney','liver'];

function permittedImage(m) {
  if (m.images?.thumbnailUrl) return m.images.thumbnailUrl;
  if (m.images?.detailUrl) return m.images.detailUrl;
  if (m.images?.primary?.url) return m.images.primary.url;
  if (!m.image_rights_reference || !m.image_url) return null;
  const value = m.image_url.trim();
  if (/^\/(?!\/)/.test(value) && !value.includes('\\')) return value;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function verifiedAlternatives(m) {
  const same = (a,b) => typeof a === 'string' && a.trim() && a.trim().toLowerCase() === String(b || '').trim().toLowerCase();
  return (m.alternative_brands || []).filter(a => a.verified_by && a.verified_at && a.reference &&
    same(a.generic_name,m.generic_name) && same(a.strength,m.strength) && same(a.form,m.source_form || m.dosage_form) && same(a.release_characteristics,m.release_characteristics))
    .map(a => ({ name: a.name, manufacturer: nil(a.manufacturer), price_per_unit: a.price_per_unit ?? null, savings: nil(a.savings) }));
}

function serialize(m) {
  const verified = m.content_rights_reference && m.verification?.status === 'verified' && (m.verification?.reviewed_by || m.verification?.reference);
  const overview = verified ? m.overview || {} : {};
  return {
    product_info: {
      id: m.source_id || String(m._id),
      slug: m.slug || null,
      name: m.brand_name,
      full_name: nil(m.full_name),
      generic_name: nil(m.generic_name),
      form: nil(m.source_key === 'arogga' ? m.source_form : m.source_form || m.dosage_form),
      strength: nil(m.strength),
      brand: nil(m.manufacturer),
      category: m.categories?.length ? m.categories : m.source_key ? [] : [m.category].filter(Boolean),
      url: nil(m.source_url),
      image: permittedImage(m),
      images: m.images || null,
      prescription_required: m.requires_prescription ?? null,
      stock_status: m.external_availability === 'unknown' ? null : nil(m.external_availability)
    },
    pricing: {
      unit: nil(m.pack_size),
      base_unit: nil(m.base_unit),
      sales_unit: nil(m.sales_unit),
      mrp: m.external_mrp ?? null,
      selling_price: m.external_selling_price ?? null,
      discount: nil(m.source_discount),
      currency: nil(m.currency)
    },
    overview: {
      about: nil(overview.about),
      uses: overview.uses || [],
      common_side_effects: overview.common_side_effects || [],
      how_to_use: nil(overview.how_to_use),
      how_it_works: nil(overview.how_it_works),
      missed_dose: nil(overview.missed_dose),
      quick_tips: overview.quick_tips || []
    },
    medical_description: Object.fromEntries(medicalKeys.map(k => [k, verified ? nil(m.medical_description?.[k]) : null])),
    safety_advices: Object.fromEntries(safetyKeys.map(k => [k, { status: verified ? nil(m.safety_advices?.[k]?.status) : null, advice: verified ? nil(m.safety_advices?.[k]?.advice) : null }])),
    alternative_brands: verifiedAlternatives(m)
  };
}

// Existing cart/inventory clients keep their stable Mongo identifiers and field names.
function publicMedicine(m) {
  const result = serialize(m);
  const keys = ['unit_price','_id','slug','brand_name','generic_name','category','manufacturer','dosage_form','strength','unit','requires_prescription','is_otc','source_key','source_url','source_imported_at','pack_size','external_mrp','external_selling_price','external_availability','images','faqs'];
  return {
    ...Object.fromEntries(keys.map(k => [k,m[k]])),
    ...result,
    faqs: m.faqs || [],
    image_url: result.product_info.image,
    description: result.overview.about || '',
    description_status: m.verification?.status === 'verified' ? 'verified_indication' : 'unverified',
    last_updated: m.last_updated || m.updatedAt,
    verification_status: m.verification?.status || 'imported'
  };
}

module.exports = { serialize, publicMedicine, verifiedAlternatives };
