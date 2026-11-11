import numpy as np
import pickle
from typing import Dict, Any, List
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.calibration import CalibratedClassifierCV
from common.preprocessing import ClinicalDataPreprocessor

class CKDRiskModel:
    """
    Early Chronic Kidney Disease (CKD) risk screening model designed for
    low-resource primary care settings with minimal clinical features.
    """
    def __init__(self, feature_cols: List[str] = None):
        self.feature_cols = feature_cols or [
            "age",
            "systolic_bp",
            "diastolic_bp",
            "bmi",
            "fasting_blood_glucose",
            "urine_albumin_dipstick",
            "serum_creatinine",
            "history_hypertension"
        ]
        self.preprocessor = ClinicalDataPreprocessor(self.feature_cols)
        self.base_estimator = GradientBoostingClassifier(
            n_estimators=150,
            learning_rate=0.05,
            max_depth=4,
            random_state=42
        )
        self.calibrated_model = None
        self.is_trained = False

    def fit(self, X_train: np.ndarray, y_train: np.ndarray):
        # Fit calibrated classifier using isotonic regression
        self.calibrated_model = CalibratedClassifierCV(
            estimator=self.base_estimator,
            method="isotonic",
            cv=3
        )
        self.calibrated_model.fit(X_train, y_train)
        self.is_trained = True
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        if not self.is_trained or self.calibrated_model is None:
            raise RuntimeError("CKDRiskModel must be trained before calling predict_proba!")
        return self.calibrated_model.predict_proba(X)[:, 1]

    def score_patient(self, patient_features: Dict[str, Any]) -> Dict[str, Any]:
        """
        Infers calibrated risk probability and qualitative tier for an individual patient.
        """
        import pandas as pd
        df = pd.DataFrame([patient_features])
        X = self.preprocessor.transform(df)
        prob = float(self.predict_proba(X)[0])

        if prob >= 0.40:
            tier = "HIGH_RISK"
            action = "Recommend formal nephrology review, confirmatory serum creatinine, eGFR, and quantitative urine ACR within 2-4 weeks."
        elif prob >= 0.15:
            tier = "MODERATE_RISK"
            action = "Schedule clinical follow-up, repeat urine dipstick, and conduct lifestyle counseling (low sodium, blood pressure control)."
        else:
            tier = "LOW_RISK"
            action = "Routine annual health screening. Maintain healthy diet, adequate hydration, and blood pressure surveillance."

        # Key driving factors
        contributing_factors = []
        if patient_features.get("urine_albumin_dipstick", 0) > 0:
            contributing_factors.append("Presence of proteinuria / urine albumin")
        if patient_features.get("systolic_bp", 120) >= 140 or patient_features.get("diastolic_bp", 80) >= 90:
            contributing_factors.append("Hypertensive blood pressure range")
        if patient_features.get("fasting_blood_glucose", 5.5) >= 7.0:
            contributing_factors.append("Impaired fasting glucose / hyperglycemia")
        if patient_features.get("age", 30) >= 60:
            contributing_factors.append("Age-related renal risk factor (age >= 60)")

        return {
            "model_version": "1.0.0",
            "ckd_risk_probability": round(prob, 4),
            "percentage": f"{round(prob * 100, 1)}%",
            "risk_tier": tier,
            "clinical_action": action,
            "key_contributing_factors": contributing_factors,
            "disclaimer": "⚠️ AI Pre-Diagnostic Screening Tool — Not a definitive medical diagnosis. Must be confirmed with laboratory eGFR and clinical nephrology examination."
        }

    def save(self, filepath: str):
        with open(filepath, "wb") as f:
            pickle.dump({
                "feature_cols": self.feature_cols,
                "preprocessor": self.preprocessor.to_dict(),
                "calibrated_model": self.calibrated_model,
                "is_trained": self.is_trained
            }, f)

    @classmethod
    def load(cls, filepath: str):
        with open(filepath, "rb") as f:
            data = pickle.load(f)
        instance = cls(data["feature_cols"])
        instance.preprocessor = ClinicalDataPreprocessor.from_dict(data["preprocessor"])
        instance.calibrated_model = data["calibrated_model"]
        instance.is_trained = data["is_trained"]
        return instance

