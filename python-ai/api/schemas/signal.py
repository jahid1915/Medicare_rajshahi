from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class ECGAnalysisRequest(BaseModel):
    sampling_rate_hz: int = Field(500, description="Sampling rate in Hertz")
    lead_ii_samples: List[float] = Field(..., description="ECG voltage samples (Lead II)")
    accelerometer_z: Optional[List[float]] = Field(None, description="Synchronous accelerometer magnitude/Z-axis")

class ECGAnalysisResponse(BaseModel):
    heart_rate_bpm: float
    sdnn_ms: float
    rmssd_ms: float
    total_beats_detected: int
    signal_quality_score: float
    motion_artifact_flag: bool
    predicted_rhythm: str
    confidence_score: float
    class_probabilities: Dict[str, float]
    clinical_guidance: str

