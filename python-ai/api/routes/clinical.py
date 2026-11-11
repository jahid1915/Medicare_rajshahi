from fastapi import APIRouter, HTTPException
import os
from api.schemas.clinical import (
    CKDScreeningRequest,
    CKDScreeningResponse,
    DeteriorationRequest,
    DeteriorationResponse
)
from models.clinical_risk.ckd_model import CKDRiskModel

router = APIRouter(prefix="/clinical", tags=["Clinical Intelligence"])

# Load or initialize CKD model
model_path = "artifacts/ckd/ckd_model_v1.pkl"
try:
    if os.path.exists(model_path):
        ckd_model = CKDRiskModel.load(model_path)
    else:
        # Train baseline if artifact not found
        from models.clinical_risk.train import train_ckd_model
        ckd_model, _ = train_ckd_model()
except Exception as e:
    print(f"[Warning] Failed to load CKD model: {e}")
    ckd_model = None

@router.post("/risk-screening", response_model=CKDScreeningResponse)
async def screen_ckd_risk(payload: CKDScreeningRequest):
    if ckd_model is None:
        raise HTTPException(status_code=503, detail="CKD Risk Model service unavailable")

    patient_dict = payload.model_dump()
    result = ckd_model.score_patient(patient_dict)
    return CKDScreeningResponse(**result)

@router.post("/deterioration-risk", response_model=DeteriorationResponse)
async def predict_deterioration(payload: DeteriorationRequest):
    # National Early Warning Score 2 (NEWS2) standard physiological risk calculation
    score = 0

    # Respiration Rate
    rr = payload.respiratory_rate
    if rr <= 8 or rr >= 25:
        score += 3
    elif rr >= 21:
        score += 2
    elif rr >= 9 and rr <= 11:
        score += 1

    # SpO2
    spo2 = payload.spo2_percent
    if spo2 <= 91:
        score += 3
    elif spo2 <= 93:
        score += 2
    elif spo2 <= 95:
        score += 1

    # Systolic BP
    bp = payload.systolic_bp
    if bp <= 90 or bp >= 220:
        score += 3
    elif bp <= 100:
        score += 2
    elif bp <= 110:
        score += 1

    # Heart Rate
    hr = payload.heart_rate
    if hr <= 40 or hr >= 131:
        score += 3
    elif hr >= 111:
        score += 2
    elif hr <= 50 or hr >= 91:
        score += 1

    # Consciousness
    if payload.consciousness_level != "Alert":
        score += 3

    # Temperature
    temp = payload.temperature_celsius
    if temp <= 35.0:
        score += 3
    elif temp >= 39.1:
        score += 2
    elif (temp >= 35.1 and temp <= 36.0) or (temp >= 38.1 and temp <= 39.0):
        score += 1

    if score >= 7:
        tier = "HIGH_CLINICAL_RISK"
        freq = "Continuous monitoring & urgent medical doctor review"
        action = "Immediate assessment by senior physician / ICU medical emergency team."
    elif score >= 5:
        tier = "MEDIUM_CLINICAL_RISK"
        freq = "Minimum hourly vital sign monitoring"
        action = "Urgent clinical review by ward medical officer within 30 minutes."
    else:
        tier = "LOW_CLINICAL_RISK"
        freq = "Minimum 4-6 hourly monitoring"
        action = "Continue routine clinical vital observations."

    return DeteriorationResponse(
        news2_score=score,
        clinical_risk_tier=tier,
        monitoring_frequency=freq,
        action_protocol=action
    )

