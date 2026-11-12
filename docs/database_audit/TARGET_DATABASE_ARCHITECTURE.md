# NIRAMOY HEALTHCARE PLATFORM — TARGET DATABASE ARCHITECTURE

**Design Vision:** MongoDB Atlas as the Authoritative Single Source of Truth for Dynamic Healthcare Data  

---

## 1. Architectural Core Principles

1. **Strict Database Authority:** All dynamic business entities (clinicians, schedules, facilities, appointments, prescriptions, inventory, orders, payments, audit logs) must reside permanently in MongoDB Atlas.
2. **Decoupled Binary Storage:** Medical PDFs, ultrasound imaging scans, and doctor profile photos must not be stored as raw binary blobs in BSON documents. Instead:
   - High-resolution files are stored in secure S3/Cloudflare R2 object storage.
   - MongoDB documents store structured metadata: `file_url`, `file_hash`, `mime_type`, `file_size_bytes`, `uploader_id`, `encryption_key_id`, `uploaded_at`.
3. **Stateless External Integrations:** External APIs (SSLCOMMERZ, Google Maps, SMTP) must remain stateless processors. Every transaction outcome is recorded in MongoDB immediately upon callback.
4. **Single Source Facility Domain:** All healthcare establishments (General Hospitals, Specialized Medical Colleges, Diagnostic Centers, Standalone Labs) are unified under a single schema (`facilities` or `hospitals`) with a discriminating `facility_type` field.

---

## 2. Target Collection Domain Topology

```mermaid
flowchart TD
    subgraph ClinicalDomain ["1. Clinical & Consultations"]
        Doctors["doctors (Verified Clinicians)"]
        Branches["doctorbranches (Chambers)"]
        Schedules["doctorschedules (Slots)"]
        Appointments["appointments (Bookings)"]
        Prescriptions["prescriptions (Digital Rx)"]
    end

    subgraph FacilityDomain ["2. Facilities & Diagnostics"]
        Hospitals["hospitals (Unified Facilities)"]
        Resources["hospitalresources (Beds & ICU)"]
        Tests["tests (Diagnostic Services)"]
        Blood["bloodinventories (Transfusions)"]
    end

    subgraph PharmacyDomain ["3. Pharmaceuticals & Supply Chain"]
        Medicines["medicines (DGDA Catalog)"]
        Pharmacies["pharmacies (Licensed Stores)"]
        Inventory["pharmacyinventories (Stock & Batch)"]
        Orders["pharmacyorders (Dispatches)"]
    end

    subgraph PlatformDomain ["4. Governance, Security & Finance"]
        Users["users (Patients, Doctors, Admins)"]
        Payments["payments (SSLCOMMERZ Ledger)"]
        Audit["auditlogs (HIPAA Compliance Trail)"]
        Knowledge["rag_knowledge_base (Clinical RAG)"]
    end

    Users --> Appointments
    Doctors --> Schedules --> Appointments
    Appointments --> Prescriptions
    Prescriptions -.-> Medicines
    Medicines --> Inventory --> Pharmacies
    Hospitals --> Resources
    Appointments --> Payments
```

