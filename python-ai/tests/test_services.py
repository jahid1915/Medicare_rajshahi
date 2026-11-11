import unittest
import os
import sys
import numpy as np

# Ensure python-ai root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from models.clinical_risk.ckd_model import CKDRiskModel
from models.ecg.dsp import ECGSignalProcessor
from models.hospital_forecasting.bed_occupancy import (
    HospitalCapacityForecaster,
    AppointmentNoShowPredictor
)
from models.pharmacy_forecasting.demand_predictor import PharmacyDemandPredictor

class TestNiramoyAIServices(unittest.TestCase):
    def setUp(self):
        artifact_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "artifacts", "ckd", "ckd_model_v1.pkl"))
        self.ckd_model = CKDRiskModel.load(artifact_path)
        self.ecg_dsp = ECGSignalProcessor(sampling_rate_hz=500)
        self.hospital_forecaster = HospitalCapacityForecaster(baseline_capacity=500, icu_capacity=40)
        self.noshow_predictor = AppointmentNoShowPredictor()
        self.pharmacy_demand = PharmacyDemandPredictor()

    def test_ckd_risk_high(self):
        # Patient with severe hypertension, elevated glucose, proteinuria, high creatinine
        patient = {
            "age": 68,
            "systolic_bp": 170,
            "diastolic_bp": 105,
            "bmi": 29.5,
            "fasting_blood_glucose": 11.2,
            "urine_albumin_dipstick": 3,
            "serum_creatinine": 2.4,
            "history_hypertension": 1
        }
        res = self.ckd_model.score_patient(patient)
        self.assertIn("ckd_risk_probability", res)
        self.assertGreaterEqual(res["ckd_risk_probability"], 0.40)
        self.assertEqual(res["risk_tier"], "HIGH_RISK")
        self.assertTrue(len(res["key_contributing_factors"]) > 0)

    def test_ckd_risk_low(self):
        # Healthy young adult
        patient = {
            "age": 24,
            "systolic_bp": 115,
            "diastolic_bp": 75,
            "bmi": 21.0,
            "fasting_blood_glucose": 4.8,
            "urine_albumin_dipstick": 0,
            "serum_creatinine": 0.8,
            "history_hypertension": 0
        }
        res = self.ckd_model.score_patient(patient)
        self.assertIn("ckd_risk_probability", res)
        self.assertLess(res["ckd_risk_probability"], 0.15)
        self.assertEqual(res["risk_tier"], "LOW_RISK")

    def test_ecg_dsp_filtering_and_hrv(self):
        fs = 500
        t = np.linspace(0, 5, 2500)
        # Synthetic 75 bpm ECG
        clean_ecg = np.zeros(2500)
        for beat_time in np.arange(0.2, 4.8, 0.8):  # 75 bpm -> RR = 0.8s
            clean_ecg += np.exp(-((t - beat_time) ** 2) / (2 * (0.02 ** 2)))

        # Add 50 Hz powerline hum and baseline drift
        noisy = clean_ecg + 0.15 * np.sin(2 * np.pi * 50 * t) + 0.2 * np.sin(2 * np.pi * 0.3 * t)

        filtered = self.ecg_dsp.filter_signal(noisy)
        peaks = self.ecg_dsp.detect_qrs_peaks(filtered)
        hrv = self.ecg_dsp.compute_hrv_metrics(peaks)

        self.assertGreater(len(peaks), 3)
        self.assertGreater(hrv["heart_rate_bpm"], 60.0)
        self.assertLess(hrv["heart_rate_bpm"], 95.0)

    def test_hospital_capacity_forecaster(self):
        res = self.hospital_forecaster.forecast_7_day(
            current_occupied_beds=380,
            current_occupied_icu=28
        )
        self.assertEqual(len(res["7_day_projected_general_beds"]), 7)
        self.assertEqual(len(res["7_day_projected_icu_beds"]), 7)
        self.assertIn("surge_status", res)

    def test_pharmacy_demand_predictor(self):
        res = self.pharmacy_demand.predict_demand_and_stockout(
            medicine_name="Napa 500mg",
            current_stock_units=40,
            daily_dispensed_history=[20, 25, 18, 22, 24, 20, 26]
        )
        self.assertEqual(res["medicine_name"], "Napa 500mg")
        self.assertIn("CRITICAL", res["stock_out_risk_level"])
        self.assertGreater(res["recommended_order_quantity"], 100)

if __name__ == "__main__":
    unittest.main()
