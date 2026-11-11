# Improvement Roadmap

| Priority | Improvement / problem | Proposed solution | Benefit | Complexity / effort | Services / cost | Security/privacy |
|---|---|---|---|---|---|---|
| P0 | Payment callbacks can mutate state before trustworthy verification and race on duplicates. | Verify provider authenticity first; compare amount/currency/order; use a unique event/idempotency key and atomic conditional transition; queue side effects after commit. | Prevent payment loss, cancellation DoS and duplicate documents/messages. | Hard, 4–7 days | Existing SSLCommerz; usage-dependent | Critical financial integrity |
| P0 | No safe automated security regression suite. | Add `node:test`/Supertest with isolated Mongo memory/test DB and mocked email/payment/AI; cover IDOR, ownership, invalid IDs and callback repeats. | Prevent recurrence of repaired flaws. | Medium, 3–6 days | Free/open-source | Never point tests at production |
| P0 | Backend dependency advisories. | Upgrade compatible Express/body-parser/proxy/axios chain, Multer >=2.5, Nodemailer >=10.1.4; replace/contain `xlsx` after compatibility review. | Reduce known exploit surface. | Medium, 1–3 days | Free/open-source | Validate upload/import limits |
| P1 | Local-only healthcare actions appear authoritative. | Clearly label demo modules now; design authenticated backend resources/audit events for diagnostic booking and consent before enabling operational wording. | Honest UX and durable workflows. | Medium–Hard, 1–3 weeks | Existing DB; notifications usage-dependent | Consent/audit records need immutable ownership controls |
| P1 | Token exposure/stale client identity. | Honor auth-required flag immediately; clear identity on 401; plan HttpOnly Secure SameSite cookie sessions/refresh rotation. | Safer and clearer sessions. | Medium, 3–7 days | Free | CSRF design required for cookies |
| P1 | Hospital/search queries can be unbounded. | Escape/cap search, paginate in Mongo, project only required fields, add evidence-based indexes via reviewed migration. | Stable latency and DoS resistance. | Medium, 2–4 days | Existing Atlas | Index rollout/rollback plan required |
| P1 | Exact public ambulance positions lack a documented access policy. | Return approximate public positions; expose exact coordinates only to trip-scoped patient/dispatcher/operator authorization with expiry. | Emergency usefulness with reduced stalking risk. | Hard, 1–2 weeks | Existing DB/map | Treat location as sensitive |
| P1 | Import confirmation trusts submitted rows. | Store a short-lived signed preview/import token or rerun validation server-side; cap rows and reject formulas/unsupported types. | Reliable inventory imports. | Medium, 2–4 days | Free | Uploaded workbooks are untrusted |
| P2 | Missing error/loading/accessibility consistency. | Shared async-state components, labeled controls, keyboard map cards, focus management and axe checks. | Better mobile and assistive use. | Medium, 1–2 weeks | Free/open-source | Avoid exposing sensitive errors |
| P2 | Large doctor discovery bundle. | Profile bundle, virtualize large lists, move static datasets/server filtering where measured. | Faster first interaction. | Medium, 2–4 days | Free | Preserve search privacy |
| P2 | No CI/deployment gate. | Add clean install, audit policy, syntax/lint/test/build jobs and preview smoke tests. | Repeatable releases. | Medium, 2–3 days | GitHub/host free tiers | Keep secrets in protected environments |
| P3 | AI/IoT/forecasting claims exceed verified data provenance. | Add source/freshness badges, deterministic fallback and admin-controlled feature flags; validate outputs with clinical governance. | Trustworthy product positioning. | Hard, ongoing | AI usage-dependent | No autonomous medical decisions |

## Recommended next sequence

1. Payment callback/idempotency fix and isolated tests.
2. Dependency remediation, especially upload/import tooling.
3. Auth/session and ambulance location policy.
4. Convert or clearly label mocked clinical/consent/booking workflows.
5. Performance/accessibility work only after correctness gates exist.
