# NIRAMOY HEALTHCARE PLATFORM — AUDIT METHODOLOGY & LIMITATIONS

**Audit Mode:** STRICT READ-ONLY AUDIT  
**Date:** November 2026  

---

## 1. Audit Scope & Constraints

1. **Read-Only Verification:**
   - No database write, drop, delete, update, or seed command was executed during this audit.
   - All collection metadata, document counts, and schema structures were read directly via authorized MongoDB driver connections (`mongoose.connection.db`).
2. **Confidentiality & Privacy Protection:**
   - In accordance with healthcare data protection principles and HIPAA/DGHS privacy standards, zero private patient health records, patient names, phone numbers, or passwords were logged or committed.
   - All database URIs, passwords, and API secrets are masked (`//***:***@...`).
3. **Environment Boundary Verification:**
   - Both the Node.js Express server (`localhost:5000`) and the Python AI FastAPI microservice (`127.0.0.1:8000`) were audited on their live local ports.
   - External services (SSLCOMMERZ, Google Maps, Gmail SMTP) were analyzed via code paths and configuration templates without executing real monetary or SMS charges.

---

## 2. Forensic Categorization of Findings

To ensure transparent reporting, all findings in this audit are explicitly classified into:
- **Confirmed Facts:** Directly verified by querying the live MongoDB Atlas database (`medicare_rajshahi`) or inspecting executed code paths.
- **Code-Based Findings:** Verified by reading controllers, routes, Mongoose schemas, and frontend components.
- **Database-Verified Findings:** Verified by running MongoDB aggregation pipelines and counting documents.
- **Inferred Findings:** Architectural deductions derived from database creation dates and naming patterns (e.g. September 2026 legacy test seed timestamps).
- **Unverified Items:** Items requiring production SSLCOMMERZ production merchant credentials or real hardware IoT gateway feeds.

