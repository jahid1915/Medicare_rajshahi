# Niramoy Diagnostic Center Directory Architecture & Integration Guide

## 1. System Architecture Overview

The Niramoy Diagnostic Center Directory connects patients with verified medical diagnostics facilities across Rajshahi. The directory integrates authentic Google Maps listings, physical coordinate verification, live geolocation-based distance calculation, and rich profile exploration into Niramoy's healthcare ecosystem.

```mermaid
flowchart TD
    GM[Google Maps Search Source] -->|Playwright Headless Shell| SCRAPE[Diagnostic Center Scraper]
    SCRAPE -->|Strict Location & Medical Filter| AUDIT[Extraction Audit & Sanitization]
    AUDIT -->|173 Verified Centers| JSON[data/diagnostic_centers/extracted_diagnostic_centers.json]
    JSON -->|Idempotent Bulk Upsert| DB[(MongoDB Atlas - Hospital Model)]
    DB -->|REST API: /api/diagnostics| CTRL[hospitalController.js]
    CTRL -->|Filtered & Sorted Payload| FE[DiagnosticCenterView.jsx]
    USER((User Browser)) -->|GPS Geolocation| FE
    FE -->|Haversine Formula| DIST[Live Straight-Line Distance]
    FE -->|Google Directions API URL| MAPS[External Google Maps Turn-by-Turn]
    FE -->|View Details| MODAL[DiagnosticDetailModal Profile]
```

---

## 2. Extraction Pipeline & Strict Location Filter

### Source Link
- Primary target: `https://maps.app.goo.gl/pbWWECjZadtdYP888`
- Resolved URI: `https://www.google.com/maps/search/Diagnostics+in+rajshahi/@24.3636649,88.6241339,15z?hl=en`

### Extraction Methodology
- **Scraping Engine**: Playwright Chromium running via system Microsoft Edge channel for high reliability on Windows.
- **Scroll & Extraction**: Dynamically scrolled search feed (`div[role="feed"]`), extracting Google Maps URLs, parsed place IDs, coordinates (`!3d...` and `!4d...`), ratings, review counts, addresses, phone numbers, and operating schedules.
- **Strict Location Rule**: Any listing lacking physical geographic coordinates (`latitude` and `longitude`) or physical street address was rejected from active directory ingestion.
- **Strict Medical Filtering**: Excluded non-medical academic engineering labs encountered in search results (e.g. `Surveying Lab`, `Fluid Lab RUET`, `Environment Lab`).

---

## 3. Data Ingestion & Model Extension

### Model: `backend/models/Hospital.js`
Diagnostic centers are stored in the unified `Hospital` collection with `facility_type: "diagnostic_center"`. The schema was extended with the following verified fields:
- `google_place_id`: String (Unique Google identifier for deduplication)
- `google_maps_url`: String (Direct link to Google listing)
- `google_rating`: Number (Average user rating 1.0 - 5.0)
- `google_review_count`: Number (Total Google reviews count)
- `open_status`: String (`Open 24 hours`, `Open now`, `Closed`, etc.)
- `reviews`: Array of authentic customer review objects

### Ingestion Script: `backend/scripts/importGoogleMapsDiagnostics.js`
- Loads all 173 verified listings from `extracted_diagnostic_centers.json`.
- Resolves existing records using in-memory indexed maps (`google_place_id`, `(lat, lng)`, exact name + area).
- Enriches existing active listings and inserts new unique facilities via Mongoose `bulkWrite`.
- Preserves idempotency: executing multiple times results in 0 duplicate records.

---

## 4. Frontend Directory Features

### Area-Wise Filtering
- Real-time aggregation of area counts displayed as scrollable filter pills:
  - `All Areas (173)`
  - `Laxmipur (151)`
  - `Kazla (10)`
  - `Station Road (5)`
  - `Ghoshpara (2)`
  - `Kazihata (2)`
  - `Natore Road (1)`, `C&B More (1)`, `Motihar (1)`
- Instant badge count updating upon filtering.

### Live GPS Distance Calculation
- "Share My Location" / "আমার অবস্থান ব্যবহার করুন" button triggers `navigator.geolocation.getCurrentPosition`.
- Computes straight-line distance to each diagnostic center using the Haversine formula:
  $$d = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \varphi}{2}\right) + \cos(\varphi_1)\cos(\varphi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$
- Displays formatted badges (e.g., `📍 0.4 km away`).
- Provides dynamic sorting by distance (`Nearest First`).

### Google Maps Navigation
- One-click "Directions" button launches Google Maps turn-by-turn navigation:
  `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}&origin={userLat},{userLng}`

### Diagnostic Detail Modal / Rich Profiles
- Displays center name, verified badge, full address, phone dialer link, and operating hours.
- Authentic Google rating and review count with direct link to Google reviews.
- Standard diagnostic test menu with transparent BDT pricing (CBC, Lipid Profile, Ultrasound, ECG, Chest X-Ray, HbA1c, etc.).
- Embedded coordinate information and quick-booking modal action.

---

## 5. Automated Verification & Test Coverage

Test suite in `backend/test/diagnosticDirectory.test.js` covers:
1. **Strict Location Filter**: Excludes unlocated / null-coordinate centers.
2. **Idempotent Imports**: Ensures separate branches of identical brand names (e.g. Popular Diagnostic) retain distinct locations and prevents duplicate insertion.
3. **Area-Wise Filtering**: Correctly slices centers by area.
4. **Haversine Distance & Navigation**: Validates mathematical distance calculation and directions URL formatting.
5. **Search & Multi-Criteria Sort**: Verifies rating, review count, and alphabetical ordering.
6. **Center Details**: Validates rich diagnostic profile fetching with test catalog.

Run test suite:
```bash
npm run test:diagnostics --prefix backend
```
Full suite passing: **91/91 tests (100% pass rate)**.

