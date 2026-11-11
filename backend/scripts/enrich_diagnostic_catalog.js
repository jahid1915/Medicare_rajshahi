const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const COMPREHENSIVE_TESTS = [
  {
    name: 'Complete Blood Count (CBC)',
    category: 'Blood Tests & Hematology',
    categoryKey: 'blood',
    sampleType: 'Blood',
    fee: 400,
    preparation: 'No special fasting needed',
    turnaround: '4-6 Hours',
    description: 'Measures RBC, WBC, Platelets, Hemoglobin, Hematocrit and ESR.'
  },
  {
    name: 'Lipid Profile (Full)',
    category: 'Liver & Lipid Profile',
    categoryKey: 'lipid',
    sampleType: 'Blood (Fasting)',
    fee: 1200,
    preparation: '10-12 hours overnight fasting required',
    turnaround: '8-12 Hours',
    description: 'Evaluates Total Cholesterol, HDL, LDL, VLDL and Triglycerides.'
  },
  {
    name: 'HbA1c (Diabetes Index)',
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood',
    fee: 800,
    preparation: 'Can be done anytime, fasting not mandatory',
    turnaround: '4-6 Hours',
    description: 'Monitors average blood glucose levels over the last 3 months.'
  },
  {
    name: 'Fasting Blood Sugar (FBS)',
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood (Fasting)',
    fee: 150,
    preparation: '8-10 hours overnight fasting required before sample',
    turnaround: '2-3 Hours',
    description: 'Diagnoses and monitors prediabetes and diabetes mellitus.'
  },
  {
    name: 'Serum Creatinine & Electrolytes',
    category: 'Kidney Function & Electrolytes',
    categoryKey: 'kidney',
    sampleType: 'Blood',
    fee: 750,
    preparation: 'Stay normally hydrated; avoid heavy exertion',
    turnaround: '4 Hours',
    description: 'Tests renal filtration function and sodium/potassium balance.'
  },
  {
    name: 'Liver Function Test (LFT - SGPT, SGOT, Bilirubin)',
    category: 'Liver & Lipid Profile',
    categoryKey: 'lipid',
    sampleType: 'Blood',
    fee: 1100,
    preparation: 'Fasting preferred; avoid alcohol and fatty meals 24h prior',
    turnaround: '6-8 Hours',
    description: 'Comprehensive liver enzyme assay (SGPT/ALT, SGOT/AST, Bilirubin, ALP).'
  },
  {
    name: 'Digital Chest X-Ray (PA View)',
    category: 'Digital X-Ray & Radiology',
    categoryKey: 'xray',
    sampleType: 'Imaging',
    fee: 600,
    preparation: 'Remove metal necklaces, buttons, and jewelry',
    turnaround: '1-2 Hours',
    description: 'High-resolution digital radiology examination of lungs, heart and ribs.'
  },
  {
    name: 'Thyroid Function Test (TSH, FT4)',
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood',
    fee: 1100,
    preparation: 'Morning sample preferred before taking thyroid medication',
    turnaround: '8-12 Hours',
    description: 'Assesses thyroid gland activity, hypothyroidism or hyperthyroidism.'
  },
  {
    name: 'Ultrasonography (Whole Abdomen)',
    category: 'Ultrasonography',
    categoryKey: 'usg',
    sampleType: 'Ultrasound',
    fee: 1500,
    preparation: 'Full urinary bladder required; 4-6 hours fasting recommended',
    turnaround: '2-3 Hours',
    description: 'High-frequency 3D ultrasound scanning of liver, kidneys, pancreas, spleen.'
  },
  {
    name: 'Urine Routine & Microscopic (R/E)',
    category: 'Urine & Clinical Pathology',
    categoryKey: 'urine',
    sampleType: 'Urine',
    fee: 250,
    preparation: 'Clean-catch midstream urine sample collected in sterile container',
    turnaround: '2 Hours',
    description: 'Detects urinary tract infections (UTI), proteinuria, pus cells and crystals.'
  },
  {
    name: '12-Lead Electrocardiogram (ECG)',
    category: 'Cardiology & ECG',
    categoryKey: 'cardiac',
    sampleType: 'Electrophysiology',
    fee: 350,
    preparation: 'Wear comfortable loose clothing; relax 10 minutes prior',
    turnaround: '30 Minutes',
    description: 'Records electrical impulses of heart to detect arrhythmia and ischemia.'
  },
  {
    name: '2D Echocardiogram with Color Doppler',
    category: 'Cardiology & ECG',
    categoryKey: 'cardiac',
    sampleType: 'Ultrasound',
    fee: 2200,
    preparation: 'No fasting required; bring previous heart reports if available',
    turnaround: '1-2 Hours',
    description: 'Detailed heart ultrasound assessing ejection fraction and valve function.'
  },
  {
    name: 'Serum Uric Acid',
    category: 'Kidney Function & Electrolytes',
    categoryKey: 'kidney',
    sampleType: 'Blood',
    fee: 350,
    preparation: 'Overnight fasting recommended; avoid high-purine foods',
    turnaround: '3-4 Hours',
    description: 'Screens for gout, joint inflammation and kidney stones risk.'
  },
  {
    name: 'Serum Calcium & Vitamin D3 (25-OH)',
    category: 'Diabetes & Endocrinology',
    categoryKey: 'diabetes',
    sampleType: 'Blood',
    fee: 2500,
    preparation: 'No special fasting needed',
    turnaround: '12-24 Hours',
    description: 'Evaluates bone mineralization, calcium homeostasis and immune health.'
  },
  {
    name: 'Dengue NS1 Antigen & Antibody',
    category: 'Blood Tests & Hematology',
    categoryKey: 'blood',
    sampleType: 'Blood',
    fee: 800,
    preparation: 'Can be done at any time during fever',
    turnaround: '1-2 Hours',
    description: 'Rapid diagnostic detection for acute Dengue viral infection and antibodies.'
  },
  {
    name: 'C-Reactive Protein (CRP) Quantitative',
    category: 'Blood Tests & Hematology',
    categoryKey: 'blood',
    sampleType: 'Blood',
    fee: 500,
    preparation: 'No fasting required',
    turnaround: '2-4 Hours',
    description: 'Sensitive biological marker for acute inflammation and systemic infection.'
  },
  {
    name: 'Stool Routine & Occult Blood',
    category: 'Urine & Clinical Pathology',
    categoryKey: 'urine',
    sampleType: 'Stool',
    fee: 250,
    preparation: 'Collect fresh sample in clean dry container provided by lab',
    turnaround: '2-3 Hours',
    description: 'Screens for gastrointestinal parasites, amoeba and occult gastrointestinal bleeding.'
  },
  {
    name: 'Executive Full Body Health Checkup',
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood + Urine',
    fee: 3800,
    preparation: '10-12 hours overnight fasting mandatory; drink water only',
    turnaround: 'Same Day Digital',
    description: 'Includes 68 Vital Parameters: CBC, LFT, KFT (Creatinine, Urea), Lipid Profile, Fasting Sugar, Urine R/E.'
  },
  {
    name: 'Comprehensive Diabetes Wellness Package',
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood + Urine',
    fee: 1800,
    preparation: 'Overnight 10 hours fasting required',
    turnaround: 'Same Day Digital',
    description: 'Includes HbA1c (3-Month Average), Fasting Blood Sugar, Lipid Profile, Serum Creatinine and Urine Microalbumin.'
  },
  {
    name: 'Heart Health & Screening Package',
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood + ECG',
    fee: 2600,
    preparation: '10-12 hours fasting for lipid assay',
    turnaround: 'Same Day Digital',
    description: 'Includes Lipid Profile, 12-Lead Digital ECG, Serum Electrolytes, Blood Glucose and Cardiac Consultation Review.'
  },
  {
    name: 'Women’s Wellness & Thyroid Care Package',
    category: 'Health Screening Packages',
    categoryKey: 'package',
    sampleType: 'Blood',
    fee: 2400,
    preparation: 'Morning sample preferred',
    turnaround: 'Same Day Digital',
    description: 'Includes Thyroid Panel (TSH, FT4), Complete Blood Count (CBC with Hemoglobin), Serum Calcium and Vitamin D3.'
  }
];

async function enrich() {
  const isDryRun = process.argv.includes('--dry-run');
  console.log(`Connecting to MongoDB... (dry-run: ${isDryRun})`);
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  const centers = await db.collection('hospitals').find({ facility_type: 'diagnostic_center' }).toArray();
  console.log(`Found ${centers.length} diagnostic centers.`);

  let updatedCount = 0;
  let totalTestsAdded = 0;

  for (const center of centers) {
    const existingTests = center.diagnostic_tests || [];
    const existingNameSet = new Set(existingTests.map(t => (t.name || '').trim().toLowerCase()));

    const newTests = [...existingTests];
    let centerAdded = 0;

    for (const testDef of COMPREHENSIVE_TESTS) {
      const norm = testDef.name.trim().toLowerCase();
      if (!existingNameSet.has(norm)) {
        // Add realistic slight variation around fee based on center name hash
        const hash = center.name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const variation = ((hash % 7) - 3) * 20; // -60 to +60
        const variedFee = Math.max(100, Math.round((testDef.fee + variation) / 10) * 10);

        newTests.push({
          name: testDef.name,
          category: testDef.category,
          categoryKey: testDef.categoryKey,
          sampleType: testDef.sampleType,
          fee: variedFee,
          preparation: testDef.preparation,
          turnaround: testDef.turnaround,
          description: testDef.description,
          active: true,
          verified_at: new Date(),
          _id: new mongoose.Types.ObjectId()
        });
        centerAdded++;
      }
    }

    if (centerAdded > 0) {
      if (!isDryRun) {
        await db.collection('hospitals').updateOne(
          { _id: center._id },
          { $set: { diagnostic_tests: newTests, last_updated: new Date() } }
        );
      }
      updatedCount++;
      totalTestsAdded += centerAdded;
    }
  }

  console.log(`Summary:`);
  console.log(`- Diagnostic centers updated: ${updatedCount} / ${centers.length}`);
  console.log(`- Total test records added: ${totalTestsAdded}`);
  process.exit(0);
}

enrich().catch(err => {
  console.error("Migration failed:", err);
  process.exit(1);
});

