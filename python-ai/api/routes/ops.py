from fastapi import APIRouter
from api.schemas.ops import (
    CapacityForecastRequest,
    CapacityForecastResponse,
    NoShowRequest,
    NoShowResponse
)
from models.hospital_forecasting.bed_occupancy import (
    HospitalCapacityForecaster,
    AppointmentNoShowPredictor
)

router = APIRouter(prefix="/ops", tags=["Hospital Operations Intelligence"])

capacity_forecaster = HospitalCapacityForecaster(baseline_capacity=500, icu_capacity=40)
no_show_predictor = AppointmentNoShowPredictor()

@router.post("/forecast-capacity", response_model=CapacityForecastResponse)
async def forecast_capacity(payload: CapacityForecastRequest):
    res = capacity_forecaster.forecast_7_day(
        current_occupied_beds=payload.current_occupied_beds,
        current_occupied_icu=payload.current_occupied_icu,
        daily_admissions_7d=payload.daily_admissions_last_7d
    )
    return CapacityForecastResponse(
        hospital_baseline_beds=res["hospital_baseline_beds"],
        hospital_icu_beds=res["hospital_icu_beds"],
        current_general_occupied=res["current_general_occupied"],
        current_icu_occupied=res["current_icu_occupied"],
        projected_general_beds_7d=res["7_day_projected_general_beds"],
        projected_icu_beds_7d=res["7_day_projected_icu_beds"],
        peak_general_occupancy_rate=res["peak_general_occupancy_rate"],
        peak_icu_occupancy_rate=res["peak_icu_occupancy_rate"],
        surge_status=res["surge_status"],
        contingency_action=res["contingency_action"]
    )

@router.post("/predict-no-show", response_model=NoShowResponse)
async def predict_no_show(payload: NoShowRequest):
    res = no_show_predictor.predict_no_show_risk(
        lead_time_days=payload.lead_time_days,
        past_no_shows=payload.past_no_shows,
        age=payload.patient_age,
        is_telemedicine=payload.is_telemedicine
    )
    return NoShowResponse(**res)

