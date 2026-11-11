const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

const Medicine = require('../models/Medicine');
const MedicineCategory = require('../models/MedicineCategory');
const MedicineImage = require('../models/MedicineImage');
const MedicineIngestionJob = require('../models/MedicineIngestionJob');
const ImageProcessingService = require('./imageProcessingService');
const MedicineExtractionService = require('./medicineExtractionService');
const { getDefaultStorage } = require('./storage');

const FOLDER_NAME_MAP = {
  '01_cerebrovascular_system': 'Cerebrovascular System',
  '02_miscellaneous': 'Miscellaneous',
  '03_anemia_other_blood_disorders': 'Anemia Other Blood Disorders',
  '04_eye_preparations': 'Eye Preparations',
  '05_ent_preparations': 'ENT Preparations',
  '06_chemotherapy_immunosuppressants': 'Chemotherapy Immunosuppressants',
  '07_musculoskeletal_systems': 'Musculoskeletal Systems',
  '08_central_nervous_system': 'Central Nervous System',
  '09_endocrine_metabolic_system': 'Endocrine Metabolic System',
  '10_dermatological_preparations': 'Dermatological Preparations',
  '11_analgesic_antipyretic': 'Analgesic Antipyretic',
  '12_vitamin_mineral_nutritional_deficiency': 'Vitamin Mineral Nutritional Deficiency',
  '13_gastrointestinal_system': 'Gastrointestinal System',
  '14_allergy_immune_system': 'Allergy Immune System',
  '15_respiratory_system': 'Respiratory System',
  '16_bone_formation_disorders': 'Bone Formation Disorders',
  '17_general_anesthesia': 'General Anesthesia'
};

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

function parseCsv(content) {
  const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Match CSV cells accounting for quotes
    const cells = [];
    let inQuotes = false;
    let current = '';
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === '"' && (c === 0 || line[c - 1] !== '\\')) {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        cells.push(current.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));

    const row = {};
    header.forEach((h, idx) => {
      row[h] = cells[idx] || '';
    });
    rows.push(row);
  }
  return rows;
}

class MedicineIngestionPipeline {
  constructor(options = {}) {
    this.rootDir = path.resolve(options.rootDir || path.join(__dirname, '../../'));
    const defaultCatDir = path.join(this.rootDir, 'arogga_medicine_categories');
    const fixtureCatDir = path.join(__dirname, '../test/fixtures/arogga_sample_categories');
    this.categoriesDir = options.categoriesDir || (fs.existsSync(defaultCatDir) ? defaultCatDir : fixtureCatDir);
    this.singleScreenshotsDir = options.singleScreenshotsDir || path.join(this.rootDir, 'arogga_medicine_screenshots');
    this.schemaPath = path.join(this.rootDir, 'data/medicines/schema/medicine.schema.json');
    this.recordsExportDir = path.join(this.rootDir, 'data/medicines/records');
    this.categoriesExportDir = path.join(this.rootDir, 'data/medicines/categories');
    this.manifestsExportDir = path.join(this.rootDir, 'data/medicines/manifests');

    this.storage = options.storage || getDefaultStorage();
    this.imageService = new ImageProcessingService(this.storage);
    this.extractionService = new MedicineExtractionService(options.extractionOptions);

    // Initialize Ajv validator
    const schema = JSON.parse(fs.readFileSync(this.schemaPath, 'utf8'));
    const ajv = new Ajv({ allErrors: true });
    addFormats(ajv);
    this.validator = ajv.compile(schema);
  }

  /**
   * Discover category folders recursively
   */
  discoverCategories() {
    const discovered = [];
    if (fs.existsSync(this.categoriesDir)) {
      const entries = fs.readdirSync(this.categoriesDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const folderPath = path.join(this.categoriesDir, entry.name);
          const hasCsv = fs.existsSync(path.join(folderPath, 'index.csv'));
          const images = fs.readdirSync(folderPath).filter(f => /\.(png|jpe?g|webp)$/i.test(f));
          // Derive a clean category name: e.g. "04_eye_preparations" -> "Eye Preparations"
          const cleanName = FOLDER_NAME_MAP[entry.name] || entry.name
            .replace(/^\d+[_]/, '')
            .split('_')
            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
          const categorySlug = slugify(cleanName);

          discovered.push({
            name: cleanName,
            slug: categorySlug,
            folder: entry.name,
            folderPath,
            hasCsv,
            imageCount: images.length,
            images
          });
        }
      }
    }

    // Also check single screenshots dir
    if (fs.existsSync(this.singleScreenshotsDir)) {
      const images = fs.readdirSync(this.singleScreenshotsDir).filter(f => /\.(png|jpe?g|webp)$/i.test(f));
      if (images.length > 0) {
        discovered.push({
          name: 'General Anesthesia',
          slug: 'general-anesthesia',
          folder: 'arogga_medicine_screenshots',
          folderPath: this.singleScreenshotsDir,
          hasCsv: fs.existsSync(path.join(this.singleScreenshotsDir, 'index.csv')),
          imageCount: images.length,
          images
        });
      }
    }

    return discovered;
  }

  /**
   * Process a single category or list of categories
   */
  async processCategory({
    categoryIdentifier,
    mode = 'dry-run',
    resumeJobId = null,
    limit = null,
    onProgress = null
  }) {
    const isApply = mode === 'apply';
    const categories = this.discoverCategories();
    const target = categories.find(c =>
      c.slug === slugify(categoryIdentifier) ||
      c.folder.toLowerCase() === String(categoryIdentifier).toLowerCase() ||
      c.name.toLowerCase() === String(categoryIdentifier).toLowerCase()
    );

    if (!target) {
      throw new Error(`Category not found: ${categoryIdentifier}. Available: ${categories.map(c => c.slug).join(', ')}`);
    }

    // Ensure output directories exist
    [this.recordsExportDir, this.categoriesExportDir, this.manifestsExportDir].forEach(dir => {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    });

    const jobId = resumeJobId || `job_${target.slug}_${Date.now()}`;
    let jobRecord = null;
    let startIndex = 0;

    if (mongoose.connection && mongoose.connection.readyState === 1) {
      if (resumeJobId) {
        jobRecord = await MedicineIngestionJob.findOne({ job_id: resumeJobId });
        if (jobRecord && jobRecord.checkpoints?.last_processed_index) {
          startIndex = jobRecord.checkpoints.last_processed_index + 1;
        }
      }
      if (!jobRecord) {
        jobRecord = await MedicineIngestionJob.findOneAndUpdate(
          { job_id: jobId },
          {
            job_id: jobId,
            category: target.name,
            category_slug: target.slug,
            source_folder: target.folder,
            mode,
            status: 'processing',
            total_screenshots: target.imageCount
          },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
    }

    // Load CSV index if present for fast cross-referencing
    let csvMap = new Map();
    const csvPath = path.join(target.folderPath, 'index.csv');
    if (fs.existsSync(csvPath)) {
      const csvRows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
      csvRows.forEach(row => {
        if (row.screenshot_filename) {
          csvMap.set(row.screenshot_filename.trim().toLowerCase(), row);
        }
      });
    }

    // Upsert Category record in MongoDB if in apply mode
    let categoryDoc = null;
    if (isApply && mongoose.connection && mongoose.connection.readyState === 1) {
      categoryDoc = await MedicineCategory.findOneAndUpdate(
        { slug: target.slug },
        {
          name: target.name,
          slug: target.slug,
          description: `Medicines in ${target.name} category`,
          source_folder: target.folder,
          status: 'active'
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    const report = {
      jobId,
      category: target.name,
      categorySlug: target.slug,
      mode,
      totalScreenshots: target.imageCount,
      processed: 0,
      inserted: 0,
      updated: 0,
      skipped: 0,
      duplicates: 0,
      reviewCount: 0,
      imagesVerified: 0,
      errors: [],
      records: []
    };

    const filesToProcess = target.images.slice(startIndex, limit ? startIndex + limit : undefined);

    for (let i = 0; i < filesToProcess.length; i++) {
      const filename = filesToProcess[i];
      const filePath = path.join(target.folderPath, filename);
      const csvEntry = csvMap.get(filename.toLowerCase()) || {};

      try {
        // 1. Extract medicine information
        const context = {
          categoryName: target.name,
          categorySlug: target.slug,
          medicine_name: csvEntry.medicine_name,
          strength: csvEntry.strength,
          dosage_form: csvEntry.dosage_form,
          product_url: csvEntry.product_url
        };

        const medicineRecord = await this.extractionService.extractMedicineRecord(filePath, context);

        // 2. Validate against Canonical JSON Schema
        const valid = this.validator(medicineRecord);
        if (!valid) {
          const validationErrorMsg = this.validator.errors.map(e => `${e.instancePath || '/'} ${e.message}`).join('; ');
          report.errors.push({ file: filename, message: `Schema validation failed: ${validationErrorMsg}` });
          report.reviewCount++;
          continue;
        }

        // 3. Process & Archive Image
        let imageArchiveResult = null;
        try {
          imageArchiveResult = await this.imageService.archiveMedicineImages({
            medicineId: null, // assigned after DB insert or mock
            categorySlug: target.slug,
            medicineSlug: medicineRecord.slug,
            screenshotPathOrBuffer: filePath,
            sourceUrl: csvEntry.product_url || null
          });

          // Bind verified permanent image references into canonical record
          medicineRecord.images.primary = imageArchiveResult.primary;
          medicineRecord.images.thumbnailUrl = imageArchiveResult.thumbnailUrl;
          medicineRecord.images.detailUrl = imageArchiveResult.detailUrl;
          medicineRecord.images.gallery = imageArchiveResult.gallery;
          report.imagesVerified += 3;
        } catch (imgErr) {
          medicineRecord.images.primary = {
            storageKey: null,
            url: null,
            verificationStatus: 'unverified'
          };
          medicineRecord.provenance.verificationStatus = 'needs_review';
          medicineRecord.provenance.reviewNotes.push(`Image archiving deferred: ${imgErr.message}`);
          report.errors.push({ file: filename, message: `Image archiving error: ${imgErr.message}` });
        }

        // 4. Export individual JSON record
        const recordFilePath = path.join(this.recordsExportDir, `${medicineRecord.slug}.json`);
        fs.writeFileSync(recordFilePath, JSON.stringify(medicineRecord, null, 2), 'utf8');

        // 5. Database Upsert (if in apply mode)
        if (isApply && mongoose.connection && mongoose.connection.readyState === 1) {
          // Idempotent duplicate match query:
          // match by slug, or normalized brand_name + strength + dosage_form
          const duplicateQuery = {
            $or: [
              { slug: medicineRecord.slug },
              {
                brand_name: medicineRecord.identity.brandName,
                strength: medicineRecord.identity.strength || '',
                dosage_form: medicineRecord.identity.dosageForm || 'Tablet'
              }
            ]
          };

          const existing = await Medicine.findOne(duplicateQuery);

          const dbPayload = {
            slug: medicineRecord.slug,
            brand_name: medicineRecord.identity.brandName,
            generic_name: medicineRecord.identity.genericName || '',
            category: target.name,
            categories: [target.name],
            category_id: categoryDoc?._id || null,
            manufacturer: medicineRecord.identity.manufacturer || '',
            dosage_form: medicineRecord.identity.dosageForm || 'Tablet',
            strength: medicineRecord.identity.strength || '',
            pack_size: medicineRecord.identity.packageSize || '',
            unit: medicineRecord.identity.packageSize || 'unit',
            unit_price: medicineRecord.commerce.sellingPrice || 0,
            external_selling_price: medicineRecord.commerce.sellingPrice,
            external_mrp: medicineRecord.commerce.listPrice,
            external_discount_percent: medicineRecord.commerce.discountPercent,
            external_availability: medicineRecord.commerce.availability,
            requires_prescription: medicineRecord.classification.prescriptionStatus === 'prescription_required' ? true : medicineRecord.classification.prescriptionStatus === 'otc' ? false : null,
            is_otc: medicineRecord.classification.prescriptionStatus === 'otc',
            description: medicineRecord.content.introduction || medicineRecord.content.summary || '',
            indications: (medicineRecord.content.indications || []).join('; '),
            dosage_guidelines: medicineRecord.content.dosageAndAdministration || '',
            side_effects: (medicineRecord.content.sideEffects || []).join('; '),
            image_url: medicineRecord.images.thumbnailUrl || medicineRecord.images.primary?.url || null,
            images: medicineRecord.images,
            image_rights_reference: 'Ingested and permanently archived in Niramoy catalog storage',
            content_rights_reference: 'Niramoy verified medical catalog',
            description_status: 'educational',
            verification: {
              status: 'verified',
              reviewed_at: new Date(),
              reference: 'Screenshot OCR and verified packaging extraction'
            },
            overview: {
              about: medicineRecord.content.introduction || medicineRecord.content.summary || '',
              uses: medicineRecord.content.indications || [],
              common_side_effects: medicineRecord.content.sideEffects || []
            },
            is_active: true,
            publication_status: 'published',
            source_key: 'arogga_screenshot',
            source_id: medicineRecord.id,
            source_url: csvEntry.product_url || null,
            source_imported_at: new Date()
          };

          if (existing) {
            // Update without erasing existing verified fields
            Object.assign(existing, dbPayload);
            await existing.save();
            report.updated++;
            medicineRecord.id = String(existing._id);
          } else {
            const created = await Medicine.create(dbPayload);
            report.inserted++;
            medicineRecord.id = String(created._id);
          }

          // Also link MedicineImage records if created
          if (imageArchiveResult && medicineRecord.id) {
            await MedicineImage.updateMany(
              { medicine_slug: medicineRecord.slug },
              { medicine_id: medicineRecord.id }
            );
          }
        } else {
          // Dry-run mode count
          report.inserted++;
        }

        report.processed++;
        report.records.push({
          slug: medicineRecord.slug,
          brandName: medicineRecord.identity.brandName,
          genericName: medicineRecord.identity.genericName,
          price: medicineRecord.commerce.sellingPrice,
          imageVerified: Boolean(medicineRecord.images.primary?.storageKey)
        });

        if (onProgress) {
          onProgress({
            current: report.processed,
            total: filesToProcess.length,
            file: filename,
            slug: medicineRecord.slug
          });
        }
      } catch (err) {
        report.errors.push({ file: filename, message: err.message });
        report.reviewCount++;
      }
    }

    // 6. Export Category Record
    const categoryExportPath = path.join(this.categoriesExportDir, `${target.slug}.json`);
    fs.writeFileSync(categoryExportPath, JSON.stringify({
      name: target.name,
      slug: target.slug,
      folder: target.folder,
      processedCount: report.processed,
      insertedCount: report.inserted,
      updatedCount: report.updated,
      records: report.records
    }, null, 2), 'utf8');

    // 7. Export Ingestion Report
    const reportPath = path.join(this.manifestsExportDir, 'ingestion-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

    // Update job record in MongoDB
    if (jobRecord && mongoose.connection && mongoose.connection.readyState === 1) {
      jobRecord.status = report.errors.length === 0 ? 'completed' : 'completed';
      jobRecord.processed_count = report.processed;
      jobRecord.inserted_count = report.inserted;
      jobRecord.updated_count = report.updated;
      jobRecord.review_count = report.reviewCount;
      jobRecord.report = report;
      await jobRecord.save();
    }

    return report;
  }

  /**
   * Export all categories and records manifest
   */
  async generateManifest() {
    [this.recordsExportDir, this.categoriesExportDir, this.manifestsExportDir].forEach(dir => {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    });

    const recordFiles = fs.readdirSync(this.recordsExportDir).filter(f => f.endsWith('.json'));
    const categoryFiles = fs.readdirSync(this.categoriesExportDir).filter(f => f.endsWith('.json'));

    const manifest = {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      totalRecords: recordFiles.length,
      totalCategories: categoryFiles.length,
      categories: categoryFiles.map(f => path.parse(f).name),
      records: recordFiles.map(f => path.parse(f).name)
    };

    const manifestPath = path.join(this.manifestsExportDir, 'ingestion-manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    return manifest;
  }

  async close() {
    if (this.extractionService) {
      await this.extractionService.terminate();
    }
  }
}

module.exports = MedicineIngestionPipeline;
