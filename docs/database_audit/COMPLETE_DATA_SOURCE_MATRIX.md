# NIRAMOY HEALTHCARE PLATFORM — COMPLETE DATA SOURCE MATRIX

**Status:** Verified Forensically via Code Tracing & Live Database Inspection  
**Audit Target:** All Frontend Modules, Backend Controllers & Atlas Collections  

---

## 1. Master Data Source Matrix Table

| Feature / Screen | Frontend Component | API Endpoint | Backend Controller | Data Source Classification | Target MongoDB Collection | External Service | Verification Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Homepage Overview** | `PublicLandingPage.jsx` | `GET /api/public/homepage` | `publicController.getHomepage` | MongoDB Atlas | `doctors`, `hospitals`, `medicines` | None | **Verified MongoDB-backed** |
| **Doctor Discovery Directory** | `DoctorDiscovery.jsx` | `GET /api/doctors` | `doctorController.getDoctors` | MongoDB Atlas | `doctors` (371 docs) | None | **Verified MongoDB-backed** |
| **Doctor Profile Detail** | `DoctorProfile.jsx` | `GET /api/doctors/:id` | `doctorController.getDoctorById` | MongoDB Atlas | `doctors`, `doctorbranches` | None | **Verified MongoDB-backed** |
| **Doctor Schedule Slots** | `AppointmentBookingModal.jsx` | `GET /api/doctors/:id/branches/:bid/slots` | `doctorScheduleController.getAvailableSlots` | MongoDB Atlas | `doctorschedules` (2,136 docs) | None | **Verified MongoDB-backed** |
| **Doctor Patient List** | `DoctorPortal.jsx` | `GET /api/doctors/me/patients` | `doctorController.getMyPatients` | MongoDB Atlas | `appointments`, `users` | None | **Verified MongoDB-backed** |
| **Doctor Prescriptions** | `PrescriptionBuilder.jsx` | `GET /api/prescriptions/my-prescriptions` | `prescriptionController.getMyPrescriptions` | MongoDB Atlas | `prescriptions` (28 docs) | None | **Verified MongoDB-backed** |
| **AI CDSS Prescription Assistant** | `ClinicalAssistantWorkspace.jsx` | `POST /api/clinical/analyze-symptoms` | `clinicalIntelligenceController.analyzeSymptoms` | MongoDB Atlas + Python AI | `clinicalconditions`, `clinicalguidelines` | FastAPI (`:8000`) | **Verified MongoDB-backed** |
| **Medication Safety & Duplicate Check**| `ClinicalAssistantWorkspace.jsx` | `POST /api/clinical/check-medication-safety` | `clinicalIntelligenceController.checkMedicationSafety` | MongoDB Atlas | `druginteractions`, `medicines` | None | **Verified MongoDB-backed** |
| **Hospital Search & Bed Directory** | `HospitalSearchPage.jsx` | `GET /api/hospitals` | `hospitalController.getHospitals` | MongoDB Atlas | `hospitals` (378 docs) | None | **Verified MongoDB-backed** |
| **Hospital Resource & Bed Dashboard**| `HospitalResourceDashboard.jsx`| `GET /api/hospitals/:id/resources` | `hospitalController.getHospitalResources` | MongoDB Atlas | `hospitalresources` (21 docs) | None | **Verified MongoDB-backed** |
| **Emergency Bed Booking** | `BedBookingModal.jsx` | `POST /api/appointments` | `appointmentController.createAppointment` | MongoDB Atlas | `appointments` (36 docs) | None | **Verified MongoDB-backed** |
| **Hospital Surge Forecast** | `HospitalResourceDashboard.jsx`| `POST /api/clinical/hospital-forecast` | `clinicalIntelligenceController.forecastCapacity` | Python AI Microservice | Python Simulation Artifacts | FastAPI (`:8000`) | **Verified Python AI-backed** |
| **Diagnostic Centers Listing** | `DiagnosticCenterView.jsx` | `GET /api/diagnostics` | `hospitalController.getHospitals` | MongoDB Atlas | `hospitals` (191 centers) | Google Maps | **Verified MongoDB-backed** |
| **Diagnostic Test Catalog** | `DiagnosticCenterView.jsx` | `GET /api/diagnostics/tests/catalog`| `hospitalController.getDiagnosticTestCatalog` | MongoDB Atlas + Static Overlay | `hospitals.diagnostic_tests` | None | **Partially MongoDB-backed** |
| **Diagnostic Booking** | `DiagnosticCenterView.jsx` | `POST /api/appointments` | `appointmentController.createAppointment` | MongoDB Atlas | `appointments` | None | **Verified MongoDB-backed** |
| **Medicine Catalog Search** | `MedicineSearch.jsx` | `GET /api/medicines` | `medicineController.getMedicines` | MongoDB Atlas | `medicines` (737 docs) | None | **Verified MongoDB-backed** |
| **Medicine Categories** | `UnifiedPharmacyPage.jsx` | `GET /api/medicines/meta/categories`| `medicineController.getCategories` | MongoDB Atlas | `medicines`, `medicinecategories` | None | **Verified MongoDB-backed** |
| **Medicine Alternative Finder** | `MedicineDetails.jsx` | `GET /api/medicines/:id/clinical-alternatives` | `medicineController.getClinicalAlternatives` | MongoDB Atlas | `medicines` | None | **Verified MongoDB-backed** |
| **Medicine Cart (Local State)** | `MedicineCart.jsx` | Client-Side / `localStorage` | Client-Side Context | Browser localStorage | `niramoy_cart` | None | **Local State / Storage** |
| **Pharmacy Order Submission** | `MedicineCart.jsx` | `POST /api/pharmacy-orders` | `pharmacyOrderController.createOrder` | MongoDB Atlas | `pharmacyorders` (5 docs) | None | **Verified MongoDB-backed** |
| **Pharmacy Directory** | `PharmacyDirectory.jsx` | `GET /api/pharmacies` | `pharmacyController.getPharmacies` | MongoDB Atlas | `pharmacies` (122 docs) | None | **Verified MongoDB-backed** |
| **Pharmacy Inventory Manager** | `InventoryManager.jsx` | `GET /api/pharmacies/:id/inventory`| `pharmacyController.getInventory` | MongoDB Atlas | `pharmacyinventories` (139 docs)| None | **Verified MongoDB-backed** |
| **Ambulance Emergency Dispatch** | `AmbulancePage.jsx` | `GET /api/ambulances` | `ambulanceController.getAmbulances` | MongoDB Atlas | `ambulances` (6 docs) | None | **Verified MongoDB-backed** |
| **Patient Profile & Vitals** | `PatientDashboard.jsx` | `GET /api/auth/me` | `authController.getMe` | MongoDB Atlas | `users` (141 docs) | None | **Verified MongoDB-backed** |
| **Patient Appointments** | `PatientDashboard.jsx` | `GET /api/appointments/my` | `appointmentController.getMyAppointments`| MongoDB Atlas | `appointments` | None | **Verified MongoDB-backed** |
| **Patient Medical Records** | `PatientDashboard.jsx` | `GET /api/portal/records` | `portalController.getMyRecords` | MongoDB Atlas | `healthrecords` (6 docs) | None | **Verified MongoDB-backed** |
| **Digital Health Pass (QR)** | `HealthPass.jsx` | `GET /api/portal/health-pass` | `portalController.getHealthPass` | MongoDB Atlas | `users`, `healthrecords` | None | **Verified MongoDB-backed** |
| **AI Healthcare Assistant Chat** | `FloatingAIAssistant.jsx` | `POST /api/ai/chat` | `aiController.chat` | MongoDB Atlas + RAG + LLM | `rag_knowledge_base` (1,728 docs)| n8n / Gemini / Grok | **Verified MongoDB-backed** |
| **Payment Initiation (SSLCommerz)**| `CheckoutModal.jsx` | `POST /api/payments/sslcommerz/initiate` | `paymentController.initiateSslCommerz` | MongoDB Atlas + Gateway | `payments` (39 docs) | SSLCOMMERZ Sandbox/Live | **External API-backed** |
| **Payment IPN Webhook** | Backend Ingestion | `POST /api/payments/webhook` | `paymentController.handleWebhook` | MongoDB Atlas + SSLCOMMERZ | `payments`, `appointments` | SSLCOMMERZ IPN | **Verified MongoDB-backed** |
| **Super Admin Console Overview** | `AdminConsole.jsx` | `GET /api/admin/overview` | `adminConsoleController.getOverview` | MongoDB Atlas | `users`, `doctors`, `hospitals`, `medicines` | None | **Verified MongoDB-backed** |
| **Super Admin Financial Ledger** | `AdminConsole.jsx` | `GET /api/admin/platform-account` | `adminConsoleController.getPlatformAccount` | MongoDB Atlas | `payments`, `appointments` | None | **Verified MongoDB-backed** |
| **Super Admin Gateway Txns** | `AdminTransactions.jsx` | `GET /api/payments` | `paymentController.getPayments` | MongoDB Atlas | `payments` | None | **Verified MongoDB-backed** |
| **Legal Privacy & Terms Content** | `PrivacyPolicyPage.jsx` | Internal Static File | Client Utility | Static Code | `frontend/src/data/legalContent.js` | None | **Static Data** |
| **Medical Document AI OCR Diff** | `DocumentComparisonView.jsx` | Internal Static Object | Client Utility | Static Code | `frontend/src/data/hospitalStore.js` | None | **Mock/Demo Data** |

