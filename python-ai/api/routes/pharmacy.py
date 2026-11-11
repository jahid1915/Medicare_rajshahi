from fastapi import APIRouter
from pydantic import BaseModel, Field
from typing import List, Optional
from models.pharmacy_forecasting.demand_predictor import PharmacyDemandPredictor

router = APIRouter(prefix="/pharmacy", tags=["Pharmacy Intelligence"])

demand_predictor = PharmacyDemandPredictor()

class PharmacyDemandRequest(BaseModel):
    medicine_name: str
    current_stock_units: int = Field(..., ge=0)
    daily_dispensed_history: Optional[List[int]] = None
    lead_time_days: int = Field(5, ge=1)
    min_reorder_point: int = Field(50, ge=0)

class PharmacyDemandResponse(BaseModel):
    medicine_name: str
    current_stock_units: int
    average_daily_consumption: float
    predicted_30_day_demand: int
    days_of_stock_remaining: float
    safety_stock_buffer: int
    reorder_threshold_units: int
    stock_out_risk_level: str
    recommended_order_quantity: int
    action_guidance: str

@router.post("/forecast-demand", response_model=PharmacyDemandResponse)
async def forecast_pharmacy_demand(payload: PharmacyDemandRequest):
    res = demand_predictor.predict_demand_and_stockout(
        medicine_name=payload.medicine_name,
        current_stock_units=payload.current_stock_units,
        daily_dispensed_history=payload.daily_dispensed_history,
        lead_time_days=payload.lead_time_days,
        min_reorder_point=payload.min_reorder_point
    )
    return PharmacyDemandResponse(**res)

