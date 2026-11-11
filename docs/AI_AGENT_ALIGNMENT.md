# Architectural alignment map (2026-10-29)

Audit completed before application edits. Existing uncommitted work is retained.

| Domain | Existing source of truth and contract | Agent integration / gap |
|---|---|---|
| UI | `FloatingAIAssistant`, PublicLayout; AuthContext (`niramoy_token`, legacy `medicare_token`); CartContext (`niramoy_cart`); LanguageContext | Replace floating implementation with streaming workspace; keep one CartContext. No backend cart exists: validate cart snapshots on server and apply to existing context. |
| Styling | CSS variables `--primary`, `--bg-card`, `--text-primary`, `--text-muted`; Vite/React, no Tailwind dependency | Use existing CSS variables rather than introduce another styling runtime. |
| Doctors | Doctor: `specialty`, `specialties`, `verified`, `rating`, `reviewCount`, `city`, `consultation_fee`, `available_for_telemedicine`; unique slug, text and specialty indexes. No Specialty collection/enum | Resolve against live distinct specialties; rank verified ratings. |
| Schedule | DoctorBranch (`doctorId`, `consultationFee`, `active`); DoctorSchedule (`doctorId`, `branchId`, `dayOfWeek`, `startTime`, `endTime`, `slotDuration`, `maxPatients`, `consultationType`) | Existing public controller creates default schedules/fees. Agent must query actual records and reject missing/invalid schedules. |
| Appointment | `patientId/patient_id`, `doctorId/doctor_id`, `branchId/branch_id`, `appointmentDate/appointment_date`, `time_slot`, `status`, `paymentStatus`, `holdExpiresAt`; partial unique slot index | Signed drafts; add unique sparse request key; live revalidation and existing payment controller. Existing cancellation blocks paid appointments, but has no time window or rescheduling method. |
| Medicines | `brand_name`, `generic_name`, `strength`, `dosage_form`, `requires_prescription`, `publication_status`; text, brand/generic and source indexes | Preserve snake_case DB contracts. Unknown Rx requirement treated as requiring prescription. |
| Pharmacy | PharmacyInventory: `pharmacy_id`, `medicine_id`, `stock_quantity`, `reserved_quantity`, `unit_price`, `discounted_price`, `expiry_date`, unique pharmacy/medicine pair. Pharmacy: location/contact/delivery fields | Query actual partner inventory; no catalog-price substitute for inventory pricing. |
| Orders | Order and PharmacyOrder already exist; PharmacyOrder unique `(patient_id,request_key)` and prescription verification | Reuse existing checkout; agent does not create parallel orders. |
| Hospitals/beds | Hospital flags `has_icu/ccu/nicu`, `is_verified`; HospitalResource refs `hospital_id`, `resource_type`, `available_count`, `last_updated`, `verification_status`, `source`; HospitalUnit detailed beds | Fresh verified telemetry only yields confirmed availability. |
| Diagnostics | Hospital `facility_type=diagnostic_center`, `services`; no persisted test fee catalog | Add embedded `diagnostic_tests` with exact fee/preparation/synonyms; empty catalog remains empty, never seed mock fees. |
| Ambulance | AmbulanceTracking: `ambulanceId`, `driverId`, `ambulanceType`, `status`, `currentLocation`, `verificationStatus`; AmbulanceTrip unique `(patient,requestKey)` | Reuse portal requestTrip; staged requests, no promise of dispatch. Freezer type absent from enum. |
| Prescription | Prescription `patient_id`, `doctor_id`, `medicines`, `source_type`, `is_verified`, `verified_by`, `file_url`; patient/date and doctor indexes | Existing OCR parser invents some default instructions and legacy upload trusts MIME/extension. New agent upload checks magic bytes and uses bounded Gemini extraction without dosage defaults. |
| Auth/security | JWT protect/optionalAuth load active User; authorize roles; User organization refs `hospital_id`, `pharmacy_id` | User identity injected only by middleware; reject identity properties in tool arguments. |
| Payments | `/api/payments/sslcommerz/initiate`; controller verifies ownership, price, hold; service uses configured gateway | Reuse initiation, retain appointment on gateway failure, return retry affordance. |
| Knowledge | App.jsx routes; legal pages/data; existing AI prompt contains hardcoded counts and contacts | New maintained registry links actual routes, avoids unsupported counts/refund promises. |

Detailed field/ref/index inventory is generated in `AI_AGENT_SCHEMA_INVENTORY.json` directly from audited Mongoose schemas. No live database data or credentials are included.

Deployment gaps: live Gemini/gateway credentials, verified diagnostic fee data, verified telemetry, and index rollout must be supplied/verified in the deployment environment. Process-local session/upload caches expire and are bounded; multi-replica deployment needs sticky routing or a shared implementation.
