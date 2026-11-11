# NIRAMOY HEALTHCARE PLATFORM — DATABASE SCHEMA SPECIFICATION
## MongoDB Atlas (`medicare_rajshahi`) Single Source of Truth

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Cluster:** `cluster0.xs7h8ld.mongodb.net`  
**Database:** `medicare_rajshahi`  
**Total Collections:** 57  
**Total Verified Records:** 7,000+ active documents  

---

## 1. COMPREHENSIVE COLLECTION INVENTORY & AUDIT

| Collection Name | Document Count | Domain / Purpose | Key Identifier / Indexes |
| :--- | :--- | :--- | :--- |
| **`doctorschedules`** | 2,136 | Weekly chamber schedules, shift slots, fees | `{ doctor_id: 1, day_of_week: 1 }` |
| **`rag_knowledge_base`** | 1,728 | RAG medical & healthcare knowledge chunks | `{ domain: 1, title: 1 }` |
| **`ragknowledgechunks`** | 1,720 | Embedded vectors & text chunks for retrieval | `{ source_id: 1, chunk_index: 1 }` |
| **`medicines`** | 737 | Live Bangladeshi medicine catalog (brands/generics) | `{ brand_name: 1 }, { generic_name: 1 }` |
| **`catalogimportrows`** | 650 | Staging rows from Arogga/DGDA catalog ingestion | `{ batch_id: 1, row_index: 1 }` |
| **`doctorbranches`** | 428 | Clinic & chamber locations for doctors | `{ doctor_id: 1, hospital_id: 1 }` |
| **`hospitals`** | 378 | Hospitals, clinics, emergency complexes in Rajshahi | `{ slug: 1, unique: true }, { location: "2dsphere" }` |
| **`doctors`** | 371 | Verified specialist physicians & registrations | `{ slug: 1, unique: true }, { bmdcRegistration: 1 }` |
| **`diagnostics`** | 171 | Diagnostic labs, imaging centers, pathological labs | `{ slug: 1, unique: true }` |
| **`bloodinventories`** | 155 | Real-time blood units by group (A+, B+, O+, AB+, etc.) | `{ organization_id: 1, blood_group: 1 }` |
| **`bloodinventorytransactions`** | 150 | Inflow, cross-match, issue audit logs for blood | `{ donor_id: 1, timestamp: -1 }` |
| **`users`** | 141 | Authenticated accounts (Patient, Doctor, Admin, etc.) | `{ email: 1, unique: true }, { phone: 1 }` |
| **`pharmacyinventories`** | 139 | Pharmacy-level stock levels, batches, and prices | `{ pharmacy_id: 1, medicine_id: 1 }` |
| **`auditlogs`** | 134 | Immutable compliance, access, and action trail | `{ user_id: 1, createdAt: -1 }` |
| **`pharmacies`** | 122 | Licensed retail & hospital pharmacy directory | `{ license_number: 1 }, { location: "2dsphere" }` |
| **`tests`** | 98 | Diagnostic investigations catalog & price benchmark | `{ test_code: 1 }, { category: 1 }` |
| **`otpverifications`** | 85 | Mobile and email OTP verification state | `{ identifier: 1, expires_at: 1 }` |
| **`healthmeasurements`** | 60 | Patient vitals (BP, pulse, blood glucose, weight) | `{ patient: 1, recordedAt: -1 }` |
| **`payments`** | 39 | SSLCOMMERZ gateway transactions, bKash, Nagad | `{ transactionId: 1, unique: true }` |
| **`notifications`** | 38 | In-app alerts, appointment reminders, system alerts | `{ recipient_id: 1, is_read: 1 }` |
| **`appointments`** | 36 | Doctor consultation bookings, queue serials | `{ appointmentId: 1, unique: true }, { doctorId: 1 }` |
| **`prescriptions`** | 28 | Finalized, doctor-signed medical prescriptions | `{ prescription_number: 1, unique: true }` |
| **`inventoryaudits`** | 27 | Pharmacy inventory cycle counts & variance logs | `{ pharmacy_id: 1, audit_date: -1 }` |
| **`hospitalresources`** | 21 | Bed capacity, ICU/CCU availability, oxygen beds | `{ hospital_id: 1, resource_type: 1 }` |
| **`medicineingestionjobs`** | 20 | Background catalog processing & validation jobs | `{ job_id: 1, status: 1 }` |
| **`medicinecategories`** | 17 | Therapeutic drug classes and classifications | `{ slug: 1, unique: true }` |
| **`bloodorganizations`** | 15 | Red Crescent, Sandhani, Quantum, RMCH Blood Bank | `{ code: 1, unique: true }` |
| **`symptommappings`** | 9 | Multilingual Bangla/Banglish/English symptom syns | `{ symptom_key: 1, unique: true }` |
| **`druginteractions`** | 8 | Pairwise drug-drug interactions with severity | `{ drug_a: 1, drug_b: 1 }` |
| **`clinicalconditions`** | 7 | ICD-11 conditions with typical & red-flag findings | `{ icd11_code: 1, unique: true }` |
| **`clinicalguidelines`** | 7 | DGHS Bangladesh & WHO evidence-based regimens | `{ condition_name: 1, unique: true }` |
| **`ambulances`** | 6 | 24/7 Rajshahi emergency fleet vehicles & drivers | `{ vehicle_reg_number: 1, unique: true }` |
| **`healthrecords`** | 6 | Uploaded medical documents, lab PDFs, prescriptions | `{ patient: 1, publicId: 1 }` |
| **`pharmacyorders`** | 5 | E-pharmacy patient medication orders | `{ order_number: 1, unique: true }` |
| **`healthshares`** | 1 | Ephemeral token shares for doctor QR access | `{ token: 1, expiresAt: 1 }` |
| **`bloodrequests`** | 1 | Emergency patient blood requests & donor matching | `{ patient_id: 1, status: 1 }` |
| **`ambulancetrips`** | 1 | Emergency dispatch trips & GPS navigation history | `{ trip_number: 1, status: 1 }` |
| **`prescriptiondrafts`** | 1 | In-progress doctor prescription drafts (CDSS) | `{ doctor_id: 1, appointment_id: 1 }` |

---

## 2. CORE CLINICAL & TRANSACTIONAL SCHEMAS

### 2.1 User & Identity Schema (`users`)
```json
{
  "_id": "ObjectId",
  "name": "String (Required)",
  "email": "String (Unique, Required)",
  "phone": "String (Indexed)",
  "password": "String (Bcrypt hashed, 12 rounds)",
  "role": {
    "type": "String",
    "enum": ["patient", "doctor", "specialist_doctor", "hospital_admin", "pharmacy_owner", "pharmacist", "ambulance_driver", "researcher", "admin", "superadmin"]
  },
  "avatar": "String (URL to photo / doctor image)",
  "bloodGroup": "String (e.g. O+, A+, B+)",
  "dateOfBirth": "Date",
  "age": "Number",
  "gender": "String (male, female, other)",
  "allergies": "String (Documented drug allergies)",
  "chronicConditions": "String (Documented comorbidities)",
  "isVerified": "Boolean (Default: false)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

### 2.2 Doctor Schema (`doctors`)
```json
{
  "_id": "ObjectId",
  "user_id": "ObjectId (Ref: User)",
  "name": "String (Required)",
  "slug": "String (Unique, Required)",
  "specialty": "String (Indexed)",
  "bmdcRegistration": "String (BMDC Registration Number)",
  "degrees": "String (e.g. MBBS, FCPS, MD)",
  "designation": "String (e.g. Professor & Head of Department)",
  "currentHospital": "String (e.g. Rajshahi Medical College Hospital)",
  "experienceYears": "Number",
  "consultationFee": "Number (Default: 800 BDT)",
  "followUpFee": "Number (Default: 500 BDT)",
  "telemedicineAvailable": "Boolean (Default: true)",
  "rating": "Number (0.0 to 5.0)",
  "reviewCount": "Number",
  "createdAt": "Date"
}
```

### 2.3 Prescription Schema (`prescriptions`)
```json
{
  "_id": "ObjectId",
  "prescription_number": "String (Unique, e.g. RX-2026-XXXX)",
  "patient_id": "ObjectId (Ref: User, Indexed)",
  "doctor_id": "ObjectId (Ref: Doctor, Indexed)",
  "appointment_id": "ObjectId (Ref: Appointment, Indexed)",
  "doctor_name": "String",
  "doctor_specialization": "String",
  "doctor_bmdc_reg": "String",
  "hospital_name": "String",
  "diagnosis": "String (Confirmed clinical diagnosis)",
  "chief_complaints": "String",
  "vitals": {
    "blood_pressure": "String",
    "pulse": "String",
    "temperature": "String",
    "weight": "String"
  },
  "medicines": [
    {
      "medicine_name": "String (Brand name)",
      "generic_name": "String (Active ingredient)",
      "dosage": "String (e.g. 1+0+1)",
      "duration": "String (e.g. 7 days)",
      "timing": "String (e.g. After meal)",
      "instructions": "String"
    }
  ],
  "tests_advised": ["String"],
  "advice": "String",
  "follow_up_date": "Date",
  "is_verified": "Boolean (Digitally signed by clinician)",
  "verified_by": "ObjectId (Ref: User)",
  "createdAt": "Date"
}
```

### 2.4 Clinical Condition Schema (`clinicalconditions`)
```json
{
  "_id": "ObjectId",
  "name": "String (Required, Indexed)",
  "name_bn": "String (Bangla transliteration)",
  "icd11_code": "String (e.g. CA02, BA00, 1D20)",
  "icd10_code": "String (e.g. J02.9, I10, A90)",
  "category": "String (e.g. Respiratory, Cardiovascular)",
  "typical_symptoms": ["String"],
  "conflicting_findings": ["String"],
  "red_flags": ["String"],
  "missing_info_checks": ["String"],
  "recommended_investigations": ["String"],
  "is_active": "Boolean"
}
```

---

## 3. AUDIT & DATA INTEGRITY POLICIES

1. **No Data Loss Policy:** When migrating or extending collections, existing records are strictly preserved without deletion or destructive overwrite.
2. **Immutable Clinical Audits:** Critical operations (prescription finalization, payment receipt generation, patient data access via QR) write append-only records to `auditlogs`.
3. **Compound Indexes:** Query optimization indexes are maintained for high-throughput searches (e.g. `specialty + city`, `brand_name + generic_name`, `patient_id + createdAt`).

