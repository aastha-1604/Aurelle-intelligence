# Aurelle Intelligence

Business analytics dashboard for jewellery inventory, sales, trends, and ML-assisted demand and restocking recommendations. Includes demo CSVs, browser-based CSV/Excel uploads, and a FastAPI service that returns precomputed forecasts from the included trained model and synthetic sales data. It is separate from the live RFID customer dashboard.

## Deployed application: https://aurelle-intelligence.onrender.com

## Local development

Backend (from `backend`): `python -m pip install -r requirements.txt`, then `python -m uvicorn main:app --host 127.0.0.1 --port 8002`.
Frontend (from repository root): `npm ci`, then `npm run dev`. The default ML URL is `http://127.0.0.1:8002`.

## Render deployment

1. Push the repository to GitHub, excluding generated dependencies and local environment files.
2. Create a Python Web Service with root directory `backend`, build command `pip install -r requirements.txt`, and start command `uvicorn main:app --host 0.0.0.0 --port $PORT`. Health path: `/`.
3. Verify `/api/ml/forecast` and `/api/ml/metrics` on the new HTTPS service URL.
4. Create a Static Site from the same repo, root directory blank, build command `npm ci && npm run build`, publish directory `dist`. Set `VITE_ML_API_URL` to the ML service HTTPS origin (no endpoint path).
5. Add a static site rewrite from `/*` to `/index.html`.
6. In the ML service environment set `ALLOWED_ORIGINS` to the static site's HTTPS origin. Append any custom frontend domain separated by a comma, with no trailing slash. Redeploy backend.

## Data and model limitations

The backend serves saved forecast CSV data rather than running inference per request. Model name comes from saved evaluation metrics. The included forecast is for 2026-11-16 and is based on synthetic data. Model artifacts and training scripts are retained; training has separate library requirements (scikit-learn, joblib, numpy, pandas, xgboost, matplotlib). This dashboard does not currently connect to live RFID inventory. Public deployment is intended for demonstration data only; there is no authentication.
