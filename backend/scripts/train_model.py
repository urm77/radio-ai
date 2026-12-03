"""Train a research baseline on MIT-BIH with record-wise train/test separation.

This is a reproducible educational baseline, not a clinical algorithm.
MIT-BIH data is downloaded from PhysioNet through WFDB when the script runs.
"""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import wfdb
from scipy.signal import butter, sosfiltfilt\nfrom sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

HERE = Path(__file__).resolve().parents[1]
MODEL_DIR = HERE / "models"
REPORT_DIR = HERE / "reports"
DB = "mitdb"
# Disjoint record groups: test records are never used to fit the model.
TRAIN_RECORDS = [
    "101", "106", "108", "109", "112", "114", "115", "116", "118", "119",
    "201", "203", "205", "207", "208", "209", "215", "220", "223", "230",
]
TEST_RECORDS = [
    "100", "102", "103", "104", "105", "111", "113", "117", "121", "122",
    "200", "202", "210", "212", "213", "214", "219", "221", "222", "228",
]
# AAMI-style broad beat groups. Symbols not listed are excluded.
GROUPS = {
    "N": {"N", "L", "R", "e", "j"},
    "S": {"A", "a", "J", "S"},
    "V": {"V", "E"},
    "F": {"F"},
    "Q": {"Q", "/", "f"},
}
CLASSES = ["N", "S", "V", "F", "Q"]
WINDOW_SECONDS = 0.25
TARGET_POINTS = 181


def beat_features(record_name: str) -> tuple[list[list[float]], list[str]]:
    record = wfdb.rdrecord(record_name, pn_dir=DB, channels=[0])
    annotation = wfdb.rdann(record_name, "atr", pn_dir=DB)
    signal = np.asarray(record.p_signal[:, 0], dtype=float)
    fs = float(record.fs)
    radius = int(round(WINDOW_SECONDS * fs))
    positions = np.asarray(annotation.sample, dtype=int)
    symbols = annotation.symbol
    features: list[list[float]] = []
    labels: list[str] = []

    for i, (position, symbol) in enumerate(zip(positions, symbols)):
        label = next((group for group, members in GROUPS.items() if symbol in members), None)
        if label is None:
            continue
        left, right = position - radius, position + radius + 1
        if left < 0 or right > signal.size:
            continue
        segment = signal[left:right]
        # Fixed-length morphology vector makes records/model sampling consistent.
        old_axis = np.linspace(0.0, 1.0, num=segment.size)
        new_axis = np.linspace(0.0, 1.0, num=TARGET_POINTS)
        segment = np.interp(new_axis, old_axis, segment)
        scale = float(np.std(segment))
        if scale < 1e-9:
            continue
        segment = (segment - float(np.mean(segment))) / scale
        previous_rr = (position - positions[i - 1]) / fs if i > 0 else 0.8
        next_rr = (positions[i + 1] - position) / fs if i + 1 < len(positions) else previous_rr
        features.append([*segment.tolist(), float(previous_rr), float(next_rr)])
        labels.append(label)
    return features, labels


def load_records(names: list[str]) -> tuple[np.ndarray, np.ndarray]:
    all_x: list[list[float]] = []
    all_y: list[str] = []
    for name in names:
        print(f"Downloading/reading MIT-BIH record {name}...")
        x, y = beat_features(name)
        all_x.extend(x)
        all_y.extend(y)
        print(f"  usable beats: {len(y)}")
    if not all_x:
        raise RuntimeError("No usable beats were loaded. Check internet access and WFDB/PhysioNet availability.")
    return np.asarray(all_x, dtype=np.float32), np.asarray(all_y)


def main() -> None:
    if set(TRAIN_RECORDS) & set(TEST_RECORDS):
        raise RuntimeError("Train/test record overlap would cause patient-level leakage.")
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    x_train, y_train = load_records(TRAIN_RECORDS)
    x_test, y_test = load_records(TEST_RECORDS)
    model = make_pipeline(
        StandardScaler(),
        RandomForestClassifier(
            n_estimators=350,
            class_weight="balanced_subsample",
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
    )
    model.fit(x_train, y_train)
    predicted = model.predict(x_test)

    report = classification_report(
        y_test, predicted, labels=CLASSES, output_dict=True, zero_division=0
    )
    matrix = confusion_matrix(y_test, predicted, labels=CLASSES)
    artifact = MODEL_DIR / "beat_classifier.joblib"
    joblib.dump(model, artifact)
    summary = {
        "dataset": "MIT-BIH Arrhythmia Database (mitdb)",
        "train_records": TRAIN_RECORDS,
        "test_records": TEST_RECORDS,
        "record_wise_split": True,
        "feature_description": f"Normalized {TARGET_POINTS}-point beat morphology window plus previous/next RR intervals",
        "class_mapping": {key: sorted(value) for key, value in GROUPS.items()},
        "classes": CLASSES,
        "train_beats": int(len(y_train)),
        "test_beats": int(len(y_test)),
        "accuracy": float(accuracy_score(y_test, predicted)),
        "classification_report": report,
        "confusion_matrix_labels": CLASSES,
        "confusion_matrix": matrix.tolist(),
        "limitations": [
            "Research baseline, not a medical device or diagnostic tool.",
            "Record-wise split is used to reduce leakage; this split is not claimed to be a formal clinical validation.",
            "Single-lead, fixed-window morphology features are simplified and may not generalize to other devices, populations, or sampling rates.",
            "Class imbalance and excluded beat symbols affect reported metrics.",
        ],
    }
    report_path = REPORT_DIR / "evaluation.json"
    report_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Saved model: {artifact}")
    print(f"Saved evaluation: {report_path}")
    print(json.dumps({"accuracy": summary["accuracy"], "classification_report": report}, indent=2))


if __name__ == "__main__":
    main()
