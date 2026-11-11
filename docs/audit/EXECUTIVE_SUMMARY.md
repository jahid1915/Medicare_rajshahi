# Niramoy Full-System Audit — Executive Summary

Audit date: 2026-10-26 (Asia/Dhaka)

## Overall assessment

Niramoy is a substantial React/Vite and Node/Express/Mongoose healthcare platform with 94 frontend route declarations, 139 canonical API route patterns, 23 Mongoose models, and modules for identity, doctors, appointments, hospitals, pharmacies, prescriptions, payments, ambulance tracking, AI, notifications, and administration.

The frontend production build succeeds and all backend JavaScript parses. The application is not yet production-ready: static review found patient-data authorization flaws, pharmacy order integrity bugs, payment callback risks, local-only healthcare workflows, missing automated regression coverage, and deployment ambiguity. Repository-level fixes in this audit address the most direct clinical-summary IDOR, prescription issuance/privacy, pharmacy order ownership/stock/price controls, ambulance operator RBAC, fake frontend order success, map deployment URLs, geolocation policy, and a family-timeline crash.

## Major risks

- **Critical, fixed by static review:** any doctor-role account could request the AI clinical summary of an arbitrary appointment and receive patient health data. Access is now tied to the assigned Doctor profile; super-admin retains an explicit bypass.
- **High, fixed by static review:** pharmacy staff could mutate orders belonging to another pharmacy; any authenticated user could cancel another patient's order; client-supplied prices and non-conditional stock decrements allowed underpayment/negative inventory.
- **High, fixed by static review:** prescription creation accepted unsafe role/body combinations and could complete an appointment not assigned to the doctor. Pharmacy/hospital roles could retrieve arbitrary prescriptions by ID.
- **High, unresolved:** invalid/untrusted SSLCommerz callback data can transition payment/appointment state, and callback processing is not atomically idempotent.
- **High, unresolved dependency:** `xlsx` 0.18.5 has known prototype-pollution/ReDoS advisories and npm reports no registry fix for the installed package line.
- **High deployment blocker:** root Vercel installs only frontend dependencies while `api/index.js` imports the backend. Confirm whether Vercel is frontend-only and Render owns the API, or repair root serverless installation.

## Strengths

- Central JWT middleware reloads active users rather than trusting token roles alone.
- Helmet, rate limiting, body-size limits, CORS logic, error handling, schema indexes, and lazy frontend routes are present.
- Production frontend build succeeds with 1,690 transformed modules.
- Frontend production dependency audit reported zero advisories.
- Existing standalone integration scripts cover several appointments, doctors, OTP, AI, and endpoint flows, although they are not registered in a safe test runner.

## Remaining blockers

- No isolated test database was supplied; existing tests reference `MONGO_URI`, and some delete test records. They were not run against potentially production data.
- External payment, SMTP, WhatsApp/SMS, AI, MongoDB Atlas, Render, and Vercel behavior was not exercised.
- No browser E2E framework, lint command, CI workflow, Render manifest, or backend `test` script exists.
- The worktree already had extensive uncommitted changes before this audit; fixes were layered on top and no user changes were reverted.

## Verdict

**PARTIALLY WORKING; NOT PRODUCTION-READY.** Core code builds and many modules are implemented, but the unresolved payment, dependency, privacy, test-isolation, and deployment issues require attention before a production release.
