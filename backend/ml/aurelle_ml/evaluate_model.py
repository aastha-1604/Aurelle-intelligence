
from pathlib import Path
import pandas as pd
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parent

predictions = pd.read_csv(
    ROOT / "holdout_predictions.csv",
    parse_dates=["week_start"]
)

comparison = pd.read_csv(ROOT / "model_comparison.csv")

# 1. Actual vs Predicted Weekly Sales
weekly = predictions.groupby("week_start")[
    ["units_sold", "predicted_units"]
].sum()

plt.figure(figsize=(10, 5))
plt.plot(
    weekly.index,
    weekly["units_sold"],
    marker="o",
    label="Actual Sales"
)
plt.plot(
    weekly.index,
    weekly["predicted_units"],
    marker="o",
    label="Predicted Sales"
)
plt.title("Actual vs Predicted Weekly Jewellery Sales")
plt.xlabel("Week")
plt.ylabel("Total Units Sold")
plt.legend()
plt.grid(alpha=0.3)
plt.tight_layout()
plt.savefig(ROOT / "actual_vs_predicted.png", dpi=200)
plt.show()

# 2. Model Comparison
comparison = comparison.sort_values("MAE")

plt.figure(figsize=(10, 5))
plt.barh(comparison["model"], comparison["MAE"])
plt.xlabel("Mean Absolute Error")
plt.title("ML Model Comparison - Validation MAE")
plt.gca().invert_yaxis()
plt.tight_layout()
plt.savefig(ROOT / "model_comparison.png", dpi=200)
plt.show()

# 3. Prediction Error Distribution
errors = (
    predictions["units_sold"] -
    predictions["predicted_units"]
)

plt.figure(figsize=(9, 5))
plt.hist(errors, bins=20, edgecolor="black")
plt.axvline(0, linestyle="--", label="Zero Error")
plt.xlabel("Actual - Predicted Units")
plt.ylabel("Frequency")
plt.title("Prediction Error Distribution")
plt.legend()
plt.tight_layout()
plt.savefig(ROOT / "prediction_errors.png", dpi=200)
plt.show()

print("All three evaluation graphs generated successfully.")
