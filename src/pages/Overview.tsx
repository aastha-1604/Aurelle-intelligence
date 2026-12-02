import { useMemo } from 'react';
import { useData } from '../contexts/DataProvider';
import {
  computeKpis,
  getTopArticlesByUnits,
  getMetalDemand,
  getWeeklyTrends,
  formatCurrency,
  formatPct,
  formatNumber,
} from '../data/analytics';
import { generateRecommendations } from '../data/intelligence';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  Package,
  Percent,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { cn } from '../utils/cn';

const METAL_COLORS = ['#2D5A3D', '#C9A227', '#8C7B63', '#534940', '#A99A84', '#66A37F'];

export function Overview() {
  const { articles, weeklySales, storeConfig, dateRange, isLoading } = useData();

  const kpis = useMemo(() => computeKpis(articles, weeklySales, dateRange), [articles, weeklySales, dateRange]);
  const topArticles = useMemo(() => getTopArticlesByUnits(articles, weeklySales, dateRange, 5), [articles, weeklySales, dateRange]);
  const metals = useMemo(() => getMetalDemand(weeklySales, dateRange), [weeklySales, dateRange]);
  const trends = useMemo(() => getWeeklyTrends(weeklySales, dateRange), [weeklySales, dateRange]);
  const alerts = useMemo(() => generateRecommendations(articles, weeklySales, dateRange).slice(0, 4), [articles, weeklySales, dateRange]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  if (isLoading && articles.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-charcoal-400 text-sm">Loading dashboard…</div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(kpis.totalRevenue, storeConfig.currencySymbol),
      sub: kpis.periodLabel,
      icon: IndianRupee,
      color: 'text-forest-600',
    },
    {
      label: 'Articles Sold',
      value: formatNumber(kpis.totalUnitsSold),
      sub: 'units in period',
      icon: ShoppingBag,
      color: 'text-gold-600',
    },
    {
      label: 'WoW Sales Growth',
      value: formatPct(kpis.wowSalesGrowthPct),
      sub: kpis.previousWeekUnits != null
        ? `${formatNumber(kpis.previousWeekUnits)} → ${formatNumber(kpis.latestWeekUnits ?? 0)} units`
        : 'Need 2+ weeks',
      icon: TrendingUp,
      color: (kpis.wowSalesGrowthPct ?? 0) >= 0 ? 'text-forest-600' : 'text-red-600',
      change: kpis.wowSalesGrowthPct,
    },
    {
      label: 'Available Stock',
      value: formatNumber(kpis.totalStockUnits),
      sub: 'units on hand',
      icon: Package,
      color: 'text-taupe-600',
    },
    {
      label: 'Sell-Through Rate',
      value: `${kpis.overallSellThroughPct.toFixed(1)}%`,
      sub: 'of opening stock sold',
      icon: Percent,
      color: 'text-forest-600',
    },
    {
      label: 'Reorder Alerts',
      value: formatNumber(kpis.reorderCount),
      sub: 'articles need replenishment',
      icon: AlertTriangle,
      color: kpis.reorderCount > 0 ? 'text-gold-600' : 'text-forest-600',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div>
        <h2 className="font-serif text-2xl md:text-3xl font-semibold text-charcoal-800">
          {greeting}. Here's what's happening at your store.
        </h2>
        <p className="mt-1 text-sm text-charcoal-500">
          Your jewellery business at a glance, with insights that help you make better decisions.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="metric-label">{card.label}</p>
                  <p className={cn('metric-value mt-1', card.color)}>{card.value}</p>
                  <p className="text-xs text-charcoal-400 mt-1">{card.sub}</p>
                </div>
                <div className={cn('p-2 rounded-lg bg-ivory-100', card.color)}>
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>
              {card.change != null && (
                <div className="mt-3 flex items-center gap-1 text-xs">
                  {card.change >= 0 ? (
                    <ArrowUpRight className="w-3.5 h-3.5 text-forest-600" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5 text-red-500" />
                  )}
                  <span className={card.change >= 0 ? 'text-forest-600' : 'text-red-500'}>
                    {formatPct(card.change)} vs previous week
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue trend */}
        <div className="card p-5 lg:col-span-2">
          <h3 className="section-title mb-4">Weekly Revenue & Units</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trends} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2D5A3D" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#2D5A3D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="weekStart"
                  tick={{ fontSize: 11, fill: '#8C7B63' }}
                  tickFormatter={(v) => v.slice(5)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="rev"
                  orientation="left"
                  tick={{ fontSize: 11, fill: '#8C7B63' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                />
                <YAxis
                  yAxisId="units"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#8C7B63' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: '#FDFAF6',
                    border: '1px solid #EDE9E3',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value: number, name: string) => [
                    name === 'revenue' ? formatCurrency(value) : formatNumber(value),
                    name === 'revenue' ? 'Revenue' : 'Units',
                  ]}
                  labelFormatter={(l) => `Week of ${l}`}
                />
                <Area
                  yAxisId="rev"
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2D5A3D"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
                <Area
                  yAxisId="units"
                  type="monotone"
                  dataKey="unitsSold"
                  stroke="#C9A227"
                  strokeWidth={1.5}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Metal mix */}
        <div className="card p-5">
          <h3 className="section-title mb-4">Metal Demand</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={metals}
                  dataKey="unitsSold"
                  nameKey="metal"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  paddingAngle={2}
                >
                  {metals.map((_, i) => (
                    <Cell key={i} fill={METAL_COLORS[i % METAL_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: '#FDFAF6',
                    border: '1px solid #EDE9E3',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value: number) => [formatNumber(value), 'Units']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {metals.map((m, i) => (
              <div key={m.metal} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ background: METAL_COLORS[i % METAL_COLORS.length] }}
                  />
                  <span className="text-charcoal-600">{m.metal}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-charcoal-800">{formatNumber(m.unitsSold)}</span>
                  {m.growthPct != null && (
                    <span className={m.growthPct >= 0 ? 'text-forest-600' : 'text-red-500'}>
                      {formatPct(m.growthPct, 0)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top articles + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="section-title mb-4">Top Performing Articles</h3>
          <div className="space-y-3">
            {topArticles.map((a, i) => (
              <div
                key={a.articleId}
                className="flex items-center gap-3 p-2.5 rounded-md hover:bg-ivory-100 transition-colors"
              >
                <span className="w-6 h-6 rounded-full bg-taupe-100 text-taupe-600 text-xs font-medium flex items-center justify-center">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-charcoal-800 truncate">{a.name}</p>
                  <p className="text-xs text-charcoal-400">
                    {a.articleType} · {a.metal}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-charcoal-800">{formatNumber(a.unitsSold)} units</p>
                  <p className="text-xs text-charcoal-400">{formatCurrency(a.revenue)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h3 className="section-title mb-4">Business Alerts</h3>
          <div className="space-y-3">
            {alerts.length === 0 && (
              <p className="text-sm text-charcoal-400">No critical alerts at this time.</p>
            )}
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={cn(
                  'p-3 rounded-md border',
                  alert.priority === 'high'
                    ? 'border-gold-200 bg-gold-50/50'
                    : 'border-taupe-100 bg-ivory-50'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-charcoal-800">{alert.title}</p>
                  <span
                    className={cn(
                      'badge shrink-0',
                      alert.priority === 'high' ? 'badge-warning' : 'badge-neutral'
                    )}
                  >
                    {alert.priority}
                  </span>
                </div>
                <p className="text-xs text-charcoal-500 mt-1">{alert.observation}</p>
                <p className="text-xs text-forest-700 mt-1.5 font-medium">{alert.action}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
