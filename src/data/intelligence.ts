import type { Article, WeeklySale, Recommendation, ChatMessage, DateRange } from '../types';
import {
  getTopArticlesByUnits,
  getTopArticlesByRevenue,
  getMetalDemand,
  getCategoryPerformance,
  getReorderAlerts,
  getSlowMovers,
  getWeeklyTrends,
  computeKpis,
  formatCurrency,
  formatPct,
  formatNumber,
  estimateStockCoverageWeeks,
} from './analytics';

export function generateRecommendations(
  articles: Article[],
  weeklySales: WeeklySale[],
  range: DateRange | null = null
): Recommendation[] {
  const recs: Recommendation[] = [];
  let idCounter = 0;
  const nextId = () => `rec-${++idCounter}`;

  // 1. Replenishment recommendations
  const reorder = getReorderAlerts(articles);
  for (const a of reorder.slice(0, 4)) {
    const coverage = estimateStockCoverageWeeks(a, weeklySales);
    recs.push({
      id: nextId(),
      type: 'reorder',
      priority: a.stockLeft <= Math.max(1, a.reorderPointUnits * 0.5) ? 'high' : 'medium',
      title: `Replenish ${a.name}`,
      observation: `${a.name} is at or below its reorder point.`,
      evidence: `Stock left: ${a.stockLeft} units (reorder point: ${a.reorderPointUnits}). Sold ${a.articlesSoldLastWeek} units last week.${coverage !== null ? ` Estimated coverage: ~${coverage} weeks.` : ''}`,
      action: `Consider placing a replenishment order for ${a.name} to avoid stockout.`,
      relatedArticleId: a.articleId,
      confidence: 'high',
    });
  }

  // 2. Fast sellers approaching low stock
  const topSellers = getTopArticlesByUnits(articles, weeklySales, range, 8);
  for (const t of topSellers) {
    if (t.stockLeft > 0 && t.stockLeft <= t.sellThroughPct / 10 + 5 && t.unitsSold >= 15) {
      const already = recs.some(r => r.relatedArticleId === t.articleId);
      if (!already) {
        recs.push({
          id: nextId(),
          type: 'fast_seller',
          priority: 'high',
          title: `Fast mover: ${t.name}`,
          observation: `${t.name} is among the best-selling articles and stock is running low.`,
          evidence: `Sold ${t.unitsSold} units in the period. Only ${t.stockLeft} units remain.`,
          action: `Prioritise restocking ${t.name} to capture continued demand.`,
          relatedArticleId: t.articleId,
          confidence: 'high',
        });
      }
    }
  }

  // 3. Metal demand shift
  const metals = getMetalDemand(weeklySales, range);
  for (const m of metals) {
    if (m.growthPct !== null && m.growthPct > 50 && m.unitsSold > 10) {
      recs.push({
        id: nextId(),
        type: 'demand_shift',
        priority: m.growthPct > 100 ? 'high' : 'medium',
        title: `Strong demand for ${m.metal}`,
        observation: `${m.metal} jewellery demand rose sharply in the latest period.`,
        evidence: `${m.metal} sold ${formatNumber(m.unitsSold)} units overall. Week-on-week change: ${formatPct(m.growthPct)}.`,
        action: `Review whether your current inventory mix and display allocation reflect the increased demand for ${m.metal}.`,
        relatedMetal: m.metal,
        confidence: 'high',
      });
    }
  }

  // 4. Slow movers
  const slow = getSlowMovers(articles, 5);
  for (const a of slow) {
    if (a.stockLeft >= 8 && a.articlesSold8Weeks <= 10) {
      recs.push({
        id: nextId(),
        type: 'slow_mover',
        priority: 'medium',
        title: `Slow-moving: ${a.name}`,
        observation: `${a.name} has substantial remaining inventory relative to recent sales.`,
        evidence: `Only ${a.articlesSold8Weeks} units sold over 8 weeks; ${a.stockLeft} units still in stock (sell-through ${a.sellThroughPct.toFixed(1)}%).`,
        action: `Consider reviewing display placement, bundling, or a targeted promotion for ${a.name}.`,
        relatedArticleId: a.articleId,
        confidence: 'medium',
      });
    }
  }

  // 5. Revenue concentration
  const byRev = getTopArticlesByRevenue(articles, weeklySales, range, 5);
  const totalRev = byRev.reduce((s, a) => s + a.revenue, 0);
  if (byRev.length >= 3 && totalRev > 0) {
    const top3Share = (byRev.slice(0, 3).reduce((s, a) => s + a.revenue, 0) / totalRev) * 100;
    if (top3Share > 45) {
      recs.push({
        id: nextId(),
        type: 'concentration',
        priority: 'medium',
        title: 'Revenue concentration risk',
        observation: 'A small number of articles contribute a large proportion of revenue.',
        evidence: `Top 3 articles account for approximately ${top3Share.toFixed(0)}% of period revenue.`,
        action: 'Monitor dependence on these hero products and consider diversifying the assortment or protecting their stock levels.',
        confidence: 'medium',
      });
    }
  }

  // Sort by priority
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  return recs.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
}

// Local structured query handler for the chat
export function answerLocalQuery(
  question: string,
  articles: Article[],
  weeklySales: WeeklySale[],
  range: DateRange | null,
  storeName: string
): ChatMessage {
  const q = question.toLowerCase().trim();
  const kpis = computeKpis(articles, weeklySales, range);
  const topUnits = getTopArticlesByUnits(articles, weeklySales, range, 5);
  const topRev = getTopArticlesByRevenue(articles, weeklySales, range, 5);
  const metals = getMetalDemand(weeklySales, range);
  const cats = getCategoryPerformance(articles, weeklySales, range);
  const reorder = getReorderAlerts(articles);
  const slow = getSlowMovers(articles, 5);
  const trends = getWeeklyTrends(weeklySales, range);

  let content = '';
  const evidence: string[] = [];
  const relatedIds: string[] = [];

  if (q.includes('best-selling') || q.includes('best selling') || q.includes('sold the most') || q.includes('top seller') || q.includes('most units')) {
    if (topUnits.length > 0) {
      const t = topUnits[0];
      content = `The best-selling article is **${t.name}** with **${formatNumber(t.unitsSold)} units** sold in the selected period.`;
      evidence.push(`Category: ${t.articleType}`, `Metal: ${t.metal}`, `Revenue: ${formatCurrency(t.revenue)}`);
      relatedIds.push(t.articleId);
    } else {
      content = 'No sales data available to determine the best-selling article.';
    }
  } else if (q.includes('highest revenue') || q.includes('most revenue') || q.includes('top revenue') || q.includes('generated the most revenue')) {
    if (topRev.length > 0) {
      const t = topRev[0];
      content = `The highest-revenue article is **${t.name}**, generating **${formatCurrency(t.revenue)}** in the selected period.`;
      evidence.push(`Units sold: ${formatNumber(t.unitsSold)}`, `Category: ${t.articleType}`);
      relatedIds.push(t.articleId);
    } else {
      content = 'No revenue data available.';
    }
  } else if (q.includes('restock') || q.includes('replenish') || q.includes('reorder') || q.includes('low stock')) {
    if (reorder.length > 0) {
      const list = reorder.slice(0, 5).map(a => `• ${a.name} (${a.stockLeft} left, reorder at ${a.reorderPointUnits})`).join('\n');
      content = `There are **${reorder.length} articles** at or below their reorder point. Top priorities:\n\n${list}`;
      relatedIds.push(...reorder.slice(0, 5).map(a => a.articleId));
    } else {
      content = 'No articles currently require replenishment based on reorder points.';
    }
  } else if (q.includes('metal') && (q.includes('growth') || q.includes('strongest') || q.includes('demand') || q.includes('growing'))) {
    const growing = metals.filter(m => m.growthPct !== null && m.growthPct > 0).sort((a, b) => (b.growthPct || 0) - (a.growthPct || 0));
    if (growing.length > 0) {
      const m = growing[0];
      content = `**${m.metal}** is showing the strongest growth at **${formatPct(m.growthPct)}** week-on-week. It contributed ${formatNumber(m.unitsSold)} units overall.`;
      evidence.push(...metals.slice(0, 3).map(x => `${x.metal}: ${formatNumber(x.unitsSold)} units (${formatPct(x.growthPct)})`));
    } else {
      content = 'Insufficient week-over-week data to determine metal growth leaders.';
    }
  } else if (q.includes('slow') || q.includes('moving slowly') || q.includes('poor sales')) {
    if (slow.length > 0) {
      const list = slow.map(a => `• ${a.name}: ${a.articlesSold8Weeks} sold, ${a.stockLeft} in stock`).join('\n');
      content = `Slow-moving articles with remaining stock:\n\n${list}`;
      relatedIds.push(...slow.map(a => a.articleId));
    } else {
      content = 'No clear slow-movers identified with current data.';
    }
  } else if (q.includes('summarise') || q.includes('summarize') || q.includes('performance') || q.includes('overview') || q.includes('this week')) {
    content = `Here's a snapshot for **${storeName}**:\n\n` +
      `• Revenue: **${formatCurrency(kpis.totalRevenue)}**\n` +
      `• Units sold: **${formatNumber(kpis.totalUnitsSold)}**\n` +
      `• Week-on-week growth: **${formatPct(kpis.wowSalesGrowthPct)}**\n` +
      `• Stock on hand: **${formatNumber(kpis.totalStockUnits)}** units\n` +
      `• Sell-through: **${kpis.overallSellThroughPct.toFixed(1)}%**\n` +
      `• Reorder alerts: **${kpis.reorderCount}** articles\n\n` +
      `Period: ${kpis.periodLabel}`;
    if (topUnits[0]) {
      evidence.push(`Top seller: ${topUnits[0].name} (${topUnits[0].unitsSold} units)`);
    }
  } else if (q.includes('category') || q.includes('popular jewellery')) {
    if (cats.length > 0) {
      const list = cats.slice(0, 5).map(c => `• ${c.category}: ${formatNumber(c.unitsSold)} units`).join('\n');
      content = `Category performance by units sold:\n\n${list}`;
    } else {
      content = 'No category data available.';
    }
  } else if (q.includes('inventory mix') || q.includes('improve')) {
    const metalInsight = metals.find(m => m.growthPct !== null && m.growthPct > 30);
    content = `Based on current data for ${storeName}:\n\n`;
    if (metalInsight) {
      content += `• Demand for **${metalInsight.metal}** is rising (${formatPct(metalInsight.growthPct)}). Ensure sufficient variety and stock in this metal.\n`;
    }
    if (reorder.length > 0) {
      content += `• ${reorder.length} items need replenishment — prioritise high-velocity ones.\n`;
    }
    if (slow.length > 0) {
      content += `• Review display or promotion for ${slow.length} slow-moving pieces with high residual stock.\n`;
    }
    content += `\nOverall sell-through is ${kpis.overallSellThroughPct.toFixed(1)}%. Focus on balancing fast movers and clearing slower inventory.`;
  } else {
    content = `I can help with questions about best-sellers, revenue leaders, restock priorities, metal growth, slow movers, category performance, and overall business summaries for **${storeName}**.\n\nTry asking:\n• What was my best-selling article?\n• Which items should I restock first?\n• Which metal is showing the strongest growth?\n• Summarise my business performance.`;
  }

  return {
    id: `msg-${Date.now()}`,
    role: 'assistant',
    content,
    timestamp: new Date(),
    evidence: evidence.length > 0 ? evidence : undefined,
    relatedIds: relatedIds.length > 0 ? relatedIds : undefined,
    isLocal: true,
  };
}
