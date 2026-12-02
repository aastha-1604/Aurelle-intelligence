import { useState, useRef } from 'react';
import { useData } from '../contexts/DataProvider';
import { Upload, RefreshCw, CheckCircle, AlertCircle, Store } from 'lucide-react';

export function Settings() {
  const {
    storeConfig,
    setStoreConfig,
    sourceStatus,
    lastRefresh,
    validationWarnings,
    isLoading,
    error,
    reloadDemoData,
    uploadArticles,
    uploadWeeklySales,
    clearError,
    articles,
    weeklySales,
  } = useData();

  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const articleInputRef = useRef<HTMLInputElement>(null);
  const weeklyInputRef = useRef<HTMLInputElement>(null);

  const handleArticleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadMsg(null);
    clearError();
    const result = await uploadArticles(file);
    if (result.success) {
      setUploadMsg(`Successfully loaded ${result.articles?.length ?? 0} articles.`);
    } else {
      setUploadMsg(`Errors: ${result.errors.join('; ')}`);
    }
    if (articleInputRef.current) articleInputRef.current.value = '';
  };

  const handleWeeklyUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadMsg(null);
    clearError();
    const result = await uploadWeeklySales(file);
    if (result.success) {
      setUploadMsg(`Successfully loaded ${result.weeklySales?.length ?? 0} weekly sales records.`);
    } else {
      setUploadMsg(`Errors: ${result.errors.join('; ')}`);
    }
    if (weeklyInputRef.current) weeklyInputRef.current.value = '';
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h2 className="font-serif text-2xl font-semibold text-charcoal-800">Data & Settings</h2>
        <p className="text-sm text-charcoal-500 mt-1">
          Configure your store profile and manage the datasets that power Aurelle Intelligence.
        </p>
      </div>

      {/* Store profile */}
      <section className="card p-6">
        <h3 className="section-title flex items-center gap-2 mb-4">
          <Store className="w-5 h-5 text-forest-500" />
          Store Profile
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Store name</label>
            <input
              className="input"
              value={storeConfig.storeName}
              onChange={e => setStoreConfig({ storeName: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Currency symbol</label>
            <input
              className="input"
              value={storeConfig.currencySymbol}
              onChange={e => setStoreConfig({ currencySymbol: e.target.value })}
            />
          </div>
        </div>
      </section>

      {/* Data status */}
      <section className="card p-6">
        <h3 className="section-title mb-4">Data Status</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-charcoal-400 text-xs">Source</p>
            <p className="font-medium capitalize">{sourceStatus}</p>
          </div>
          <div>
            <p className="text-charcoal-400 text-xs">Articles</p>
            <p className="font-medium">{articles.length}</p>
          </div>
          <div>
            <p className="text-charcoal-400 text-xs">Weekly records</p>
            <p className="font-medium">{weeklySales.length}</p>
          </div>
          <div>
            <p className="text-charcoal-400 text-xs">Last refresh</p>
            <p className="font-medium">{lastRefresh ? lastRefresh.toLocaleString() : '—'}</p>
          </div>
        </div>
        {validationWarnings.length > 0 && (
          <div className="mt-4 p-3 bg-gold-50 border border-gold-200 rounded-md">
            <p className="text-xs font-medium text-gold-700 mb-1">Warnings</p>
            <ul className="text-xs text-gold-600 list-disc pl-4">
              {validationWarnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </div>
        )}
        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <p className="text-xs text-red-700">{error}</p>
          </div>
        )}
        {uploadMsg && (
          <div className="mt-4 p-3 bg-forest-50 border border-forest-200 rounded-md flex items-start gap-2">
            <CheckCircle className="w-4 h-4 text-forest-500 shrink-0 mt-0.5" />
            <p className="text-xs text-forest-700">{uploadMsg}</p>
          </div>
        )}
      </section>

      {/* Upload */}
      <section className="card p-6">
        <h3 className="section-title mb-2">Replace Datasets</h3>
        <p className="text-xs text-charcoal-500 mb-4">
          Upload CSV or Excel files with compatible columns. The application will auto-detect common column name variants.
          Required article fields include article_id, name, article_type, metal, unit_selling_price_inr, stock_left, reorder_point_units.
          Weekly sales require week_start, article_id, units_sold.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Article Master</label>
            <input
              ref={articleInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="block w-full text-sm text-charcoal-500 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-forest-50 file:text-forest-700 hover:file:bg-forest-100"
              onChange={handleArticleUpload}
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="label">Weekly Sales</label>
            <input
              ref={weeklyInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="block w-full text-sm text-charcoal-500 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-forest-50 file:text-forest-700 hover:file:bg-forest-100"
              onChange={handleWeeklyUpload}
              disabled={isLoading}
            />
          </div>
        </div>
        <div className="mt-4">
          <button className="btn-secondary" onClick={() => reloadDemoData()} disabled={isLoading}>
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
            Reset to Demo Data
          </button>
        </div>
      </section>

      {/* Metric definitions */}
      <section className="card p-6">
        <h3 className="section-title mb-4">Metric Definitions</h3>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="font-medium text-charcoal-800">Total Revenue</dt>
            <dd className="text-charcoal-500 text-xs">Sum of sales_revenue_inr from weekly sales in the selected period. If revenue is missing, estimated as units × unit price.</dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal-800">Week-on-Week Growth</dt>
            <dd className="text-charcoal-500 text-xs">(Latest week units ÷ Previous week units − 1) × 100. Requires at least two completed weeks.</dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal-800">Sell-Through Rate</dt>
            <dd className="text-charcoal-500 text-xs">articles_sold_8_weeks ÷ opening_stock_8_weeks_ago × 100 (from article master).</dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal-800">Reorder Alert</dt>
            <dd className="text-charcoal-500 text-xs">stock_left ≤ reorder_point_units (or stock_status = Reorder).</dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal-800">Stock Coverage</dt>
            <dd className="text-charcoal-500 text-xs">stock_left ÷ average weekly units sold (from available history). Null when history is insufficient.</dd>
          </div>
          <div>
            <dt className="font-medium text-charcoal-800">Retail Stock Value</dt>
            <dd className="text-charcoal-500 text-xs">Σ (stock_left × unit_selling_price_inr). This is a retail valuation, not cost.</dd>
          </div>
        </dl>
      </section>

      {/* RFID readiness note */}
      <section className="card p-6 bg-ivory-100">
        <h3 className="section-title mb-2">RFID & Backend Integration</h3>
        <p className="text-xs text-charcoal-600 leading-relaxed">
          The data layer is designed for future integration. Replace the DataProvider loaders with REST or real-time adapters
          that supply the same Article and WeeklySale interfaces. RFID detection events should update inventory state separately
          from sales transactions — an RFID read indicates presence, not a completed sale. Sales should only be recorded on
          confirmed checkout events. The presentation components depend only on the normalised interfaces and analytics services,
          so backend changes will not require UI rewrites.
        </p>
      </section>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}
