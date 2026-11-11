# API Endpoint Audit

## Inventory method and totals

Static inventory traced Express router declarations and `server.js` mounts.

- 139 canonical router method/path patterns (array aliases expanded).
- 162 mounted business method+paths after `/hospitals` is also mounted as `/diagnostics` (7) and `/pharmacies` as `/pharmacy` (16).
- 165 concrete URLs including `GET /health`, `GET /api/health`, and `GET /api`.
- All 139 canonical patterns were statically reviewed at router/controller level. No endpoint was dynamically integration-tested in this audit because the available tests use the configured MongoDB URI and some perform writes/deletes.

| Mount | Canonical patterns | Auth model | Main data / services | Review result |
|---|---:|---|---|---|
| `/api/admin` | 33 | public admin login; then admin protect; super-admin on mutations | users/doctors/hospitals/pharmacies/medicines/appointments/payments/audit/OTP | Static review only; broad sensitive surface needs endpoint tests |
| `/api/auth` | 16 | rate-limited public flows; bearer JWT for profile/password/logout | User, OTP, email/WhatsApp | Static review; token revocation absent |
| `/api/doctors` | 17 | public discovery; protected `/me*` | Doctor/branch/schedule/appointment | Static review; doctor profile mapping is security-critical |
| `/api/pharmacies` and `/api/pharmacy` | 16 each | public directory/inventory; staff mutation | Pharmacy, Inventory, Medicine, Prescription, XLSX | Prescription availability now protected; import/search findings remain |
| `/api/payments` | 11 | public callbacks/sandbox; protected customer/admin calls | Payment, Appointment, SSLCommerz, PDF/email | High unresolved callback/idempotency concern |
| `/api/appointments` | 10 | public OTP start/confirm/PDF optional; protected CRUD/status | Appointment, OTP, email/PDF | Static review only |
| `/api/hospitals` and `/api/diagnostics` | 7 each | public read; hospital/super-admin mutation | Hospital, HospitalResource | Resource validation/performance findings remain |
| `/api/pharmacy-orders` | 7 | router-wide JWT; role + ownership for staff | Order, Pharmacy, Inventory, Medicine | Ownership, authoritative pricing and conditional stock fixed |
| `/api/medicines` | 5 | public reads; pharmacy/admin create | Medicine | Array route aliases included in count |
| `/api/ai` | 4 | chat optional; image public; clinical doctor/admin | AI provider, Appointment, patient/clinical models | Critical appointment IDOR fixed |
| `/api/ambulance` | 4 | live optional/public; other routes protected | AmbulanceTracking | Role mismatch/driver ownership fixed; trip/tenant policy remains |
| `/api/prescriptions` | 4 | router-wide JWT plus controller ownership | Prescription, Appointment, Doctor, Order | Issuance and read/download scope hardened |
| `/api/notifications` | 3 | router-wide JWT | Notification | Static review only |
| `/api/public` | 2 | public | aggregated facilities/location data | Static review only |

## Route families

- Auth: OTP send/verify; patient checkout OTP; register/login/logout/me/profile; forgot/verify/reset/change password.
- Doctors: metadata/stats/specialties/workplaces/chambers; self profile/patients/schedule/slot/stats; list; branch schedule/slots; slug detail.
- Appointments: request/confirm OTP; PDF; list/my/create/detail/status/resend/cancel.
- Hospitals: list/departments/detail/resources/availability and two resource mutation routes.
- Pharmacies: directory; prescription availability; self/analytics/export/import preview/confirm; bulk stock; detail/inventory/create/update/inventory item create/delete.
- Orders: create, patient list, pharmacy list, detail, status, prescription verification, cancel.
- Payments: four SSLCommerz callbacks, sandbox checkout, webhook, initiate/create/detail/list/transition.
- Admin: session, dashboard, users, doctors, hospitals, pharmacies, medicines, appointments, payments, audit, notifications and OTP logs.

## Cross-cutting findings

- Validation and pagination caps are inconsistent; malformed ObjectIds commonly fall through to the global error handler rather than a stable 400 schema.
- Search input is interpolated into regexes in hospital/pharmacy/payment paths. Escape input, cap length, and prefer indexed fields/text search.
- Several list queries paginate after loading/filtering large datasets in memory.
- Unsupported methods rely on Express 404 behavior; content-type enforcement is not systematic.
- Test coverage is not mapped to each endpoint and no backend test script/CI gate exists.
