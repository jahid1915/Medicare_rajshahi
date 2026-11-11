# Dashboard and catalog implementation plan

## Repository audit (2026-10-27)

The application uses React 18/Vite 6, React Router, Lucide, Leaflet and Recharts; Express 4/Mongoose 8, JWT/bcrypt, Multer, PDFKit and existing XLSX utilities. The working tree contains earlier audit/admin work and unrelated changes; preserve these. No AGENTS.md was found in the checkout.

Current entry points: `/dashboard/*`, `/doctor-portal/*`, `/pharmacy-portal/*`; no dedicated ambulance portal. Existing patient/doctor/pharmacy components contain substantial working workflows, alongside placeholder/AI/demo sections. Retain these under explicitly linked workspace routes while adding cohesive real-data role dashboards. The hospital, public discovery and admin routes remain in place.

Existing APIs: `/api/auth`, `/api/appointments`, `/api/doctors`, `/api/pharmacies`, `/api/medicines`, `/api/pharmacy-orders`, `/api/prescriptions`, `/api/payments`, `/api/notifications`, `/api/ambulance`, `/api/admin`. Existing models cover identities, doctor profiles/branches/schedules, appointments, prescriptions, medicines, pharmacy stock/orders, payments, fee policies and verified ledger entries. Patient/doctor appointment aliases use both camelCase and snake_case.

Gaps found: no private patient document store or revocable QR grants; ambulance tracking lacks trip-based access and publicly returns coordinates; prescription access falls back to matching doctor names; order placement and cancellation lack atomic transaction/idempotency handling; external catalog provenance is absent. Catalog prices must never replace pharmacy prices or imply stock.

## Implementation sequence

1. Introduce shared server validation and strict ownership helpers; add private health records, consent grants/access logs, measurements and assigned ambulance trips only where existing schemas cannot represent them.
2. Add role-scoped, paginated portal APIs and audited mutations. Preserve payment verification and immutable historical prices. Repair overlapping access weaknesses in existing APIs.
3. Build a consistent bilingual, responsive portal shell and four distinct role dashboards using actual APIs. Keep advanced existing clinical, booking and pharmacy workspaces reachable.
4. Add encrypted private document uploads/downloads, consent-controlled record selection, revocable expiring QR tokens, patient approval of provider/emergency requests, logs and printable health cards. QR codes contain opaque random tokens in the URL fragment, never database IDs or JWTs. Clinical data also requires authenticated patient-approved provider access.
5. Add a licensed CSV/JSON feed pipeline with source authorization, stable source identity, bounded validated chunks, resumable imports, retry-safe upserts and an admin import UI. Disable remote synchronization unless a source license and configured endpoint explicitly permit it.
6. Test role boundaries, consent/revocation/expiry, uploads, ambulance location authorization, money/idempotency, imports and responsive screens using synthetic records and isolated MongoDB. Run existing regressions and production build.

## External catalog investigation

The public [Arogga category](https://www.arogga.com/category/medicine/6322/medicine) exposes therapeutic groups, sort controls and product links. A [product page](https://www.arogga.com/product/12474/napa-500-tablet-500mg) exposes identity, ingredient, form/strength, manufacturer, pack, prices, availability and an image link. Inspection did not establish a licensed API/feed, an authorized pagination contract, image rights or a verifiable complete count. The [terms page](https://www.arogga.com/page/tos) returned a loading shell through the research tool; robots.txt was unavailable through that tool. This does not establish permission to scrape. No external product rows/images/descriptions will be copied. Use the requested licensed-feed fallback, retain provenance and report actual imported counts.

The completed work and executed validation are recorded in [IMPLEMENTATION.md](IMPLEMENTATION.md). Deployment and licensed-source configuration remain explicit operator steps; no real external records were imported.
