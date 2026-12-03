"""CardioAI educational ECG analysis API.

This service provides descriptive ECG signal processing and optional
beat-level machine-learning inference. It is not a medical device.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from scipy.signal import butter, find_peaks, sosfiltfilt

ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = Path(os.getenv("CARDIOAI_MODEL_PATH", ROOT / "models" / "beat_classifier.joblib"))
MAX_SAMPLES = int(os.getenv("CARDIOAI_MAX_SAMPLES", "200000"))
MIN_FS, MAX_FS = 50.0, 2000.0

app = FastAPI(
    title="CardioAI Research API",
    version="0.1.0",
    description="Educational ECG signal processing and experimental beat classification.",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("CARDIOAI_ALLOWED_ORIGINS", "*").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

_model: Any | None = None
_model_error: str | None = None


class SignalRequest(BaseModel):
    samples: list[float] = Field(min_length=50, max_length=MAX_SAMPLES)
    sampling_rate: float = Field(ge=MIN_FS, le=MAX_FS)

    @field_validator("samples")
    @classmethod
    def finite_samples(cls, values: list[float]) -> list[float]:
        array = np.asarray(values, dtype=float)
        if not np.isfinite(array).all():
            raise ValueError("All ECG samples must be finite numbers.")
        if np.ptp(array) <= 1e-12:
            raise ValueError("The signal is constant and cannot be analyzed.")
        return values


def load_model() -> None:
    global _model, _model_error
    if not MODEL_PATH.is_file():
        _model, _model_error = None, "No trained model artifact is installed."
        return
    try:
        _model = joblib.load(MODEL_PATH)
        _model_error = None
    except Exception as exc:  # Keep the API alive for signal-only analysis.
        _model, _model_error = None, f"Model could not be loaded: {type(exc).__name__}"


@app.on_event("startup")
def startup() -> None:
    load_model()


def process_signal(samples: list[float] | np.ndarray, fs: float) -> dict[str, Any]:
    """Filter a single-lead ECG and estimate R peaks and RR summary values."""
    x = np.asarray(samples, dtype=float)
    if x.ndim != 1 or x.size < 50 or not np.isfinite(x).all():
        raise ValueError("Provide at least 50 finite, one-dimensional samples.")
    if not MIN_FS <= fs <= MAX_FS:
        raise ValueError(f"Sampling rate must be between {MIN_FS:g} and {MAX_FS:g} Hz.")

    # A conservative band-pass removes slow baseline drift and high-frequency noise.
    low = max(0.5, 0.5)
    high = min(40.0, fs * 0.45)
    if high <= low:
        raise ValueError("Sampling rate is too low for the requested filter.")
    sos = butter(3, [low, high], btype="bandpass", fs=fs, output="sos")
    try:
        filtered = sosfiltfilt(sos, x)
    except ValueError:
        # Very short signals can be shorter than filtfilt's padding requirement.
        filtered = x - np.mean(x)

    # Use a squared derivative integration envelope, then refine each peak
    # to the local maximum absolute ECG deflection.
    derivative = np.diff(filtered, prepend=filtered[0])
    energy = derivative * derivative
    win = max(1, int(0.10 * fs))
    envelope = np.convolve(energy, np.ones(win) / win, mode="same")
    distance = max(1, int(0.25 * fs))
    med = float(np.median(envelope))
    mad = float(np.median(np.abs(envelope - med))) + 1e-12
    candidates, _ = find_peaks(envelope, distance=distance, height=med + 3.0 * mad)

    refine = max(1, int(0.08 * fs))
    peaks: list[int] = []
    for candidate in candidates:
        left, right = max(0, candidate - refine), min(x.size, candidate + refine + 1)
        local = left + int(np.argmax(np.abs(filtered[left:right])))
        if not peaks or local - peaks[-1] >= distance:
            peaks.append(local)
        elif abs(filtered[local]) > abs(filtered[peaks[-1]]):
            peaks[-1] = local

    rr_ms = (np.diff(peaks) / fs * 1000.0).tolist()
    mean_rr = float(np.mean(rr_ms)) if rr_ms else None
    rr_sd = float(np.std(rr_ms, ddof=1)) if len(rr_ms) > 1 else None
    return {
        "sampling_rate": fs,
        "sample_count": int(x.size),
        "duration_seconds": float(x.size / fs),
        "filtered_samples": filtered.tolist(),
        "r_peaks": peaks,
        "r_peak_count": len(peaks),
        "rr_intervals_ms": rr_ms,
        "mean_rr_ms": mean_rr,
        "rr_sd_ms": rr_sd,
        "estimated_heart_rate_bpm": float(60000.0 / mean_rr) if mean_rr and mean_rr > 0 else None,
        "warning": "Research estimate only. Peak detection can fail on noisy, inverted, multi-lead, or atypical ECG signals.",
    }


@app.get("/")
def root() -> dict[str, str]:
    return {"name": "CardioAI Research API", "docs": "/docs", "status": "/api/status"}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/status")
def status() -> dict[str, Any]:
    if _model is None and MODEL_PATH.is_file() and _model_error:
        load_model()
    return {
        "status": "online",
        "model_loaded": _model is not None,
        "model_error": _model_error,
        "model_path_configured": str(MODEL_PATH),
        "max_samples": MAX_SAMPLES,
        "warning": "Educational research API; not for diagnosis or treatment decisions.",
    }


@app.post("/api/analyze")
def analyze(payload: SignalRequest) -> dict[str, Any]:
    try:
        return process_signal(payload.samples, payload.sampling_rate)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/predict-beats")
def predict_beats(payload: SignalRequest) -> dict[str, Any]:
    if _model is None:
        raise HTTPException(
            status_code=503,
            detail="No trained backend model is installed. Run backend/scripts/train_model.py first.",
        )
    try:
        analysis = process_signal(payload.samples, payload.sampling_rate)
        peaks = analysis["r_peaks"]
        if not peaks:
            return {"predictions": [], "warning": analysis["warning"]}
        features = extract_beat_features(np.asarray(analysis["filtered_samples"]), peaks, payload.sampling_rate)
        if not features:
            return {"predictions": [], "warning": analysis["warning"]}
        probabilities = _model.predict_proba(np.asarray(features))
        classes = list(_model.classes_)
        predictions = []
        for peak, probs in zip(valid_peaks, probabilities):
            best = int(np.argmax(probs))
            predictions.append({
                "sample_index": int(peak),
                "class_name": str(classes[best]),
                "probabilities": {str(label): float(prob) for label, prob in zip(classes, probs)},
            })
        return {"predictions": predictions, "warning": analysis["warning"], "model_classes": [str(c) for c in classes]}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


def extract_beat_features(signal: np.ndarray, peaks: list[int], fs: float) -> tuple[list[list[float]], list[int]]:
    """Match the training script's 181-point normalized morphology + RR features."""
    radius = int(round(0.25 * fs))
    if radius < 4:
        return [], []
    rr = np.diff(peaks) / fs if len(peaks) > 1 else np.array([])
    out: list[list[float]] = []
    valid_peaks: list[int] = []
    for index, peak in enumerate(peaks):
        left, right = peak - radius, peak + radius + 1
        if left < 0 or right > signal.size:
            continue
        segment = signal[left:right]
        segment = np.interp(
            np.linspace(0.0, 1.0, 181),
            np.linspace(0.0, 1.0, segment.size),
            segment,
        )
        scale = float(np.std(segment))
        if scale < 1e-9:
            continue
        segment = (segment - float(np.mean(segment))) / scale
        previous_rr = float(rr[index - 1]) if index > 0 else float(np.median(rr)) if len(rr) else 0.8
        next_rr = float(rr[index]) if index < len(rr) else float(np.median(rr)) if len(rr) else 0.8
        out.append([*segment.tolist(), previous_rr, next_rr])
        valid_peaks.append(int(peak))
    return out, valid_peaks
