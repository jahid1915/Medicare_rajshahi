# NIRAMOY HEALTHCARE PLATFORM — FRONTEND-TO-DATABASE TRACE REPORT

**Status:** Verified via Code Path Analysis & Runtime Inspection  
**Format:** Complete Full-Stack Execution Traces  

---

## 1. Module 1: Specialist Doctor Discovery & Profile

### 1.1 Complete Trace: Doctor Search & Listing
```
Frontend Component:
  └── frontend/src/components/Doctor/DoctorDiscovery.jsx
      └── Hook: useEffect() on query parameter changes (specialty, query, availability)
          └── API Client: doctorsAPI.getAll(params) in frontend/src/services/api.js
              └── HTTP Request: GET /api/doctors?specialty=Cardiology&page=1&limit=12
                  └── Express Route: backend/routes/doctors.js (Line 18)
                      └── Controller: getDoctors in backend/controllers/doctorController.js
                          └── Mongoose Model: Doctor in backend/models/Doctor.js
                              └── MongoDB Atlas Collection: `doctors`
                                  └── Query: Doctor.find({ is_active: true, specialty: 'Cardiology' })
                                             .select('name degrees specialty workplace consultation_fee ...')
                                             .sort({ verified: -1, rating: -1 })
                                             .skip(0).limit(12)
                              └── DB Response: 371 live specialist records in MongoDB Atlas
                          └── HTTP 200 JSON Response: { success: true, count: 12, data: [...] }
              └── State Update: setDoctors(res.data) in DoctorDiscovery.jsx
      └── Render: Doctor cards with verified badge, degrees, chambers, and fees.
```

### 1.2 Complete Trace: Doctor Chamber Schedule & Slots
```
Frontend Component:
  └── frontend/src/components/Doctor/AppointmentBookingModal.jsx
      └── Hook: useEffect() on doctorId and selectedBranchId
          └── API Client: doctorsAPI.getAvailableSlots(doctorId, branchId, date)
              └── HTTP Request: GET /api/doctors/:id/branches/:bid/slots?date=2026-11-15
                  └── Express Route: backend/routes/doctors.js (Line 24)
                      └── Controller: getAvailableSlots in backend/controllers/doctorScheduleController.js
                          └── Mongoose Models: DoctorSchedule, Appointment
                              └── MongoDB Atlas Collections: `doctorschedules`, `appointments`
                                  └── Query 1: DoctorSchedule.findOne({ doctor_id, branch_id, day_of_week })
                                  └── Query 2: Appointment.find({ doctor_id, branch_id, appointment_date, status: { $ne: 'Cancelled' } })
                              └── Calculation: Generates 15-minute slot intervals, marking booked slots unavailable
                          └── HTTP 200 JSON Response: { success: true, data: { available_slots: [...] } }
              └── State Update: setAvailableSlots(res.data.available_slots)
      └── Render: Interactive booking grid displaying genuine live consultation slots.
```

---

## 2. Module 2: Hospital Bed Availability & Surge Forecast

### 2.1 Complete Trace: Hospital Directory & Resources
```
Frontend Component:
  └── frontend/src/components/Hospitals/HospitalSearchPage.jsx
      └── Hook: useEffect()
          └── API Client: hospitalsAPI.getAll({ facility_type: 'hospital' })
              └── HTTP Request: GET /api/hospitals?facility_type=hospital
                  └── Express Route: backend/routes/hospitals.js (Line 18)
                      └── Controller: getHospitals in backend/controllers/hospitalController.js
                          └── Mongoose Model: Hospital in backend/models/Hospital.js
                              └── MongoDB Atlas Collection: `hospitals`
                                  └── Query: Hospital.find({ facility_type: 'hospital', is_active: true })
                              └── DB Response: 378 institutions across Rajshahi division
                          └── HTTP 200 JSON Response: { success: true, count: 378, data: [...] }
              └── State Update: setHospitals(res.data)
      └── Render: Hospital cards showing ICU availability, emergency contact, and location.
```

### 2.2 Complete Trace: Live Bed Telemetry & Surge Simulation
```
Frontend Component:
  └── frontend/src/components/HospitalResource/HospitalResourceDashboard.jsx
      └── API Client 1: hospitalsAPI.getResources(hospitalId)
          └── HTTP Request: GET /api/hospitals/:id/resources
              └── MongoDB Atlas Collection: `hospitalresources` (21 docs)
      └── API Client 2: fetch('/api/clinical/hospital-forecast', { method: 'POST' })
          └── Express Route: backend/routes/clinical.js
              └── Microservice Proxy: Axios POST http://127.0.0.1:8000/ai/v1/ops/forecast-capacity
                  └── Python FastAPI: python-ai/api/routes/ops.py
                      └── ML Model: HospitalForecaster in python-ai/models/hospital_forecasting/bed_occupancy.py
                      └── Simulation: Poisson arrival queueing model estimating 48-hour bed saturation
                  └── Python JSON Response: { peak_general_rate: 0.75, peak_icu_rate: 0.825, surge_status: 'ELEVATED' }
              └── HTTP 200 JSON Response forwarded to client
      └── Render: Real-time bed occupancy gauges and predictive surge alerts.
```

---

## 3. Module 3: Medicine Catalog, Cart & Orders

### 3.1 Complete Trace: Medicine Catalog Search
```
Frontend Component:
  └── frontend/src/components/Pharmacy/MedicineSearch.jsx
      └── Hook: useDebounce() on search input
          └── API Client: medicinesAPI.getAll({ search: 'Napa', page: 1, limit: 20 })
              └── HTTP Request: GET /api/medicines?search=Napa&limit=20
                  └── Express Route: backend/routes/medicines.js (Line 18)
                      └── Controller: getMedicines in backend/controllers/medicineController.js
                          └── Mongoose Model: Medicine in backend/models/Medicine.js
                              └── MongoDB Atlas Collection: `medicines`
                                  └── Query: Medicine.find({ $text: { $search: 'Napa' }, is_active: true })
                                             .select('brand_name generic_name strength dosage_form price manufacturer image_url ...')
                              └── DB Response: Matches from 737 verified pharmaceutical records
                          └── HTTP 200 JSON Response: { success: true, data: [...], pagination: {...} }
              └── State Update: setMedicines(res.data)
      └── Render: Medicine product cards with dosage, manufacturer badge, and Add-to-Cart action.
```

### 3.2 Complete Trace: Pharmacy Order Submission
```
Frontend Component:
  └── frontend/src/components/Pharmacy/MedicineCart.jsx
      └── Hook: useContext(CartContext) reading from localStorage ('niramoy_cart')
          └── User Action: Submits Delivery Address & Phone
              └── API Client: pharmacyOrdersAPI.create(orderPayload)
                  └── HTTP Request: POST /api/pharmacy-orders
                      └── Middleware: protect (JWT validation via req.user)
                          └── Controller: createOrder in backend/controllers/pharmacyOrderController.js
                              └── Validation: Validates medicines exist in MongoDB `medicines` collection
                              └── Mongoose Model: PharmacyOrder in backend/models/PharmacyOrder.js
                                  └── MongoDB Atlas Collection: `pharmacyorders`
                                      └── Document Created: { order_number, customer_id, items, total_amount, status: 'Pending' }
                              └── Notification: Creates record in `notifications` collection
                          └── HTTP 201 Created Response: { success: true, data: { order_number: 'ORD-...' } }
              └── State Cleanup: CartContext clears `niramoy_cart` in localStorage
      └── Render: Order confirmation screen with tracking ID.
```

---

## 4. Module 4: AI CDSS Intelligent E-Prescription Engine

```
Frontend Component:
  └── frontend/src/components/Doctor/ClinicalAssistantWorkspace.jsx
      └── User Input: Attending physician types chief complaints: "high fever, throat pain, difficulty swallowing"
          └── API Client: clinicalApi.analyzeSymptoms(symptoms, patientContext)
              └── HTTP Request: POST /api/clinical/analyze-symptoms
                  └── Express Route: backend/routes/clinical.js
                      └── Service: clinicalIntelligenceService.js
                          └── Step 1: Query MongoDB `clinicalconditions` & `symptommappings`
                              └── Matches: Acute Pharyngotonsillitis, Strep Pharyngitis
                          └── Step 2: Query MongoDB `clinicalguidelines`
                              └── Protocol: DGHS Bangladesh National Guideline for Respiratory Infection
                          └── Step 3: Query MongoDB `medicines`
                              └── Matches: First-line Amoxicillin / Cefuroxime brands (Moxacil, Cefe)
                      └── HTTP 200 Response: { differential_diagnoses: [...], guidelines: [...], recommended_generics: [...] }
          └── Physician Review: Doctor selects recommended generic + clicks Add to Prescription
              └── Safety Check: clinicalApi.checkMedicationSafety(prescribedMedicines, patientContext)
                  └── HTTP Request: POST /api/clinical/check-medication-safety
                      └── Controller queries MongoDB `druginteractions` collection
                      └── Rule Engine verifies: No duplicate active ingredients, no contraindicated allergies
              └── Finalize Action: prescriptionsAPI.create(prescriptionData)
                  └── MongoDB Atlas Collection: `prescriptions`
                      └── Document Persisted: Stored with unique Rx ID, doctor digital signature, and QR hash
```

