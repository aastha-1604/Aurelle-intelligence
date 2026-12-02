
const ML_API_URL = (import.meta.env.VITE_ML_API_URL || 'http://127.0.0.1:8002').replace(/\/$/, '');

export interface JewelleryForecast {
  week_start: string;
  article_id: string;
  name: string;
  predicted_units_next_week: number;
}

export interface ForecastResponse {
  data_origin: string;
  forecast_week: string;
  forecasts: JewelleryForecast[];
}

export async function getMLForecast(): Promise<ForecastResponse> {
  const response = await fetch(`${ML_API_URL}/api/ml/forecast`);

  if (!response.ok) {
    throw new Error('Failed to fetch ML forecasts');
  }

  return response.json();
}
