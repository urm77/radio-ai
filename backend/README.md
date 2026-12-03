# CardioAI backend

Educational FastAPI service for ECG signal analysis and optional experimental beat classification.

## Run locally

Python 3.10+ is recommended.

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/docs for interactive API documentation.

## Endpoints

- `GET /health`: process health check.
- `GET /api/status`: model availability and API status.
- `POST /api/analyze`: filtered ECG signal, R-peak indices, RR intervals, mean RR, SD and estimated BPM.
- `POST /api/predict-beats`: experimental beat-level classification; returns HTTP 503 until a compatible trained artifact exists.

Request body:

```json
{"sampling_rate": 360, "samples": [0.01, 0.03, 0.08, 0.2]}
```

The actual endpoint requires at least 50 finite numeric samples.

## Model

The backend does not silently reuse the browser's `model.json`: its feature pipeline and model artifact must match. Run the training script to produce `models/beat_classifier.joblib` and its report. The initial baseline is a research experiment, not a clinically validated classifier.

## Deployment

Set `CARDIOAI_ALLOWED_ORIGINS` to the exact frontend origin, for example:

```
CARDIOAI_ALLOWED_ORIGINS=https://urm77.github.io
```

Set `CARDIOAI_MODEL_PATH` only when placing a trained artifact outside the default models directory. Never commit private patient data or authentication secrets.
