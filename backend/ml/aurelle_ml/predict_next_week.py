
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

# ============================================================
# 1. FILE PATHS
# ============================================================

ROOT = Path(__file__).resolve().parent

MODEL_PATH = ROOT / "jewellery_demand_model.joblib"
DATA_PATH = ROOT / "jewellery_weekly_sales_2026_synthetic.csv"
OUTPUT_PATH = ROOT / "next_week_forecast.csv"

# ============================================================
# 2. LOAD TRAINED MODEL AND HISTORICAL DATA
# ============================================================

bundle = joblib.load(MODEL_PATH)

df = pd.read_csv(
    DATA_PATH,
    parse_dates=["week_start"]
)

df = df.sort_values(
    ["article_id", "week_start"]
).reset_index(drop=True)

print("Loaded trained model:", bundle["model_name"])
print("Historical records:", len(df))

# ============================================================
# 3. IDENTIFY NEXT FORECAST WEEK
# ============================================================

latest_week = df["week_start"].max()

next_week = latest_week + pd.Timedelta(days=7)

print("Latest historical week:", latest_week.date())
print("Forecast week:", next_week.date())

# ============================================================
# 4. GET LATEST RECORD FOR EACH JEWELLERY ARTICLE
# ============================================================

latest = (
    df.groupby("article_id")
    .tail(1)
    .copy()
    .reset_index(drop=True)
)

latest["week_start"] = next_week

# ============================================================
# 5. CREATE HISTORICAL LAG FEATURES
# ============================================================

sales_history = (
    df.groupby("article_id")["units_sold"]
    .apply(list)
    .to_dict()
)

def calculate_features(article_id):

    history = sales_history.get(article_id, [])

    if len(history) < 4:
        raise ValueError(
            f"Not enough historical data for {article_id}. "
            "At least 4 weeks are required."
        )

    lag_1 = float(history[-1])
    lag_2 = float(history[-2])
    lag_3 = float(history[-3])
    lag_4 = float(history[-4])

    rolling_mean_3 = float(
        np.mean(history[-3:])
    )

    rolling_mean_4 = float(
        np.mean(history[-4:])
    )

    rolling_std_4 = float(
        np.std(history[-4:], ddof=1)
    )

    demand_trend = (
        rolling_mean_3 - rolling_mean_4
    )

    demand_change = lag_1 - lag_2

    return pd.Series({
        "lag_1": lag_1,
        "lag_2": lag_2,
        "lag_3": lag_3,
        "lag_4": lag_4,
        "rolling_mean_3": rolling_mean_3,
        "rolling_mean_4": rolling_mean_4,
        "rolling_std_4": rolling_std_4,
        "demand_trend": demand_trend,
        "demand_change": demand_change
    })


historical_features = latest["article_id"].apply(
    calculate_features
)

latest = pd.concat(
    [
        latest.reset_index(drop=True),
        historical_features.reset_index(drop=True)
    ],
    axis=1
)

# ============================================================
# 6. CREATE SEASONAL FEATURES
# ============================================================

latest["month"] = next_week.month

latest["week_of_year"] = int(
    next_week.isocalendar().week
)

latest["month_sin"] = np.sin(
    2 * np.pi * latest["month"] / 12
)

latest["month_cos"] = np.cos(
    2 * np.pi * latest["month"] / 12
)

latest["week_sin"] = np.sin(
    2 * np.pi * latest["week_of_year"] / 52
)

latest["week_cos"] = np.cos(
    2 * np.pi * latest["week_of_year"] / 52
)

# ============================================================
# 7. SET NEXT-WEEK BUSINESS ASSUMPTIONS
# ============================================================

# Assume no promotion or discount next week.
# These values can later come from business inputs.

latest["promotion_flag"] = 0
latest["discount_pct"] = 0

# ============================================================
# 8. VALIDATE MODEL FEATURES
# ============================================================

required_features = bundle["features"]

missing_features = [
    feature
    for feature in required_features
    if feature not in latest.columns
]

if missing_features:
    raise ValueError(
        f"Missing model features: {missing_features}"
    )

print("All required model features are available.")

# ============================================================
# 9. GENERATE ML PREDICTIONS
# ============================================================

model_name = bundle["model_name"]

if model_name == "previous_week_baseline":

    predictions = latest["lag_1"].to_numpy()

elif model_name == "training_mean_baseline":

    predictions = np.full(
        len(latest),
        df["units_sold"].mean()
    )

else:

    model = bundle["pipeline"]

    predictions = model.predict(
        latest[required_features]
    )

# Prevent negative demand forecasts.
predictions = np.maximum(
    0,
    np.asarray(predictions)
)

latest["predicted_units_next_week"] = (
    predictions.round(2)
)

# ============================================================
# 10. SAVE NEXT-WEEK FORECAST
# ============================================================

forecast = latest[
    [
        "week_start",
        "article_id",
        "name",
        "predicted_units_next_week"
    ]
].copy()

forecast = forecast.sort_values(
    "article_id"
)

forecast.to_csv(
    OUTPUT_PATH,
    index=False
)

# ============================================================
# 11. DISPLAY FORECAST RESULTS
# ============================================================

print("\nNEXT-WEEK JEWELLERY DEMAND FORECAST")
print("=" * 55)

print(
    forecast.to_string(index=False)
)

print("\nForecast generated successfully!")

print("Forecast week:", next_week.date())

print("Products forecasted:", len(forecast))

print(
    "Total predicted demand:",
    round(
        forecast["predicted_units_next_week"].sum(),
        2
    ),
    "units"
)

print("Saved forecast to:", OUTPUT_PATH)
