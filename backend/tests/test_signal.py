import numpy as np
import pytest

from app.main import SignalRequest, process_signal


def test_signal_request_rejects_constant_signal():
    with pytest.raises(ValueError):
        SignalRequest(samples=[1.0] * 100, sampling_rate=250)


def test_process_signal_returns_expected_fields():
    fs = 250.0
    t = np.arange(0, 8, 1 / fs)
    signal = 0.03 * np.sin(2 * np.pi * 0.3 * t)
    for beat in np.arange(0.8, 7.5, 1.0):
        signal += np.exp(-0.5 * ((t - beat) / 0.018) ** 2)
    result = process_signal(signal, fs)
    assert result["sample_count"] == len(signal)
    assert "filtered_samples" in result
    assert "r_peaks" in result
    assert "estimated_heart_rate_bpm" in result


def test_process_signal_rejects_invalid_sampling_rate():
    with pytest.raises(ValueError):
        process_signal(np.sin(np.linspace(0, 10, 100)), 10)
