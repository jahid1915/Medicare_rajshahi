# NIRAMOY HEALTHCARE PLATFORM — DATABASE RELATIONSHIP & INTEGRITY AUDIT

**Target:** `medicare_rajshahi`  
**Entities Audited:** 57 Collections, ObjectIds, References, and Embedded Subdocuments  

---

## 1. Domain ERD 1: Clinical Consultations, Schedules & Appointments

```mermaid
erDiagram
    DOCTORS ||--o{ DOCTOR_BRANCHES : "has chambers in"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "works during"
    DOCTORS ||--o{ APPOINTMENTS : "receives bookings"
    DOCTORS ||--o{ PRESCRIPTIONS : "issues clinical rx"
    USERS ||--o{ APPOINTMENTS : "books visit"
    USERS ||--o{ PRESCRIPTIONS : "is patient in"
    APPOINTMENTS ||--o| PRESCRIPTIONS : "results in"
    APPOINTMENTS ||--o| PAYMENTS : "billed via"
    HOSPITALS ||--o{ DOCTORS : "affiliated doctors"
    DOCTOR_BRANCHES ||--o{ DOCTOR_SCHEDULES : "applies to"

    DOCTORS {
        ObjectId _id PK
        string name
        string bmdc_reg_number UK
        string specialty
        number consultation_fee
        boolean verified
    }

    DOCTOR_BRANCHES {
        ObjectId _id PK
        ObjectId doctor_id FK
        ObjectId hospital_id FK
        string branch_name
        string address
        string phone
    }

    DOCTOR_SCHEDULES {
        ObjectId _id PK
        ObjectId doctor_id FK
        ObjectId branch_id FK
        string day_of_week
        string start_time
        string end_time
    }

    APPOINTMENTS {
        ObjectId _id PK
        string appointment_number UK
        ObjectId user_id FK
        ObjectId doctor_id FK
        ObjectId branch_id FK
        date appointment_date
        string status
        number consultation_fee
    }

    PRESCRIPTIONS {
        ObjectId _id PK
        string prescription_number UK
        ObjectId doctor_id FK
        ObjectId patient_id FK
        ObjectId appointment_id FK
        array medications
        array tests_advised
        string qr_hash
    }

    USERS {
        ObjectId _id PK
        string name
        string phone UK
        string email UK
        string role
        string blood_group
    }
```

---

## 2. Domain ERD 2: Pharmacy Inventory, Medicines & Order Flow

```mermaid
erDiagram
    MEDICINES ||--o{ PHARMACY_INVENTORIES : "stocked in"
    PHARMACIES ||--o{ PHARMACY_INVENTORIES : "maintains stock"
    PHARMACIES ||--o{ PHARMACY_ORDERS : "receives orders"
    USERS ||--o{ PHARMACY_ORDERS : "places order"
    PHARMACY_ORDERS ||--o| PAYMENTS : "settled via"

    MEDICINES {
        ObjectId _id PK
        string brand_name
        string generic_name
        string strength
        string dosage_form
        string manufacturer
        number price
    }

    PHARMACIES {
        ObjectId _id PK
        string name
        string area
        string address
        string phone
        string trade_license
        boolean is_active
    }

    PHARMACY_INVENTORIES {
        ObjectId _id PK
        ObjectId pharmacy_id FK
        ObjectId medicine_id FK
        number stock_quantity
        number unit_price
        date expiry_date
        string batch_number
    }

    PHARMACY_ORDERS {
        ObjectId _id PK
        string order_number UK
        ObjectId pharmacy_id FK
        ObjectId customer_id FK
        array items
        number total_amount
        string status
    }
```

---

## 3. Domain ERD 3: Hospital Beds, Diagnostics & Resource Telemetry

```mermaid
erDiagram
    HOSPITALS ||--o{ HOSPITAL_RESOURCES : "monitors capacity"
    HOSPITALS ||--o{ TESTS : "conducts lab tests"
    HOSPITALS ||--o{ BLOOD_INVENTORIES : "stocks blood units"

    HOSPITALS {
        ObjectId _id PK
        string name
        string facility_type
        string area
        boolean has_icu
        boolean has_emergency
        array diagnostic_tests
    }

    HOSPITAL_RESOURCES {
        ObjectId _id PK
        ObjectId hospital_id FK
        string resource_type
        number total_capacity
        number current_occupancy
        string status
    }

    BLOOD_INVENTORIES {
        ObjectId _id PK
        ObjectId hospital_id FK
        string blood_group
        number units_available
        date expiry_date
    }
```

---

## 4. Foreign Key & Reference Integrity Findings

| Relationship | Source Collection | Target Collection | Total Records | Orphan Count | Integrity Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `doctor_id` | `doctorschedules` | `doctors` | 2,136 | **0** | **100% Perfect Integrity** |
| `doctor_id` | `doctorbranches` | `doctors` | 428 | **0** | **100% Perfect Integrity** |
| `doctor_id` | `appointments` | `doctors` | 36 | **0** | **100% Perfect Integrity** |
| `user_id` | `appointments` | `users` | 36 | **0** | **100% Perfect Integrity** |
| `doctor_id` | `prescriptions` | `doctors` | 28 | **1** | **96.4% (1 legacy test record)** |
| `medicine_id`| `pharmacyinventories`| `medicines` | 139 | **139** | **Action Required (Re-link to 737 catalog)** |
| `pharmacy_id`| `pharmacyinventories`| `pharmacies` | 139 | **54** | **Action Required (Re-link to 122 directory)** |

