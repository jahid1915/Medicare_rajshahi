import numpy as np
from sklearn.metrics import (
    roc_auc_score,
    average_precision_score,
    brier_score_loss,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix
)
from typing import Dict, Any

def compute_classification_metrics(y_true: np.ndarray, y_pred_proba: np.ndarray, threshold: float = 0.5) -> Dict[str, Any]:
    """
    Computes rigorous clinical evaluation metrics including discrimination (AUROC, AUPRC)
    and probabilistic calibration (Brier Score, ECE).
    """
    y_true = np.asarray(y_true)
    y_pred_proba = np.asarray(y_pred_proba)
    y_pred_binary = (y_pred_proba >= threshold).astype(int)

    # Confusion Matrix
    cm = confusion_matrix(y_true, y_pred_binary)
    if cm.shape == (2, 2):
        tn, fp, fn, tp = cm.ravel()
        specificity = float(tn / (tn + fp)) if (tn + fp) > 0 else 0.0
    else:
        specificity = 0.0

    # Discrimination metrics
    try:
        auroc = float(roc_auc_score(y_true, y_pred_proba))
    except Exception:
        auroc = 0.5

    try:
        auprc = float(average_precision_score(y_true, y_pred_proba))
    except Exception:
        auprc = float(np.mean(y_true))

    # Calibration metric
    brier = float(brier_score_loss(y_true, y_pred_proba))
    ece = compute_expected_calibration_error(y_true, y_pred_proba)

    return {
        "accuracy": float(accuracy_score(y_true, y_pred_binary)),
        "precision": float(precision_score(y_true, y_pred_binary, zero_division=0)),
        "recall_sensitivity": float(recall_score(y_true, y_pred_binary, zero_division=0)),
        "specificity": specificity,
        "f1_score": float(f1_score(y_true, y_pred_binary, zero_division=0)),
        "auroc": auroc,
        "auprc": auprc,
        "brier_score": brier,
        "expected_calibration_error": ece
    }

def compute_expected_calibration_error(y_true: np.ndarray, y_pred_proba: np.ndarray, n_bins: int = 10) -> float:
    """Computes Expected Calibration Error (ECE) across probability bins."""
    bin_boundaries = np.linspace(0, 1, n_bins + 1)
    ece = 0.0
    n = len(y_true)
    if n == 0:
        return 0.0

    for i in range(n_bins):
        bin_lower = bin_boundaries[i]
        bin_upper = bin_boundaries[i + 1]
        in_bin = (y_pred_proba > bin_lower) & (y_pred_proba <= bin_upper)
        prop_in_bin = np.mean(in_bin)

        if prop_in_bin > 0:
            accuracy_in_bin = np.mean(y_true[in_bin])
            avg_confidence_in_bin = np.mean(y_pred_proba[in_bin])
            ece += np.abs(avg_confidence_in_bin - accuracy_in_bin) * prop_in_bin

    return float(ece)

