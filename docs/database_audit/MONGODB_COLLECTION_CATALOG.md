# NIRAMOY HEALTHCARE PLATFORM — MONGODB ATLAS COLLECTION CATALOG

**Database Target:** `medicare_rajshahi`  
**Host:** MongoDB Atlas Multi-Tenant Replica Set  
**Total Collections Audited:** 57  
**Total Documents Audited:** 9,700  

---

## 1. Complete Collection Inventory & Statistics

| Collection Name | Document Count | Storage Status | Indexes | Field Count | Primary Mongoose Model | Active Frontend Consumers |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `doctorschedules` | 2,136 | Active | 4 | 14 | `DoctorSchedule.js` | Doctor Discovery, Booking Modal |
| `rag_knowledge_base` | 1,728 | Active | 8 | 15 | `RagKnowledgeBase.js` | AI Floating Assistant, RAG Tools |
| `ragknowledgechunks` | 1,720 | Active | 10 | 17 | `RagKnowledgeChunk.js` | Vector/Keyword Retrieval Engine |
| `medicines` | 737 | Active | 13 | 57 | `Medicine.js` | Medicine Search, Cart, CDSS |
| `catalogimportrows` | 650 | Active | 2 | 7 | `CatalogImportRow.js` | Admin Catalog Import Console |
| `doctorbranches` | 428 | Active | 3 | 12 | `DoctorBranch.js` | Doctor Profile, Chamber Picker |
| `hospitals` | 378 | Active | 12 | 57 | `Hospital.js` | Hospital Search, Diagnostics |
| `doctors` | 371 | Active | 25 | 43 | `Doctor.js` | Doctor Discovery, Doctor Portal |
| `diagnostics` | 171 | Active | 7 | 31 | `Diagnostic.js` | Diagnostic Center Directory |
| `bloodinventories` | 155 | Active | 6 | 14 | `BloodInventory.js` | Blood Bank Portal & Matcher |
| `bloodinventorytransactions` | 150 | Active | 3 | 11 | `BloodInventoryTransaction.js` | Blood Bank Audit Trail |
| `users` | 141 | Active | 5 | 21 | `User.js` | Auth, Profile, RBAC Middleware |
| `pharmacyinventories` | 139 | Active | 9 | 17 | `PharmacyInventory.js` | Pharmacy Inventory Manager |
| `auditlogs` | 134 | Active | 4 | 9 | `AuditLog.js` | Admin Security & Audit Center |
| `pharmacies` | 122 | Active | 9 | 32 | `Pharmacy.js` | Pharmacy Directory, Order Router |
| `tests` | 98 | Active | 7 | 24 | `Test.js` | Diagnostic Test Directory |
| `otpverifications` | 85 | Active | 6 | 13 | `OtpVerification.js` | SMS/Email OTP Auth Flow |
| `healthmeasurements` | 60 | Active | 2 | 10 | `HealthMeasurement.js` | Patient Dashboard Vitals Feed |
| `payments` | 39 | Active | 9 | 23 | `Payment.js` | SSLCOMMERZ Checkout & Ledger |
| `notifications` | 38 | Active | 2 | 10 | `Notification.js` | Notification Dropdown Bell |
| `appointments` | 36 | Active | 21 | 37 | `Appointment.js` | Patient Portal, Doctor Portal |
| `prescriptions` | 28 | Active | 6 | 22 | `Prescription.js` | E-Prescription Viewer, Health Pass |
| `inventoryaudits` | 27 | Active | 5 | 13 | `InventoryAudit.js` | Pharmacy Stock Change Audit |
| `hospitalresources` | 21 | Active | 4 | 21 | `HospitalResource.js` | Hospital Resource Dashboard |
| `medicineingestionjobs` | 20 | Active | 4 | 21 | `MedicineIngestionJob.js`| Automated Catalog Ingestion CLI |
| `medicinecategories` | 17 | Active | 5 | 13 | `MedicineCategory.js` | Category Filter Dropdown |
| `bloodorganizations` | 15 | Active | 6 | 21 | `BloodOrganization.js` | Blood Donor Club Directory |
| `symptommappings` | 9 | Active | 4 | 12 | `SymptomMapping.js` | CDSS Symptom Reasoner |
| `druginteractions` | 8 | Active | 4 | 11 | `DrugInteraction.js` | CDSS Safety & Interaction Checker|
| `clinicalconditions` | 7 | Active | 5 | 20 | `ClinicalCondition.js` | CDSS Diagnostic Decision Engine |
| `clinicalguidelines` | 7 | Active | 3 | 18 | `ClinicalGuideline.js` | DGHS Protocol Explainer |
| `ambulances` | 6 | Active | 5 | 24 | `Ambulance.js` | Ambulance Booking & EMS Fleet |
| `healthrecords` | 6 | Active | 9 | 21 | `HealthRecord.js` | Patient Document Vault |
| `pharmacyorders` | 5 | Active | 8 | 25 | `PharmacyOrder.js` | Order Tracking, Delivery Status |
| `catalogimports` | 2 | Active | 3 | 21 | `CatalogImport.js` | Ingestion Pipeline Batch Meta |
| `healthshares` | 1 | Active | 9 | 20 | `HealthShare.js` | QR Health Pass Access Grants |
| `bloodrequests` | 1 | Active | 5 | 22 | `BloodRequest.js` | Emergency Blood Donor Alert |
| `catalogsources` | 1 | Active | 2 | 12 | `CatalogSource.js` | Arogga/DGDA Data Source Registry|
| `ambulancetrips` | 1 | Active | 5 | 17 | `AmbulanceTrip.js` | Real-Time Trip GPS Logs |
| `prescriptiondrafts` | 1 | Active | 5 | 20 | `PrescriptionDraft.js` | In-Flight Consultation Drafts |
| `accountinventories` | 1 | Active | 11 | 19 | `AccountInventory.js` | Admin Platform Financial Account |
| `feepolicies` | 0 | Empty | 2 | 0 | `FeePolicy.js` | Platform Commission Rules (Schema ready) |
| `inventoryimports` | 0 | Empty | 3 | 0 | `InventoryImport.js` | Batch Inventory CSV Queue |
| `donationappointments` | 0 | Empty | 4 | 0 | `DonationAppointment.js` | Blood Donor Slot Booking |
| `refunds` | 0 | Empty | 4 | 0 | `Refund.js` | SSLCOMMERZ Payment Refunds |
| `invoices` | 0 | Empty | 4 | 0 | `Invoice.js` | Institutional Invoicing |
| `ledgerentries` | 0 | Empty | 3 | 0 | `LedgerEntry.js` | Double-Entry Financial Journal |
| `homecollectionrequests` | 0 | Empty | 2 | 0 | `HomeCollectionRequest.js`| Diagnostic Home Sampling Queue |
| `bloodvolunteers` | 0 | Empty | 1 | 0 | `BloodVolunteer.js` | Community Blood Donor Volunteer |
| `medicinereminders` | 0 | Empty | 5 | 0 | `MedicineReminder.js` | Patient Daily Medication Alarms |
| `adminloginattempts` | 0 | Empty | 2 | 0 | `AdminLoginAttempt.js` | Brute-force Login Tracker |
| `medicineimages` | 0 | Empty | 10 | 0 | `MedicineImage.js` | CDN Image Metadata Index |
| `ambulancetrackings` | 0 | Empty | 6 | 0 | `AmbulanceTracking.js` | Live Socket GPS Coordinate Stream |
| `orders` | 0 | Empty | 5 | 0 | `Order.js` | Generic eCommerce Order Stub |
| `pharmacyreviews` | 0 | Empty | 7 | 0 | `PharmacyReview.js` | Pharmacy Rating & Feedback |
| `blooddonors` | 0 | Empty | 4 | 0 | `BloodDonor.js` | Individual Registered Donor Pool|
| `healthaccesses` | 0 | Empty | 5 | 0 | `HealthAccess.js` | Granular Doctor View Permissions |

---

## 2. Key Schema Specifications of Primary Collections

### 2.1 Collection: `doctors` (371 Documents)
- **Indexes (25):** `_id`, `bmdc_reg_number` (unique), `email`, `phone`, `specialty`, `city`, `verified`, `is_active`, 2dsphere index on `location`, composite text index on `name`, `specialty`, `degrees`.
- **Core Fields:** `name` (String, req), `bmdc_reg_number` (String, req, unique), `specialty` (String, req), `sub_specialties` (Array<String>), `degrees` (Array<String>), `experience_years` (Number), `consultation_fee` (Number), `workplace` (String), `bio` (String), `rating` (Number), `review_count` (Number), `verified` (Boolean), `is_active` (Boolean), `photo_url` (String), `createdAt` (Date), `updatedAt` (Date).

### 2.2 Collection: `medicines` (737 Documents)
- **Indexes (13):** `_id`, `brand_name`, `generic_name`, `manufacturer`, `category`, `dosage_form`, `is_active`, compound text search index on `brand_name` + `generic_name`.
- **Core Fields:** `brand_name` (String, req), `generic_name` (String, req), `strength` (String), `dosage_form` (String, req), `manufacturer` (String, req), `price` (Number, req), `unit` (String), `category` (String), `requires_prescription` (Boolean), `indications` (Array<String>), `side_effects` (Array<String>), `contraindications` (Array<String>), `storage_conditions` (String), `image_url` (String), `is_active` (Boolean).

### 2.3 Collection: `hospitals` (378 Documents)
- **Indexes (12):** `_id`, `name`, `facility_type`, `area`, `city`, `has_emergency`, `has_icu`, 2dsphere index on `[longitude, latitude]`.
- **Core Fields:** `name` (String, req), `facility_type` (Enum: `hospital`, `clinic`, `diagnostic_center`), `area` (String), `address` (String), `phone` (String), `emergency_phone` (String), `has_icu` (Boolean), `has_emergency` (Boolean), `has_diagnostic` (Boolean), `diagnostic_tests` (Array<Subdocument: name, category, fee, sampleType, preparation, turnaround, active>), `doctor_ids` (Array<ObjectId>), `doctor_count` (Number), `rating` (Number), `is_active` (Boolean).

### 2.4 Collection: `doctorschedules` (2,136 Documents)
- **Indexes (4):** `_id`, `doctor_id`, `branch_id`, `day_of_week`.
- **Core Fields:** `doctor_id` (ObjectId, ref: Doctor), `branch_id` (ObjectId, ref: DoctorBranch), `day_of_week` (String), `start_time` (String), `end_time` (String), `slot_duration_minutes` (Number), `max_patients` (Number), `is_active` (Boolean).

