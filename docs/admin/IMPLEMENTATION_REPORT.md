# Admin console implementation report

Date: 2026-10-27. The implementation is local and has not been declared production-ready. No production credentials, balances, payouts, refunds or deployments were changed.

## Implemented

Dedicated `/admin/login` and authenticated `/admin` shell, responsive navigation and theme support; loading, empty and retry states; overview charts and counts from authorized MongoDB queries. Directory counts are all-time; transactional charts use the selected reporting period.

Searchable, filtered, paginated record views cover users, doctors, hospitals, diagnostics, pharmacies, medicines, inventory, orders, ambulance records, appointments, payments, refunds, notifications and audit logs. Detail views expose selected operational fields and available linked records. No raw clinical history, authentication secrets or gateway response payloads are included in console projections. Provider earnings are limited to identifiable verified ledger entries. Ambulance records do not imply an implemented trip-billing workflow.

Dedicated backend admin sessions check the database role, account state and session version. Forced initial password change, persistent lockout, password-based reauthentication and reasons protect sensitive actions. Super admins can change supported account/listing status, verification and future fee policies; compliance auditors cannot perform these writes. Administrative reads of details, writes and exports are audited. Legacy admin mutations also require reauthentication; generic role reassignment is blocked.

## Financial contract

BDT calculations use integer poisha. A percentage uses basis points (100 basis points = 1%). Percentage contribution rounds half up: `floor((grossMinor * basisPoints + 5000) / 10000)`. Fixed mode uses fixedMinor; combined mode adds both. Apply configured minimum/maximum, then cap the fee at gross. Provider entitlement equals gross minus fee. Inactive or absent policy means zero fee.

Policies are append-only, scheduled for future effectiveness and scoped to service category. The latest policy effective when a new Payment is created is copied into its immutable fee snapshot. Changing a policy never reprices that payment. Payment creation is the fee-acceptance boundary, not an earlier browsing/booking screen.

Verified server-side gateway validation transitions the payment, appointment and ledger receipt in one MongoDB transaction. A unique event key and concurrent callback handling prevent duplicate receipts. Amount, currency and transaction ID must match. Invalid validation cannot mark pending payments failed. Manual status changes cannot manufacture paid or refunded receipts. The primary appointment checkout derives its amount from stored server data.

Gross receipts, platform fee allocations and provider entitlement are separate. Default reports include only live verified ledger receipts; sandbox is separate. Pending fee snapshots are estimates, not collected revenue. Reporting uses Asia/Dhaka boundaries, exclusive upper bounds and a maximum 366-day range. Ledger and daily/monthly fee-summary CSVs reconcile to the underlying verified entries; raw exports are capped at 5,000 records and protect against spreadsheet formula injection.

Historical payments without an original snapshot or known environment are not backfilled or repriced. Genuine pending historical payments may still complete after gateway verification, without an invented ledger allocation. Reports flag unclassified successful payments.

## Explicit limitations and remaining work

- Bank settlement, actual provider payout, gateway-charge and outstanding-liability totals are unavailable, not zero. A verified gateway receipt is not proof of bank settlement.
- Existing refund records are readable/exportable. A verified refund/reversal allocation workflow is not implemented; `refund_reversal` is reserved schema support. Completed refunds in the selected period make net fee revenue unavailable pending reconciliation. Other displayed fee totals remain receipt allocations before refunds, charges, taxes and operating costs, not profit.
- Doctor appointment checkout is the verified integrated payment flow. Policies for pharmacy, ambulance, diagnostics and hospital admission are configurable but do not create missing checkout/trip/provider workflows. COD orders are not counted as gateway receipts.
- Production-scale query performance, real provider credentials, bank reconciliation, and a deployed end-to-end appointment/payment/refund lifecycle remain unverified. Transactional email/PDF processing remains post-commit and is not a durable outbox; legacy appointment serial allocation remains outside this ledger work.
- Append-only model hooks protect normal application writes; database operators can bypass them. Use least-privilege database accounts and backups. Dedicated admin JWTs remain in localStorage; MFA and migration to HttpOnly sessions are not included.
- Generic record/status paths and all existing portals have not received exhaustive browser regression coverage. The earlier broad system audit is not equivalent to a completed penetration test; this report describes the admin/finance implementation only.

## APIs and data reused

Existing User, Doctor, DoctorBranch, Hospital, Pharmacy, Medicine, PharmacyInventory, PharmacyOrder, AmbulanceTracking, Appointment, Payment, Refund, Notification and AuditLog models underpin the console. Existing Express authentication, admin routes, SSLCommerz service and payment routes are reused. New models are FeePolicy, LedgerEntry and AdminLoginAttempt. User gains admin username/session fields; Payment gains immutable snapshot/environment and verification fields; AuditLog gains append-only hooks.

New console endpoints below are under `/api/admin` and require dedicated authorized admin sessions:

| Method | Path | Purpose |
|---|---|---|
| GET | /overview | Counts and charts |
| GET | /records/:collection | Safe filtered lists |
| GET | /records/:collection/:id | Details and relationships |
| PATCH | /records/:collection/:id/status | Audited supported status change |
| PATCH | /records/:collection/:id/verification | Audited listing verification |
| GET | /fee-policies | Policy versions |
| POST | /fee-policies/preview | Server calculation preview |
| POST | /fee-policies | Scheduled immutable policy |
| GET | /platform-account | Verified ledger reports |
| GET | /exports/:collection | Authorized CSV exports |

Existing `/auth/login`, `/auth/me`, `/auth/logout` and `/auth/change-password` were hardened. Login accepts the username through the existing email-or-username input contract. Password change is PUT; logout and login are POST. Supported exports: ledger, fee-summary, payments, appointments, orders and refunds.

## Files added or modified for this task

- Backend models: `FeePolicy.js`, `LedgerEntry.js`, `AdminLoginAttempt.js` (new); `User.js`, `Payment.js`, `AuditLog.js` (modified).
- Backend new logic: `utils/finance.js`, `services/financeService.js`, `middleware/adminSecurity.js`, `controllers/adminConsoleController.js`.
- Backend modified logic: `controllers/adminAuthController.js`, `controllers/adminController.js`, `controllers/paymentController.js`, `middleware/auth.js`, `middleware/errorHandler.js`, `routes/admin.js`, `routes/payments.js`, `services/sslcommerzService.js`, `scripts/bootstrapAdmin.js`.
- Backend configuration/tests: `.env.admin.example`, `test/adminFinance.unit.test.js`, `test/adminFinance.integration.test.js`; package manifest/lockfile for the isolated MongoDB test dependency and script.
- Frontend: `src/components/AdminPanel/AdminConsole.jsx`, `admin.css` (new); `AdminLayout.jsx`, `AdminLoginPage.jsx`, `src/services/adminApi.js`, `src/App.jsx` (modified).
- Frontend test/build configuration: `playwright.config.js`, `test/admin/console.spec.js`, `vite.config.js`, package manifest/lockfile. Root `.gitignore` excludes browser artifacts and permits the placeholder admin environment example.
- Documentation: this report and `docs/admin/SETUP.md`. Paths in the backend/frontend groups are relative to those respective directories. Existing unrelated dirty files were preserved.

## Executed verification

| Check | Actual result |
|---|---|
| Backend admin/finance unit and isolated MongoDB integration suite | 30 passed, 0 failed/skipped |
| Existing doctor deduplication regression suite | 55 passed, 0 failed |
| Headless Edge admin UI tests | 4 passed |
| Frontend production build | Passed, 1,695 modules |

Backend coverage includes forged/patient/expired/ordinary sessions, credential checks, forced password rotation and revocation, persistent lockout, safe projections, auditor write denial, policy reauthentication and historical snapshots, integer rounding, invalid dates, gateway mismatch rejection, concurrent callbacks, rollback on ledger failure, historical pending compatibility, sandbox exclusion, refund uncertainty and authorized CSV summaries. Startup/health was checked against the isolated database. Browser tests cover login failure/success, empty data, error retry and mobile account navigation using test fixtures only. Production UI contains no added demo financial data.

See [SETUP.md](SETUP.md) for environment variables, index review, bootstrap and staging/deployment steps. No live financial-provider operation was used as a test.

Repository-wide whitespace inspection also reported existing whitespace issues in unrelated dirty portal files; these were preserved rather than rewritten. Syntax checks passed for the admin console controller, bootstrap script and gateway service.
