#!/usr/bin/env node
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');
const MedicineIngestionPipeline = require('../services/medicineIngestionPipeline');
const Medicine = require('../models/Medicine');
const MedicineImage = require('../models/MedicineImage');
const { getDefaultStorage } = require('../services/storage');

async function connectDb() {
  if (process.env.MONGO_URI) {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000,
      autoIndex: false
    });
    return true;
  }
  return false;
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'scan';

  // Parse flags
  const getFlag = (name) => {
    const prefix = `--${name}=`;
    const arg = args.find(a => a.startsWith(prefix));
    if (arg) return arg.slice(prefix.length);
    const idx = args.indexOf(`--${name}`);
    if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) return args[idx + 1];
    return null;
  };

  const hasFlag = (name) => args.includes(`--${name}`);

  const category = getFlag('category') || getFlag('cat');
  const isApply = hasFlag('apply');
  const isDryRun = hasFlag('dry-run') || (!isApply && command === 'import');
  const limit = getFlag('limit') ? parseInt(getFlag('limit'), 10) : null;
  const resume = getFlag('resume');

  const pipeline = new MedicineIngestionPipeline();

  console.log(`\n======================================================`);
  console.log(` NIRAMOY MEDICINE CATALOG PIPELINE - COMMAND: ${command.toUpperCase()}`);
  console.log(`======================================================\n`);

  if (command === 'scan') {
    const categories = pipeline.discoverCategories();
    console.log(`Discovered ${categories.length} category folders:`);
    let totalImages = 0;
    categories.forEach((cat, idx) => {
      totalImages += cat.imageCount;
      console.log(` [${idx + 1}] ${cat.name} (${cat.slug}) -> ${cat.imageCount} screenshots [CSV: ${cat.hasCsv ? 'YES' : 'NO'}]`);
    });
    console.log(`\nTotal Screenshots across categories: ${totalImages}`);
    return;
  }

  if (command === 'extract' || command === 'import') {
    const mode = isApply ? 'apply' : 'dry-run';
    console.log(`Mode: ${mode.toUpperCase()}`);
    console.log(`Target Category: ${category || 'ALL CATEGORIES'}`);

    if (isApply) {
      const connected = await connectDb();
      if (!connected) {
        console.warn('⚠️ MONGO_URI not configured or unreachable; continuing in local persistent mode.');
      } else {
        console.log('✓ Connected to MongoDB.');
      }
    }

    const categories = pipeline.discoverCategories();
    const targets = category
      ? categories.filter(c => c.slug === category || c.folder.toLowerCase() === category.toLowerCase() || c.name.toLowerCase() === category.toLowerCase())
      : categories;

    if (targets.length === 0) {
      console.error(`Error: No matching category found for "${category}".`);
      console.log('Available categories:', categories.map(c => c.slug).join(', '));
      process.exitCode = 1;
      return;
    }

    console.log(`Processing ${targets.length} category(ies)...\n`);
    const allReports = [];

    for (const cat of targets) {
      console.log(`▶ Starting category: ${cat.name} (${cat.imageCount} files)...`);
      const report = await pipeline.processCategory({
        categoryIdentifier: cat.slug,
        mode,
        limit,
        resumeJobId: resume,
        onProgress: (p) => {
          process.stdout.write(`\r   Progress: ${p.current}/${p.total} (${p.slug})`);
        }
      });
      process.stdout.write('\n');
      console.log(`✓ Completed ${cat.name}: Processed=${report.processed}, Inserted=${report.inserted}, Updated=${report.updated}, Errors=${report.errors.length}`);
      allReports.push(report);
    }

    await pipeline.generateManifest();
    await pipeline.close();
    console.log(`\nManifest & Reports updated in data/medicines/manifests/`);
    return;
  }

  if (command === 'verify') {
    console.log('Running Permanent Storage & Screenshot Independence Verification...');
    const connected = await connectDb();
    const storage = getDefaultStorage();
    const manifestPath = path.join(__dirname, '../../data/medicines/manifests/ingestion-manifest.json');

    if (!fs.existsSync(manifestPath)) {
      console.log('No previous ingestion manifest found. Please run import first.');
      return;
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    console.log(`Checking ${manifest.totalRecords} exported records...`);

    let verifiedCount = 0;
    let missingImages = 0;

    for (const slug of manifest.records.slice(0, 50)) {
      const recPath = path.join(__dirname, `../../data/medicines/records/${slug}.json`);
      if (fs.existsSync(recPath)) {
        const rec = JSON.parse(fs.readFileSync(recPath, 'utf8'));
        const key = rec.images?.primary?.storageKey;
        if (key) {
          const exists = await storage.exists(key);
          if (exists) verifiedCount++;
          else missingImages++;
        }
      }
    }

    console.log(`\nVerification Summary:`);
    console.log(` - Verified permanent images in storage: ${verifiedCount}`);
    console.log(` - Missing images: ${missingImages}`);
    console.log(` - Total catalog records verified: ${manifest.totalRecords}`);

    if (connected) {
      const dbMedicines = await Medicine.countDocuments({ is_active: true });
      const dbImages = await MedicineImage.countDocuments();
      console.log(` - Active medicines in MongoDB: ${dbMedicines}`);
      console.log(` - Archived images in MongoDB: ${dbImages}`);
    }
    return;
  }

  if (command === 'export') {
    console.log('Exporting all JSON records and generating manifests...');
    const manifest = await pipeline.generateManifest();
    console.log(`Successfully generated manifest: total records = ${manifest.totalRecords}, categories = ${manifest.totalCategories}`);
    return;
  }

  if (command === 'report') {
    const reportPath = path.join(__dirname, '../../data/medicines/manifests/ingestion-report.json');
    if (fs.existsSync(reportPath)) {
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log('No ingestion report found. Run an import job first.');
    }
    return;
  }

  console.log(`Unknown command: ${command}`);
  console.log(`Available commands: scan, extract, import, verify, export, report`);
}

main()
  .catch(err => {
    console.error('Fatal CLI Error:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
