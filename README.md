# CardioAI — ECG Intelligence Lab

An educational research project exploring ECG signal processing and machine learning. It contains a responsive bilingual-ready web interface (English copy, Dark/Light themes), a Python FastAPI backend, and a reproducible baseline training workflow using PhysioNet's MIT-BIH Arrhythmia Database.

## Project structure

```text
CardioAI/
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   └── main.py
│   ├── scripts/
│   │   └── train_model.py
│   ├── models/              # trained model artifact is generated here
│   ├── reports/             # evaluation report is generated here
│   ├── requirements.txt
│   └── README.md
├── .gitignore
└── LICENSE
```

## Run the website
Open `frontend/index.html` in a browser, or use VS Code Live Server. The static frontend works without a backend for sample visualization, CSV upload, and browser-side peak analysis.

## Run the backend
See [`backend/README.md`](backend/README.md). Quick start:

```bash
cd backend
python -m venv .venv
# activate the environment
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Train a real baseline model
From `backend/` run:

```bash
python scripts/train_model.py
```

This downloads MIT-BIH through WFDB, extracts annotated beat segments, maps beat symbols to five broad categories, trains a Random Forest baseline and writes the model plus an evaluation JSON report. Training is not performed by GitHub Pages.

## Connect frontend and backend
Set your deployed API base URL in `frontend/config.js`:

```js
window.CARDIOAI_API_URL = "https://YOUR-API-HOST";
```

The frontend calls `/api/status`, `/api/analyze`, and `/api/predict-beats` when an API URL is configured.

The API status is displayed in the interface. The static frontend's current upload workflow performs local descriptive analysis; for beat-level inference, POST the signal to `/api/predict-beats` using the API docs or a future upload integration. The backend endpoint refuses prediction if no trained model artifact exists.

## Deploy frontend to GitHub Pages
1. Create a public repository named `cardioai-ecg`.
2. Upload the entire project, preserving the `frontend/` and `backend/` folders.
3. The included GitHub Actions workflow publishes the `frontend/` folder automatically.
4. In the repository, open **Settings → Pages** and set the source to **GitHub Actions**.
5. Push to `main`; the workflow builds and deploys the static website.

GitHub Pages hosts static files only. It does not run FastAPI or train Python models. Deploy the backend separately to a Python-capable host, then configure `CARDIOAI_API_URL` as described above. Restrict CORS to your actual frontend origin before production use.

## Research and safety
- Dataset: [MIT-BIH Arrhythmia Database](https://physionet.org/content/mitdb/1.0.0/)
- Library: [WFDB Python](https://wfdb.readthedocs.io/)
- The website's sample waveform is synthetic and illustrative.
- The initial browser-side R-peak logic is a heuristic.
- The model script is a baseline educational experiment, not a clinically validated diagnostic system.
- Do not use the project for medical decisions.

## Suggested extensions
- Add patient-level validation and external test datasets.
- Compare Random Forest, SVM, and 1D CNN models.
- Add per-class precision, recall, F1 and normalized confusion matrix visualizations.
- Add baseline wander and power-line interference demonstrations.
- Add secure upload, file-size limits, authentication and restricted CORS before public backend deployment.
