# Bug Fix Report

| ID | Root cause | Files changed | Fix | Verification |
|---|---|---|---|---|
| NIR-BUG-001 | Cart caught every API failure, invented a successful order, saved it, and cleared the cart. | `frontend/src/components/Pharmacy/MedicineCart.jsx` | Removed fallback; failure reaches visible error state and preserves cart. | Frontend production build passed. |
| NIR-BUG-002 | Owner dashboard mutated order/Rx UI after rejected API calls. | `frontend/src/components/Pharmacy/PharmacyOwnerDashboard.jsx` | Return on failure and render an accessible error alert. | Frontend production build passed. |
| NIR-BUG-003 | Family timeline dereferenced `activeMember.id` when default family list was empty. | `frontend/src/components/Patient/FamilyHealthTimeline.jsx` | Null-safe filtering and explicit empty state. | Frontend production build passed. |
| NIR-BUG-004 | Map used same-origin `/api` despite separate backend configuration; Vercel rewrites could return HTML. | `frontend/src/components/Map/HealthcareMapPage.jsx` | Use shared `BASE_URL`. | Frontend production build passed. |
| NIR-BUG-005 | Vercel Permissions Policy disabled a feature exposed by the UI. | `frontend/vercel.json` | Allow same-origin geolocation. | JSON consumed successfully by build/repository check; deployment not tested. |
| NIR-BUG-006 | Ambulance routes authorized roles not present in `User` enum. | `backend/routes/ambulance.js`, controller | Use `ambulance_op`; add record ownership. | Backend syntax check passed. |
| NIR-BUG-007 | Pharmacy order price, stock and authorization decisions trusted callers or broad roles. | `backend/controllers/pharmacyOrderController.js` | Server price, quantity validation, conditional reservations/rollback, ownership and payment-status safeguards. | Syntax and frontend build passed; DB integration blocked. |
| NIR-BUG-008 | Clinical AI summary did not bind appointment to requesting doctor. | `backend/services/aiService.js`, `backend/routes/ai.js` | Resolve Doctor profile, compare assigned doctor, return correct 403/404. | Backend syntax check passed. |
| NIR-BUG-009 | Prescription issuance/read rules permitted unrelated actors. | `backend/controllers/prescriptionController.js` | Assigned appointment enforcement and scoped reads/downloads. | Backend syntax check passed; PDF/DB integration blocked. |
| NIR-BUG-010 | Prescription availability was public and built regexes from medicine text. | pharmacy route/controller | Require owning patient/super-admin and escape regex metacharacters. | Backend syntax check passed. |

## Remaining reproducible bugs / limitations

- Contact submission, diagnostic booking, privacy consent, family records and several AI/IoT/research experiences are browser-local simulations.
- Export token handling reads the wrong key and attempts query-string authentication.
- AuthContext can retain stale cached identity after profile validation fails.
- Payment callback transitions/idempotency remain unsafe.
- Hospital resource counts allow inconsistent values; hospital search paginates after broad in-memory work.
- Pharmacy import confirmation can accept caller-provided rows without binding them to a validated preview.
