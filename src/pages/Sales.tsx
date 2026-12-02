import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataProvider';
import {
  getTopArticlesByUnits,
  getTopArticlesByRevenue,
  getCategoryPerformance,
  getWeeklyTrends,
  formatCurrency,
  formatNumber,
  formatPct,
} from '../data/analytics';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import { Search } from 'lucide-react';

export function Sales() {
  const { articles, weeklySales, dateRange, storeConfig } = useData();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'units' | 'revenue'>('units');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [metalFilter, setMetalFilter] = useState('all');

  const topUnits = useMemo(() => getTopArticlesByUnits(articles, weeklySales, dateRange, 50), [articles, weeklySales, dateRange]);
  const topRev = useMemo(() => getTopArticlesByRevenue(articles, weeklySales, dateRange, 50), [articles, weeklySales, dateRange]);
  const categories = useMemo(() => getCategoryPerformance(articles, weeklySales, dateRange), [articles, weeklySales, dateRange]);
  const trends = useMemo(() => getWeeklyTrends(weeklySales, dateRange), [weeklySales, dateRange]);

  const metals = useMemo(() => [...new Set(articles.map(a => a.metal))].sort(), [articles]);
  const cats = useMemo(() => [...new Set(articles.map(a => a.articleType))].sort(), [articles]);

  const list = (sortBy === 'units' ? topUnits : topRev).filter(a => {
    if (search && !a.name.toLowerCase().includes(search.toLowerCase()) && !a.articleId.toLowerCase().includes(search.toLowerCase())) return false;
    if (categoryFilter !== 'all' && a.articleType !== categoryFilter) return false;
    if (metalFilter !== 'all' && a.metal !== metalFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-charcoal-800">Sales Analytics</h2>
        <p className="text-sm text-charcoal-500 mt-1">Explore article performance, category trends, and revenue drivers.</p>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-400" />
          <input
            className="input pl-9"
            placeholder="Search articles…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-auto" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
          <option value="all">All categories</option>
          {cats.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input w-auto" value={metalFilter} onChange={e => setMetalFilter(e.target.value)}>
          <option value="all">All metals</option>
          {metals.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="input w-auto" value={sortBy} onChange={e => setSortBy(e.target.value as 'units' | 'revenue')}>
          <option value="units">Sort by units</option>
          <option value="revenue">Sort by revenue</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="section-title mb-4">Revenue Trend</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="weekStart" tick={{ fontSize: 11 }} tickFormatter={v => v.slice(5)} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/100000).toFixed(0)}L`} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} labelFormatter={l => `Week ${l}`} />
                <Line type="monotone" dataKey="revenue" stroke="#2D5A3D" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="section-title mb-4">Category Performance</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="category" tick={{ fontSize: 11 }} width={80} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: number) => formatNumber(v)} />
                <Bar dataKey="unitsSold" fill="#2D5A3D" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-taupe-100">
          <h3 className="section-title">Article Performance</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-taupe-100 bg-ivory-50">
                <th className="text-left px-5 py-3 font-medium text-charcoal-500">#</th>
                <th className="text-left px-5 py-3 font-medium text-charcoal-500">Article</th>
                <th className="text-left px-5 py-3 font-medium text-charcoal-500">Category</th>
                <th className="text-left px-5 py-3 font-medium text-charcoal-500">Metal</th>
                <th className="text-right px-5 py-3 font-medium text-charcoal-500">Units</th>
                <th className="text-right px-5 py-3 font-medium text-charcoal-500">Revenue</th>
                <th className="text-right px-5 py-3 font-medium text-charcoal-500">Stock</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a, i) => (
                <tr key={a.articleId} className="border-b border-taupe-50 hover:bg-ivory-50">
                  <td className="px-5 py-3 text-charcoal-400">{i + 1}</td>
                  <td className="px-5 py-3">
                    <p className="font-medium text-charcoal-800">{a.name}</p>
                    <p className="text-xs text-charcoal-400">{a.articleId}</p>
                  </td>
                  <td className="px-5 py-3 text-charcoal-600">{a.articleType}</td>
                  <td className="px-5 py-3 text-charcoal-600">{a.metal}</td>
                  <td className="px-5 py-3 text-right font-medium">{formatNumber(a.unitsSold)}</td>
                  <td className="px-5 py-3 text-right">{formatCurrency(a.revenue, storeConfig.currencySymbol)}</td>
                  <td className="px-5 py-3 text-right">{a.stockLeft}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
