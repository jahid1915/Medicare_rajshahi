from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class CKDScreeningRequest(BaseModel):
    age: int = Field(..., ge=18, le=120, description="Patient age in years")
    gender: Optional[str] = Field("male", description="Biological sex (male/female)")
    systolic_bp: int = Field(120, ge=70, le=240, description="Systolic blood pressure in mmHg")
    diastolic_bp: int = Field(80, ge=40, le=140, description="Diastolic blood pressure in mmHg")
    bmi: float = Field(24.0, ge=12.0, le=60.0, description="Body Mass Index in kg/m^2")
    fasting_blood_glucose: float = Field(5.5, ge=2.0, le=30.0, description="Fasting blood glucose in mmol/L")
    urine_albumin_dipstick: int = Field(0, ge=0, le=3, description="Urine dipstick protein (0=neg, 1=trace/1+, 2=2+, 3=3+)")
    serum_creatinine: Optional[float] = Field(0.9, ge=0.2, le=15.0, description="Serum creatinine in mg/dL (optional)")
    history_hypertension: Optional[int] = Field(0, ge=0, le=1, description="Documented hypertension history (0/1)")

class CKDScreeningResponse(BaseModel):
    model_version: str
    ckd_risk_probability: float
    percentage: str
    risk_tier: str
    clinical_action: str
    key_contributing_factors: List[str]
    disclaimer: str

class DeteriorationRequest(BaseModel):
    patient_id: Optional[str] = "ANON"
    heart_rate: int = Field(75, ge=30, le=220)
    systolic_bp: int = Field(120, ge=50, le=240)
    respiratory_rate: int = Field(16, ge=6, le=60)
    temperature_celsius: float = Field(37.0, ge=32.0, le=43.0)
    spo2_percent: int = Field(98, ge=50, le=100)
    consciousness_level: Optional[str] = "Alert"  # Alert, Voice, Pain, Unresponsive

class DeteriorationResponse(BaseModel):
    news2_score: int
    clinical_risk_tier: str
    monitoring_frequency: str
    action_protocol: str

