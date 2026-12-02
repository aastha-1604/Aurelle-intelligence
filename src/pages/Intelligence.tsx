
import { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useData } from '../contexts/DataProvider';
import { generateRecommendations, answerLocalQuery } from '../data/intelligence';
import { generateMLRestockRecommendations } from '../services/mlRecommendations';
import { getMLForecast } from '../services/mlService';
import type { JewelleryForecast } from '../services/mlService';
import type { ChatMessage } from '../types';
import {
  Send,
  Sparkles,
  Lightbulb,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  BrainCircuit,
  BarChart3,
  Package,
} from 'lucide-react';
import { cn } from '../utils/cn';

const STARTERS = [
  'What was my best-selling article?',
  'Which items should I restock first?',
  'Which metal is showing the strongest growth?',
  'What products are moving slowly?',
  'Summarise my business performance this week',
  'Which articles generated the most revenue?',
  'What is the predicted demand for next week?',
  'Which products have a stock shortage?',
];

export function Intelligence() {
  const {
    articles,
    weeklySales,
    dateRange,
    storeConfig,
    sourceStatus,
  } = useData();

  // ============================================================
  // CHATBOT STATE
  // ============================================================

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // ============================================================
  // ML STATE
  // ============================================================

  const [mlForecasts, setMLForecasts] = useState<JewelleryForecast[]>([]);
  const [forecastWeek, setForecastWeek] = useState('');
  const [mlLoading, setMLLoading] = useState(true);
  const [mlError, setMLError] = useState<string | null>(null);

  // ============================================================
  // EXISTING BUSINESS RECOMMENDATIONS
  // ============================================================

  const recommendations = useMemo(
    () => generateRecommendations(articles, weeklySales, dateRange),
    [articles, weeklySales, dateRange]
  );

  // ============================================================
  // FETCH ML FORECASTS
  // ============================================================

  const loadMLForecast = useCallback(async () => {
    setMLLoading(true);
    setMLError(null);

    try {
      const data = await getMLForecast();

      setMLForecasts(data.forecasts);
      setForecastWeek(data.forecast_week);
    } catch (error) {
      setMLError(
        error instanceof Error
          ? error.message
          : 'Unable to connect to ML backend'
      );
    } finally {
      setMLLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMLForecast();
  }, [loadMLForecast]);

  // ============================================================
  // SORT FORECASTS
  // ============================================================

  const sortedForecasts = useMemo(
    () =>
      [...mlForecasts].sort(
        (a, b) =>
          b.predicted_units_next_week -
          a.predicted_units_next_week
      ),
    [mlForecasts]
  );

  const topForecasts = sortedForecasts.slice(0, 5);

  // ============================================================
  // TOTAL PREDICTED DEMAND
  // ============================================================

  const totalPredictedDemand = useMemo(
    () =>
      mlForecasts.reduce(
        (sum, item) => sum + item.predicted_units_next_week,
        0
      ),
    [mlForecasts]
  );

  // ============================================================
  // ML RESTOCKING RECOMMENDATIONS
  // ============================================================

  const mlRestockRecommendations = useMemo(
    () => generateMLRestockRecommendations(articles, mlForecasts),
    [articles, mlForecasts]
  );

  const urgentRestocks = mlRestockRecommendations.filter(
    item => item.priority === 'Critical' || item.priority === 'High'
  );

  const unmatchedForecastCount =
    mlForecasts.length - mlRestockRecommendations.length;

  const totalSuggestedReorder = mlRestockRecommendations.reduce(
    (sum, item) => sum + item.suggestedReorder,
    0
  );

  // ============================================================
  // AUTO SCROLL CHAT
  // ============================================================

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ============================================================
  // ML-POWERED CHATBOT RESPONSES
  // ============================================================

  const answerMLQuery = (question: string): ChatMessage | null => {
    const q = question.toLowerCase();

    const isRestockQuery =
      q.includes('restock') ||
      q.includes('reorder') ||
      q.includes('replenish') ||
      q.includes('shortage') ||
      q.includes('stock shortage');

    const isDemandQuery =
      q.includes('predicted demand') ||
      q.includes('forecast') ||
      q.includes('next week') ||
      q.includes('future demand');

    if (!isRestockQuery && !isDemandQuery) {
      return null;
    }

    let content = '';

    if (mlLoading) {
      content =
        'ML forecasts are still loading. Please try again shortly.';
    } else if (mlError) {
      content = `ML forecasts are unavailable: ${mlError}`;
    } else if (mlForecasts.length === 0) {
      content = 'No ML forecasts are currently available.';
    } else if (isRestockQuery) {
      const priorityRank: Record<string, number> = {
        Critical: 4,
        High: 3,
        Medium: 2,
        Healthy: 1,
      };

      const items = [...mlRestockRecommendations]
        .filter(item => item.suggestedReorder > 0)
        .sort(
          (a, b) =>
            (priorityRank[b.priority] ?? 0) -
              (priorityRank[a.priority] ?? 0) ||
            b.shortage - a.shortage ||
            b.suggestedReorder - a.suggestedReorder
        )
        .slice(0, 5);

      if (items.length === 0) {
        content =
          'No products currently have a positive suggested reorder quantity.';
      } else {
        content =
          `ML Restocking Recommendations\n\n` +
          items
            .map(
              (item, index) =>
                `${index + 1}. ${item.name}\n` +
                `Predicted demand: ${item.predictedDemand} units\n` +
                `Available stock: ${item.availableStock} units\n` +
                `Shortage: ${item.shortage} units\n` +
                `Suggested reorder: ${item.suggestedReorder} units\n` +
                `Priority: ${item.priority}`
            )
            .join('\n\n') +
          `\n\nTotal suggested reorder: ${totalSuggestedReorder} units.`;
      }
    } else {
      content =
        `ML Demand Forecast\n\n` +
        `Forecast week: ${forecastWeek || 'Not available'}\n` +
        `Predicted total demand: ${totalPredictedDemand.toFixed(1)} units.\n\n` +
        `Top products by predicted demand:\n\n` +
        sortedForecasts
          .slice(0, 5)
          .map(
            (item, index) =>
              `${index + 1}. ${item.name}: ` +
              `${item.predicted_units_next_week.toFixed(2)} units`
          )
          .join('\n');
    }

    return {
      id: `ml-${Date.now()}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
      isLocal: true,
    };
  };

  // ============================================================
  // CHATBOT FUNCTION
  // ============================================================

  const send = (text: string) => {
    if (!text.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      const mlReply = answerMLQuery(text);

      const reply =
        mlReply ??
        answerLocalQuery(
          text,
          articles,
          weeklySales,
          dateRange,
          storeConfig.storeName
        );

      setMessages(prev => [...prev, reply]);
      setIsTyping(false);
    }, 400);
  };

  // ============================================================
  // MAIN DASHBOARD
  // ============================================================

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}
      <div>
        <h2 className="font-serif text-2xl font-semibold text-charcoal-800">
          AI Business Intelligence
        </h2>

        <p className="text-sm text-charcoal-500 mt-1">
          ML demand forecasting, inventory intelligence,
          restocking recommendations and business analytics.
        </p>

        <div className="mt-2 flex flex-wrap gap-2">
          <span className="badge badge-neutral">
            Local Analytics Mode
          </span>

          <span className="badge badge-neutral">
            ML Forecast Integration
          </span>
        </div>
      </div>

      {/* ====================================================== */}
      {/* ML DEMAND FORECAST */}
      {/* ====================================================== */}

      <div className="card p-5 space-y-5">

        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="section-title flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-gold-500" />
              AI Jewellery Demand Forecast
            </h3>

            <p className="text-xs text-charcoal-500 mt-1">
              Next-week demand predictions from the trained ML model.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadMLForecast()}
            disabled={mlLoading}
            className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-taupe-200 text-charcoal-600 hover:bg-ivory-100 disabled:opacity-50"
          >
            <RefreshCw
              className={cn(
                'w-4 h-4',
                mlLoading && 'animate-spin'
              )}
            />
            Refresh
          </button>
        </div>

        {mlLoading && (
          <p className="text-sm text-charcoal-500">
            Loading ML predictions...
          </p>
        )}

        {mlError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-600">
              {mlError}
            </p>

            <p className="text-xs text-red-500 mt-1">
              Make sure FastAPI is running on port 8002.
            </p>
          </div>
        )}

        {!mlLoading && !mlError && mlForecasts.length === 0 && (
          <p className="text-sm text-charcoal-500">
            No ML forecasts available.
          </p>
        )}

        {!mlLoading && !mlError && mlForecasts.length > 0 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

              <div className="rounded-xl bg-ivory-100 p-4">
                <p className="text-xs text-charcoal-500">
                  Predicted Weekly Demand
                </p>

                <p className="text-2xl font-semibold text-charcoal-800 mt-2">
                  {totalPredictedDemand.toFixed(1)}
                </p>

                <p className="text-xs text-charcoal-400 mt-1">
                  Forecast units
                </p>
              </div>

              <div className="rounded-xl bg-ivory-100 p-4">
                <p className="text-xs text-charcoal-500">
                  Products Analysed
                </p>

                <p className="text-2xl font-semibold text-charcoal-800 mt-2">
                  {mlForecasts.length}
                </p>

                <p className="text-xs text-charcoal-400 mt-1">
                  Jewellery articles
                </p>
              </div>

              <div className="rounded-xl bg-ivory-100 p-4">
                <p className="text-xs text-charcoal-500">
                  Forecast Week
                </p>

                <p className="text-lg font-semibold text-charcoal-800 mt-2">
                  {forecastWeek || 'Not available'}
                </p>

                <p className="text-xs text-charcoal-400 mt-1">
                  Week starting
                </p>
              </div>

            </div>

            {/* TOP FIVE FORECASTS */}

            <div>
              <h4 className="text-sm font-semibold text-charcoal-800 flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-forest-500" />
                Top 5 Products by Predicted Demand
              </h4>

              <div className="space-y-3">
                {topForecasts.map((item, index) => {
                  const maxDemand =
                    topForecasts[0]?.predicted_units_next_week || 1;

                  const percentage = Math.max(
                    0,
                    (item.predicted_units_next_week / maxDemand) * 100
                  );

                  return (
                    <div key={item.article_id} className="space-y-1">

                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-charcoal-700">
                          {index + 1}. {item.name}
                        </p>

                        <p className="text-xs font-semibold text-forest-700">
                          {item.predicted_units_next_week.toFixed(2)} units
                        </p>
                      </div>

                      <div className="w-full bg-taupe-100 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-forest-500 h-2 rounded-full"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>

            {/* COMPLETE FORECAST TABLE */}

            <div>
              <h4 className="text-sm font-semibold text-charcoal-800 flex items-center gap-2 mb-3">
                <BarChart3 className="w-4 h-4 text-gold-500" />
                Complete Product Demand Forecast
              </h4>

              <div className="overflow-x-auto rounded-lg border border-taupe-100">
                <table className="w-full text-sm">
                  <thead className="bg-ivory-100 text-charcoal-600">
                    <tr>
                      <th className="text-left p-3">Article ID</th>
                      <th className="text-left p-3">Jewellery Product</th>
                      <th className="text-right p-3">Predicted Units</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sortedForecasts.map(item => (
                      <tr
                        key={item.article_id}
                        className="border-t border-taupe-100"
                      >
                        <td className="p-3 text-charcoal-500">
                          {item.article_id}
                        </td>

                        <td className="p-3 text-charcoal-800">
                          {item.name}
                        </td>

                        <td className="p-3 text-right font-semibold text-forest-700">
                          {item.predicted_units_next_week.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <p className="text-xs text-charcoal-400">
              Forecasts are based on simulated historical jewellery sales
              data and are intended for demonstration.
            </p>
          </>
        )}
      </div>

      {/* ====================================================== */}
      {/* ML RESTOCKING RECOMMENDATIONS */}
      {/* ====================================================== */}

      <div className="card p-5 space-y-5">

        <div>
          <h3 className="section-title flex items-center gap-2">
            <Package className="w-5 h-5 text-gold-500" />
            ML-Powered Restocking Recommendations
          </h3>

          <p className="text-xs text-charcoal-500 mt-1">
            Inventory replenishment suggestions based on
            predicted weekly demand and available stock.
          </p>
        </div>

        {mlLoading && (
          <p className="text-sm text-charcoal-500">
            Calculating restocking recommendations...
          </p>
        )}

        {mlError && (
          <p className="text-sm text-red-500">
            Unable to calculate recommendations: {mlError}
          </p>
        )}

        {!mlLoading && !mlError && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

              <div className="rounded-xl bg-ivory-100 p-4">
                <p className="text-xs text-charcoal-500">
                  Products Matched
                </p>

                <p className="text-2xl font-semibold text-charcoal-800 mt-2">
                  {mlRestockRecommendations.length}
                </p>
              </div>

              <div className="rounded-xl bg-ivory-100 p-4">
                <p className="text-xs text-charcoal-500">
                  Urgent Restocking
                </p>

                <p className="text-2xl font-semibold text-charcoal-800 mt-2">
                  {urgentRestocks.length}
                </p>
              </div>

              <div className="rounded-xl bg-ivory-100 p-4">
                <p className="text-xs text-charcoal-500">
                  Total Suggested Reorder
                </p>

                <p className="text-2xl font-semibold text-charcoal-800 mt-2">
                  {totalSuggestedReorder}
                </p>

                <p className="text-xs text-charcoal-400 mt-1">
                  Units
                </p>
              </div>

            </div>

            {unmatchedForecastCount > 0 && (
              <p className="text-xs text-amber-700">
                {unmatchedForecastCount} forecast products could not
                be matched to inventory article IDs.
              </p>
            )}

            {mlRestockRecommendations.length === 0 ? (
              <p className="text-sm text-charcoal-500">
                No matching inventory records found.
                Check the article IDs in the inventory
                and ML forecast datasets.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-taupe-100">
                <table className="w-full text-sm">

                  <thead className="bg-ivory-100 text-charcoal-600">
                    <tr>
                      <th className="text-left p-3">Jewellery</th>
                      <th className="text-right p-3">Predicted Demand</th>
                      <th className="text-right p-3">Available Stock</th>
                      <th className="text-right p-3">Shortage</th>
                      <th className="text-right p-3">Suggested Reorder</th>
                      <th className="text-center p-3">Priority</th>
                    </tr>
                  </thead>

                  <tbody>
                    {mlRestockRecommendations.map(item => (
                      <tr
                        key={item.articleId}
                        className="border-t border-taupe-100"
                      >
                        <td className="p-3 font-medium text-charcoal-800">
                          {item.name}
                        </td>

                        <td className="p-3 text-right">
                          {item.predictedDemand}
                        </td>

                        <td className="p-3 text-right">
                          {item.availableStock}
                        </td>

                        <td className="p-3 text-right">
                          {item.shortage}
                        </td>

                        <td className="p-3 text-right font-semibold text-forest-700">
                          {item.suggestedReorder}
                        </td>

                        <td className="p-3 text-center">
                          <span
                            className={cn(
                              'badge',
                              item.priority === 'Critical' ||
                              item.priority === 'High'
                                ? 'badge-warning'
                                : 'badge-neutral'
                            )}
                          >
                            {item.priority}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>

                </table>
              </div>
            )}

            <p className="text-xs text-charcoal-400">
              Inventory source: {
                sourceStatus === 'demo'
                  ? 'Demo data'
                  : sourceStatus === 'uploaded'
                    ? 'Uploaded data'
                    : 'Live data'
              }. Forecasts use simulated historical sales.
              Reorder quantities are estimates.
            </p>
          </>
        )}
      </div>

      {/* ====================================================== */}
      {/* EXISTING RECOMMENDATIONS AND CHAT */}
      {/* ====================================================== */}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

        {/* EXISTING BUSINESS RECOMMENDATIONS */}

        <div className="lg:col-span-2 space-y-4">

          <h3 className="section-title flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-gold-500" />
            Recommendations
          </h3>

          {recommendations.length === 0 && (
            <p className="text-sm text-charcoal-400">
              No recommendations generated for the current data.
            </p>
          )}

          {recommendations.map(rec => (
            <div
              key={rec.id}
              className={cn(
                'card p-4 border-l-4',
                rec.priority === 'high'
                  ? 'border-l-gold-500'
                  : rec.priority === 'medium'
                    ? 'border-l-forest-400'
                    : 'border-l-taupe-300'
              )}
            >

              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-charcoal-800">
                  {rec.title}
                </p>

                <span
                  className={cn(
                    'badge shrink-0',
                    rec.priority === 'high'
                      ? 'badge-warning'
                      : 'badge-neutral'
                  )}
                >
                  {rec.priority}
                </span>
              </div>

              <p className="text-xs text-charcoal-500 mt-1.5">
                {rec.observation}
              </p>

              <p className="text-xs text-charcoal-400 mt-1 italic">
                {rec.evidence}
              </p>

              <p className="text-xs text-forest-700 font-medium mt-2 flex items-start gap-1">
                <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                {rec.action}
              </p>

              <p className="text-[10px] text-charcoal-400 mt-2">
                Confidence: {rec.confidence}
              </p>

            </div>
          ))}
        </div>

        {/* ==================================================== */}
        {/* ASK AURELLE CHATBOT */}
        {/* ==================================================== */}

        <div className="lg:col-span-3 card flex flex-col h-[560px]">

          <div className="px-5 py-4 border-b border-taupe-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-forest-500" />

            <h3 className="font-serif text-lg font-semibold text-charcoal-800">
              Ask Aurelle
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">

            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-charcoal-500">
                  Ask about sales, inventory, metals, ML forecasts,
                  restocking or business performance.
                  Answers are generated from your dashboard data.
                </p>

                <div className="flex flex-wrap gap-2">
                  {STARTERS.map(s => (
                    <button
                      key={s}
                      type="button"
                      className="text-xs px-3 py-1.5 rounded-full border border-taupe-200 text-charcoal-600 hover:bg-ivory-100 transition-colors"
                      onClick={() => send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map(m => (
              <div
                key={m.id}
                className={cn(
                  'flex',
                  m.role === 'user'
                    ? 'justify-end'
                    : 'justify-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[85%] rounded-lg px-4 py-2.5 text-sm',
                    m.role === 'user'
                      ? 'bg-forest-500 text-white'
                      : 'bg-ivory-100 text-charcoal-800'
                  )}
                >
                  <div className="whitespace-pre-wrap">
                    {m.content}
                  </div>

                  {m.evidence && m.evidence.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-taupe-200/50 text-xs opacity-80">
                      {m.evidence.map((e, i) => (
                        <div key={i}>{e}</div>
                      ))}
                    </div>
                  )}

                  {m.isLocal && (
                    <p className="text-[10px] mt-1 opacity-60">
                      Local analytics
                    </p>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-ivory-100 rounded-lg px-4 py-2 text-sm text-charcoal-400">
                  Analysing…
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <div className="p-4 border-t border-taupe-100">
            <form
              className="flex gap-2"
              onSubmit={e => {
                e.preventDefault();
                send(input);
              }}
            >
              <input
                className="input flex-1"
                placeholder="Ask about your jewellery business…"
                value={input}
                onChange={e => setInput(e.target.value)}
              />

              <button
                type="submit"
                className="btn-primary"
                disabled={!input.trim() || isTyping}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

        </div>
      </div>

    </div>
  );
}
