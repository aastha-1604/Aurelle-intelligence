
import type { Article } from '../types';
import type { JewelleryForecast } from './mlService';

// ============================================================
// 1. RESTOCK RECOMMENDATION INTERFACE
// ============================================================

export interface MLRestockRecommendation {
  articleId: string;
  name: string;
  predictedDemand: number;
  availableStock: number;
  reorderPoint: number;
  shortage: number;
  suggestedReorder: number;
  priority: 'Critical' | 'High' | 'Medium' | 'Healthy';
}

// ============================================================
// 2. HELPER: VALIDATE INVENTORY VALUES
// ============================================================

function safeStock(value: unknown): number {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return 0;
  }

  return Math.max(0, Math.floor(number));
}

// ============================================================
// 3. GENERATE ML RESTOCK RECOMMENDATIONS
// ============================================================

export function generateMLRestockRecommendations(
  articles: Article[],
  forecasts: JewelleryForecast[]
): MLRestockRecommendation[] {

  // Match forecast products with inventory products
  const articleMap = new Map(
    articles.map(article => [article.articleId, article])
  );

  const recommendations: MLRestockRecommendation[] = [];

  for (const forecast of forecasts) {

    const article = articleMap.get(forecast.article_id);

    // Ignore products not found in inventory
    if (!article) continue;

    // ----------------------------------------------
    // PREDICTED DEMAND
    // ----------------------------------------------

    const predictedDemand = Math.max(
      0,
      Math.ceil(
        Number(forecast.predicted_units_next_week) || 0
      )
    );

    // ----------------------------------------------
    // AVAILABLE INVENTORY
    // ----------------------------------------------

    const availableStock = safeStock(
      article.stockLeft
    );

    // ----------------------------------------------
    // REORDER POINT
    // ----------------------------------------------

    const reorderPoint = safeStock(
      article.reorderPointUnits
    );

    // ----------------------------------------------
    // EXPECTED SHORTAGE
    // ----------------------------------------------

    const shortage = Math.max(
      0,
      predictedDemand - availableStock
    );

    // ----------------------------------------------
    // SUGGESTED REORDER QUANTITY
    // ----------------------------------------------

    const targetStock = Math.max(
      predictedDemand,
      reorderPoint
    );

    const suggestedReorder = Math.max(
      0,
      targetStock - availableStock
    );

    // ----------------------------------------------
    // RESTOCK PRIORITY
    // ----------------------------------------------

    let priority: MLRestockRecommendation['priority'] =
      'Healthy';

    if (availableStock === 0 && predictedDemand > 0) {

      priority = 'Critical';

    } else if (shortage > 0) {

      priority = 'High';

    } else if (
      suggestedReorder > 0 ||
      availableStock <= reorderPoint
    ) {

      priority = 'Medium';

    }

    // ----------------------------------------------
    // SAVE RECOMMENDATION
    // ----------------------------------------------

    recommendations.push({
      articleId: article.articleId,
      name: article.name,
      predictedDemand,
      availableStock,
      reorderPoint,
      shortage,
      suggestedReorder,
      priority
    });
  }

  // ==========================================================
  // 4. SORT RECOMMENDATIONS BY URGENCY
  // ==========================================================

  const priorityOrder = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Healthy: 3
  };

  return recommendations.sort(
    (a, b) =>
      priorityOrder[a.priority] -
        priorityOrder[b.priority] ||

      b.shortage - a.shortage ||

      b.suggestedReorder - a.suggestedReorder ||

      a.name.localeCompare(b.name)
  );
}
