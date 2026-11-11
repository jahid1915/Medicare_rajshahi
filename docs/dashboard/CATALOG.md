# Authorized medicine catalog integration

## Investigation and actual import count

The [requested Arogga category](https://www.arogga.com/category/medicine/6322/medicine) was inspected through its public pages. It presents therapeutic grouping, sort options and product links. A [public product page](https://www.arogga.com/product/12474/napa-500-tablet-500mg) exposes identity, ingredient, strength/form, manufacturer, pack, reference prices, availability and an image URL through a Next image proxy backed by `cdn2.arogga.com`.

This inspection did not verify a complete catalog count, a licensed API/feed, an authorized pagination contract or redistribution rights. The terms page returned a loading shell through the research tool, and robots.txt was unavailable through that tool. No authentication, access restriction or bot protection was bypassed. No Arogga image, description or medicine row was imported. Actual external/production records imported during this task: **0**. Synthetic imports in tests are not catalog coverage.

The implemented fallback accepts licensed CSV or a normalized authorized HTTPS feed. A source must carry a documented license/permission reference. Image and description rights are separate explicit declarations. Revoking a source prevents further imports/synchronization; it does not automatically delete previously licensed records. Administrators must review any license expiry's retention/redistribution requirements separately.

## Admin workflow

Open `/admin/catalog` with a dedicated super-admin session. Auditors can read import metadata; writes are denied by the server. Register a stable source key and permission reference with password reauthentication/reason. Upload a UTF-8 CSV, review the validated preview and actual row count, then confirm. Each run processes at most 200 records transactionally. Progress, inserted/updated counts, leases and staged rows are persisted. Resume the same job after interruption; upserts use `(source_key, source_id)` and never duplicate the source's products.

Staging must complete before a file job becomes runnable. Invalid input is rejected with a row number. A failed chunk rolls back product writes and counters together. A running job has a lease to prevent concurrent processing. HTTP rate limits remain in force; a large import can pause safely and resume. For operator-run large jobs, use `node scripts/resumeCatalogImport.js <staged-job-uuid>` from `backend`, explicitly selecting the intended database environment. This command mutates only that staged import and its authorized catalog products; it was not run against a real database.

## CSV contract

Supported headers:

```text
source_id,brand_name,generic_name,strength,dosage_form,manufacturer,pack_size,category,source_category,mrp,selling_price,discount_percent,requires_prescription,availability,source_url,image_url,description,description_status,indications,verified_indication_reference,updated_at
```

Files support up to 50,000 records / 10 MB. Source ID and brand are required. Provide normalized `category` and `dosage_form` from the values returned by `/api/admin/catalog/sources`; use `Other` explicitly when an approved source cannot map a classification. Preserve its original category separately. Missing ingredient, strength or manufacturer remains empty; it is never inferred. Prescription status accepts true/false or unknown. Unknown status is not treated as OTC and requires a prescription at checkout.

MRP/selling price use BDT with at most two decimals; selling price cannot exceed known MRP. Discount is 0–100. Optional source/image links must use HTTPS without credentials. Images require image permission; descriptions require description permission. Clinical indications additionally require `description_status=verified_indication` and a source reference. That marker describes the supplied source assertion; it is not an independent clinical review by Niramoy. Educational/unverified content is labeled and generates no treatment recommendations. Imported content is rendered as text, not trusted HTML.

Catalog prices are stored as external reference values. They never change PharmacyInventory selling prices/stock, past order prices or partner purchase availability. Only a partner's active, unexpired, available inventory enables the cart. Original independently verified product records can also be created from the owner's inventory screen; stock is added separately.

## Licensed feed contract

Configure a source-specific `CATALOG_SOURCE_KEY`, `CATALOG_FEED_URL` and optional `CATALOG_FEED_TOKEN` on the backend. No public undocumented Arogga endpoint is hardcoded. The authorized source operator must supply a feed/adapter with this normalized response:

```json
{
  "items": [{
    "source_id": "stable-source-identifier",
    "brand_name": "authorized product name",
    "category": "Other",
    "dosage_form": "Other",
    "requires_prescription": null
  }],
  "nextCursor": "opaque-next-page-or-null",
  "total": 1
}
```

The backend sends `cursor` and `limit=200`; responses may contain at most 200 items / 2 MB. `total` is optional and is a source-provided expectation, not proof of completeness. Cursors are persisted between chunks; a repeated current cursor is rejected. Redirects are disabled, requests time out, and transient/429 failures receive bounded retries. A failed job remains resumable. Source-side pagination must progress and terminate; the generic adapter is not a web crawler.

For scheduled synchronization, the source must explicitly allow sync, the configured source must match, and `CATALOG_SYNC_ENABLED=true` must be set. Schedule `node scripts/syncLicensedCatalog.js` using the existing operator/cron infrastructure. The web server never starts a background catalog scraper or scheduler. Verify feed completeness and rights before making any claim that an external catalog is fully imported.

## Partner inventory files

`/pharmacy-portal/imports` exports/imports pharmacy-owned CSV with `medicine_id,stock_quantity,unit_price,batch_number,expiry_date,reorder_level`. Preview is owner-bound, expires after 30 minutes and supports at most 500 rows per reviewed batch. Confirmation requires a reason; it rejects stale stock and repeated confirmations. CSV output escapes spreadsheet formulas. Legacy XLSX support remains through the patched SheetJS distribution, with explicit clinical identity fields and an owned server-side preview; arbitrary client rows cannot bypass validation.
