const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const PDFDocument = require('pdfkit');
const {
  extractDocumentText,
  parsePrescriptionLines,
  matchCandidatesToCatalog,
  findSafeAlternatives
} = require('../services/prescriptionOcrService');
const Medicine = require('../models/Medicine');
const PharmacyInventory = require('../models/PharmacyInventory');

describe('Smart Prescription Upload, OCR and Catalog Matching Suite', () => {
  let repl;

  before(async () => {
    repl = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      binary: { version: '7.0.14' }
    });
    await mongoose.connect(repl.getUri(), { dbName: 'niramoy-prescription-test' });

    // Seed test medicine catalog for matching & alternative tests
    await Medicine.create([
      {
        brand_name: 'Ace 500',
        generic_name: 'Paracetamol',
        dosage_form: 'Tablet',
        strength: '500mg',
        category: 'Analgesic & Antipyretic',
        manufacturer: 'Square Pharmaceuticals Ltd.',
        unit_price: 1.20,
        is_active: true
      },
      {
        brand_name: 'Napa 500',
        generic_name: 'Paracetamol',
        dosage_form: 'Tablet',
        strength: '500mg',
        category: 'Analgesic & Antipyretic',
        manufacturer: 'Beximco Pharmaceuticals Ltd.',
        unit_price: 1.20,
        is_active: true
      },
      {
        brand_name: 'Omidon',
        generic_name: 'Domperidone',
        dosage_form: 'Tablet',
        strength: '10mg',
        category: 'Gastrointestinal',
        manufacturer: 'Incepta Pharmaceuticals Ltd.',
        unit_price: 3.50,
        is_active: true
      }
    ]);
  });

  after(async () => {
    await mongoose.disconnect();
    if (repl) await repl.stop();
  });

  test('1. Extracts selectable text from a PDF prescription directly without OCR overhead', async () => {
    const doc = new PDFDocument();
    const buffers = [];
    doc.on('data', b => buffers.push(b));
    
    // Write sample prescription content
    doc.text('Dr. A. Rahman, MBBS, FCPS');
    doc.text('Prescription Date: 2026-10-28');
    doc.text('Rx:');
    doc.text('1. Tab. Ace 500mg 1+0+1 5 days');
    doc.text('2. Tab. Omidon 10mg 1+0+1 7 days before meal');
    doc.end();

    const pdfBuffer = await new Promise(resolve => {
      doc.on('end', () => resolve(Buffer.concat(buffers)));
    });

    const result = await extractDocumentText(pdfBuffer, 'application/pdf', 'sample_prescription.pdf');
    assert.equal(result.method, 'pdf_selectable_text');
    assert.ok(result.text.includes('Ace 500mg'));
    assert.ok(result.text.includes('Omidon 10mg'));
  });

  test('2. Parses prescription text into structured medicine candidates with dosage & duration', () => {
    const sampleText = `
      Dr. K. Hasan (BMDC A-12345)
      Patient: Rahim (Age: 32)
      Rx
      Tab. Ace 500mg 1+0+1 5 days
      Tab. Omidon 10mg 1+0+1 before meal
      Cap. Seclo 20mg 1+0+1 14 days
      Renova XR 665mg 1+0+0
    `;

    const candidates = parsePrescriptionLines(sampleText);
    assert.ok(candidates.length >= 3, 'Should parse multiple medicine lines');

    const aceCandidate = candidates.find(c => c.extractedName.toLowerCase().includes('ace'));
    assert.ok(aceCandidate, 'Ace should be detected');
    assert.equal(aceCandidate.extractedStrength, '500mg');
    assert.equal(aceCandidate.dosageForm, 'Tablet');
    assert.equal(aceCandidate.frequency, '1+0+1');
    assert.equal(aceCandidate.duration, '5 days');

    const omidonCandidate = candidates.find(c => c.extractedName.toLowerCase().includes('omidon'));
    assert.ok(omidonCandidate, 'Omidon should be detected');
    assert.equal(omidonCandidate.extractedStrength, '10mg');
    assert.equal(omidonCandidate.instructions, 'before meal');
  });

  test('3. Matches detected candidates against existing MongoDB catalog accurately', async () => {
    const candidates = [
      {
        rawLine: 'Tab. Ace 500mg',
        extractedName: 'Ace',
        extractedStrength: '500mg',
        dosageForm: 'Tablet',
        frequency: '1+0+1',
        duration: '5 days',
        instructions: 'After meal'
      },
      {
        rawLine: 'Tab. Omidon 10mg',
        extractedName: 'Omidon',
        extractedStrength: '10mg',
        dosageForm: 'Tablet',
        frequency: '1+0+1',
        duration: '7 days',
        instructions: 'Before meal'
      }
    ];

    const matched = await matchCandidatesToCatalog(candidates);
    assert.equal(matched.length, 2);

    // Ace match
    const aceResult = matched[0];
    assert.ok(aceResult.matchedMedicine, 'Ace should match a catalog item');
    assert.equal(aceResult.matchedMedicine.generic_name, 'Paracetamol');
    assert.equal(aceResult.matchType, 'exact');
    assert.ok(aceResult.confidenceScore >= 0.9);

    // Omidon match
    const omidonResult = matched[1];
    assert.ok(omidonResult.matchedMedicine, 'Omidon should match a catalog item');
    assert.equal(omidonResult.matchedMedicine.generic_name, 'Domperidone');
    assert.ok(omidonResult.confidenceScore >= 0.75);
  });

  test('4. Safe Alternative Recommender enforces identical active ingredient, strength, and dosage form', async () => {
    const paracetamolSample = await Medicine.findOne({ brand_name: 'Ace 500', is_active: true });
    assert.ok(paracetamolSample, 'Target sample medicine should exist');

    const alternatives = await findSafeAlternatives(paracetamolSample);
    assert.ok(Array.isArray(alternatives));

    for (const alt of alternatives) {
      assert.notEqual(String(alt._id), String(paracetamolSample._id), 'Alternative must not be the same medicine');
      assert.equal(alt.generic_name.toLowerCase(), paracetamolSample.generic_name.toLowerCase(), 'Must have same active ingredient');
      assert.equal(alt.strength.toLowerCase(), paracetamolSample.strength.toLowerCase(), 'Must have same strength');
      assert.equal(alt.dosage_form.toLowerCase(), paracetamolSample.dosage_form.toLowerCase(), 'Must have same dosage form');
      assert.ok(alt.substitutionSafetyNote.includes('active ingredient'));
    }
  });

  test('5. Rejects unsupported file formats safely without crashing', async () => {
    const fakeBuffer = Buffer.from('console.log("malicious executable");');
    await assert.rejects(
      async () => {
        await extractDocumentText(fakeBuffer, 'application/x-msdownload', 'malware.exe');
      },
      /Unsupported document type/
    );
  });
});
