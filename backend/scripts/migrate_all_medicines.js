const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');
const Medicine = require('../models/Medicine');

async function migrateMedicines() {
  await connectToDatabase();

  const recordsDir = path.join(__dirname, '../../data/medicines/records');
  const files = fs.readdirSync(recordsDir).filter(f => f.endsWith('.json'));
  console.log(`Scanning ${files.length} JSON files in data/medicines/records...`);

  let inserted = 0;
  let updated = 0;
  let existing = 0;

  for (const f of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(recordsDir, f), 'utf8'));
      const slug = data.slug || f.replace('.json', '');
      const brandName = data.identity?.brandName || data.name || data.brand_name || slug;

      let medDoc = await Medicine.findOne({
        $or: [
          { slug: slug },
          { 'slug': slug.toLowerCase() },
          { brand_name: brandName }
        ]
      });

      const category = data.classification?.categoryName || data.category || 'Other';
      const dosageForm = data.identity?.dosageForm || data.dosage_form || 'Tablet';
      const unitPrice = data.commerce?.sellingPrice ?? data.commerce?.listPrice ?? data.unit_price ?? data.price ?? 0;
      const genericName = data.identity?.genericName || data.generic_name || '';
      const strength = data.identity?.strength || data.strength || '';
      const manufacturer = data.identity?.manufacturer || data.manufacturer || '';
      const imageUrl = data.images?.primary?.url || data.image_url || null;

      if (!medDoc) {
        await Medicine.create({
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
        inserted++;
      } else {
        // Ensure images and active flags are preserved
        let needsUpdate = false;
        if (!medDoc.images && data.images) {
          medDoc.images = data.images;
          needsUpdate = true;
        }
        if (!medDoc.is_active) {
          medDoc.is_active = true;
          needsUpdate = true;
        }
        if (needsUpdate) {
          await medDoc.save();
          updated++;
        } else {
          existing++;
        }
      }
    } catch (err) {
      console.warn(`Error processing file ${f}: ${err.message}`);
    }
  }

  const finalCount = await Medicine.countDocuments({ is_active: true });
  console.log('\n=============================================');
  console.log(`MEDICINES MIGRATION RESULTS:`);
  console.log(`Inserted: ${inserted}`);
  console.log(`Updated: ${updated}`);
  console.log(`Existing untouched: ${existing}`);
  console.log(`Total active in MongoDB: ${finalCount}`);
  console.log('=============================================\n');

  process.exit(0);
}

migrateMedicines().catch(console.error);

