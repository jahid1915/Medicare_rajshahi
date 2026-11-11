# Niramoy medicine catalog import — 28 October 2026

Implemented in the existing Express/Mongoose and React/Vite application. The existing MongoDB connection, Medicine collection, pharmacy inventory, cart, prescription and ordering services are reused. No second database was created.

## Actual import results

| Run | Valid unique rows | Inserted | Updated | Skipped | Errors |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full-file dry run | 325 | 0 | 0 | 0 | 0 |
| Atlas import | 325 | 325 | 0 | 0 | 0 |
| Atlas repeat import | 325 | 0 | 0 | 325 | 0 |

The importer independently counted all 325 supplied source IDs in MongoDB after both live runs. See `arogga-dry-run.json`, `arogga-import-report.json` and `arogga-rerun-report.json` for hashes, job IDs, counts and warnings. The first restricted-network connection attempt failed DNS resolution; the authorized network retry succeeded.

Collections written: `medicines`, `catalogsources`, `catalogimports`, `catalogimportrows`. Inventory, prescriptions, orders and payment collections are not written by this pipeline. Source identity uses the existing unique partial index on `(source_key, source_id)`; Mongo `_id` values continue to identify cart and inventory records.

## Source audit and mapping

Input: `C:\Users\Lenovo\Downloads\arogga_325_medicines_index.csv`, UTF-8, 325 rows, 14 columns, no duplicate IDs.

| CSV | Stored / API field | Missing rows |
| --- | --- | ---: |
| index | Private original source row | 0 |
| id | source_id / product_info.id | 0 |
| name | brand_name / product_info.name | 0 |
| form | source_form / product_info.form; legacy enum normalized separately | 6 |
| strength | strength / product_info.strength | 27 |
| manufacturer | manufacturer / product_info.brand | 295 |
| generic | generic_name / product_info.generic_name | 295 |
| stock_status | external_availability / product_info.stock_status | 0 |
| pack_size | pack_size / pricing.unit | 295 |
| discounted_price | external_selling_price / pricing.selling_price | 0 |
| regular_price | external_mrp / pricing.mrp | 0 |
| discount | source_discount / pricing.discount | 1 |
| url | source_url / product_info.url | 0 |
| short_description | overview.about, withheld pending review | 308 |

Prices retain the supplied BDT meaning; the currency symbol is parsed without changing values. No base/sales units are inferred from ambiguous packs. No full names, categories, prescription status, images, clinical doses, safety advice or alternatives are invented. Unknown prescription status is null and follows the existing prescription-checking order path. Internal legacy category/form fallbacks are not presented as supplied source categories/forms.

Three URL IDs disagree with their CSV IDs: 73101 → URL 72981; 71406 → URL 71286; 73389 → URL 73269. Both original values are preserved and warnings identify the corresponding rows. These require source reconciliation, not an automatic ID correction.

All original values, a row hash, file hash, source URL and import timestamp are retained. Raw source data and clinical subdocuments are excluded from ordinary model queries. Public medicine responses explicitly whitelist fields. Clinical publication requires verified review metadata and a content-rights reference; all 17 supplied descriptions currently remain unpublished. Imported reference prices are labelled separately from actual partner prices.

## API and UI

Existing API envelopes and legacy fields remain compatible with the cart and inventory clients. Responses also contain the requested nested sections. Add `format=nested` to obtain **only the exact six-section medicine object** inside the existing `data` envelope (or objects in the paginated `data` array).

- `GET /api/medicines?format=nested&page=1&limit=24`
- `GET /api/medicines/12474?format=nested` — Arogga source ID; Mongo IDs also work.
- `GET /api/medicines/search?q=paracetamol&format=nested`
- `GET /api/medicines/categories` — existing `/meta/categories` alias remains.
- `GET /api/medicines/:id/alternatives`

Filters: `search`/`q`, `category`, `generic`, `manufacturer`, `requires_prescription`; sort: default name ascending, `name_desc`, `updated`. Maximum page size: 100. Alternatives require recorded reviewer, timestamp, reference, and exact ingredient/strength/form/release-characteristic matches. Similar names never establish equivalence.

`/medicines/:medicineId` opens structured details in the existing catalog design, with English/Bengali labels, missing-information states, source attribution, prescription notice, medical/safety sections and verified alternatives. Partner inventory controls purchasing, including stock minus reservations, expiry, pharmacy activation and pharmacy-specific prices. Browser tests verify no add-to-cart button without actual inventory and successful cart addition when inventory exists.

The existing dedicated administrator catalog upload now recognizes the supplied index headers and displays validation reports. All catalog creation/import writes require administrator authorization. Licensed standard-format updates continue through the existing reviewed admin pipeline.

## Operating the importer

From `backend`:

```powershell
npm.cmd run import:arogga -- 'C:/Users/Lenovo/Downloads/arogga_325_medicines_index.csv' --report=../docs/arogga-dry-run.json
npm.cmd run import:arogga -- 'C:/Users/Lenovo/Downloads/arogga_325_medicines_index.csv' --apply --report=../docs/arogga-import-report.json
```

Dry run is default. Apply also revalidates the entire file before writes. The CLI uses the existing `backend/.env` MONGO_URI and attributes its job to an existing active super administrator. It registers only permission to import the user-supplied file, not permission to scrape, publish descriptions/images or synchronize an external feed.

Bulk upserts execute in transactions of at most 200 records with the existing import-job lease and checkpoint. Restart with the same file and `--apply --resume=JOB_ID` after failure. Replaying an already imported file skips identical hashes; changed existing Arogga records fail closed for administrator review. Standard-format reviewed updates support changing existing source records. No product is deleted because it is absent from a file; no Arogga rerun overwrites a conflicting product. The report persists the job ID before writes, permitting recovery after interruption.

## Validation

- 67 backend tests pass, including import/replay/conflict rollback, nested contract, search, categories, pagination, alternatives, authentication, inventory/order reservation and cancellation, prescription access, payment callback validation and financial transaction rollback.
- Two new browser tests pass: English and Bengali medicine details, absent-stock purchase prevention, and inventory-backed cart addition. Browser data is synthetic; database integration tests use a disposable Mongo replica set.
- Vite production build passes. No live payment was initiated.
- A real Atlas import and repeat run confirm persistence and idempotency.

The regression fixtures now explicitly mark their synthetic OTC medicine as non-prescription because unknown status defaults to null. The existing rollback failure injection now targets bulkWrite rather than the replaced per-row updateOne operation.

## Files changed for this task

- Models: `backend/models/Medicine.js`, `medicineDetails.js`, `CatalogImport.js`.
- Services: `backend/services/medicineSerializer.js`, `aroggaCsvService.js`, `catalogImportService.js`.
- API: `backend/controllers/medicineController.js`, `catalogController.js`, `backend/routes/medicines.js`.
- CLI/scripts: `backend/scripts/importAroggaCsv.js`, `backend/package.json`.
- UI: `frontend/src/components/Portal/MedicineDetails.jsx`, `MedicineCatalog.jsx`, `CatalogAdmin.jsx`, `frontend/src/App.jsx`.
- Tests: `backend/test/aroggaCatalog.test.js`, `portal.integration.test.js`, `frontend/test/portal/medicineCatalog.spec.js`.
- Reports: this document, dry-run/import/rerun JSON reports, build and backend test output.

Existing unrelated workspace changes were retained. Remaining operational work: deploy the updated application code through the project's normal release process; reconcile the three source URL discrepancies; obtain and professionally review any missing/enriched clinical content before publication. No external product pages were scraped or images downloaded.
