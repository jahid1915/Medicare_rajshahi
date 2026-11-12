# NIRAMOY HEALTHCARE PLATFORM — SAFE DATA RECONCILIATION & MIGRATION PLAN

**Document Type:** Architecture Proposal & Migration Specification  
**Status:** DRAFT PROPOSAL (STRICT READ-ONLY MODE MAINTAINED — ZERO DATA MODIFIED)  

---

## 1. Migration Overview & Scope

Based on the forensic database audit, two specific reconciliation actions are proposed to achieve 100% relational integrity and eliminate redundant collections:

| Proposed Migration Item | Current Source | Target Destination | Record Count | Risk Level | Proposed Execution Method |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Migration Item 1: Pharmacy Inventory Re-linking** | `pharmacyinventories` (Orphaned test IDs) | `pharmacyinventories` | 139 records | Low (Isolated collection) | Scripted batch lookup matching active `medicines` by brand name & active `pharmacies` by license |
| **Migration Item 2: Diagnostic Directory Consolidation** | `diagnostics` (Static directory listings) | `hospitals` (`facility_type: 'diagnostic_center'`) | 171 records | Low (Non-destructive merge) | Upsert merge script copying missing GPS coordinates, ratings, and phones into `hospitals` |

---

## 2. Pre-Migration Prerequisites & Safety Gates

1. **Full Database Snapshot:** Execute an authoritative `mongodump` archive of `medicare_rajshahi` prior to running any update scripts.
2. **Dry-Run Validation:** Every migration script must support a `--dry-run` flag that reports all intended mutations without committing writes.
3. **Foreign Key Integrity Assertion:** Post-migration validation script must assert 0 orphaned IDs across all target collections.
4. **Zero-Downtime Guarantee:** Run reconciliation during off-peak hours using batched MongoDB atomic updates (`bulkWrite`).

---

## 3. Reconciliation Script Specifications

### 3.1 Script 1: Re-link Pharmacy Inventories (`relinkPharmacyInventories.js`)
```javascript
// Pseudocode Logic:
// 1. For each record in pharmacyinventories:
// 2. Query medicines by brand_name from legacy record or match top fast-moving medicines.
// 3. Update medicine_id = activeMedicine._id.
// 4. Update pharmacy_id = activePharmacy._id (matching Laxmipur central pharmacies).
// 5. Verify 0 orphan references remain.
```

### 3.2 Script 2: Unify Diagnostic Centers (`mergeDiagnosticsToHospitals.js`)
```javascript
// Pseudocode Logic:
// 1. For each record in diagnostics:
// 2. Search hospitals collection by normalized name + area.
// 3. If match found: augment with google_rating, google_maps_url, latitude, longitude.
// 4. If no match: insert new Hospital document with facility_type: 'diagnostic_center'.
// 5. Once 100% reconciled and verified on frontend, safely archive the diagnostics collection.
```

---

## 4. Rollback Strategy

If any inconsistency is detected post-migration:
```bash
# 1. Restore the affected collections from pre-migration BSON dump
mongorestore --uri="$MONGO_URI" --drop --collection=pharmacyinventories dump/medicare_rajshahi/pharmacyinventories.bson
mongorestore --uri="$MONGO_URI" --drop --collection=hospitals dump/medicare_rajshahi/hospitals.bson

# 2. Verify restored document counts
node backend/scripts/auditCollections.js
```

