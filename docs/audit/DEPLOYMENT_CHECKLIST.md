# Deployment Checklist

## Before build

- [ ] Decide topology: frontend on Vercel and backend on Render, or combined Vercel serverless. Root `vercel.json` currently installs only frontend packages while `api/index.js` imports backend dependencies.
- [ ] Use a clean checkout and `npm ci` in each deployed package; do not rely on hoisted local modules.
- [ ] Run backend production `npm audit`; resolve compatible advisories and document the accepted/replaced `xlsx` risk.
- [ ] Run frontend build and the new isolated integration suite once created.
- [ ] Confirm no `.env`, Atlas URI, JWT/payment/SMTP/AI secret, patient export, or build log is committed.

## Environment variables (verify names, never paste values into tickets)

- [ ] Core: `NODE_ENV=production`, `PORT`, `MONGO_URI`, strong `JWT_SECRET`, `JWT_EXPIRES_IN`.
- [ ] Origins: exact `FRONTEND_URL` and frontend `VITE_API_BASE_URL`; remove wildcard preview trust for production.
- [ ] Payment: gateway mode, store ID/password, API URL, success/fail/cancel/IPN URLs, fee configuration.
- [ ] Email/OTP/WhatsApp/SMS: provider host/account/from fields and callback configuration used by services.
- [ ] AI: selected provider keys/models only if AI routes are enabled.
- [ ] Staleness/operations: configured thresholds and logging/error-monitoring destination.

## Database safety

- [ ] Snapshot/backup Atlas and verify restore procedure before schema/index changes.
- [ ] Do not run seed, import, audit-write, migration, or standalone test scripts against production.
- [ ] Preview indexes and uniqueness conflicts; roll out during a maintenance window with rollback notes.
- [ ] Verify existing PharmacyInventory uniqueness and nonnegative stock before enabling hardened ordering.
- [ ] Use a separate database/user for CI and staging with least privilege.

## External configuration

- [ ] Configure SSLCommerz sandbox first; validate signed callbacks, amount/currency/order, duplicate delivery and timeout paths before live credentials.
- [ ] Confirm Render health check points to `/health` or `/api/health`; test cold start and Mongo reconnect.
- [ ] Confirm Vercel SPA rewrites do not capture API traffic; map uses `VITE_API_BASE_URL`.
- [ ] Confirm geolocation permission prompt works only on HTTPS and privacy text covers location use.
- [ ] Test SMTP/WhatsApp/SMS failure behavior with non-production recipients.

## Rollout / rollback

- [ ] Deploy backend-compatible changes before the frontend that depends on them.
- [ ] Smoke test login, doctor-assigned clinical summary, appointment, prescription, pharmacy order failure/success/cancel, and admin authorization with synthetic accounts.
- [ ] Monitor 401/403/409/5xx rates, callback duplicates, stock below zero, and failed notifications.
- [ ] Keep previous frontend/backend artifacts available for rollback; code rollback must not reverse legitimate payment/order data.
- [ ] Obtain explicit approval before production deployment, secret rotation, live payment, notification delivery, migration, or data repair.
