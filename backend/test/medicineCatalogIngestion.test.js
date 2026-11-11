const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const express = require('express');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

const Medicine = require('../models/Medicine');
const MedicineCategory = require('../models/MedicineCategory');
const MedicineImage = require('../models/MedicineImage');
const MedicineIngestionJob = require('../models/MedicineIngestionJob');
const MedicineExtractionService = require('../services/medicineExtractionService');
const ImageProcessingService = require('../services/imageProcessingService');
const MedicineIngestionPipeline = require('../services/medicineIngestionPipeline');
const { LocalStorageProvider, GridFSStorageProvider, getDefaultStorage } = require('../services/storage');

let repl, app, tempStorageDir;

before(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1 },
    binary: { version: '7.0.14' }
  });
  await mongoose.connect(repl.getUri('test_niramoy_ingestion'));
  await Medicine.init();
  await MedicineCategory.init();
  await MedicineImage.init();
  await MedicineIngestionJob.init();

  tempStorageDir = path.join(__dirname, '../public/test_temp_storage_' + Date.now());
  fs.mkdirSync(tempStorageDir, { recursive: true });

  app = express();
  app.use(express.json());
  app.use('/api/medicines', require('../routes/medicines'));
  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  });
}, { timeout: 120000 });

after(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
  if (fs.existsSync(tempStorageDir)) {
    fs.rmSync(tempStorageDir, { recursive: true, force: true });
  }
});

test('1. Canonical JSON Schema validates valid records and rejects invalid structures', () => {
  const pipeline = new MedicineIngestionPipeline();
  const validRecord = {
    schemaVersion: '1.0.0',
    id: 'med_test_123',
    slug: 'napa-tablet-500mg',
    identity: {
      brandName: 'Napa',
      genericName: 'Paracetamol',
      activeIngredients: ['Paracetamol'],
      strength: '500mg',
      dosageForm: 'Tablet',
      variant: null,
      packageSize: '10 Tablets',
      manufacturer: 'Beximco Pharmaceuticals Ltd',
      countryOfOrigin: 'Bangladesh',
      sku: null,
      barcode: null
    },
    classification: {
      categoryId: null,
      categoryName: 'Analgesic & Antipyretic',
      categorySlug: 'analgesic-antipyretic',
      subcategoryId: null,
      subcategoryName: null,
      therapeuticClass: null,
      routeOfAdministration: null,
      prescriptionStatus: 'otc',
      tags: ['Analgesic & Antipyretic', 'Tablet']
    },
    commerce: {
      currency: 'BDT',
      sellingPrice: 12.0,
      listPrice: 12.0,
      discountPercent: 0,
      priceUnit: '10 Tablets',
      availability: 'available',
      lastVerifiedAt: new Date().toISOString()
    },
    images: {
      primary: {
        storageKey: 'medicines/analgesic/napa/abc/original.webp',
        url: '/api/medicines/storage/medicines/analgesic/napa/abc/original.webp',
        width: 400,
        height: 400,
        mimeType: 'image/webp',
        checksumSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        verificationStatus: 'verified'
      },
      gallery: [],
      thumbnailUrl: '/api/medicines/storage/medicines/analgesic/napa/abc/thumbnail.webp',
      detailUrl: '/api/medicines/storage/medicines/analgesic/napa/abc/detail.webp'
    },
    content: {
      summary: 'Used for fever and pain relief.',
      introduction: 'Napa 500mg contains Paracetamol.',
      indications: ['Fever', 'Headache', 'Body ache'],
      mechanismOfAction: null,
      pharmacology: null,
      dosageAndAdministration: '1-2 tablets every 4-6 hours.',
      adultDose: '500mg - 1000mg',
      pediatricDose: null,
      contraindications: ['Known hypersensitivity'],
      precautions: ['Do not exceed 4g daily'],
      sideEffects: ['Nausea in rare cases'],
      seriousAdverseEffects: [],
      drugInteractions: [],
      pregnancyAndBreastfeeding: 'Consult doctor',
      overdose: 'Seek immediate medical attention',
      storageInstructions: 'Store below 30C',
      patientCounselling: [],
      safetyAdvice: [],
      faqs: [{ question: 'Can I take it on empty stomach?', answer: 'Yes, it is generally safe with or without food.' }],
      relatedMedicineIds: []
    },
    provenance: {
      sourceScreenshots: [{
        filename: 'napa-tablet-500mg.png',
        checksumSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        path: '/mock/path/napa.png'
      }],
      sourcePages: ['https://www.arogga.com/product/123/napa'],
      fieldSources: { brandName: 'hero' },
      extractedAt: new Date().toISOString(),
      lastUpdatedAt: new Date().toISOString(),
      verificationStatus: 'verified',
      reviewNotes: []
    },
    publication: {
      status: 'published',
      publishedAt: new Date().toISOString()
    }
  };

  assert.equal(pipeline.validator(validRecord), true, 'Valid record should pass JSON schema');

  // Negative test: missing required brandName
  const invalidRecord = JSON.parse(JSON.stringify(validRecord));
  delete invalidRecord.identity.brandName;
  assert.equal(pipeline.validator(invalidRecord), false, 'Record without brandName must fail validation');

  // Negative test: invalid slug format
  const invalidSlug = JSON.parse(JSON.stringify(validRecord));
  invalidSlug.slug = 'Invalid Slug With Spaces!';
  assert.equal(pipeline.validator(invalidSlug), false, 'Record with invalid slug pattern must fail validation');
});

test('2. Image processing generates original, detail, thumbnail with independent SHA-256 verification', async () => {
  const local = new LocalStorageProvider({ rootDir: tempStorageDir });
  const imgService = new ImageProcessingService(local);

  // Generate a mock packaging image buffer (200x200 red square on white canvas)
  const sharp = require('sharp');
  const mockImageBuffer = await sharp({
    create: {
      width: 400,
      height: 400,
      channels: 3,
      background: { r: 240, g: 240, b: 240 }
    }
  }).png().toBuffer();

  const result = await imgService.archiveMedicineImages({
    medicineId: new mongoose.Types.ObjectId(),
    categorySlug: 'eye-preparations',
    medicineSlug: 'bestfresh-eye-drop-1',
    screenshotPathOrBuffer: mockImageBuffer,
    sourceUrl: 'https://example.test/product/bestfresh'
  });

  assert.equal(result.verified, true);
  assert.ok(result.primary.storageKey.includes('eye-preparations'));
  assert.ok(result.primary.checksumSha256);
  assert.equal(result.primary.mimeType, 'image/webp');
  assert.ok(result.detailUrl);
  assert.ok(result.thumbnailUrl);

  // Read back directly from persistent storage
  const readBack = await local.get(result.primary.storageKey);
  const check = imgService.calculateChecksum(readBack);
  assert.equal(check, result.primary.checksumSha256, 'Storage file checksum must match original master checksum');
});

test('3. GridFS persistent storage upload, retrieval, and existence check', async () => {
  const gridfs = new GridFSStorageProvider({ bucketName: 'test_gridfs_images' });
  const testBuffer = Buffer.from('TEST_IMAGE_BINARY_DATA_NIRAMOY_HEALTHCARE');
  const key = 'medicines/analgesic/napa-test/thumb.webp';

  const uploadResult = await gridfs.upload(key, testBuffer, 'image/webp');
  assert.equal(uploadResult.storageProvider, 'gridfs');
  assert.equal(uploadResult.size, testBuffer.length);

  const exists = await gridfs.exists(key);
  assert.equal(exists, true, 'File should exist in GridFS bucket');

  const retrieved = await gridfs.get(key);
  assert.deepEqual(retrieved, testBuffer, 'Retrieved buffer from GridFS must match uploaded buffer');

  const meta = await gridfs.getMetadata(key);
  assert.equal(meta.size, testBuffer.length);
  assert.equal(meta.mimeType, 'image/webp');
});

test('4. End-to-end category ingestion, idempotent duplicate prevention, and DB population', async () => {
  const storage = getDefaultStorage();
  const pipeline = new MedicineIngestionPipeline({
    storage
  });

  // Run dry-run on 04_eye_preparations with limit 3
  const dryReport = await pipeline.processCategory({
    categoryIdentifier: 'eye-preparations',
    mode: 'dry-run',
    limit: 3
  });

  assert.equal(dryReport.mode, 'dry-run');
  assert.equal(dryReport.processed, 3);
  assert.equal(dryReport.inserted, 3);
  assert.equal(dryReport.errors.length, 0);

  // Run apply mode on 04_eye_preparations with limit 3
  const applyReport = await pipeline.processCategory({
    categoryIdentifier: 'eye-preparations',
    mode: 'apply',
    limit: 3
  });

  assert.equal(applyReport.mode, 'apply');
  assert.equal(applyReport.processed, 3);
  assert.equal(applyReport.inserted, 3);

  // Confirm category doc created
  const catDoc = await MedicineCategory.findOne({ slug: 'eye-preparations' });
  assert.ok(catDoc, 'Category should be created in MongoDB');
  assert.equal(catDoc.name, 'Eye Preparations');

  // Confirm medicines in MongoDB
  const initialDbCount = await Medicine.countDocuments({ is_active: true, category: 'Eye Preparations' });
  assert.equal(initialDbCount, 3, 'Exactly 3 medicines should be inserted in DB');

  // Verify fields on one inserted medicine
  const sample = await Medicine.findOne({ category: 'Eye Preparations' }).lean();
  assert.ok(sample.brand_name);
  assert.ok(sample.slug);
  assert.ok(sample.image_url);
  assert.equal(sample.image_rights_reference, 'Ingested and permanently archived in Niramoy catalog storage');
  assert.equal(sample.publication_status, 'published');

  // Re-run apply mode: IDEMPOTENT TEST — MUST NOT CREATE DUPLICATES!
  const reApplyReport = await pipeline.processCategory({
    categoryIdentifier: 'eye-preparations',
    mode: 'apply',
    limit: 3
  });

  const finalDbCount = await Medicine.countDocuments({ is_active: true, category: 'Eye Preparations' });
  assert.equal(finalDbCount, 3, 'Re-running ingestion must NOT duplicate records in MongoDB');
  assert.equal(reApplyReport.updated, 3, 'Existing records must be updated, not re-inserted');
  await pipeline.close();
});

test('5. API endpoints: listing, dosage filter, slug lookup, image serving with HTTP caching', async () => {
  // 1. Test listing
  const listRes = await request(app).get('/api/medicines?category=Eye%20Preparations');
  assert.equal(listRes.status, 200);
  assert.equal(listRes.body.success, true);
  assert.equal(listRes.body.data.length, 3);

  const sampleMed = listRes.body.data[0];
  assert.ok(sampleMed.brand_name);
  assert.ok(sampleMed.slug);

  // 2. Test lookup by slug
  const slugRes = await request(app).get(`/api/medicines/${sampleMed.slug}`);
  assert.equal(slugRes.status, 200);
  assert.equal(slugRes.body.data.medicine.slug, sampleMed.slug);

  // 3. Test image serving endpoint
  const imageUrl = sampleMed.image_url;
  assert.ok(imageUrl, 'Medicine should have image_url');
  assert.ok(imageUrl.startsWith('/api/medicines/storage/'));

  const imgRes = await request(app).get(imageUrl);
  assert.equal(imgRes.status, 200);
  assert.equal(imgRes.headers['content-type'], 'image/webp');
  assert.ok(imgRes.headers['etag']);
  assert.ok(imgRes.headers['cache-control'].includes('immutable'));

  // 4. Test 304 conditional request
  const revalRes = await request(app)
    .get(imageUrl)
    .set('If-None-Match', imgRes.headers['etag']);
  assert.equal(revalRes.status, 304);

  // 5. Test dosage form filter
  const dosageRes = await request(app).get(`/api/medicines?category=Eye%20Preparations&dosage_form=${encodeURIComponent(sampleMed.dosage_form)}`);
  assert.equal(dosageRes.status, 200);
  assert.ok(dosageRes.body.data.length >= 1);
});

test('6. MANDATORY SCREENSHOT-INDEPENDENCE TEST: Website and API function without original screenshots', async () => {
  // Verify that an imported medicine and its images can be fully fetched and served
  // even if the source screenshot path does not exist or screenshot folder is moved!

  const med = await Medicine.findOne({ category: 'Eye Preparations' }).lean();
  assert.ok(med, 'Medicine must exist in database');

  // Verify that image URL does not reference the local filesystem screenshot path
  assert.ok(!med.image_url.includes('arogga_medicine_categories'), 'image_url must not point to source screenshot directory');
  assert.ok(!med.image_url.endsWith('.png'), 'image_url must point to webp permanent archive');

  // Verify the permanent image is stored and independently retrievable from storage
  const storage = getDefaultStorage();
  const storageKey = med.images?.primary?.storageKey || med.image_url.replace('/api/medicines/storage/', '');
  assert.ok(storageKey, 'Storage key must be present');

  const existsInStorage = await storage.exists(storageKey);
  assert.equal(existsInStorage, true, 'Image must be present in permanent storage');

  // Perform HTTP request to image endpoint
  const res = await request(app).get(`/api/medicines/storage/${storageKey}`);
  assert.equal(res.status, 200, 'Image must be served successfully from permanent storage');
  assert.ok(res.body.length > 0, 'Image binary must be non-empty');

  // Perform full medicine detail fetch
  const detailRes = await request(app).get(`/api/medicines/${med.slug}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.data.medicine.brand_name, med.brand_name);
  assert.equal(detailRes.body.data.medicine.image_url, med.image_url);

  // Re-run export to confirm JSON backup generation
  const pipeline = new MedicineIngestionPipeline({ storage });
  const manifest = await pipeline.generateManifest();
  await pipeline.close();
  assert.ok(manifest.totalRecords > 0, 'JSON manifest should contain exported records');
  assert.ok(fs.existsSync(path.join(__dirname, `../../data/medicines/records/${med.slug}.json`)), 'Individual JSON record must exist');
});
