# NIRAMOY HEALTHCARE PLATFORM — DEPLOYMENT & DEVOPS GUIDE

**Document Version:** 2.0.0  
**Effective Date:** November 12, 2026  
**Infrastructure Topology:** Hybrid Vercel Serverless / Node.js Reverse Proxy + FastAPI Microservices + MongoDB Atlas  

---

## 1. INFRASTRUCTURE & RUNTIME TOPOLOGY

```
[ Client Browser ]
        │ HTTPS (Port 443 / 3000)
        ▼
[ Gateway / Reverse Proxy (Vercel / Node.js Express) ]
   ├── Port 3000 : React SPA Frontend (Vite 6 build in frontend/dist)
   ├── Port 5000 : Node.js Express REST API (/api/*)
   └── Port 8000 : Python FastAPI Microservice Layer (/ai/v1/*)
        │
   ├── MongoDB Atlas Cluster (`medicare_rajshahi`)
   └── n8n Automation Server (Port 5678)
```

---

## 2. ENVIRONMENT CONFIGURATION

### Backend Environment (`backend/.env`)
```bash
NODE_ENV=production
PORT=5000
MONGO_URI=mongodb+srv://<USER>:<PASS>@cluster0.xs7h8ld.mongodb.net/medicare_rajshahi?retryWrites=true&w=majority&appName=Cluster0&authSource=admin
JWT_SECRET=your_secure_256bit_jwt_secret_key_here
JWT_EXPIRE=7d
FRONTEND_URL=https://niramoy.health
PYTHON_AI_SERVICE_URL=http://localhost:8000
N8N_WEBHOOK_URL=https://n8n.srv1106977.hstgr.cloud/webhook/niramoy-ai-chat
```

### Python AI Environment (`python-ai/.env`)
```bash
PYTHON_ENV=production
PORT=8000
HOST=0.0.0.0
AUTH_TOKEN=niramoy_internal_microservice_token_2026
MODEL_ARTIFACTS_DIR=artifacts/
MLFLOW_TRACKING_URI=sqlite:///mlruns.db
```

---

## 3. STEP-BY-STEP SERVICE STARTUP

### Step 1: Start MongoDB Connection Pre-Check
```bash
npm run test:db
```

### Step 2: Start Node.js Express Backend
```bash
cd backend
npm install
npm run dev
# Backend listening on http://localhost:5000
```

### Step 3: Start Python AI FastAPI Microservice
```bash
cd python-ai
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
# Microservice ready on http://localhost:8000/docs
```

### Step 4: Build & Serve Frontend
```bash
npm run build:frontend
npm run dev:frontend
# Client ready on http://localhost:3000
```

---

## 4. HEALTH MONITORING & DIAGNOSTIC ENDPOINTS

- **Node.js Health:** `GET http://localhost:5000/health` (Database state, uptime, memory)
- **Python AI Health:** `GET http://localhost:8000/ai/v1/health` (Model registry status, loaded models)
- **n8n Workflow Heartbeat:** `GET http://localhost:5678/healthz`

