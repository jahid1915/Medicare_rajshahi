# Administrator setup

Implementation verified locally on 2026-10-27. No production database changes, administrator provisioning, deployment or real-money operations were performed.

## Configuration

Use the existing backend deployment and MongoDB replica set (Atlas supports transactions). Standalone MongoDB is insufficient for atomic payment receipts and audited administration.

Backend variables:

- `MONGO_URI`: intended database connection, held only in backend secrets.
- `JWT_SECRET`: strong unique signing secret; preserve existing session compatibility when planning rotation.
- `NODE_ENV`: `production` for deployment.
- `ADMIN_BOOTSTRAP_USERNAME`: `ADMIN` for the requested account.
- `ADMIN_BOOTSTRAP_EMAIL`: administrator's actual email address.
- `ADMIN_BOOTSTRAP_PASSWORD`: unique secret of at least 16 characters containing uppercase, lowercase and digits; maximum 72 UTF-8 bytes.
- `ADMIN_ALLOW_TEMPORARY_PASSWORD`: leave `false`. The explicitly local development exception requires both `NODE_ENV=development` and this flag `true`; minimum eight characters. There is no built-in password.
- `ADMIN_TOKEN_EXPIRES_IN`: defaults to `4h`.
- `ADMIN_BOOTSTRAP_NAME`: optional display name.

See `backend/.env.admin.example` for placeholders. Retain the existing backend origin/CORS and SSLCommerz configuration; this feature does not supply gateway credentials. Frontend `VITE_API_BASE_URL` must point to the deployed backend API using the application's existing API configuration. Never put administrator or gateway secrets in a `VITE_` variable.

## Provisioning and deployment

1. Back up the intended database and review the working-tree diff. Existing unrelated edits predate this task.
2. In staging, install from the backend and frontend lockfiles. Validate connectivity and transaction support.
3. Review/build the schema-declared indexes for User (`admin_username`, sparse unique), FeePolicy (category/effectiveAt unique), LedgerEntry (eventKey unique and reporting indexes), and AdminLoginAttempt (expiresAt TTL). Check existing records for conflicts first. Do not blindly run `syncIndexes`, which may drop existing indexes. The bootstrap deliberately disables automatic index creation.
4. Set backend bootstrap secrets. From `backend`, run `node scripts/bootstrapAdmin.js` against the explicitly selected database. This is a manual database mutation; it was not run during implementation. Existing matching email/username causes a no-op, never automatic privilege elevation.
5. Visit the frontend origin at `/admin/login`, log in with the configured username and password, and complete mandatory password change. Console data remains blocked until then. Remove bootstrap credentials from the environment afterwards.
6. Build frontend with `npm run build`; deploy through the existing hosting process with SPA fallback for `/admin/*`. Deploy backend with corresponding models/routes. No new standalone service is needed.
7. Verify authorization, password rotation, audit writes, pagination and read-only reports in staging. Use SSLCommerz sandbox to verify a complete appointment checkout, callback retries and receipt reconciliation before enabling production checkout.

Changing the administrator password or logging out revokes all outstanding dedicated admin sessions for that account. Five failed attempts cause a persistent 15-minute account lockout; HTTP rate limiting also applies. This implementation retains the application's localStorage token architecture, so XSS prevention remains important.

## Repeatable local checks

From `backend`: `npm run test:admin` and `node test/testDoctorDeduplication.js`.
From `frontend`: `npm run build` and `npm run test:admin`.

Backend tests create and destroy their own localhost MongoDB replica set with random credentials and mocked payment-provider responses. They override the database URI before loading the application. The first run downloads MongoDB 7.0.14; network access may be needed. `MONGOMS_DOWNLOAD_DIR` can select an ignored binary cache. UI tests use installed Microsoft Edge in headless mode with explicit API fixtures. They do not verify a deployed full-stack checkout. Never point tests at production or use real customer funds.
