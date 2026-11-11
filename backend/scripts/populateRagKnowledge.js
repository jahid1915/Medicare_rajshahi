const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const connectToDatabase = require('../lib/mongodb');

const Doctor = require('../models/Doctor');
const Hospital = require('../models/Hospital');
const Diagnostic = require('../models/Diagnostic');
const Test = require('../models/Test');
const Ambulance = require('../models/Ambulance');
const Pharmacy = require('../models/Pharmacy');
const Medicine = require('../models/Medicine');
const RagKnowledgeBase = require('../models/RagKnowledgeBase');

async function populateRag() {
  await connectToDatabase();
  console.log('--- Populating rag_knowledge_base with Clean Data ---');

  const [hospitals, doctors, diagnostics, tests, ambulances, pharmacies, medicines] = await Promise.all([
    Hospital.find({ is_active: true }).lean(),
    Doctor.find({ is_active: true }).lean(),
    Diagnostic.find({ is_active: true }).lean(),
    Test.find({ is_active: true }).lean(),
    Ambulance.find({ is_active: true }).lean(),
    Pharmacy.find({ is_active: true }).lean(),
    Medicine.find({ is_active: true }).lean()
  ]);

  const items = [];

  for (const h of hospitals) {
    items.push({
      entity_type: 'hospital',
      entity_id: String(h._id),
      title: `${h.name} (${h.area || 'Rajshahi'})`,
      category: 'Hospital & Healthcare Facility',
      summary: h.summary || `${h.name} is a hospital in ${h.area || 'Rajshahi'}. Phone: ${h.phone || h.emergency_phone || 'N/A'}. Beds: ${h.bed_capacity_total || 'Contact hospital'}.`,
      search_text: h.search_text || `${h.name} ${h.area || ''} hospital clinic emergency bed`,
      city: h.city || 'Rajshahi',
      area: h.area || 'Rajshahi',
      metadata: {
        phone: h.phone,
        emergency_phone: h.emergency_phone,
        address: h.address,
        has_icu: h.has_icu,
        has_emergency: h.has_emergency,
        google_maps_url: h.google_maps_url
      }
    });
  }

  for (const d of doctors) {
    items.push({
      entity_type: 'doctor',
      entity_id: String(d._id),
      title: `${d.name} — ${d.specialty || 'Specialist'}`,
      category: d.specialty || 'Medical Specialist',
      summary: d.summary || `${d.name} is a ${d.specialty} specialist practicing at ${d.workplace || 'Rajshahi'}.`,
      search_text: d.search_text || `${d.name} ${d.specialty} doctor specialist`,
      city: 'Rajshahi',
      area: 'Rajshahi',
      metadata: {
        name: d.name,
        specialty: d.specialty,
        qualifications: d.qualifications,
        workplace: d.workplace,
        consultation_fee: d.consultation_fee || 800,
        chambers: d.chambers
      }
    });
  }

  for (const diag of diagnostics) {
    items.push({
      entity_type: 'diagnostic',
      entity_id: String(diag._id),
      title: `${diag.name} (${diag.area || 'Rajshahi'})`,
      category: 'Diagnostic Center',
      summary: diag.summary || `${diag.name} diagnostic complex in Rajshahi. Phone: ${diag.phone || 'N/A'}.`,
      search_text: diag.search_text || `${diag.name} diagnostic lab blood test x-ray`,
      city: diag.city || 'Rajshahi',
      area: diag.area || 'Laxmipur',
      metadata: {
        phone: diag.phone,
        address: diag.address,
        open_status: diag.open_status
      }
    });
  }

  for (const t of tests) {
    items.push({
      entity_type: 'test',
      entity_id: String(t._id),
      title: `${t.name || t.test_name} — ${t.center_name}`,
      category: t.category || 'Diagnostic Test',
      summary: t.summary || `${t.name || t.test_name} at ${t.center_name}. Price: ৳${t.price || t.fee || 400}.`,
      search_text: t.search_text || `${t.name || t.test_name} ${t.center_name} test lab price fee`,
      city: 'Rajshahi',
      area: 'Laxmipur',
      metadata: {
        test_name: t.name || t.test_name,
        center_name: t.center_name,
        fee: t.price || t.fee || 400,
        preparation: t.preparation,
        delivery: t.delivery
      }
    });
  }

  for (const amb of ambulances) {
    items.push({
      entity_type: 'ambulance',
      entity_id: String(amb._id),
      title: `${amb.provider_name} (${amb.ambulance_type})`,
      category: 'Emergency Ambulance',
      summary: amb.summary || `${amb.provider_name} 24/7 ambulance. Phone: ${amb.phone}. Base fare: ৳${amb.base_fare}.`,
      search_text: amb.search_text || `${amb.provider_name} ambulance emergency dispatch ${amb.phone}`,
      city: amb.city || 'Rajshahi',
      area: amb.area || 'Rajshahi',
      metadata: {
        phone: amb.phone,
        alt_phone: amb.alt_phone,
        type: amb.ambulance_type,
        base_fare: amb.base_fare
      }
    });
  }

  for (const p of pharmacies) {
    items.push({
      entity_type: 'pharmacy',
      entity_id: String(p._id),
      title: `${p.name} (${p.area || 'Rajshahi'})`,
      category: 'Pharmacy & Drug Store',
      summary: p.summary || `${p.name} pharmacy in Rajshahi. Phone: ${p.phone}.`,
      search_text: p.search_text || `${p.name} pharmacy medicine chemist`,
      city: p.city || 'Rajshahi',
      area: p.area || 'Rajshahi',
      metadata: {
        phone: p.phone,
        address: p.address,
        delivery_available: p.delivery_available
      }
    });
  }

  for (const m of medicines) {
    items.push({
      entity_type: 'medicine',
      entity_id: String(m._id),
      title: `${m.brand_name} (${m.generic_name} ${m.strength || ''})`,
      category: m.category || 'Medicine',
      summary: m.summary || `${m.brand_name} (${m.generic_name}) manufactured by ${m.manufacturer}. Price: ৳${m.external_selling_price || m.external_mrp || 'N/A'}.`,
      search_text: m.search_text || `${m.brand_name} ${m.generic_name} medicine tablet capsule syrup`,
      city: 'Rajshahi',
      area: 'Rajshahi',
      metadata: {
        brand_name: m.brand_name,
        generic_name: m.generic_name,
        strength: m.strength,
        manufacturer: m.manufacturer,
        price: m.external_selling_price || m.external_mrp
      }
    });
  }

  console.log(`Writing ${items.length} RAG documents in chunks...`);
  const BATCH_SIZE = 100;
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const chunk = items.slice(i, i + BATCH_SIZE);
    const ops = chunk.map(doc => ({
      updateOne: {
        filter: { entity_type: doc.entity_type, entity_id: doc.entity_id },
        update: { $set: doc },
        upsert: true
      }
    }));
    await RagKnowledgeBase.bulkWrite(ops, { ordered: false });
    process.stdout.write(`\rProgress: ${Math.min(i + BATCH_SIZE, items.length)} / ${items.length}`);
  }

  console.log('\nCreating Unique Index on { entity_type: 1, entity_id: 1 }...');
  await RagKnowledgeBase.collection.createIndex({ entity_type: 1, entity_id: 1 }, { unique: true });

  const total = await RagKnowledgeBase.countDocuments();
  console.log(`\n✅ rag_knowledge_base successfully populated with ${total} unique items!`);
  process.exit(0);
}

populateRag().catch(err => {
  console.error(err);
  process.exit(1);
});

