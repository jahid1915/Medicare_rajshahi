const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Medicine = require('../models/Medicine');

const VALID_DOSAGE_FORMS = [
  "Tablet", "Capsule", "Syrup", "Suspension", "Injection", "Ointment",
  "Eye Drops", "Inhaler", "Sachet", "Powder", "Other", "Eye/Ear Drops",
  "Topical/Ointment", "Gel", "Lotion", "Suppository", "IV Infusion",
  "Iv Infusion", "Infusion", "Drops", "Pediatric Drops", "Paediatric Drops",
  "Cream", "Solution", "Spray", "Nasal Spray", "Vial", "Ampoule", "Medicine"
];

function sanitizeDosageForm(raw) {
  if (!raw) return "Tablet";
  const match = VALID_DOSAGE_FORMS.find(v => v.toLowerCase() === raw.trim().toLowerCase());
  if (match) return match;
  const lower = raw.toLowerCase();
  if (lower.includes('cap')) return 'Capsule';
  if (lower.includes('syr')) return 'Syrup';
  if (lower.includes('inj')) return 'Injection';
  if (lower.includes('drop')) return 'Drops';
  if (lower.includes('oint')) return 'Ointment';
  if (lower.includes('gel')) return 'Gel';
  if (lower.includes('cream')) return 'Cream';
  if (lower.includes('susp')) return 'Suspension';
  return 'Tablet';
}

async function run() {
  await connectToDatabase();

  const existingMeds = await Medicine.find({}, 'slug brand_name').lean();
  console.log(`Found ${existingMeds.length} existing medicines in MongoDB.`);

  const existingSlugs = new Set();
  const existingBrands = new Set();
  for (const m of existingMeds) {
    if (m.slug) existingSlugs.add(m.slug.toLowerCase());
    if (m.brand_name) existingBrands.add(m.brand_name.toLowerCase());
  }

  const recordsDir = path.join(__dirname, '../../data/medicines/records');
  const files = fs.readdirSync(recordsDir).filter(f => f.endsWith('.json'));
  console.log(`Found ${files.length} JSON files in data/medicines/records.`);

  const toInsert = [];

  for (const f of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(recordsDir, f), 'utf8'));
      const slug = data.slug || f.replace('.json', '');
      const brandName = data.identity?.brandName || data.name || data.brand_name || slug;

      if (existingSlugs.has(slug.toLowerCase()) || existingBrands.has(brandName.toLowerCase())) {
        continue;
      }

      const category = data.classification?.categoryName || data.category || 'Other';
      const dosageForm = sanitizeDosageForm(data.identity?.dosageForm || data.dosage_form);
      const unitPrice = data.commerce?.sellingPrice ?? data.commerce?.listPrice ?? data.unit_price ?? data.price ?? 0;
      const genericName = data.identity?.genericName || data.generic_name || '';
      const strength = data.identity?.strength || data.strength || '';
      const manufacturer = data.identity?.manufacturer || data.manufacturer || '';
      const imageUrl = data.images?.primary?.url || data.image_url || null;

      toInsert.push({
        slug,
        brand_name: brandName,
        generic_name: genericName,
        category,
        dosage_form: dosageForm,
        strength,
        unit_price: unitPrice,
        manufacturer,
        image_url: imageUrl,
        images: data.images || null,
        indications: Array.isArray(data.content?.indications) ? data.content.indications.join(', ') : '',
        side_effects: Array.isArray(data.content?.sideEffects) ? data.content.sideEffects.join(', ') : '',
        is_active: true,
        publication_status: 'published'
      });

      existingSlugs.add(slug.toLowerCase());
      existingBrands.add(brandName.toLowerCase());
    } catch (e) {
      console.warn(`Error parsing ${f}: ${e.message}`);
    }
  }

  console.log(`Prepared ${toInsert.length} new medicines to insert.`);

  if (toInsert.length > 0) {
    const batchSize = 25;
    for (let i = 0; i < toInsert.length; i += batchSize) {
      const batch = toInsert.slice(i, i + batchSize);
      await Medicine.insertMany(batch, { ordered: false });
      console.log(`Inserted batch ${Math.floor(i / batchSize) + 1} (${batch.length} items)...`);
    }
  }

  const finalTotal = await Medicine.countDocuments();
  const finalActive = await Medicine.countDocuments({ is_active: true });
  console.log(`\n===========================================`);
  console.log(`MEDICINE MIGRATION COMPLETE`);
  console.log(`Inserted: ${toInsert.length}`);
  console.log(`Total in MongoDB: ${finalTotal}`);
  console.log(`Total Active: ${finalActive}`);
  console.log(`===========================================\n`);

  process.exit(0);
}

run().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

