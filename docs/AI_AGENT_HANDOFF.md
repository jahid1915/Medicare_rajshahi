# Niramoy healthcare agent engineering handoff

Implemented in the existing Express/Mongoose backend and React/Vite application. The existing shared cart, auth, provider records, appointment records, ambulance trips, prescriptions and SSLCommerz controller are reused. No parallel service-domain collections or application mock datasets were introduced.

## Audit

See [architectural alignment](AI_AGENT_ALIGNMENT.md) and [exact audited schema paths, references and indexes](AI_AGENT_SCHEMA_INVENTORY.json). The schema inventory records the pre-change audit. Additive changes are `Appointment.agentRequestKey` with a partial unique patient/key index, `Hospital.diagnostic_tests`, and `Freezer Ambulance` in the tracking vehicle enum.

The repository uses CSS variables rather than Tailwind. The new workspace uses those variables. Existing legacy AI implementations remain on disk for compatibility; the public floating entry point and `/ai` and `/ai-assistant` now use the new workspace.

## Files created

```text
backend/
  routes/aiAgent.js                       SSE, actions, upload, diagnostic catalog, validation, limits
  services/aiAgent/
    safety.js                            emergency/language routing, signed drafts, bed freshness, magic bytes
    sessions.js                          bounded ephemeral entity-ID session metadata
    slots.js                             actual schedules minus active appointments/holds, Dhaka slot times
    catalog.js                           live doctors, medicine offers, beds, diagnostics, ambulances, knowledge
    actions.js                           staging, idempotent creation, owned appointment changes, validated cart
    provider.js                          interchangeable Gemini adapter, streaming function calls, vision
    prescriptions.js                     signed ephemeral uploads, extraction, exact matching, review tokens
    registry.js                          AJV schemas and explicit tool allowlist
    orchestrator.js                      bounded tool loop, emergency bypass, UI events, entity references
  scripts/testIsolated.js                 complete tests against disposable databases, legacy OCR fixtures
  test/aiAgent.test.js                    17 focused security, grounding, concurrency and safety tests
frontend/
  src/services/agentApi.js                POST SSE parser, action requests, upload progress, gateway navigation
  src/components/AI/
    AgentWorkspace.jsx                   adaptive workspace, keyboard handling, voice, upload, shared cart
    AgentWorkspace.css                   responsive panel and card styling
    AgentMarkdown.jsx                    safe incremental Markdown subset, no raw HTML
    AgentCards.jsx                       interactive service, booking, prescription and emergency widgets
    AgentPage.jsx                        standalone AI route
  playwright.agent.config.js              focused browser configuration
  test/agent/workspace.spec.js            desktop stream/emergency and mobile layout checks
docs/
  AI_AGENT_ALIGNMENT.md                  audit and integration decisions
  AI_AGENT_SCHEMA_INVENTORY.json          pre-change schema inventory
  AI_AGENT_HANDOFF.md                     this report
  AI_AGENT_TEST_OUTPUT.txt                actual complete backend test output
  AI_AGENT_FOCUSED_TEST_OUTPUT.txt        actual focused agent output
  AI_AGENT_BUILD_OUTPUT.txt               actual production build output
  AI_AGENT_BROWSER_OUTPUT.txt             actual focused browser output
```

Modified: `.gitignore` (local npm cache); `backend/package.json` and lockfile (Google SDK, test commands); `backend/.env.example`; `backend/models/{Appointment,Hospital,AmbulanceTracking}.js`; `backend/routes/ai.js` (mount agent router); `frontend/src/context/CartContext.jsx` (apply server-validated cart); `frontend/src/components/Layout/PublicLayout.jsx` (workspace entry point); `frontend/src/App.jsx` (AI page route). The working tree had extensive unrelated edits before this task; these were not reset or committed.

## Endpoint contracts

All paths below start with `/api/ai`. Requests use the existing optional/required Bearer JWT middleware, which resolves the current active user from MongoDB. IP and user limits apply before legacy and new AI handlers. Tools never accept `userId`, `patientId` or owner arguments.

| Method/path | Request | Response |
|---|---|---|
| `POST /chat/stream` | `{message: string[1..6000], sessionId?: string, coordinates?: {latitude,longitude}}` | SSE `data: JSON` frames; session, status, text_delta, ui_payload, action_sync, error, done |
| `POST /tools` | `{name, args, sessionId?, cart?: [{medicineId,pharmacyId,quantity}]}` | `{widget,data,sessionId,action?}`; HTTP validation/authorization errors |
| `POST /prescriptions/upload` | authenticated multipart `file`, genuine PDF/JPG/PNG, at most 5 MB | `{fileReference,expiresInSeconds:600}` |
| `PUT /diagnostic-catalog/:hospitalId` | authenticated hospital admin/management for own facility or super admin; `{tests:[{name,fee,synonyms?,preparation?,active?}]}` | verified embedded test catalog; unrelated hospital fields preserved |

`sessionId` is a random 256-bit capability, bound to the authenticated user when present. It expires after 30 minutes of inactivity. An expired session returns 410; the client starts a new conversation. A session allows one active turn/action. Guest browsing works; private actions require authentication.

SSE text comes from `generateContentStream`. Cards are generated exclusively by server tools, never parsed from model-written JSON. The deterministic no-key fallback queries real directories and explicitly reports that conversational routing requires the provider. Model tool loops are bounded to six rounds and six calls per round. Requests have cancellation, heartbeat and timeout handling.

## Tool contracts

Exact JSON schemas are in `services/aiAgent/registry.js`; unknown properties, malformed IDs, oversized text, invalid enums and invalid quantities are rejected.

| Tool | Arguments and enforcement |
|---|---|
| `searchDoctors` | optional specialty, city, branchId, mode, maxFee, date; specialty resolved from actual records; verified rating × log10(reviewCount+1) plus live availability boost; branch fees and slots from database |
| `getDoctorSlots` | doctorId, date; optional branchId/mode; valid calendar date; actual active schedules and branches; unexpired holds/appointments excluded; no fabricated default hours |
| `stageAppointmentBooking` | doctorId, branchId, date, time, mode; optional patientName/patientPhone/note; authenticated, non-mutating live precheck; user-bound ten-minute signed draft |
| `confirmAndCreateAppointment` | bookingDraftToken, confirmed=true; UI only; signature/audience/subject/expiry checked; fresh slot/fee check; draft UUID becomes persisted unique request key; retries return same appointment |
| `manageUserAppointment` | appointmentId, operation STATUS/CANCEL/RESCHEDULE; date/time for reschedule; confirmed=true for mutations; strict patient ownership even for staff; configured change window; paid appointments require existing refund workflow |
| `searchMedicines` | query or alternativeTo; escaped multi-term field search, exact brand priority; actual verified pharmacy inventory prices and unreserved stock; alternatives require explicit pharmacist verification and identical generic, strength, form, release characteristics |
| `mutateCart` | ADD/UPDATE_QTY/REMOVE/GET; medicineId/pharmacyId/quantity as applicable; UI only; recomputes caller's existing cart using current inventory and prices; merges duplicate lines; rejects overflow/expired stock; Rx requires owned pharmacist-verified prescription; returns REFRESH_CART |
| `analyzeUploadedPrescription` | signed fileReference; authenticated owner; single-use upload; bounded extraction; exact unique catalog matching; confidence below .85 marked LOW; no inferred dosage defaults; never adds to cart |
| `queryHospitalsAndBeds` | city, facility ICU/CCU/NICU/General, emergencyOnly; fresh verified last_updated required for CONFIRMED_AVAILABLE; stale/unverified/missing telemetry yields FACILITY_EXISTS_CALL_TO_CONFIRM |
| `compareDiagnosticTests` | query, city; CBC synonym normalization; only verified embedded test records; exact fee and preparation; empty results remain empty |
| `findAndBookAmbulance` | SEARCH/STAGE/CONFIRM; vehicleType and coordinates; staging requires contact, pickup, destination; signed owner-bound draft; confirmation UI only; existing trip request controller and patient/request-key uniqueness; no dispatch guarantee |
| `queryNiramoyKnowledge` | optional query; maintained registry from existing routes and workflows; no invented provider counts, contact numbers or refund promises |

Appointments return the existing `/api/payments/sslcommerz/initiate` contract. The result card initiates checkout on explicit click. Gateway failure leaves the appointment visible for retry in the dashboard. The client accepts only expected SSLCommerz HTTPS hosts, with a development-only same-backend sandbox exception. No payment is marked successful by the agent; existing verified callbacks retain authority.

Cart snapshots are **not trusted for prices, stock or prescription authorization**. They identify the existing browser cart only. The application has no backend cart collection; adding one would duplicate its current state model. Existing checkout still performs its own stock/price validation and order lifecycle.

## Security and clinical behavior

- Emergency patterns are checked before provider calls. The emergency banner is emitted immediately, before optional resource lookups. Verified emergency hospitals and ICU ambulances are queried with a short response deadline; no contacts are fabricated. Users may explicitly share browser location for distance ordering.
- Unverified/stale bed information cannot produce a confirmed availability badge. Approximate distance is not a travel-time estimate.
- Prescription bytes are validated independently of file names and MIME claims, retained only in bounded process memory, and zeroed after extraction/expiry. There is no public file URL. Signed references bind owner, purpose and expiry.
- Document extraction is explicitly treated as untrusted content. Model output cannot directly execute mutations. Low-confidence review tokens require explicit manual verification on cart requests. Rx authorization additionally requires an existing pharmacist-verified prescription.
- Entity metadata retains IDs only, never prices, stock or slots. Actions re-query current state. Auth changes clear the workspace and attached preview.
- Clinical heuristics and model confidence are safeguards, not clinically validated diagnostic measures. Prescription review does not authorize dispensing.

## Environment and deployment

```dotenv
GEMINI_API_KEY=<server-side credential>
AI_AGENT_MODEL=gemini-2.5-flash
AI_DRAFT_SECRET=<random secret of at least 32 characters>
AI_RATE_LIMIT=20
AI_UPLOAD_MAX_BYTES=5242880
AI_BED_FRESH_MS=900000
AI_CANCEL_WINDOW_HOURS=24
```

The signing key falls back to `JWT_SECRET` if no separate key is supplied; short/missing keys fail closed. Existing MongoDB, JWT and SSLCommerz configuration remains required. Gemini 2.5 Pro can be selected through `AI_AGENT_MODEL` if enabled for the deployment's provider account.

Before deployment, ensure the new unique appointment request index exists and review existing appointment indexes. The original slot index is branch-scoped; simultaneous overlapping bookings at different branches and non-agent booking endpoints still warrant platform-wide schedule concurrency hardening. The new request-key guarantee applies to agent-created appointments and existing ambulance trip requests, not every legacy booking endpoint.

Sessions, upload buffers and rate-limit stores are process-local. A single process or sticky routing is needed; horizontally scaled/serverless operation requires shared implementations. Restarting the process expires sessions and uploads. No live Gemini, vision accuracy evaluation, SSLCommerz payment, or deployment was performed during this work. Diagnostic fees and hospital telemetry must be maintained by authorized providers; none were seeded into the application.

Current UI limitations: assistant prose supports a safe Markdown subset (paragraphs, headings, lists, strong text, inline code and safe links); most interactive card labels are English while the welcome and model responses support Bangla/Banglish. Prescription edits trigger catalog re-search and stock review, rather than automatic bulk insertion. Appointment result cards offer confirmed cancellation/rescheduling; the existing dashboard also remains available. These are not represented as fully completed production polish.

## Verification

Actual terminal output is preserved in the linked output files. The complete isolated backend suite reported:

```text
# tests 101
# suites 2
# pass 101
# fail 0
# cancelled 0
# skipped 0
```

The final focused agent run reported `17 tests`, `17 pass`, `0 fail`. The frontend production build succeeded. Browser checks cover desktop SSE/emergency rendering, Enter/Shift+Enter behavior, mobile bounds and quick actions. Provider and gateway network behavior was not exercised. There is no configured TypeScript or ESLint check in this JavaScript repository; a Vite build is not claimed as a substitute for those checks.

Commands:

```text
cd backend
npm.cmd run test:isolated
npm.cmd run test:agent
cd ../frontend
npm.cmd run build
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4175 --strictPort
# In a second terminal:
node node_modules/@playwright/test/cli.js test --config playwright.agent.config.js
```

SDK implementation reference: [Google Gen AI JavaScript SDK](https://googleapis.github.io/js-genai/release_docs/index.html). Emergency-number reference: [Bangladesh Police emergency services listing](https://www.police.gov.bd/en/hot_line_number). These sources informed integration and emergency contact configuration; they do not validate clinical triage performance.
