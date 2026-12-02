
from pathlib import Path
from datetime import datetime, timezone
import json
import os

import pandas as pd

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# ============================================================
# 1. PROJECT PATHS
# ============================================================

ROOT = Path(__file__).resolve().parent
ML = ROOT / "ml" / "aurelle_ml"

MODEL_PATH = ML / "jewellery_demand_model.joblib"
DATA_PATH = ML / "jewellery_weekly_sales_2026_synthetic.csv"
METRICS_PATH = ML / "model_metrics.json"
FORECAST_PATH = ML / "next_week_forecast.csv"

# ============================================================
# 2. FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="Aurelle Intelligence ML API",
    version="2.1"
)

# ============================================================
# 3. CORS CONFIGURATION
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        *[origin.strip().rstrip("/") for origin in os.getenv("ALLOWED_ORIGINS", "").split(",") if origin.strip()]
    ],
    allow_methods=["GET"],
    allow_headers=["*"]
)

# ============================================================
# 4. HOME ENDPOINT
# ============================================================

@app.get("/")
def home():
    return {
        "message": "Aurelle Intelligence ML API",
        "status": "running"
    }

# ============================================================
# 5. ML DEMAND FORECAST ENDPOINT
# ============================================================

@app.get("/api/ml/forecast")
def forecast():

    try:

        # ----------------------------------------------------
        # LOAD SAVED FORECAST
        # ----------------------------------------------------

        if not FORECAST_PATH.exists():
            raise HTTPException(
                status_code=404,
                detail=(
                    "Forecast file not found. "
                    "Run predict_next_week.py first."
                )
            )

        df = pd.read_csv(
            FORECAST_PATH,
            parse_dates=["week_start"]
        )

        # ----------------------------------------------------
        # VALIDATE FORECAST DATA
        # ----------------------------------------------------

        required_columns = [
            "week_start",
            "article_id",
            "name",
            "predicted_units_next_week"
        ]

        missing_columns = [
            column
            for column in required_columns
            if column not in df.columns
        ]

        if missing_columns:
            raise ValueError(
                f"Missing forecast columns: {missing_columns}"
            )

        if df.empty:
            raise ValueError(
                "Forecast CSV is empty."
            )

        df["predicted_units_next_week"] = pd.to_numeric(
            df["predicted_units_next_week"],
            errors="raise"
        )

        if df["predicted_units_next_week"].isna().any():
            raise ValueError(
                "Forecast contains missing prediction values."
            )

        if df["week_start"].isna().any():
            raise ValueError(
                "Forecast contains invalid dates."
            )

        if df["week_start"].nunique() != 1:
            raise ValueError(
                "Forecast CSV contains multiple forecast weeks."
            )

        # ----------------------------------------------------
        # GET FORECAST WEEK
        # ----------------------------------------------------

        forecast_week = df["week_start"].max()

        # ----------------------------------------------------
        # GET TRAINED MODEL INFORMATION
        # ----------------------------------------------------

        # Forecasts are precomputed; model metadata is saved with the training results.
        model_name = json.loads(METRICS_PATH.read_text(encoding="utf-8"))["selected_model"]

        # ----------------------------------------------------
        # FORMAT RESULTS FOR REACT FRONTEND
        # ----------------------------------------------------

        result = df[
            [
                "week_start",
                "article_id",
                "name",
                "predicted_units_next_week"
            ]
        ].sort_values("article_id")

        forecasts = [
            {
                "week_start": row["week_start"].strftime(
                    "%Y-%m-%d"
                ),
                "article_id": str(row["article_id"]),
                "name": str(row["name"]),
                "predicted_units_next_week": float(
                    row["predicted_units_next_week"]
                )
            }
            for _, row in result.iterrows()
        ]

        # ----------------------------------------------------
        # TOTAL PREDICTED DEMAND
        # ----------------------------------------------------

        total_predicted_demand = round(
            float(
                result["predicted_units_next_week"].sum()
            ),
            2
        )

        # ----------------------------------------------------
        # API RESPONSE
        # ----------------------------------------------------

        return {
            "data_origin": "simulated_2026",
            "model_name": model_name,
            "forecast_week": forecast_week.strftime(
                "%Y-%m-%d"
            ),
            "generated_at": datetime.now(
                timezone.utc
            ).isoformat(),
            "total_products": len(forecasts),
            "total_predicted_demand": total_predicted_demand,
            "forecasts": forecasts
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

# ============================================================
# 6. ML MODEL EVALUATION METRICS
# ============================================================

@app.get("/api/ml/metrics")
def metrics():

    try:

        if not METRICS_PATH.exists():
            raise HTTPException(
                status_code=404,
                detail="Model metrics file not found."
            )

        return json.loads(
            METRICS_PATH.read_text(
                encoding="utf-8"
            )
        )

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )
