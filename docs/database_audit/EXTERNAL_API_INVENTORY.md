# NIRAMOY HEALTHCARE PLATFORM — EXTERNAL API & THIRD-PARTY SERVICE INVENTORY

**Status:** Code-Audited & Environment-Verified  

---

## 1. Inventory of External Third-Party Services

| Service Name | Provider / Domain | Purpose / Feature | Integration Mechanism | Authentication / Keys | Fallback Mechanism |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SSLCOMMERZ Gateway** | `sandbox.sslcommerz.com` / `securepay.sslcommerz.com` | Automated payment checkout for appointments and medicine orders | REST API (POST `gwprocess/v4/api.php`) + IPN Webhooks | `PAYMENT_STORE_ID`, `PAYMENT_STORE_PASSWORD` | Manual payment confirmation / Pay-at-Chamber |
| **Google Maps Navigation** | `www.google.com/maps` | Directions URL generation for clinics and diagnostic centers | Client-side deep link (`https://www.google.com/maps/dir/?api=1&destination=...`) | Client browser intent (No server API key required) | Fallback to static address string |
| **Gmail SMTP Service** | `smtp.gmail.com:587` | One-Time-Password (OTP) email delivery for patient authentication | Node.js `nodemailer` with TLS | `SMTP_USER`, `SMTP_PASS` | Console logging in development mode |
| **n8n Workflow Engine** | `localhost:5678` / `webhook/...` | Multi-agent healthcare tool orchestration & RAG synthesis | HTTP Webhook POST | `N8N_WEBHOOK_URL` | Local Node.js clinical reasoning engine |
| **Google Gemini API** | `generativelanguage.googleapis.com` | Optional conversational medical query synthesis | Direct SDK / REST API | `GEMINI_API_KEY`, `AI_MODEL=gemini-1.5-flash` | Built-in offline Rajshahi clinical knowledge base |
| **xAI Grok API** | `api.x.ai` | Optional high-throughput clinical reasoning fallback | REST API | `XAI_API_KEY`, `XAI_MODEL=grok-2-latest` | Built-in offline Rajshahi clinical knowledge base |
| **OpenAI API** | `api.openai.com` | Optional alternative LLM provider | REST API | `OPENAI_API_KEY` | Built-in offline Rajshahi clinical knowledge base |

---

## 2. External API Architectural Boundaries

1. **Zero Database Overwrite:** No external service has write permissions to MongoDB Atlas directly. All external responses (e.g. SSLCOMMERZ transaction IDs) are validated and parsed by the backend controller before persisting to `payments`.
2. **Offline Resilience:** If all external LLM keys are absent, Niramoy automatically falls back to its built-in MongoDB Atlas RAG knowledge base (`rag_knowledge_base`, 1,728 chunks) and local clinical rules engine.
3. **No External PII Leakage:** Patient private clinical data, prescriptions, and health records are never forwarded to Google Maps or public endpoints.

