// Expected column schemas for validation and mapping

export const ARTICLE_REQUIRED_FIELDS = [
  'article_id',
  'name',
  'article_type',
  'metal',
  'unit_selling_price_inr',
  'opening_stock_8_weeks_ago',
  'articles_sold_8_weeks',
  'stock_left',
  'reorder_point_units',
] as const;

export const ARTICLE_OPTIONAL_FIELDS = [
  'epc',
  'purity',
  'stone',
  'weight',
  'articles_sold_last_week',
  'articles_sold_previous_week',
  'revenue_8_weeks_inr',
  'sell_through_pct',
  'stock_status',
  'weekly_sales_growth_pct',
] as const;

export const WEEKLY_REQUIRED_FIELDS = [
  'week_start',
  'article_id',
  'units_sold',
] as const;

export const WEEKLY_OPTIONAL_FIELDS = [
  'week_end',
  'name',
  'article_type',
  'metal',
  'unit_selling_price_inr',
  'sales_revenue_inr',
] as const;

// Canonical target field names used internally
export const ARTICLE_FIELD_MAP: Record<string, string[]> = {
  epc: ['epc', 'EPC', 'tag_id'],
  articleId: ['article_id', 'articleId', 'sku', 'SKU', 'product_id', 'id'],
  name: ['name', 'article_name', 'product_name', 'title'],
  articleType: ['article_type', 'articleType', 'category', 'type', 'product_type'],
  metal: ['metal', 'metal_type', 'material'],
  purity: ['purity', 'karat', 'fineness'],
  stone: ['stone', 'gemstone', 'gem'],
  weight: ['weight', 'weight_g', 'gross_weight'],
  unitSellingPriceInr: ['unit_selling_price_inr', 'price', 'selling_price', 'unit_price', 'mrp'],
  openingStock: ['opening_stock_8_weeks_ago', 'opening_stock', 'initial_stock', 'start_stock'],
  articlesSold8Weeks: ['articles_sold_8_weeks', 'units_sold_total', 'total_sold', 'sold_units'],
  articlesSoldLastWeek: ['articles_sold_last_week', 'last_week_sold'],
  articlesSoldPreviousWeek: ['articles_sold_previous_week', 'prev_week_sold'],
  stockLeft: ['stock_left', 'current_stock', 'available_stock', 'qty_on_hand'],
  revenue8WeeksInr: ['revenue_8_weeks_inr', 'total_revenue', 'revenue'],
  sellThroughPct: ['sell_through_pct', 'sell_through', 'sellthrough'],
  reorderPointUnits: ['reorder_point_units', 'reorder_point', 'min_stock', 'reorder_level'],
  stockStatus: ['stock_status', 'status', 'inventory_status'],
  weeklySalesGrowthPct: ['weekly_sales_growth_pct', 'wow_growth', 'growth_pct'],
};

export const WEEKLY_FIELD_MAP: Record<string, string[]> = {
  weekStart: ['week_start', 'weekStart', 'start_date', 'period_start', 'date'],
  weekEnd: ['week_end', 'weekEnd', 'end_date', 'period_end'],
  articleId: ['article_id', 'articleId', 'sku', 'SKU', 'product_id'],
  name: ['name', 'article_name', 'product_name'],
  articleType: ['article_type', 'articleType', 'category', 'type'],
  metal: ['metal', 'metal_type'],
  unitsSold: ['units_sold', 'unitsSold', 'quantity', 'qty', 'sold'],
  unitSellingPriceInr: ['unit_selling_price_inr', 'price', 'unit_price'],
  salesRevenueInr: ['sales_revenue_inr', 'revenue', 'sales_amount', 'amount'],
};
