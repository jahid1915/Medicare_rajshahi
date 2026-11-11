from fastapi import APIRouter, HTTPException
import numpy as np
import os
from api.schemas.signal import ECGAnalysisRequest, ECGAnalysisResponse
from models.ecg.dsp import ECGSignalProcessor
from models.ecg.classifier import ECGInferenceEngine

router = APIRouter(prefix="/signal", tags=["Biomedical Signal Processing"])

dsp_engine = ECGSignalProcessor(sampling_rate_hz=500)

weights_path = "artifacts/ecg/ecg_fusion_v1.pth"
if not os.path.exists(weights_path):
    try:
        from models.ecg.train import train_ecg_model
        train_ecg_model()
    except Exception as e:
        print(f"[Warning] Could not initialize ECG model: {e}")

ecg_classifier = ECGInferenceEngine(model_path=weights_path if os.path.exists(weights_path) else None)

@router.post("/ecg/analyze", response_model=ECGAnalysisResponse)
async def analyze_ecg_signal(payload: ECGAnalysisRequest):
    samples = np.array(payload.lead_ii_samples, dtype=np.float32)
    if len(samples) < 500:
        raise HTTPException(status_code=400, detail="Minimum 1 second (500 samples) of ECG signal required")

    accel = np.array(payload.accelerometer_z, dtype=np.float32) if payload.accelerometer_z else None

    # 1. DSP Filtering
    filtered = dsp_engine.filter_signal(samples)

    # 2. QRS Peak detection
    r_peaks = dsp_engine.detect_qrs_peaks(filtered)

    # 3. HRV Metrics
    hrv = dsp_engine.compute_hrv_metrics(r_peaks)

    # 4. Signal quality & motion artifacts
    quality = dsp_engine.assess_signal_quality(samples, accel)

    # 5. Deep Learning Rhythm Classification
    cls_res = ecg_classifier.classify_window(filtered, accel)

    return ECGAnalysisResponse(
        heart_rate_bpm=hrv["heart_rate_bpm"],
        sdnn_ms=hrv["sdnn_ms"],
        rmssd_ms=hrv["rmssd_ms"],
        total_beats_detected=hrv["total_beats"],
        signal_quality_score=quality["sqi_score"],
        motion_artifact_flag=quality["motion_artifact_flag"],
        predicted_rhythm=cls_res["predicted_rhythm"],
        confidence_score=cls_res["confidence_score"],
        class_probabilities=cls_res["class_probabilities"],
        clinical_guidance=cls_res["clinical_guidance"]
    )

