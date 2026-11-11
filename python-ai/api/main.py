from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime

from api.routes.clinical import router as clinical_router
from api.routes.signal import router as signal_router
from api.routes.ops import router as ops_router
from api.routes.pharmacy import router as pharmacy_router

app = FastAPI(
    title="Niramoy Biomedical AI & Clinical Intelligence Microservice",
    description="Python AI Service Layer for Niramoy Smart Healthcare Ecosystem (Rajshahi, Bangladesh)",
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Enforce secure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5000",
        "http://localhost:3000",
        "http://127.0.0.1:5000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Microservice Routers under /ai/v1
app.include_router(clinical_router, prefix="/ai/v1")
app.include_router(signal_router, prefix="/ai/v1")
app.include_router(ops_router, prefix="/ai/v1")
app.include_router(pharmacy_router, prefix="/ai/v1")

@app.get("/health")
@app.get("/ai/v1/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "niramoy-python-ai-layer",
        "version": "2.0.0",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "runtime": "Python 3.9+",
        "loaded_models": [
            "niramoy_ckd_risk_screener_v1",
            "niramoy_ecg_fusion_1dcnn_v1",
            "hospital_capacity_forecaster_v1",
            "pharmacy_demand_predictor_v1"
        ],
        "active_routes": [
            "/ai/v1/clinical/risk-screening",
            "/ai/v1/clinical/deterioration-risk",
            "/ai/v1/signal/ecg/analyze",
            "/ai/v1/ops/forecast-capacity",
            "/ai/v1/ops/predict-no-show",
            "/ai/v1/pharmacy/forecast-demand"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("api.main:app", host="0.0.0.0", port=8000, reload=True)

