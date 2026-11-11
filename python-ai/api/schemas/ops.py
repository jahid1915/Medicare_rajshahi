from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class CapacityForecastRequest(BaseModel):
    hospital_name: Optional[str] = "Rajshahi Medical College Hospital"
    current_occupied_beds: int = Field(..., ge=0)
    current_occupied_icu: int = Field(..., ge=0)
    daily_admissions_last_7d: Optional[List[int]] = None

class CapacityForecastResponse(BaseModel):
    hospital_baseline_beds: int
    hospital_icu_beds: int
    current_general_occupied: int
    current_icu_occupied: int
    projected_general_beds_7d: List[int]
    projected_icu_beds_7d: List[int]
    peak_general_occupancy_rate: str
    peak_icu_occupancy_rate: str
    surge_status: str
    contingency_action: str

class NoShowRequest(BaseModel):
    lead_time_days: int = Field(..., ge=0, le=90)
    past_no_shows: int = Field(0, ge=0)
    patient_age: int = Field(35, ge=0, le=120)
    is_telemedicine: bool = False

class NoShowResponse(BaseModel):
    no_show_probability: float
    percentage: str
    risk_tier: str
    action: str

