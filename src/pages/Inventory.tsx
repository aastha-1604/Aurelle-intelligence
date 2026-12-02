import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataProvider';
import {
  getReorderAlerts,
  getSlowMovers,
  estimateStockCoverageWeeks,
  formatCurrency,
  formatNumber,
} from '../data/analytics';
import { Search, Download } from 'lucide-react';
import { cn } from '../utils/cn';

export function Inventory() {
  const { articles, weeklySales, storeConfig } = useData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [metalFilter, setMetalFilter] = useState('all');

  const reorder = useMemo(() => getReorderAlerts(articles), [articles]);
  const slow = useMemo(() => getSlowMovers(articles, 8), [articles]);
  const totalRetailValue = useMemo(
    () => articles.reduce((s, a) => s + a.stockLeft * a.unitSellingPriceInr, 0),
    [articles]
  );

  const metals = useMemo(() => [...new Set(articles.map(a => a.metal))].sort(), [articles]);
  const cats = useMemo(() => [...new Set(articles.map(a => a.articleType))].sort(), [articles]);

  const filtered = articles.filter(a => {
    if (search && !a.name.toLowerCase().includes(search.toLowerCase()) && !a.articleId.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter === 'reorder' && a.stockStatus !== 'Reorder' && a.stockLeft > a.reorderPointUnits) return false;
    if (statusFilter === 'healthy' && (a.stockStatus === 'Reorder' || a.stockLeft <= a.reorderPointUnits)) return false;
    if (categoryFilter !== 'all' && a.articleType !== categoryFilter) return false;
    if (metalFilter !== 'all' && a.metal !== metalFilter) return false;
    return true;
  });

  const exportCsv = () => {
    const headers = ['article_id', 'name', 'article_type', 'metal', 'purity', 'unit_selling_price_inr', 'stock_left', 'articles_sold_8_weeks', 'reorder_point_units', 'stock_status'];
    const rows = filtered.map(a => [a.articleId, a.name, a.articleType, a.metal, a.purity, a.unitSellingPriceInr, a.stockLeft, a.articlesSold8Weeks, a.reorderPointUnits, a.stockStatus]);
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory_export.csv';
    link.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-charcoal-800">Inventory</h2>
        <p className="text-sm text-charcoal-500 mt-1">Monitor stock levels, replenishment needs, and slow-moving pieces.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5">
          <p className="metric-label">Retail Stock Value</p>
          <p className="metric-value text-forest-600 mt-1">{formatCurrency(totalRetailValue, storeConfig.currencySymbol)}</p>
          <p className="text-xs text-charcoal-400 mt-1">Based on unit selling prices</p>
        </div>
        <div className="card p-5">
          <p className="metric-label">Reorder Alerts</p>
          <p className="metric-value text-gold-600 mt-1">{reorder.length}</p>
          <p className="text-xs text-charcoal-400 mt-1">Articles at or below reorder point</p>
        </div>
        <div className="card p-5">
          <p className="metric-label">Slow Movers</p>
          <p className="metric-value text-taupe-600 mt-1">{slow.length}</p>
          <p className="text-xs text-charcoal-400 mt-1">Low sales with residual stock</p>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-charcoal-400" />
          <input className="input pl-9" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="reorder">Reorder</option>
          <option value="healthy">Healthy</option>
        </select>
        <select className="input w-auto" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
          <option value="all">All categories</option>
          {cats.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input w-auto" value={metalFilter} onChange={e => setMetalFilter(e.target.value)}>
          <option value="all">All metals</option>
          {metals.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <button className="btn-secondary" onClick={exportCsv}>
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-taupe-100 bg-ivory-50">
                <th className="text-left px-4 py-3 font-medium text-charcoal-500">Article</th>
                <th className="text-left px-4 py-3 font-medium text-charcoal-500">Category</th>
                <th className="text-left px-4 py-3 font-medium text-charcoal-500">Metal</th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500">Price</th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500">Stock</th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500">Sold (8w)</th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500">Reorder Pt</th>
                <th className="text-left px-4 py-3 font-medium text-charcoal-500">Status</th>
                <th className="text-right px-4 py-3 font-medium text-charcoal-500">Coverage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => {
                const coverage = estimateStockCoverageWeeks(a, weeklySales);
                const needsReorder = a.stockLeft <= a.reorderPointUnits || a.stockStatus === 'Reorder';
                return (
                  <tr key={a.articleId} className="border-b border-taupe-50 hover:bg-ivory-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-charcoal-800">{a.name}</p>
                      <p className="text-xs text-charcoal-400">{a.articleId}</p>
                    </td>
                    <td className="px-4 py-3 text-charcoal-600">{a.articleType}</td>
                    <td className="px-4 py-3 text-charcoal-600">{a.metal} {a.purity}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(a.unitSellingPriceInr, storeConfig.currencySymbol)}</td>
                    <td className="px-4 py-3 text-right font-medium">{a.stockLeft}</td>
                    <td className="px-4 py-3 text-right">{a.articlesSold8Weeks}</td>
                    <td className="px-4 py-3 text-right">{a.reorderPointUnits}</td>
                    <td className="px-4 py-3">
                      <span className={cn('badge', needsReorder ? 'badge-warning' : 'badge-success')}>
                        {needsReorder ? 'Reorder' : 'Healthy'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-charcoal-500">
                      {coverage != null ? `~${coverage}w` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
