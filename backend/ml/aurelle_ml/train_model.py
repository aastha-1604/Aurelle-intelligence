
from pathlib import Path
import json
import joblib
import numpy as np
import pandas as pd

from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import (
    RandomForestRegressor,
    GradientBoostingRegressor,
    HistGradientBoostingRegressor
)
from sklearn.tree import DecisionTreeRegressor
from sklearn.linear_model import Ridge
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from xgboost import XGBRegressor


ROOT = Path(__file__).resolve().parent

# ============================================================
# 1. LOAD DATASET
# ============================================================

df = pd.read_csv(
    ROOT / "jewellery_weekly_sales_2026_synthetic.csv",
    parse_dates=["week_start"]
)

df = df.sort_values(
    ["article_id", "week_start"]
).reset_index(drop=True)

# ============================================================
# 2. FEATURE ENGINEERING
# ============================================================

# Historical demand features are calculated separately
# for each jewellery article.

grouped = df.groupby("article_id")["units_sold"]

df["lag_1"] = grouped.shift(1)
df["lag_2"] = grouped.shift(2)
df["lag_3"] = grouped.shift(3)
df["lag_4"] = grouped.shift(4)

# Rolling averages use only earlier weeks.
df["rolling_mean_3"] = (
    df.groupby("article_id")["units_sold"]
    .transform(lambda x: x.shift(1).rolling(3).mean())
)

df["rolling_mean_4"] = (
    df.groupby("article_id")["units_sold"]
    .transform(lambda x: x.shift(1).rolling(4).mean())
)

df["rolling_std_4"] = (
    df.groupby("article_id")["units_sold"]
    .transform(lambda x: x.shift(1).rolling(4).std())
)

# Demand trend: recent average versus older average
df["demand_trend"] = (
    df["rolling_mean_3"] -
    df["rolling_mean_4"]
)

# Recent week-to-week change
df["demand_change"] = (
    df["lag_1"] - df["lag_2"]
)

# Seasonal features
df["month"] = df["week_start"].dt.month
df["week_of_year"] = df["week_start"].dt.isocalendar().week.astype(int)

df["month_sin"] = np.sin(
    2 * np.pi * df["month"] / 12
)

df["month_cos"] = np.cos(
    2 * np.pi * df["month"] / 12
)

df["week_sin"] = np.sin(
    2 * np.pi * df["week_of_year"] / 52
)

df["week_cos"] = np.cos(
    2 * np.pi * df["week_of_year"] / 52
)

# ============================================================
# 3. DEFINE FEATURES
# ============================================================

cat = [
    "article_id",
    "article_type",
    "metal",
    "purity",
    "stone"
]

num = [
    "unit_selling_price_inr",
    "promotion_flag",
    "discount_pct",
    "month",
    "week_of_year",
    "month_sin",
    "month_cos",
    "week_sin",
    "week_cos",
    "lag_1",
    "lag_2",
    "lag_3",
    "lag_4",
    "rolling_mean_3",
    "rolling_mean_4",
    "rolling_std_4",
    "demand_trend",
    "demand_change"
]

features = cat + num

# Remove rows without enough historical data
df = df.dropna(
    subset=["lag_4", "rolling_mean_4"]
).copy()

# ============================================================
# 4. TIME-BASED SPLIT
# ============================================================

weeks = sorted(df["week_start"].unique())

train_end = weeks[-12]
test_start = weeks[-7]

train = df[df.week_start < train_end].copy()

valid = df[
    (df.week_start >= train_end) &
    (df.week_start < test_start)
].copy()

test = df[df.week_start >= test_start].copy()

trainval = df[df.week_start < test_start].copy()

print("Training rows:", len(train))
print("Validation rows:", len(valid))
print("Testing rows:", len(test))

# ============================================================
# 5. PREPROCESSOR
# ============================================================

def preprocessor():
    return ColumnTransformer([
        (
            "cat",
            Pipeline([
                (
                    "impute",
                    SimpleImputer(strategy="most_frequent")
                ),
                (
                    "onehot",
                    OneHotEncoder(
                        handle_unknown="ignore",
                        sparse_output=False
                    )
                )
            ]),
            cat
        ),
        (
            "num",
            Pipeline([
                (
                    "impute",
                    SimpleImputer(strategy="median")
                ),
                (
                    "scale",
                    StandardScaler()
                )
            ]),
            num
        )
    ])


# ============================================================
# 6. ML MODELS
# ============================================================

def models():
    return {
        "linear_regression_ridge": Ridge(
            alpha=10
        ),

        "decision_tree": DecisionTreeRegressor(
            max_depth=5,
            min_samples_leaf=5,
            random_state=42
        ),

        "random_forest": RandomForestRegressor(
            n_estimators=250,
            max_depth=10,
            min_samples_leaf=3,
            random_state=42,
            n_jobs=-1
        ),

        "gradient_boosting": GradientBoostingRegressor(
            n_estimators=200,
            max_depth=2,
            learning_rate=0.05,
            random_state=42
        ),

        "hist_gradient_boosting": HistGradientBoostingRegressor(
            max_iter=200,
            learning_rate=0.05,
            max_leaf_nodes=15,
            random_state=42
        ),

        "xgboost": XGBRegressor(
            n_estimators=250,
            max_depth=3,
            learning_rate=0.05,
            subsample=0.85,
            colsample_bytree=0.9,
            objective="reg:squarederror",
            random_state=42,
            n_jobs=2
        )
    }


# ============================================================
# 7. EVALUATION METRICS
# ============================================================

def score(y, predictions):
    predictions = np.maximum(
        0,
        np.asarray(predictions)
    )

    return {
        "MAE": round(
            float(mean_absolute_error(y, predictions)), 3
        ),
        "RMSE": round(
            float(np.sqrt(mean_squared_error(y, predictions))), 3
        ),
        "R2": round(
            float(r2_score(y, predictions)), 3
        )
    }


# ============================================================
# 8. BASELINE MODELS
# ============================================================

validation = {
    "previous_week_baseline": score(
        valid.units_sold,
        valid.lag_1
    ),

    "training_mean_baseline": score(
        valid.units_sold,
        np.full(
            len(valid),
            train.units_sold.mean()
        )
    )
}

# ============================================================
# 9. TRAIN AND COMPARE ML MODELS
# ============================================================

for name, estimator in models().items():

    print(f"Training {name}...")

    pipeline = Pipeline([
        ("preprocess", preprocessor()),
        ("model", estimator)
    ])

    pipeline.fit(
        train[features],
        train.units_sold
    )

    predictions = pipeline.predict(
        valid[features]
    )

    validation[name] = score(
        valid.units_sold,
        predictions
    )

# ============================================================
# 10. SELECT BEST MODEL
# ============================================================

winner = min(
    validation,
    key=lambda k: validation[k]["MAE"]
)

print("\nBest validation model:", winner)

# ============================================================
# 11. FINAL TRAINING AND TESTING
# ============================================================

if winner == "previous_week_baseline":

    final = None
    pred = test.lag_1.to_numpy()

elif winner == "training_mean_baseline":

    final = None
    pred = np.full(
        len(test),
        trainval.units_sold.mean()
    )

else:

    final = Pipeline([
        ("preprocess", preprocessor()),
        ("model", models()[winner])
    ])

    final.fit(
        trainval[features],
        trainval.units_sold
    )

    pred = final.predict(
        test[features]
    )

# ============================================================
# 12. MODEL EVALUATION REPORT
# ============================================================

report = {
    "dataset_origin": "SIMULATED / SYNTHETIC 2026 — not observed sales",
    "selected_model": winner,
    "selection_criterion": "Lowest validation MAE",
    "rows": len(df),
    "train_rows": len(train),
    "validation_rows": len(valid),
    "test_rows": len(test),
    "validation_metrics": validation,
    "test_metrics": score(
        test.units_sold,
        pred
    ),
    "previous_week_test_metrics": score(
        test.units_sold,
        test.lag_1
    ),
    "test_start": str(
        pd.Timestamp(test_start).date()
    )
}

# ============================================================
# 13. SAVE TRAINED MODEL
# ============================================================

joblib.dump(
    {
        "pipeline": final,
        "features": features,
        "model_name": winner,
        "data_origin": "SIMULATED_2026",
        "feature_version": "lag_rolling_v2"
    },
    ROOT / "jewellery_demand_model.joblib"
)

# ============================================================
# 14. SAVE MODEL METRICS
# ============================================================

(ROOT / "model_metrics.json").write_text(
    json.dumps(report, indent=2)
)

# ============================================================
# 15. SAVE MODEL COMPARISON
# ============================================================

pd.DataFrame([
    {
        "model": name,
        **metrics
    }
    for name, metrics in validation.items()
]).sort_values("MAE").to_csv(
    ROOT / "model_comparison.csv",
    index=False
)

# ============================================================
# 16. SAVE HOLDOUT PREDICTIONS
# ============================================================

out = test[
    [
        "week_start",
        "article_id",
        "name",
        "units_sold"
    ]
].copy()

out["predicted_units"] = np.maximum(
    0,
    pred
).round(2)

out.to_csv(
    ROOT / "holdout_predictions.csv",
    index=False
)

# ============================================================
# 17. DISPLAY RESULTS
# ============================================================

print("\nMODEL EVALUATION RESULTS")
print(json.dumps(report, indent=2))

print("\nModel training completed successfully.")
