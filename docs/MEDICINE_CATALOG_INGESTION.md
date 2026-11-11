# Niramoy Medicine Catalog Automation & Ingestion System

Production-ready, reusable, screenshot-independent medicine catalog ingestion pipeline for **Niramoy Healthcare**.

---

## Architecture Overview

```
[ Medicine Screenshot Folder ]
 (arogga_medicine_categories/*)
            │
            ▼
┌───────────────────────────────────────────────┐
│        MedicineExtractionService              │
│  - Multi-engine OCR (Tesseract / Gemini)      │
│  - Layout Hero & Content Segmentation         │
│  - Index.csv Cross-Referencing                │
│  - Bangla/English Unicode Preservation        │
└──────────────────────┬────────────────────────┘
                       │
                       ▼
┌───────────────────────────────────────────────┐
│         ImageProcessingService                │
│  - Packaging Crop & Edge Detection            │
│  - WebP Encoding (original, detail, thumb)   │
│  - SHA-256 Collision-Resistant Checksums     │
│  - Independent Upload Verification            │
└──────────────────────┬────────────────────────┘
                       │
                       ▼
┌───────────────────────────────────────────────┐
│         Persistent Storage Layer              │
│  - MongoDB GridFS Bucket (Primary)            │
│  - S3 / R2 / MinIO Compatible Adapter         │
│  - Local Persistent Filesystem (Fallback)     │
└──────────────────────┬────────────────────────┘
                       │
                       ▼
┌───────────────────────────────────────────────┐
│         Canonical JSON Schema & Ajv           │
│  - data/medicines/schema/medicine.schema.json │
│  - Per-medicine JSON records & Manifests      │
└──────────────────────┬────────────────────────┘
                       │
                       ▼
┌───────────────────────────────────────────────┐
│         MongoDB & Niramoy Website API         │
│  - Idempotent Upsert (Deduplication)          │
│  - Models: Medicine, Category, Image, Job     │
│  - Public Image Serving (/api/medicines/...)  │
│  - Zero Screenshot Dependency at Runtime      │
└───────────────────────────────────────────────┘
```

---

## 1. Quick Start Commands

All commands are runnable from root via `npm run` or inside `backend/`:

### 1.1 Scan Categories & Screenshots
Discovers all category directories, checks index files, counts screenshots, and computes source integrity:
```bash
npm run medicines:scan
```

### 1.2 Dry-Run Extraction (Safe Preview)
Runs OCR extraction, packaging image crops, and JSON Schema validation without modifying production database records:
```bash
# Process a single category (e.g. eye-preparations)
npm run medicines:import -- --category eye-preparations --dry-run

# Process with a limit
npm run medicines:import -- --category eye-preparations --dry-run --limit 5
```

### 1.3 Apply Import to Production / Staging Database
Extracts data, crops and permanently archives images in MongoDB GridFS / S3, validates canonical JSON, and idempotently upserts into MongoDB:
```bash
# Import a specific category
npm run medicines:import -- --category eye-preparations --apply

# Import another category (e.g. analgesic-antipyretic)
npm run medicines:import -- --category analgesic-antipyretic --apply

# Resume an interrupted job
npm run medicines:import -- --category eye-preparations --apply --resume=JOB_ID
```

### 1.4 Verify Storage & Screenshot Independence
Confirms all exported records have valid, accessible images in permanent storage:
```bash
npm run medicines:verify
```

### 1.5 View Latest Ingestion Report
```bash
npm run medicines:report
```

### 1.6 Run Automated Test Suite
Executes the full test suite including JSON schema validation, image verification, idempotent database updates, and the mandatory screenshot-independence test:
```bash
npm run medicines:test
```

---

## 2. Mandatory Screenshot-Independence Architecture

**The core requirement:** Once ingested, the original screenshots are no longer needed by Niramoy.

1. **Extraction & Permanent Archiving:**
   - The packaging image is cropped from the screenshot, auto-trimmed, and encoded to high-efficiency WebP.
   - Three persistent representations are generated:
     - `original.webp` (master packaging photo)
     - `detail.webp` (600x600 contain, white background)
     - `thumbnail.webp` (200x200 contain, white background)
   - Stored with deterministic SHA-256 keys:
     `medicines/{categorySlug}/{medicineSlug}/{checksum}/original.webp`
     `medicines/{categorySlug}/{medicineSlug}/{checksum}/detail.webp`
     `medicines/{categorySlug}/{medicineSlug}/{checksum}/thumbnail.webp`
   - Uploads are independently verified by reading back the stored buffer and re-verifying the SHA-256 checksum and dimensions.

2. **Database Binding:**
   - The medicine document records `image_url` as `/api/medicines/storage/medicines/{categorySlug}/{medicineSlug}/{checksum}/thumbnail.webp`.
   - `image_rights_reference` is set to `"Ingested and permanently archived in Niramoy catalog storage"`.
   - `MedicineImage` collection stores complete provenance: MIME type, dimensions, file size, SHA-256, storage key, and acquisition method.

3. **Runtime Serving:**
   - Express route `GET /api/medicines/storage/*` serves the binary directly from MongoDB GridFS / S3 / Local storage.
   - HTTP response includes `Content-Type: image/webp`, `ETag`, `Cache-Control: public, max-age=31536000, immutable`, and supports `304 Not Modified`.
   - The original screenshots in `arogga_medicine_categories/` or `arogga_medicine_screenshots/` can be archived, moved, or deleted with **zero impact** on Niramoy.

---

## 3. Storage Configuration

Configurable via environment variables in `backend/.env`:

| Variable | Default | Description |
|---|---|---|
| `STORAGE_PROVIDER` | `gridfs` | Storage engine: `gridfs`, `s3`, or `local` |
| `MONGO_URI` | Configured | MongoDB connection string (GridFS uses database bucket `medicine_images`) |
| `S3_BUCKET` | Optional | S3 bucket name (for AWS S3, Cloudflare R2, MinIO) |
| `S3_ENDPOINT` | Optional | Custom S3 endpoint URL (e.g. for MinIO or R2) |
| `S3_PUBLIC_URL` | Optional | Public CDN URL base (e.g. `https://cdn.niramoy.health`) |
| `AWS_ACCESS_KEY_ID` | Optional | AWS / S3 access key |
| `AWS_SECRET_ACCESS_KEY`| Optional | AWS / S3 secret key |
| `MEDICINE_STORAGE_DIR` | `backend/public/storage` | Local persistent directory if using local storage |

---

## 4. Canonical JSON Schema & Export Files

Every medicine record complies with `data/medicines/schema/medicine.schema.json`.

Outputs generated during ingestion:
- `data/medicines/records/{medicineSlug}.json` — Individual canonical records.
- `data/medicines/categories/{categorySlug}.json` — Category-wise summaries and record manifests.
- `data/medicines/manifests/ingestion-manifest.json` — Catalog manifest with all record keys.
- `data/medicines/manifests/ingestion-report.json` — Detailed audit report with counts and checksums.

---

## 5. Backup & Recovery

### MongoDB Backup (GridFS + Medicine Data)
```bash
# Dump medicines and GridFS image chunks
mongodump --uri="$MONGO_URI" --collection=medicines --out=backup/$(date +%F)/
mongodump --uri="$MONGO_URI" --collection=medicinecategories --out=backup/$(date +%F)/
mongodump --uri="$MONGO_URI" --collection=medicineimages --out=backup/$(date +%F)/
mongodump --uri="$MONGO_URI" --collection=medicine_images.files --out=backup/$(date +%F)/
mongodump --uri="$MONGO_URI" --collection=medicine_images.chunks --out=backup/$(date +%F)/
```

### JSON Record Recovery
If database re-population is required from JSON exports:
```bash
npm run medicines:import -- --apply
```
The pipeline uses idempotent upsert logic: records with matching slugs or brand+form+strength are updated without duplicating.

