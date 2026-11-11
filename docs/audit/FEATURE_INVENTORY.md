# Feature Inventory

Status is based on repository evidence and local checks, not merely visible pages.

| Module / feature | Frontend evidence | API / data evidence | Roles / dependencies | Status | Key concern |
|---|---|---|---|---|---|
| Public landing, legal, health content | `Public/*`, `Legal/*`, routes in `App.jsx` | `/api/public/homepage` | Public; MongoDB for dynamic counts | IMPLEMENTED BUT UNTESTED | Runtime/API journey not exercised |
| Registration/login/profile/password recovery | `Auth/*`, `AuthContext.jsx` | 16 auth patterns; `User`, `OtpVerification` | Public then authenticated; email/WhatsApp/SMTP | IMPLEMENTED BUT UNTESTED | localStorage bearer tokens; no revocation; external delivery blocked |
| Doctor discovery/profile | `DoctorDiscovery`, `DoctorProfile` | 17 doctor patterns; `Doctor`, `DoctorBranch`, `DoctorSchedule` | Public discovery; doctor portal protected | PARTIALLY WORKING | Large 356 kB discovery chunk; DB runtime untested |
| Doctor portal/schedule/patients | `DoctorPortal` | `/doctors/me*` | doctor/specialist | IMPLEMENTED BUT UNTESTED | No automated authorization regression suite |
| Appointments and OTP booking | `AppointmentBookingModal`, dashboards | 10 patterns; `Appointment` | Patient/optional guest OTP; mail | IMPLEMENTED BUT UNTESTED | DB/email not tested; standalone script writes configured DB |
| Prescription issue/view/PDF | doctor/patient portal | 4 patterns; `Prescription` | Patient, assigned doctor, scoped pharmacy, super-admin | PARTIALLY WORKING | High-risk authorization repaired; PDF/runtime not DB-tested |
| Hospital directory/resources | `HospitalSearchPage`, resource dashboard | 7 canonical patterns mounted twice; `Hospital*` | Public read; hospital admin write | PARTIALLY WORKING | Unbounded in-memory filtering; resource invariants weak |
| Diagnostic directory | `DiagnosticCenterView` | Hospital router alias `/api/diagnostics` | Public | PARTIALLY WORKING | Booking is local-only mock, not delivered to center |
| Pharmacy directory/inventory | pharmacy components | 16 canonical patterns mounted twice; `Pharmacy*`, `Medicine` | Public read; owner/pharmacist write | PARTIALLY WORKING | Import confirmation validation gap; `xlsx` advisories |
| Pharmacy ordering | `MedicineCart`, owner dashboard | 7 patterns; `PharmacyOrder`, inventory | Patient; owning pharmacy staff | PARTIALLY WORKING | Ownership/price/stock/fake-success fixed; no DB concurrency test |
| Payments/refunds/transactions | patient/admin components | 11 patterns; `Payment`, `Refund`, `Invoice` | Patient and admin; SSLCommerz | BLOCKED BY MISSING CREDENTIALS OR EXTERNAL ACCESS | Callback state/idempotency unresolved |
| Notifications | dashboards | 3 patterns; `Notification` | Authenticated owner | IMPLEMENTED BUT UNTESTED | No delivery/runtime test |
| Ambulance live map/tracking | `AmbulancePage`, map | 4 patterns; `AmbulanceTracking` | Public live; patient/operator/admin tracking | PARTIALLY WORKING | Operator role repaired; tenant/trip authorization and public precision need policy |
| AI chat/image/clinical copilot | AI components | 4 patterns; external provider plus DB | public/optional auth; doctor clinical tools | PARTIALLY WORKING | Clinical IDOR fixed; AI safety/accuracy and provider failure not fully tested |
| Admin portal | `AdminPanel/*`, `Admin/*` | 33 patterns; all major models/AuditLog | admin/super-admin/compliance | IMPLEMENTED BUT UNTESTED | Several UI routes are explicit placeholders |
| Maps/nearby discovery | `Map/*` | `/public/map-locations`, `/ambulance/live` | Public; browser geolocation | PARTIALLY WORKING | Base URL and Permissions Policy repaired; browser not exercised |
| Family timeline | `FamilyHealthTimeline` | none; `mockUserStore` | Patient browser | PLACEHOLDER OR MOCK IMPLEMENTATION | Empty-state crash fixed; still local-only |
| Privacy consent center | `PrivacyConsentCenter` | none; localStorage | Patient browser | PLACEHOLDER OR MOCK IMPLEMENTATION | Not authoritative access control/audit evidence |
| Contact submission | `ContactPage` | none | Public | PLACEHOLDER OR MOCK IMPLEMENTATION | Simulated delay/ticket only |
| IoT/research/forecasting/simulation | respective components/services | no authoritative matching workflows found | Browser/mock data | PLACEHOLDER OR MOCK IMPLEMENTATION | Must not be represented as verified clinical/operational data |
| Patient payment history | placeholder in `App.jsx` | payment API exists | Patient | NOT IMPLEMENTED | Page explicitly marked coming soon |
| Hospital bed/admission/fleet management | placeholders in `App.jsx` | partial resource/ambulance APIs | Hospital roles | NOT IMPLEMENTED | UI routes are placeholders |
| Admin user/pharmacy/AI/audit/settings pages | placeholders in `App.jsx` | admin endpoints partly exist | Admin | PARTIALLY WORKING | Placeholder pages despite API coverage |

External requirements include `MONGO_URI`, `JWT_SECRET`, payment gateway credentials and callback URLs, frontend origin, SMTP/email, WhatsApp/SMS/OTP settings, and optional AI provider credentials. Values were not reproduced.
