import { useMemo } from 'react';
import { useData } from '../contexts/DataProvider';
import {
  getMetalDemand,
  getCategoryPerformance,
  getWeeklyTrends,
  formatNumber,
  formatPct,
} from '../data/analytics';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

export function Trends() {
  const { articles, weeklySales, dateRange } = useData();

  const metals = useMemo(() => getMetalDemand(weeklySales, dateRange), [weeklySales, dateRange]);
  const categories = useMemo(() => getCategoryPerformance(articles, weeklySales, dateRange), [articles, weeklySales, dateRange]);
  const trends = useMemo(() => getWeeklyTrends(weeklySales, dateRange), [weeklySales, dateRange]);

  // Build metal weekly series dynamically
  const metalNames = useMemo(() => [...new Set(weeklySales.map(s => s.metal))].filter(Boolean), [weeklySales]);
  const metalSeries = useMemo(() => {
    const byWeek = new Map<string, Record<string, number>>();
    for (const s of weeklySales) {
      const cur = byWeek.get(s.weekStart) || {};
      cur[s.metal] = (cur[s.metal] || 0) + s.unitsSold;
      byWeek.set(s.weekStart, cur);
    }
    return Array.from(byWeek.entries())
      .map(([week, vals]) => ({ weekStart: week, ...vals }))
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  }, [weeklySales]);

  const fastestMetal = metals.filter(m => m.growthPct != null).sort((a, b) => (b.growthPct || 0) - (a.growthPct || 0))[0];
  const fastestCat = categories.length > 0 ? categories[0] : null;

  const colors = ['#2D5A3D', '#C9A227', '#8C7B63', '#534940', '#66A37F', '#A99A84'];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-charcoal-800">Market Trends</h2>
        <p className="text-sm text-charcoal-500 mt-1">
          How demand is shifting across metals and categories in your store. Insights are based solely on your sales data.
        </p>
      </div>

      {/* Insight cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fastestMetal && (
          <div className="card p-5 border-l-4 border-l-forest-500">
            <p className="text-xs font-medium text-forest-600 uppercase tracking-wider">Fastest-growing metal</p>
            <p className="mt-2 text-lg font-serif font-semibold text-charcoal-800">
              {fastestMetal.metal} jewellery sold {formatNumber(fastestMetal.unitsSold)} units
              {fastestMetal.previousUnits != null && (
                <> compared with {formatNumber(fastestMetal.previousUnits)} in the prior week, an increase of approximately {formatPct(fastestMetal.growthPct, 0)}</>
              )}
              .
            </p>
          </div>
        )}
        {fastestCat && (
          <div className="card p-5 border-l-4 border-l-gold-500">
            <p className="text-xs font-medium text-gold-600 uppercase tracking-wider">Top category by volume</p>
            <p className="mt-2 text-lg font-serif font-semibold text-charcoal-800">
              {fastestCat.category} leads with {formatNumber(fastestCat.unitsSold)} units sold across {fastestCat.articleCount} articles.
            </p>
          </div>
        )}
      </div>

      {/* Metal trends chart */}
      <div className="card p-5">
        <h3 className="section-title mb-4">Weekly Metal Sales Trends</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={metalSeries}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="weekStart" tick={{ fontSize: 11 }} tickFormatter={v => v.slice(5)} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Legend />
              {metalNames.map((m, i) => (
                <Line
                  key={m}
                  type="monotone"
                  dataKey={m}
                  stroke={colors[i % colors.length]}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category & overall */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="section-title mb-4">Category Demand</h3>
          <div className="space-y-3">
            {categories.map(c => (
              <div key={c.category} className="flex items-center gap-3">
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-charcoal-800">{c.category}</span>
                    <span className="text-charcoal-500">{formatNumber(c.unitsSold)} units</span>
                  </div>
                  <div className="h-1.5 bg-taupe-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-forest-500 rounded-full"
                      style={{ width: `${Math.min(100, (c.unitsSold / (categories[0]?.unitsSold || 1)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h3 className="section-title mb-4">Overall Weekly Units</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="weekStart" tick={{ fontSize: 11 }} tickFormatter={v => v.slice(5)} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number) => formatNumber(v)} />
                <Line type="monotone" dataKey="unitsSold" stroke="#2D5A3D" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
