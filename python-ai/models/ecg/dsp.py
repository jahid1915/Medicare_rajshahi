import numpy as np
from scipy import signal
from typing import Dict, Any, List, Tuple

class ECGSignalProcessor:
    """
    Biomedical digital signal processing (DSP) pipeline for ambulatory single-lead ECG.
    Performs baseline wander removal, 50 Hz notch filtering, Pan-Tompkins QRS detection,
    and Heart Rate Variability (HRV) metrics extraction.
    """
    def __init__(self, sampling_rate_hz: int = 500):
        self.fs = sampling_rate_hz

    def filter_signal(self, raw_signal: np.ndarray) -> np.ndarray:
        """
        Applies a 4th-order Butterworth bandpass filter (0.5 Hz - 45 Hz)
        followed by an IIR notch filter at 50 Hz (powerline interference).
        """
        # Bandpass filter (0.5 - 45 Hz)
        nyq = 0.5 * self.fs
        low = 0.5 / nyq
        high = 45.0 / nyq
        b_band, a_band = signal.butter(4, [low, high], btype="band")
        filtered = signal.filtfilt(b_band, a_band, raw_signal)

        # 50 Hz notch filter
        notch_freq = 50.0
        q_factor = 30.0
        b_notch, a_notch = signal.iirnotch(notch_freq / nyq, q_factor)
        filtered = signal.filtfilt(b_notch, a_notch, filtered)

        return filtered

    def detect_qrs_peaks(self, filtered_signal: np.ndarray) -> np.ndarray:
        """
        Pan-Tompkins style derivative, squaring, and moving window integration
        for robust R-peak detection.
        """
        # 1. Five-point derivative
        diff = np.diff(filtered_signal)
        # 2. Squaring function
        squared = diff ** 2
        # 3. Moving window integrator (~150 ms window)
        window_len = int(0.15 * self.fs)
        integrated = np.convolve(squared, np.ones(window_len) / window_len, mode="same")

        # Peak picking with adaptive threshold
        min_distance = int(0.25 * self.fs)  # Max heart rate ~240 bpm
        threshold = 0.35 * np.max(integrated)
        peaks, _ = signal.find_peaks(integrated, height=threshold, distance=min_distance)
        return peaks

    def compute_hrv_metrics(self, r_peaks: np.ndarray) -> Dict[str, float]:
        """
        Calculates Mean Heart Rate (bpm), SDNN (ms), and RMSSD (ms).
        """
        if len(r_peaks) < 2:
            return {"heart_rate_bpm": 0.0, "sdnn_ms": 0.0, "rmssd_ms": 0.0, "total_beats": len(r_peaks)}

        # RR intervals in milliseconds
        rr_intervals = np.diff(r_peaks) / self.fs * 1000.0  # ms

        # Mean heart rate
        mean_rr_sec = np.mean(rr_intervals) / 1000.0
        heart_rate_bpm = 60.0 / mean_rr_sec if mean_rr_sec > 0 else 0.0

        # SDNN (Standard Deviation of NN intervals)
        sdnn_ms = float(np.std(rr_intervals))

        # RMSSD (Root Mean Square of Successive Differences)
        diff_rr = np.diff(rr_intervals)
        rmssd_ms = float(np.sqrt(np.mean(diff_rr ** 2))) if len(diff_rr) > 0 else 0.0

        return {
            "heart_rate_bpm": round(float(heart_rate_bpm), 1),
            "sdnn_ms": round(sdnn_ms, 2),
            "rmssd_ms": round(rmssd_ms, 2),
            "total_beats": int(len(r_peaks))
        }

    def assess_signal_quality(self, raw_signal: np.ndarray, accel_magnitude: np.ndarray = None) -> Dict[str, Any]:
        """
        Computes Signal Quality Index (SQI) and flags motion artifacts.
        """
        std_val = float(np.std(raw_signal))
        # Zero-signal or rail-clipping detection
        is_clipped = bool(np.max(np.abs(raw_signal)) > 4.5 or std_val < 0.01)

        motion_detected = False
        motion_level = 0.0
        if accel_magnitude is not None and len(accel_magnitude) > 0:
            # High variance in acceleration indicates vigorous physical movement
            accel_std = float(np.std(accel_magnitude))
            motion_level = round(accel_std, 3)
            if accel_std > 0.45:
                motion_detected = True

        sqi = 0.95
        if is_clipped:
            sqi -= 0.50
        if motion_detected:
            sqi -= 0.30

        return {
            "sqi_score": round(max(0.1, min(1.0, sqi)), 2),
            "is_acceptable_quality": sqi >= 0.60,
            "motion_artifact_flag": motion_detected,
            "motion_intensity": motion_level
        }

