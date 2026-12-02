// Core data types for Aurelle Intelligence

export interface Article {
  epc: string;
  articleId: string;
  name: string;
  articleType: string;
  metal: string;
  purity: string;
  stone: string;
  weight: number;
  unitSellingPriceInr: number;
  openingStock: number;
  articlesSold8Weeks: number;
  articlesSoldLastWeek: number;
  articlesSoldPreviousWeek: number;
  stockLeft: number;
  revenue8WeeksInr: number;
  sellThroughPct: number;
  reorderPointUnits: number;
  stockStatus: 'Reorder' | 'Healthy' | 'Critical' | string;
  weeklySalesGrowthPct: number | null;
}

export interface WeeklySale {
  weekStart: string; // YYYY-MM-DD
  weekEnd: string;
  articleId: string;
  name: string;
  articleType: string;
  metal: string;
  unitsSold: number;
  unitSellingPriceInr: number;
  salesRevenueInr: number;
}

export interface DateRange {
  start: string;
  end: string;
}

export interface StoreConfig {
  storeName: string;
  currency: string;
  currencySymbol: string;
  defaultPeriodWeeks: number;
  lowStockThresholdMultiplier: number;
}

export type DataSourceStatus = 'demo' | 'uploaded' | 'live';

export interface DataState {
  articles: Article[];
  weeklySales: WeeklySale[];
  sourceStatus: DataSourceStatus;
  lastRefresh: Date | null;
  validationWarnings: string[];
  isLoading: boolean;
  error: string | null;
}

// Analytics result types
export interface KpiMetrics {
  totalRevenue: number;
  totalUnitsSold: number;
  wowSalesGrowthPct: number | null;
  totalStockUnits: number;
  overallSellThroughPct: number;
  reorderCount: number;
  previousWeekUnits: number | null;
  latestWeekUnits: number | null;
  periodLabel: string;
}

export interface ArticlePerformance {
  articleId: string;
  name: string;
  articleType: string;
  metal: string;
  unitsSold: number;
  revenue: number;
  stockLeft: number;
  sellThroughPct: number;
  stockStatus: string;
  weeklyGrowthPct: number | null;
}

export interface MetalDemand {
  metal: string;
  unitsSold: number;
  revenue: number;
  previousUnits: number | null;
  growthPct: number | null;
}

export interface CategoryPerformance {
  category: string;
  unitsSold: number;
  revenue: number;
  articleCount: number;
}

export interface WeeklyTrend {
  weekStart: string;
  weekEnd: string;
  unitsSold: number;
  revenue: number;
}

export interface Alert {
  id: string;
  type: 'reorder' | 'fast_seller' | 'slow_mover' | 'demand_shift' | 'concentration';
  priority: 'high' | 'medium' | 'low';
  title: string;
  observation: string;
  evidence: string;
  action: string;
  relatedArticleId?: string;
  relatedCategory?: string;
  relatedMetal?: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface Recommendation extends Alert {}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  evidence?: string[];
  relatedIds?: string[];
  isLocal?: boolean;
}

export interface ColumnMapping {
  [targetField: string]: string;
}

export interface UploadResult {
  success: boolean;
  articles?: Article[];
  weeklySales?: WeeklySale[];
  warnings: string[];
  errors: string[];
}
