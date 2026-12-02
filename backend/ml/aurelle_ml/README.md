# Aurelle Intelligence — 2026 synthetic demand dataset and ML

All generated records are **synthetic**. They do not represent measured 2026 market trends or real sales, and model accuracy on them does not demonstrate real-world accuracy. The 25 article identities/prices are taken from the uploaded Aurelle dashboard demo. Seasonal assumptions (spring weddings, summer softness, autumn festive uplift) are **illustrative assumptions**, not empirically calibrated to 2026.

Dataset covers 2026-01-05 through 2026-11-09 (45 complete Monday–Sunday weeks; 25 articles × 45 weeks = 1125 rows). Historical only through Nov 11, 2026. Product categories are kept as in the dashboard. Random seed fixed for reproducibility. The model predicts next-week units sold, using past 1–2 week sales, product attributes, week/month, and a planned promotion scenario. No leakage from target/revenue/closing stock into features. A chronologically held-out test period is used.

## Run

```bash
pip install pandas numpy scikit-learn joblib
python build_dataset.py
python train_model.py
python predict_next_week.py
```

Generated outputs: `jewellery_weekly_sales_2026_synthetic.csv`, `article_reference_25.csv`, `jewellery_demand_model.joblib`, `model_metrics.json`, `holdout_predictions.csv`, `next_week_forecast.csv`.

## Dashboard integration

For initial demo, the existing React dashboard can import the CSV using its Settings upload, but its existing `weekly_sales.csv` has different semantics and its master inventory summarizes **8 weeks**, so replacing only the weekly sales CSV will create inconsistent totals. Do not overwrite existing CSVs yet. Integrate forecasts via a small FastAPI `/api/ml/forecast` endpoint or import `next_week_forecast.csv` into a new prediction view. Keep RFID data and simulated sales separate.

## Limitations

The model is trained on simulated relationships and has no evidence of predictive accuracy on actual jewellery purchases. There are no actual 2026 trend measurements here. Demand and inventory are simulated independently with weekly replenishment; do not treat stock-out risk as real. Synthetic train/test splits evaluate internal consistency only. 2026 November 16 onward forecasts are scenarios, not observed data.
