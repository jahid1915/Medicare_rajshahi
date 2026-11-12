# NIRAMOY HEALTHCARE PLATFORM — DATA FRESHNESS & CACHE AUDIT REPORT

**Status:** Verified via Timestamp Analysis & Client Cache Inspection  

---

## 1. Data Freshness by Collection

| Collection | Oldest Record | Most Recent Update | Sync / Freshness Mechanism | Stale Data Risk |
| :--- | :--- | :--- | :--- | :--- |
| `doctors` | October 2026 | November 2026 | Direct MongoDB Atlas updates via Doctor Portal (`PUT /api/doctors/me`) | **Low (Active Verified Directory)** |
| `doctorschedules` | October 2026 | November 2026 | Real-time doctor schedule editor | **Low (Live Active Slots)** |
| `hospitals` | October 2026 | November 2026 | Hospital Resource Dashboard updates | **Low (Live Telemetry)** |
| `medicines` | October 2026 | November 2026 | Direct database indexing; 737 verified products | **Low (Current Licensed Catalog)** |
| `appointments` | October 2026 | November 2026 | Real-time booking submissions | **Real-Time Dynamic Data** |
| `prescriptions` | October 2026 | November 2026 | Generated in real-time by clinicians | **Real-Time Dynamic Data** |
| `payments` | October 2026 | November 2026 | SSLCOMMERZ IPN webhook real-time status transitions | **Real-Time Dynamic Data** |
| `pharmacyinventories`| September 2026 | September 2026 | None since initial bootstrap | **HIGH (Requires Re-indexing to Active Medicines)** |

---

## 2. Client-Side In-Memory Cache Policy (`frontend/src/services/api.js`)

The frontend implements an in-memory client cache (`cacheStore = new Map()`) to eliminate redundant requests:
- **Default Cache TTL:** `180,000 ms` (3 minutes).
- **Metadata Cache TTL:** `300,000 ms` (5 minutes for `/doctors/meta` and `/categories`).
- **Eligible Routes:**
  - `GET /api/public/homepage`
  - `GET /api/doctors/meta`
  - `GET /api/hospitals`
  - `GET /api/pharmacies`
  - `GET /api/diagnostics/categories`
- **Invalidation:** Cache is stored only in tab memory (not persisted across page reloads) and is automatically bypassed for any state-mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`).

