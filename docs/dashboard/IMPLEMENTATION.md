# Dashboard redesign implementation report

Updated 2026-10-28. See [the initial audit and plan](PLAN.md), [deployment instructions](DEPLOYMENT.md), and [catalog contracts](CATALOG.md).

## Implemented behavior

| Workspace | Connected features |
|---|---|
| Patient `/dashboard` | Personal overview, upcoming appointments, recent prescriptions/activity, saved-price medicine purchase history, payments and existing checkout continuation, private records, verified/self-reported timeline, measured health trends, profile/emergency settings and consent-controlled QR passes. |
| Doctor `/doctor-portal` | Assigned appointment management, month/day calendar, weekly branch schedules, issued prescriptions/follow-ups, consultation history, doctor-authored notes, patient-approved uploaded records, verified receipt allocations, notifications and professional profile. |
| Ambulance `/ambulance-portal` | Vehicle registration/private documents, availability, assigned booking requests, accept/reject and guarded trip transitions, pickup/contact details, explicit location consent, Leaflet map, trip history and administrator verification. |
| Pharmacy `/pharmacy-portal` | Owned order management, pharmacist prescription review, fulfilment/COD status, inventory search/adjustment, low-stock/expiry filters, batch/expiry metadata, original product creation, validated CSV import/export, sales/ledger distinction and linked pharmacy location profiles. |

The shared shell provides responsive navigation, keyboard focus, English/Bengali labels, scoped light/dark preferences, real loading/empty/error/success states and actual-data charts. Old advanced doctor/pharmacy workspaces remain reachable under `/doctor-portal/workspace/:tab` and `/pharmacy-portal/workspace`; patient legacy/AI/discovery routes remain available. Hospital and public landing pages were not redesigned. Medicine search retains its route import while using the real paginated catalog. Fake medicine/pharmacy fallback products, stock and prices were removed from affected purchasing paths.

## Privacy and consistency changes

- New clinical uploads are encrypted in private MongoDB GridFS. Signature/type/size checks, authenticated attachment downloads and owner-based queries protect them. Vehicle documents are separately authorized for their driver and audited administrator review.
- QR codes are encoded locally using `qrcode`; opaque revocable tokens contain no MongoDB IDs or JWTs. Public scans reveal only the consent landing metadata. Selected clinical data also requires approved authenticated provider access. Expiry, revocation, patient account activity, record removal and access logs are enforced in the backend. Emergency requests retain patient approval.
- Doctors are linked by account ID, never by matching names. Prescription creation requires an assigned eligible appointment and atomically saves the prescription/completion state. Private uploads require a separate patient grant.
- Order placement uses a random idempotency key, server inventory prices, integer monetary calculations, stock validation and a transaction. Concurrent cancellation restocks once. Past item quantities/prices remain snapshots. Prescription ownership is checked, prescription/unknown-status medicines require a prescription, and fulfilment is blocked until pharmacist review.
- Ambulance coordinates are never exposed by the public vehicle directory. Only the driver or an assigned patient during an accepted active trip can retrieve them. Another driver cannot stop/update sharing. Acceptance reserves the vehicle transactionally; trip completion/cancellation releases it.
- Unverified accounts now see a stable OTP screen instead of the pre-existing registration/dashboard redirect loop. Contact verification continues using the existing authentication services.
- Compatible dependency patches were applied. SheetJS was upgraded from the outdated npm build to the official documented 0.20.3 tarball, preserving XLSX functionality. Frontend Vite is 6.4.5. Both dependency installations reported zero audit vulnerabilities after patching; this is not a penetration-test certification.

## Models and endpoints

Reused: User, Doctor/DoctorBranch/DoctorSchedule, Appointment, Prescription, Medicine, Pharmacy/PharmacyInventory/PharmacyOrder, Payment, LedgerEntry, Notification, AuditLog and AmbulanceTracking.

New models: HealthRecord, HealthShare, HealthAccess, HealthMeasurement, AmbulanceTrip, CatalogSource, CatalogImport, CatalogImportRow and InventoryImport. Existing models gained source/provenance fields, historical order image/pharmacy snapshots/idempotency, pharmacy delivery areas and vehicle registration/verification fields. New clinical fields are additive; old data was not deleted or backfilled.

New API groups:

- `/api/portal/account`; `/api/portal/patient/{summary,appointments,orders,prescriptions,payments,notifications,timeline,trips}`.
- `/api/portal/doctor/{summary,calendar,appointments,consultations,prescriptions,transactions,notifications,schedule,profile,notes}` and controlled appointment mutations.
- `/api/portal/pharmacy/{summary,orders,inventory,stock-export,import/preview,import/:jobId/confirm,profile/:id}`.
- `/api/portal/ambulance/{summary,trips,vehicle}` and `/api/portal/trips/:id` transitions.
- `/api/health/{profile,records,measurements,shares,access-logs,requests}` with owner-only CRUD; `/pass/{landing,request,read,files/:recordId}`; approved-provider records; assigned-order prescription files; driver document routes.
- `/api/admin/catalog/{sources,jobs,preview,feed,jobs/:jobId/run}` plus source revocation; audited `/api/admin/vehicle-documents/*` and vehicle verification through the existing admin decision endpoint.

Methods and exact route definitions are in `backend/routes/portal.js`, `health.js`, `catalogAdmin.js` and `admin.js`. Existing auth/payment/prescription/order APIs remain integrated, with stricter validation and ownership where changed.

## Files created or changed

New frontend directory `src/components/Portal/`: PortalLayout, PortalUI, PatientPortal, DoctorWorkspace, PharmacyWorkspace, AmbulanceWorkspace, HealthPass, AccountVerification, MedicineCatalog, CatalogAdmin and scoped `portal.css`. Added `src/services/portalApi.js`.

Modified frontend: `App.jsx`, `components/Auth/{ProtectedRoute,SignInPage,RegisterPage}.jsx`, `components/Pharmacy/{MedicineSearch,MedicineCart,PharmacyDirectory,PharmacyDetail}.jsx`, `context/CartContext.jsx`, `components/AdminPanel/{AdminLayout,AdminConsole}.jsx`, `services/adminApi.js`, `index.html`, manifests/lockfile and Playwright configuration. Added role fixture tests, real local E2E journeys, their loopback-only API harness and `playwright.portal.config.js`.

New backend controllers: `healthController.js`, `portalController.js`, `catalogController.js`, `inventoryImportController.js`; services: `catalogImportService.js`, `pharmacyOrderLifecycle.js`; helper: `utils/portal.js`; route modules: `health.js`, `portal.js`, `catalogAdmin.js`. New models are listed above.

Modified backend: server registration/CSP, admin routes/console verification, auth password validation, appointment/prescription ownership, ambulance authorization, pharmacy/inventory/medicine/order controllers, `pharmacyExcelService.js` and relevant existing models. Added `test/portal.integration.test.js`, `.env.portal.example`, `scripts/{syncLicensedCatalog,resumeCatalogImport,inspectPortalIndexes}.js`, test scripts and dependency lockfile changes. Root `.gitignore` permits only the placeholder environment example. Earlier unrelated dirty work was preserved.

## External dependencies and remaining limits

Actual Arogga records imported: **0**. A complete count and data/image license were not verified. The licensed import fallback is implemented and tested; it requires an authorized source/feed or CSV before real catalog synchronization.

Ambulance billing, actual payouts, bank settlement and refund allocation remain explicitly unavailable. Doctor/pharmacy ledger figures are verified receipt allocations before refund reconciliation; pharmacy recorded cash sales are labeled separately. No estimated trip fare is presented as income. This task does not invent missing financial-provider workflows.

The private-file key, controlled index rollout, real OTP/provider credentials and staging deployment checks remain operator steps. External historical document URLs are not automatically privatized. Full audit, retention, antivirus, key-rotation and emergency-governance processes require deployment-specific decisions. Existing optional AI/legacy tools were retained and are outside the new record workflows.

## Executed validation

| Check | Result |
|---|---|
| Backend `npm test` | **64 passed**, zero failures/skips (admin/finance, account inventory and portal integration). |
| Existing doctor deduplication regression | **55 checks passed**. |
| Headless browser admin/role UI regression | **14 passed**, including mobile Bengali/dark mode, safe empty/error states, local QR encoding and the unverified-account screen. |
| Real local frontend/API/MongoDB journeys | **3 passed**: encrypted report + provider consent/revocation; pharmacy fulfilment/COD accounting; assigned ambulance tracking. |
| Frontend production build | Passed on Vite 6.4.5; 2,343 modules transformed. |
| Frontend and backend dependency audits after compatible patches | Zero reported vulnerabilities in the final installation output. |
| New operator scripts | Syntax checked; no real database execution. |

The portal integration cases cover cross-role/patient/pharmacy/driver isolation, matching doctor-name attacks, file signatures/encryption/private downloads, explicit selection/consent, expiry/revocation/removal, audited emergency requests, self-reported measurements, real inventory prices and historical snapshots, concurrent order retries/cancellation, expired stock rollback, assigned-trip tracking, licensed import rights, 200-row resumption/deduplication/rollback, feed retry/pagination, owned CSV/XLSX previews, calendar ownership and public endpoint rate limiting. Backend payment tests continue to use mocked gateway responses, never customer funds.

Browser fixture tests use synthetic API responses; the three E2E tests instead start the actual local route modules against a disposable replica set. Neither substitutes for production credential, real OTP delivery, payment-provider settlement or load testing. Screenshots were visually inspected for desktop and mobile layout. No real patient record or production database was used.
