# NIRAMOY HEALTHCARE PLATFORM — API ENDPOINT TO DATABASE MAPPING

**Target:** Node.js Express REST API (`http://localhost:5000/api`)  
**Total Documented Endpoints:** 243 Routes across 18 Controller Modules  

---

## 1. Core Public & Directory Endpoints

| HTTP Method | Route | Controller Function | Mongoose Model | Target MongoDB Collection | Query Type | Pagination / Filtering | Cache Policy |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/public/homepage` | `publicController.getHomepage` | `Doctor`, `Hospital`, `Medicine` | `doctors`, `hospitals`, `medicines` | Aggregated parallel queries | Limit 6 per section | Client Memory (120s TTL) |
| `GET` | `/api/doctors` | `doctorController.getDoctors` | `Doctor` | `doctors` | Filtered find + sort | Page, limit, specialty, city, search | Uncached (Live query) |
| `GET` | `/api/doctors/meta` | `doctorController.getMetaStats` | `Doctor` | `doctors` | Aggregation (`$group` on specialty) | None (Total counts & taxonomy) | Client Memory (300s TTL) |
| `GET` | `/api/doctors/:id` | `doctorController.getDoctorById` | `Doctor`, `DoctorBranch` | `doctors`, `doctorbranches` | `findById` + `find({ doctor_id })` | Single record | Client Memory (180s TTL) |
| `GET` | `/api/doctors/:id/branches/:bid/slots` | `doctorScheduleController.getAvailableSlots` | `DoctorSchedule`, `Appointment` | `doctorschedules`, `appointments` | Indexed lookup + booked subtraction | Date parameter | Uncached (Real-time slots)|
| `GET` | `/api/hospitals` | `hospitalController.getHospitals` | `Hospital` | `hospitals` | Filtered find by `facility_type`, `area` | Page, limit, geo near | Client Memory (180s TTL) |
| `GET` | `/api/hospitals/:id/resources` | `hospitalController.getHospitalResources` | `HospitalResource` | `hospitalresources` | `find({ hospital_id })` | Resource list | Uncached (Live telemetry) |
| `GET` | `/api/diagnostics/tests/catalog` | `hospitalController.getDiagnosticTestCatalog` | `Hospital` | `hospitals` | Filtered find (`facility_type: 'diagnostic_center'`) | Search, category, maxPrice | Client Memory (180s TTL) |
| `GET` | `/api/medicines` | `medicineController.getMedicines` | `Medicine` | `medicines` | `$text` search or indexed regex | Page, limit, category, generic | Uncached (Live catalog) |
| `GET` | `/api/medicines/meta/categories` | `medicineController.getCategories` | `Medicine` | `medicines` | `$distinct('category')` | Distinct array | Client Memory (300s TTL) |
| `GET` | `/api/pharmacies` | `pharmacyController.getPharmacies` | `Pharmacy` | `pharmacies` | Filtered find by `area`, `is_active` | Page, limit, area | Client Memory (180s TTL) |
| `GET` | `/api/ambulances` | `ambulanceController.getAmbulances` | `Ambulance` | `ambulances` | `find({ is_available: true })` | Area, type | Uncached (Emergency) |

---

## 2. Clinical Intelligence & AI CDSS Endpoints

| HTTP Method | Route | Controller Function | Mongoose Model | Target MongoDB Collection | Query Type | External / Microservice |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/clinical/analyze-symptoms` | `clinicalIntelligenceController.analyzeSymptoms` | `ClinicalCondition`, `ClinicalGuideline`, `Medicine` | `clinicalconditions`, `clinicalguidelines`, `medicines` | Symptom vector matching + brand indexing | Optional Gemini/Grok |
| `POST` | `/api/clinical/check-medication-safety` | `clinicalIntelligenceController.checkMedicationSafety` | `DrugInteraction`, `Medicine` | `druginteractions`, `medicines` | Compound pair lookup | Rule-based engine |
| `POST` | `/api/clinical/hospital-forecast` | `clinicalIntelligenceController.forecastCapacity` | None (Stateless inference) | N/A | Microservice Proxy | Python FastAPI (`:8000`) |
| `POST` | `/api/clinical/ckd-screening` | `clinicalIntelligenceController.screenCkdRisk` | None (Stateless inference) | N/A | Microservice Proxy | Python FastAPI (`:8000`) |
| `POST` | `/api/ai/chat` | `aiController.chat` | `RagKnowledgeBase`, `RagKnowledgeChunk` | `rag_knowledge_base`, `ragknowledgechunks` | Hybrid semantic + keyword retrieval | n8n Webhook (`:5678`) |

---

## 3. Patient Workspace & Transactional Endpoints

| HTTP Method | Route | Controller Function | Mongoose Model | Target MongoDB Collection | Query Type | Auth Required |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/appointments` | `appointmentController.createAppointment` | `Appointment` | `appointments` | `create()` + atomic slot lock | Yes (Patient / Doctor) |
| `GET` | `/api/appointments/my` | `appointmentController.getMyAppointments` | `Appointment` | `appointments` | `find({ user_id }).populate('doctor_id')` | Yes (Patient) |
| `POST` | `/api/prescriptions` | `prescriptionController.createPrescription` | `Prescription` | `prescriptions` | `create()` with QR hash generation | Yes (Doctor) |
| `GET` | `/api/prescriptions/my-prescriptions` | `prescriptionController.getMyPrescriptions` | `Prescription` | `prescriptions` | `find({ patient_id })` | Yes (Patient / Doctor) |
| `POST` | `/api/pharmacy-orders` | `pharmacyOrderController.createOrder` | `PharmacyOrder` | `pharmacyorders` | `create()` + stock verification | Yes (Customer) |
| `POST` | `/api/payments/sslcommerz/initiate` | `paymentController.initiateSslCommerz` | `Payment` | `payments` | `create()` + SSLCOMMERZ Session init | Yes (Authenticated) |
| `POST` | `/api/payments/webhook` | `paymentController.handleWebhook` | `Payment`, `Appointment` | `payments`, `appointments` | `findOneAndUpdate({ tran_id })` | SSLCOMMERZ Signature |

