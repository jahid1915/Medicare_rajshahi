import numpy as np
import pandas as pd
from typing import Tuple, List, Dict, Any

def patient_train_test_split(
    df: pd.DataFrame,
    patient_id_col: str,
    test_size: float = 0.2,
    random_state: int = 42
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Enforces strict patient-level separation to eliminate record leakage across splits.
    All records belonging to a given patient will remain exclusively in either train or test.
    """
    unique_patients = df[patient_id_col].unique()
    rng = np.random.RandomState(random_state)
    rng.shuffle(unique_patients)

    n_test = int(len(unique_patients) * test_size)
    test_patients = set(unique_patients[:n_test])

    train_mask = ~df[patient_id_col].isin(test_patients)
    test_mask = df[patient_id_col].isin(test_patients)

    train_df = df[train_mask].copy()
    test_df = df[test_mask].copy()

    # Sanity assertion
    overlap = set(train_df[patient_id_col]).intersection(set(test_df[patient_id_col]))
    if len(overlap) > 0:
        raise ValueError(f"Patient leakage detected: {len(overlap)} patients overlap between train and test!")

    return train_df, test_df

class ClinicalDataPreprocessor:
    """
    Preprocesses tabular clinical datasets with train-fit imputation statistics
    to prevent data leakage into evaluation or test sets.
    """
    def __init__(self, feature_cols: List[str]):
        self.feature_cols = feature_cols
        self.impute_values: Dict[str, float] = {}
        self.scales: Dict[str, Dict[str, float]] = {}
        self.is_fitted = False

    def fit(self, df: pd.DataFrame):
        for col in self.feature_cols:
            if col in df.columns:
                val = float(df[col].median(skipna=True))
                self.impute_values[col] = val if not np.isnan(val) else 0.0
                mean_val = float(df[col].mean(skipna=True))
                std_val = float(df[col].std(skipna=True))
                self.scales[col] = {"mean": mean_val, "std": std_val if std_val > 0 else 1.0}
        self.is_fitted = True
        return self

    def transform(self, df: pd.DataFrame) -> np.ndarray:
        if not self.is_fitted:
            raise RuntimeError("ClinicalDataPreprocessor must be fitted on training data before transform!")
        transformed = df.copy()
        for col in self.feature_cols:
            if col in transformed.columns:
                transformed[col] = transformed[col].fillna(self.impute_values.get(col, 0.0))
            else:
                transformed[col] = self.impute_values.get(col, 0.0)
        return transformed[self.feature_cols].to_numpy(dtype=np.float32)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "feature_cols": self.feature_cols,
            "impute_values": self.impute_values,
            "scales": self.scales,
            "is_fitted": self.is_fitted
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]):
        instance = cls(data["feature_cols"])
        instance.impute_values = data.get("impute_values", {})
        instance.scales = data.get("scales", {})
        instance.is_fitted = data.get("is_fitted", False)
        return instance

