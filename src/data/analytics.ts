import type {
  Article,
  WeeklySale,
  KpiMetrics,
  ArticlePerformance,
  MetalDemand,
  CategoryPerformance,
  WeeklyTrend,
  DateRange,
} from '../types';
import { format, parseISO, isWithinInterval, max, min } from 'date-fns';

export function getAvailableWeeks(sales: WeeklySale[]): string[] {
  const weeks = [...new Set(sales.map(s => s.weekStart))].sort();
  return weeks;
}

export function filterSalesByDateRange(sales: WeeklySale[], range: DateRange | null): WeeklySale[] {
  if (!range || !range.start || !range.end) return sales;
  return sales.filter(s => {
    try {
      const d = parseISO(s.weekStart);
      return isWithinInterval(d, { start: parseISO(range.start), end: parseISO(range.end) });
    } catch {
      return true;
    }
  });
}

export function computeKpis(
  articles: Article[],
  weeklySales: WeeklySale[],
  range: DateRange | null = null
): KpiMetrics {
  const filtered = filterSalesByDateRange(weeklySales, range);
  const weeks = getAvailableWeeks(filtered);
  const latestWeek = weeks.length > 0 ? weeks[weeks.length - 1] : null;
  const prevWeek = weeks.length > 1 ? weeks[weeks.length - 2] : null;

  const totalRevenue = filtered.reduce((sum, s) => sum + s.salesRevenueInr, 0);
  const totalUnitsSold = filtered.reduce((sum, s) => sum + s.unitsSold, 0);

  let latestWeekUnits: number | null = null;
  let previousWeekUnits: number | null = null;
  let wowSalesGrowthPct: number | null = null;

  if (latestWeek) {
    latestWeekUnits = filtered
      .filter(s => s.weekStart === latestWeek)
      .reduce((sum, s) => sum + s.unitsSold, 0);
  }
  if (prevWeek) {
    previousWeekUnits = filtered
      .filter(s => s.weekStart === prevWeek)
      .reduce((sum, s) => sum + s.unitsSold, 0);
  }
  if (latestWeekUnits !== null && previousWeekUnits !== null && previousWeekUnits > 0) {
    wowSalesGrowthPct = ((latestWeekUnits / previousWeekUnits) - 1) * 100;
  }

  const totalStockUnits = articles.reduce((sum, a) => sum + a.stockLeft, 0);
  const totalOpening = articles.reduce((sum, a) => sum + a.openingStock, 0);
  const totalSoldFromMaster = articles.reduce((sum, a) => sum + a.articlesSold8Weeks, 0);
  const overallSellThroughPct = totalOpening > 0 ? (totalSoldFromMaster / totalOpening) * 100 : 0;

  const reorderCount = articles.filter(
    a => a.stockLeft <= a.reorderPointUnits || a.stockStatus === 'Reorder'
  ).length;

  const periodLabel = weeks.length > 0
    ? `${weeks[0]} → ${weeks[weeks.length - 1]} (${weeks.length} weeks)`
    : 'No period data';

  return {
    totalRevenue,
    totalUnitsSold,
    wowSalesGrowthPct,
    totalStockUnits,
    overallSellThroughPct,
    reorderCount,
    previousWeekUnits,
    latestWeekUnits,
    periodLabel,
  };
}

export function getTopArticlesByUnits(
  articles: Article[],
  weeklySales: WeeklySale[],
  range: DateRange | null = null,
  limit = 10
): ArticlePerformance[] {
  const filtered = filterSalesByDateRange(weeklySales, range);
  const byArticle = new Map<string, { units: number; revenue: number }>();

  for (const s of filtered) {
    const cur = byArticle.get(s.articleId) || { units: 0, revenue: 0 };
    cur.units += s.unitsSold;
    cur.revenue += s.salesRevenueInr;
    byArticle.set(s.articleId, cur);
  }

  const result: ArticlePerformance[] = [];
  for (const a of articles) {
    const stats = byArticle.get(a.articleId) || { units: a.articlesSold8Weeks, revenue: a.revenue8WeeksInr };
    result.push({
      articleId: a.articleId,
      name: a.name,
      articleType: a.articleType,
      metal: a.metal,
      unitsSold: stats.units,
      revenue: stats.revenue,
      stockLeft: a.stockLeft,
      sellThroughPct: a.sellThroughPct,
      stockStatus: a.stockStatus,
      weeklyGrowthPct: a.weeklySalesGrowthPct,
    });
  }

  return result.sort((a, b) => b.unitsSold - a.unitsSold).slice(0, limit);
}

export function getTopArticlesByRevenue(
  articles: Article[],
  weeklySales: WeeklySale[],
  range: DateRange | null = null,
  limit = 10
): ArticlePerformance[] {
  const list = getTopArticlesByUnits(articles, weeklySales, range, articles.length);
  return list.sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

export function getMetalDemand(
  weeklySales: WeeklySale[],
  range: DateRange | null = null
): MetalDemand[] {
  const filtered = filterSalesByDateRange(weeklySales, range);
  const weeks = getAvailableWeeks(filtered);
  const latestWeek = weeks.length > 0 ? weeks[weeks.length - 1] : null;
  const prevWeek = weeks.length > 1 ? weeks[weeks.length - 2] : null;

  const byMetal = new Map<string, { units: number; revenue: number; prev: number }>();

  for (const s of filtered) {
    const metal = s.metal || 'Unknown';
    const cur = byMetal.get(metal) || { units: 0, revenue: 0, prev: 0 };
    cur.units += s.unitsSold;
    cur.revenue += s.salesRevenueInr;
    if (prevWeek && s.weekStart === prevWeek) {
      cur.prev += s.unitsSold;
    }
    byMetal.set(metal, cur);
  }

  // Also capture previous week units more accurately
  if (prevWeek) {
    for (const s of filtered.filter(s => s.weekStart === prevWeek)) {
      const metal = s.metal || 'Unknown';
      const cur = byMetal.get(metal);
      if (cur) {
        // already accumulated above if we want total, but for growth use latest vs prev
      }
    }
  }

  // Recompute latest vs prev properly
  const latestByMetal = new Map<string, number>();
  const prevByMetal = new Map<string, number>();
  if (latestWeek) {
    for (const s of filtered.filter(s => s.weekStart === latestWeek)) {
      const m = s.metal || 'Unknown';
      latestByMetal.set(m, (latestByMetal.get(m) || 0) + s.unitsSold);
    }
  }
  if (prevWeek) {
    for (const s of filtered.filter(s => s.weekStart === prevWeek)) {
      const m = s.metal || 'Unknown';
      prevByMetal.set(m, (prevByMetal.get(m) || 0) + s.unitsSold);
    }
  }

  const result: MetalDemand[] = [];
  for (const [metal, stats] of byMetal) {
    const latest = latestByMetal.get(metal) ?? null;
    const previous = prevByMetal.get(metal) ?? null;
    let growth: number | null = null;
    if (latest !== null && previous !== null && previous > 0) {
      growth = ((latest / previous) - 1) * 100;
    } else if (latest !== null && previous === 0 && latest > 0) {
      growth = null; // N/A or infinite
    }
    result.push({
      metal,
      unitsSold: stats.units,
      revenue: stats.revenue,
      previousUnits: previous,
      growthPct: growth,
    });
  }

  return result.sort((a, b) => b.unitsSold - a.unitsSold);
}

export function getCategoryPerformance(
  articles: Article[],
  weeklySales: WeeklySale[],
  range: DateRange | null = null
): CategoryPerformance[] {
  const filtered = filterSalesByDateRange(weeklySales, range);
  const byCat = new Map<string, { units: number; revenue: number; ids: Set<string> }>();

  for (const s of filtered) {
    const cat = s.articleType || 'Other';
    const cur = byCat.get(cat) || { units: 0, revenue: 0, ids: new Set() };
    cur.units += s.unitsSold;
    cur.revenue += s.salesRevenueInr;
    cur.ids.add(s.articleId);
    byCat.set(cat, cur);
  }

  // Also include categories only in master
  for (const a of articles) {
    if (!byCat.has(a.articleType)) {
      byCat.set(a.articleType, { units: 0, revenue: 0, ids: new Set([a.articleId]) });
    }
  }

  return Array.from(byCat.entries())
    .map(([category, stats]) => ({
      category,
      unitsSold: stats.units,
      revenue: stats.revenue,
      articleCount: stats.ids.size,
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold);
}

export function getWeeklyTrends(weeklySales: WeeklySale[], range: DateRange | null = null): WeeklyTrend[] {
  const filtered = filterSalesByDateRange(weeklySales, range);
  const byWeek = new Map<string, { end: string; units: number; revenue: number }>();

  for (const s of filtered) {
    const cur = byWeek.get(s.weekStart) || { end: s.weekEnd, units: 0, revenue: 0 };
    cur.units += s.unitsSold;
    cur.revenue += s.salesRevenueInr;
    if (s.weekEnd) cur.end = s.weekEnd;
    byWeek.set(s.weekStart, cur);
  }

  return Array.from(byWeek.entries())
    .map(([weekStart, stats]) => ({
      weekStart,
      weekEnd: stats.end,
      unitsSold: stats.units,
      revenue: stats.revenue,
    }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

export function getSlowMovers(articles: Article[], limit = 5): Article[] {
  return [...articles]
    .filter(a => a.stockLeft > 0)
    .sort((a, b) => a.articlesSold8Weeks - b.articlesSold8Weeks || b.stockLeft - a.stockLeft)
    .slice(0, limit);
}

export function getReorderAlerts(articles: Article[]): Article[] {
  return articles.filter(
    a => a.stockLeft <= a.reorderPointUnits || a.stockStatus === 'Reorder'
  ).sort((a, b) => a.stockLeft - b.stockLeft);
}

export function estimateStockCoverageWeeks(article: Article, weeklySales: WeeklySale[]): number | null {
  const articleSales = weeklySales.filter(s => s.articleId === article.articleId);
  if (articleSales.length < 2) return null;
  const totalUnits = articleSales.reduce((s, r) => s + r.unitsSold, 0);
  const weeks = getAvailableWeeks(articleSales).length;
  if (weeks === 0 || totalUnits === 0) return null;
  const avgWeekly = totalUnits / weeks;
  if (avgWeekly <= 0) return null;
  return Math.round((article.stockLeft / avgWeekly) * 10) / 10;
}

export function formatCurrency(value: number, symbol = '₹'): string {
  if (value >= 10_000_000) {
    return `${symbol}${(value / 10_000_000).toFixed(2)} Cr`;
  }
  if (value >= 100_000) {
    return `${symbol}${(value / 100_000).toFixed(2)} L`;
  }
  return `${symbol}${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatPct(value: number | null, digits = 1): string {
  if (value === null || isNaN(value)) return 'N/A';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-IN');
}
