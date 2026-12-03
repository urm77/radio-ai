---
title: CardioAI Research API
emoji: 💓
colorFrom: blue
colorTo: purple
sdk: docker
app_port: 7860
---

# CardioAI Research API

FastAPI backend for the CardioAI educational ECG project.

To deploy on Hugging Face Spaces:
1. Create a new Space and choose **Docker**.
2. Copy the contents of this `backend/` directory into the Space repository root.
3. Leave the model artifact out initially; the signal-analysis API will still work.
4. Add the trained `models/beat_classifier.joblib` artifact only after training and evaluation.
5. Set `CARDIOAI_ALLOWED_ORIGINS=https://urm77.github.io` in Space variables.
6. Copy the running Space URL and set it as `window.CARDIOAI_API_URL` in the website's `config.js`.

Do not upload patient-identifiable ECG data or secrets to the repository.

This is a research/education service, not a medical device.
