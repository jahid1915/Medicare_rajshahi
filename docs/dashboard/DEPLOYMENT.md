# Dashboard deployment and operations

Updated 2026-10-28. Implementation and tests used local synthetic databases only. No production migrations, customer imports, financial operations, provisioning or deployment were performed.

## Runtime configuration

Continue using the existing MongoDB Atlas, Express deployment, frontend origin, JWT, CORS, SMTP/OTP and payment-provider settings. MongoDB must support transactions (replica set/Atlas). Maintain the existing frontend `VITE_API_BASE_URL` contract, including `/api`; same-origin deployments can use `/api`.

Additional backend settings are documented in [the placeholder example](../../backend/.env.portal.example):

| Setting | Purpose |
|---|---|
| `HEALTH_RECORD_ENCRYPTION_KEY` | Exactly 64 random hexadecimal characters (32 bytes), held in the backend secret store. Required for private file uploads/downloads. |
| `CATALOG_SOURCE_KEY` | Stable source key registered by a super admin. The configured feed is bound to this source. |
| `CATALOG_FEED_URL` | Licensed operator-configured HTTPS endpoint following [the normalized feed contract](CATALOG.md). No arbitrary dashboard URL is fetched. |
| `CATALOG_FEED_TOKEN` | Optional feed credential sent only by the backend. |
| `CATALOG_SYNC_ENABLED` | Leave `false` until scheduled synchronization is authorized. Only the explicit sync script uses this flag. |
| `CATALOG_IMAGE_ORIGINS` | Comma-separated exact HTTPS origins permitted by the image license, for the backend static deployment's content security policy. |

Generate the encryption key with a cryptographically secure secret generator. Do not commit it, put it in a `VITE_` variable or regenerate it on restart. Back it up separately from MongoDB. Losing the key makes stored files unreadable. Rotation requires an explicit decrypt/re-encrypt migration; this change does not implement transparent key rotation.

New uploads use encrypted MongoDB GridFS (`privateHealth.files`/`privateHealth.chunks`), not a public filesystem or bucket. PDF/PNG/JPEG uploads are limited to 8 MB and checked against their signatures. Downloads are attachments with authorization, no-store and nosniff headers. This is not an antivirus scanner. Existing external document links have not been copied or migrated into this store.

## Safe database rollout

1. Review the diff and take a database backup. Earlier unrelated changes remain in the checkout.
2. Inspect indexes in staging. `node scripts/inspectPortalIndexes.js` is a read-only preflight with `autoIndex` and `autoCreate` disabled. It reports declared/existing indexes and duplicate vehicle-identifier group counts; it does not resolve conflicts. This command was syntax-checked, not run against a real database.
3. Review unique indexes before deployment: medicine `(source_key, source_id)` applies only to strings; order `(patient_id, request_key)` applies only to new keyed orders; ambulanceId must be unique; import IDs, row positions and health-pass identifiers also have uniqueness constraints. Existing nonunique ambulanceId indexes and duplicate vehicle records require an operator-reviewed conversion. Never drop indexes or merge records blindly.
4. Create the new collections/indexes through the existing controlled migration process. Retain all old records. TTL expiry is used for stock-import previews; health-pass expiry is checked on every access rather than relying on TTL timing.
5. Confirm `Doctor.user_id` links, pharmacy ownership aliases/staff pharmacy assignments, verified login accounts and driver ownership. Names never confer clinical access. Unverified accounts use the existing OTP service through a stable verification screen.
6. Configure the private-file key and test upload/download in staging. Verify the key survives a backend restart. Ensure the database account can use the private GridFS collections and transaction collections.
7. Build and deploy through the existing infrastructure, with SPA fallback for `/dashboard/*`, `/doctor-portal/*`, `/pharmacy-portal/*`, `/ambulance-portal/*`, `/admin/catalog` and `/health-pass`. No Sites hosting registration or Git push is needed.
8. Confirm actual backend origin/CORS settings and licensed image origins in every applicable CSP (frontend meta, hosting headers and Express static hosting). Known OpenStreetMap tile/font origins and loopback development origins are supported. Review the existing reverse-proxy trust setting for your hosting topology.
9. Verify real OTP/email delivery and the existing appointment gateway flow in sandbox. No real funds were used here. Ambulance billing, provider payouts and refund settlement remain unavailable pending verified business/provider workflows.

## QR consent operations

The QR is generated locally and contains `/health-pass#<opaque random token>`. The fragment is not sent in HTTP navigation/referrers; the application submits the token in POST bodies. Only a hash is persisted, and the raw token is returned once. Do not enable request-body logging for health-pass endpoints.

An anonymous scan returns a consent landing page and pass label/expiry. The patient should avoid putting personal information in its label. Clinical reads require an authenticated linked doctor approved by the patient (or the patient themselves). The grant includes only selected records, prescriptions and profile fields, lasts 1 hour to 30 days, and is checked for expiry, revocation, account activity and record removal on every request. Access, approval and denial events are logged. Revoking a pass blocks subsequent reads/downloads immediately; it cannot recall information already downloaded by an authorized recipient.

Emergency requests identify the signed-in doctor and purpose and still require patient approval. There is no unaudited emergency bypass or automatic disclosure to anonymous scanners. For unconscious-patient scenarios, a separately governed emergency authorization process would be needed.

## Repeatable verification

From `backend`: `npm test`, `npm run test:portal`, and `node test/testDoctorDeduplication.js`.

From `frontend`: `npm run build`, `npx playwright test` (admin and fixture UI tests), and `npm run test:portal:e2e` (real local frontend/API/database journeys).

Tests create disposable localhost replica sets and synthetic identities. The E2E API binds only to loopback port 4181; Vite uses 4174. The ordinary UI suite uses 4173. Microsoft Edge must be installed for the configured headless channel. The first run may need to download MongoDB 7.0.14; `MONGOMS_DOWNLOAD_DIR` controls its cache. No production URI or patient data is used. Browser fixtures are clearly separated from the real API journeys. Test helper endpoints are never mounted by the production server.

The application retains localStorage authentication tokens. This task does not add MFA or migrate all sessions to HttpOnly cookies. Perform deployment-specific security, retention and operational reviews before exposing new clinical workflows to patients.

SheetJS is pinned to its [official 0.20.3 distribution](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/) rather than the outdated npm-registry build. Installation requires access to that vendor CDN; the lockfile records the package integrity. Compatible Vite and backend transport/parser patches were also applied. Preserve the updated lockfiles when deploying.
