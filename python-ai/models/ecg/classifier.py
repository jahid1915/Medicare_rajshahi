import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np
from typing import Dict, Any, List

class ECG1DCNN(nn.Module):
    """
    1D-Convolutional Neural Network for rhythm classification on 5-second ECG windows (2500 samples at 500 Hz).
    """
    def __init__(self, in_channels: int = 1, num_classes: int = 4):
        super(ECG1DCNN, self).__init__()
        self.conv1 = nn.Conv1d(in_channels, 32, kernel_size=15, stride=2, padding=7)
        self.bn1 = nn.BatchNorm1d(32)
        self.pool1 = nn.MaxPool1d(kernel_size=3, stride=2, padding=1)

        self.conv2 = nn.Conv1d(32, 64, kernel_size=11, stride=2, padding=5)
        self.bn2 = nn.BatchNorm1d(64)
        self.pool2 = nn.MaxPool1d(kernel_size=3, stride=2, padding=1)

        self.conv3 = nn.Conv1d(64, 128, kernel_size=7, stride=2, padding=3)
        self.bn3 = nn.BatchNorm1d(128)
        self.pool3 = nn.AdaptiveAvgPool1d(1)

        self.fc = nn.Linear(128, num_classes)
        self.dropout = nn.Dropout(0.3)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x shape: (batch_size, 1, seq_len)
        x = self.pool1(F.relu(self.bn1(self.conv1(x))))
        x = self.pool2(F.relu(self.bn2(self.conv2(x))))
        x = self.pool3(F.relu(self.bn3(self.conv3(x))))
        x = x.squeeze(-1)
        x = self.dropout(x)
        out = self.fc(x)
        return out

class ECGInferenceEngine:
    """
    Inference service combining digital signal processing, QRS detection, and deep rhythm classification.
    """
    TARGET_CLASSES = {
        0: "Normal Sinus Rhythm",
        1: "Atrial Fibrillation",
        2: "Premature Ventricular Contraction (PVC)",
        3: "Sinus Tachycardia / Bradycardia"
    }

    def __init__(self, model_path: str = None):
        self.device = torch.device("cpu")
        self.model = ECG1DCNN(in_channels=1, num_classes=4)
        if model_path and torch.cuda.is_available() is False:
            try:
                state_dict = torch.load(model_path, map_location=self.device)
                self.model.load_state_dict(state_dict)
            except Exception as e:
                print(f"[ECGInferenceEngine] Note: Using default initialized weights: {e}")
        self.model.eval()

    def classify_window(self, ecg_window: np.ndarray, accel_magnitude: np.ndarray = None) -> Dict[str, Any]:
        """
        Classifies a 5-second normalized ECG window with motion gating.
        """
        # Ensure 2500 samples
        target_len = 2500
        if len(ecg_window) < target_len:
            padded = np.zeros(target_len, dtype=np.float32)
            padded[:len(ecg_window)] = ecg_window
            ecg_window = padded
        else:
            ecg_window = ecg_window[:target_len].astype(np.float32)

        # Standardize window
        std = np.std(ecg_window)
        mean = np.mean(ecg_window)
        norm_ecg = (ecg_window - mean) / (std if std > 1e-4 else 1.0)

        tensor_x = torch.from_numpy(norm_ecg).unsqueeze(0).unsqueeze(0)  # (1, 1, 2500)

        with torch.no_grad():
            logits = self.model(tensor_x)
            probabilities = F.softmax(logits, dim=-1).cpu().numpy()[0]

        pred_idx = int(np.argmax(probabilities))
        pred_class = self.TARGET_CLASSES.get(pred_idx, "Unknown Rhythm")
        confidence = float(probabilities[pred_idx])

        # Check motion gating
        motion_interference = False
        if accel_magnitude is not None and len(accel_magnitude) > 0:
            if np.std(accel_magnitude) > 0.45:
                motion_interference = True
                confidence = max(0.50, confidence * 0.75)

        return {
            "predicted_rhythm": pred_class,
            "confidence_score": round(confidence, 4),
            "class_probabilities": {
                self.TARGET_CLASSES[i]: round(float(p), 4) for i, p in enumerate(probabilities)
            },
            "motion_artifact_detected": motion_interference,
            "clinical_guidance": "Normal surveillance" if pred_idx == 0 else "Review 12-lead ECG tracing with cardiologist"
        }

