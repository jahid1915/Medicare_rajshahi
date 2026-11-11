import os
import argparse
import json
import pandas as pd
from common.logging import get_logger
from common.metrics import compute_classification_metrics
from models.clinical_risk.ckd_model import CKDRiskModel

logger = get_logger("ckd_eval")

def evaluate_model(model_path: str = "artifacts/ckd/ckd_model_v1.pkl", data_path: str = "datasets/ckd_cohort_benchmark.csv"):
    logger.info(f"Loading CKD model artifact from {model_path}...")
    model = CKDRiskModel.load(model_path)

    logger.info(f"Loading benchmark test cohort from {data_path}...")
    df = pd.read_csv(data_path)

    # Use the test partition (e.g. last 20% by patient_id)
    test_df = df.tail(int(len(df) * 0.2))

    X_test = model.preprocessor.transform(test_df)
    y_test = test_df["has_ckd"].to_numpy()

    logger.info("Computing predictions on benchmark cohort...")
    y_pred_proba = model.predict_proba(X_test)
    metrics = compute_classification_metrics(y_test, y_pred_proba)

    print("\n=======================================================")
    print("      NIRAMOY CKD RISK SCREENER EVALUATION REPORT      ")
    print("=======================================================")
    for k, v in metrics.items():
        print(f"  {k.ljust(28)} : {v:.4f}")
    print("=======================================================\n")

    return metrics

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate CKD Model Artifact")
    parser.add_argument("--model", type=str, default="artifacts/ckd/ckd_model_v1.pkl")
    parser.add_argument("--data", type=str, default="datasets/ckd_cohort_benchmark.csv")
    args = parser.parse_args()
    evaluate_model(args.model, args.data)

