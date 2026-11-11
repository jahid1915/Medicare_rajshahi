# Medicine display and reference UI update

Updated the running application at http://localhost:3000/medicines. The design follows the supplied screenshots' structure with Niramoy styling: compact product cards, discount badges, MRP/reference-price hierarchy, a large gallery beside the product/purchase summary, and separate overview, tips, medical description, safety and alternative-brand panels. Layouts stack appropriately on mobile.

## Data verified

- CSV: 325 valid unique medicine IDs.
- Existing database: 340 active medicines, including all 325 imported IDs and 15 pre-existing records. No missing CSV IDs and no database writes during this display task.
- All 340 records have empty image fields. There are zero supplied URLs to classify as broken, unauthorized or inaccessible. The CSV has no image column. See `medicine-image-audit.json` for every affected record.
- Each missing-photo card has a clearly labelled product-specific placeholder using its name, dosage form, strength and stable color. These are not product photographs. Authorized product URLs render with preserved aspect ratio and lazy loading; invalid or failed images fall back to the matching placeholder.
- Clinical descriptions, safety advice and alternatives remain subject to the existing review requirements. Screenshot prose was not copied into clinical records. Delivery times, popularity counts, reviews and stock were not fabricated.

## Functional changes

- Catalog counts distinguish the whole database from filtered results. The source selector can show exactly the 325 imported Arogga entries without removing the 15 existing medicines.
- Search includes product name, generic, manufacturer and nested categories. Category/source filters, stable sorting, pagination and result ranges are visible.
- Query, filters, sort and page are stored in the URL and carried into detail links, so back navigation and refresh retain them.
- The full card opens a dedicated detail page for its actual ID. The detail route no longer renders a full catalog above the selected product.
- Detail pages include source ID, available identity/pack/pricing fields, original source link, timestamps, clinical/safety sections and verified alternatives including savings when supplied.
- Purchase buttons appear only for actual partner inventory. Cart amounts still use pharmacy prices. Imported source availability never establishes pharmacy stock.
- Public API adds `pagination.catalogTotal`, `source` filtering and source metadata. Image output requires an authorized, valid HTTP(S) or local image URL. Existing response fields remain compatible.

## Verification

- Read-only database audit: all 325 supplied IDs present.
- Live browser traversal: 14 catalog pages, 325 unique cards and correctly formed detail links; opened the first medicine from every page and checked its exact name and return-page identity.
- Live search, sorting, refresh, direct detail navigation, back navigation and mobile overflow checks passed. Results are recorded in `medicine-live-browser-report.json`.
- Three browser tests passed: English and Bengali inventory-backed cart behavior; state preservation through details/back/refresh, correct image loading, broken-image fallback and final-page navigation.
- 67 backend tests passed, covering catalog APIs and the existing prescription, inventory, order and payment regressions.
- Production build passed. Final desktop/mobile Napa detail and catalog previews were inspected.

## Changed code

- Backend: `controllers/medicineController.js`, `services/medicineSerializer.js`, `scripts/auditMedicineDisplay.js`, `test/aroggaCatalog.test.js`.
- Frontend: `components/Portal/MedicineCatalog.jsx`, `MedicineDetails.jsx`, `MedicineImage.jsx`, `medicine.css`; `package.json`; `playwright.medicine.config.js`; medicine navigation test and read-only browser/preview scripts under `test/`.

Run `npm.cmd run test:medicines` from `frontend` with localhost:3000 running. Product photo enrichment remains a data task: no actual image source was supplied or retrieved. Existing unrelated workspace edits were preserved.
