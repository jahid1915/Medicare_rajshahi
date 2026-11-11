# Security Findings

Labels: **VERIFIED FACT** means direct code evidence; **TESTED RESULT** means an executed check; **STATIC-ANALYSIS FINDING** was not exploited against a live service.

| ID | Severity | Classification | Finding / evidence | Impact | Status |
|---|---|---|---|---|---|
| NIR-SEC-001 | CRITICAL | STATIC-ANALYSIS FINDING | `/api/ai/clinical-summary/:appointmentId` accepted any doctor role and loaded arbitrary appointment/patient fields (`routes/ai.js`, `services/aiService.js`). | Cross-doctor disclosure of patient demographics and clinical history. | FIXED: assigned Doctor ID required; super-admin explicit. Syntax/build verified. |
| NIR-SEC-002 | HIGH | STATIC-ANALYSIS FINDING | Pharmacy status and Rx verification used role-only checks; cancellation had no patient/pharmacy ownership (`pharmacyOrderController.js`). | Cross-pharmacy mutation and cross-user cancellation/restock. | FIXED: pharmacy ownership and patient/staff cancellation scope enforced. |
| NIR-SEC-003 | HIGH | STATIC-ANALYSIS FINDING | Order creation trusted client unit prices and decremented stock without a sufficient-stock predicate. | Underpayment, overselling, negative/partial stock. | FIXED: server inventory price, bounded quantities, duplicate rejection, conditional reservation and rollback. DB concurrency untested. |
| NIR-SEC-004 | HIGH | STATIC-ANALYSIS FINDING | Prescription create spread request body, linked arbitrary patient/appointment, and completed it without assigned-doctor verification. | Fraudulent prescriptions, record corruption, unauthorized clinical action. | FIXED: role restrictions, security-field stripping, Doctor profile and appointment assignment checks. |
| NIR-SEC-005 | HIGH | STATIC-ANALYSIS FINDING | Pharmacy/hospital roles could retrieve/download any prescription by ID; availability lookup was public. | Prescription/medicine privacy breach. | FIXED: patient/issuing doctor/scoped order pharmacy/super-admin reads; availability requires owning patient. |
| NIR-SEC-006 | HIGH | STATIC-ANALYSIS FINDING | Invalid SSLCommerz callback data may fail a payment/cancel an appointment before authentic callback verification; successful callbacks use check-then-save and side effects. | Callback DoS, duplicate processing/email/PDF/audit, state races. | OPEN. Require authenticity-first handling and atomic idempotency key/state transition. |
| NIR-SEC-007 | HIGH | TESTED RESULT | Backend npm audit: 1 critical, 4 high, 3 moderate across `proxy-addr`, `body-parser`, `follow-redirects`, `multer`, `nodemailer`, `express`/`qs`, and `xlsx`. | DoS, IP spoofing, header leakage, address parsing, prototype pollution/ReDoS depending on usage. | OPEN/PARTIAL. Compatible audit-fix approval was not completed; `xlsx` reports no fix. |
| NIR-SEC-008 | MEDIUM | STATIC-ANALYSIS FINDING | Ambulance routes named nonexistent roles; records could be overwritten/stopped by unrelated operators. | Broken legitimate access and tracking tampering. | FIXED: aligned `ambulance_op`, removed dead `admin`, enforced existing driver ownership except super-admin. |
| NIR-SEC-009 | MEDIUM | STATIC-ANALYSIS FINDING | Public `/ambulance/live` returns exact active coordinates/vehicle details. | Location privacy and stalking risk. | OPEN: product/legal policy required; consider coarse public location and trip-scoped exact access. |
| NIR-SEC-010 | MEDIUM | STATIC-ANALYSIS FINDING | Raw or insufficiently bounded regex searches occur in several controllers. | ReDoS/high CPU and unbounded DB work. | OPEN; one prescription medicine regex path escaped. |
| NIR-SEC-011 | MEDIUM | VERIFIED FACT | Production CORS accepts arbitrary `*.vercel.app` origins with credentials. | Unnecessary cross-origin trust; higher risk if cookie auth is introduced. | OPEN: configure exact production/preview allowlist. |
| NIR-SEC-012 | MEDIUM | VERIFIED FACT | Bearer JWTs are persisted in localStorage and sent on public API calls whenever present. | XSS can steal sessions; unnecessary token exposure. | OPEN architectural migration to HttpOnly SameSite cookies; immediately honor `requireAuth`. |
| NIR-SEC-013 | LOW | VERIFIED FACT | Logout acknowledges without revoking issued JWT; OTP digest uses unsalted SHA-256 over a six-digit value. | Token remains valid until expiry; offline OTP brute force after DB compromise. | OPEN: short TTL/revocation strategy and keyed OTP hash. |

## Dependency audit detail

The backend production audit reported 8 advisory groups: `proxy-addr` critical; `body-parser`, `follow-redirects`, `multer`, and `xlsx` high; `express`, `qs`, and `nodemailer` moderate. The frontend production audit reported zero. Applicability varies, but upload, Excel import, proxy/rate-limit behavior and email are used, so these cannot be dismissed as unreachable.

## Limitations

No live exploitation, external infrastructure scan, authenticated browser test, Atlas data inspection, webhook delivery, or secret rotation occurred. A static audit cannot establish complete security.
