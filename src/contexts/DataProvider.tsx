import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import type { Article, WeeklySale, DataSourceStatus, StoreConfig, DateRange, UploadResult } from '../types';
import { loadDemoArticles, loadDemoWeeklySales, parseCsvFile, parseExcelFile, parseArticlesFromRows, parseWeeklyFromRows } from '../data/parser';

interface DataContextValue {
  articles: Article[];
  weeklySales: WeeklySale[];
  sourceStatus: DataSourceStatus;
  lastRefresh: Date | null;
  validationWarnings: string[];
  isLoading: boolean;
  error: string | null;
  storeConfig: StoreConfig;
  dateRange: DateRange | null;
  setDateRange: (range: DateRange | null) => void;
  setStoreConfig: (config: Partial<StoreConfig>) => void;
  reloadDemoData: () => Promise<void>;
  uploadArticles: (file: File) => Promise<UploadResult>;
  uploadWeeklySales: (file: File) => Promise<UploadResult>;
  clearError: () => void;
}

const defaultStoreConfig: StoreConfig = {
  storeName: 'Aurelle Flagship',
  currency: 'INR',
  currencySymbol: '₹',
  defaultPeriodWeeks: 8,
  lowStockThresholdMultiplier: 1,
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [articles, setArticles] = useState<Article[]>([]);
  const [weeklySales, setWeeklySales] = useState<WeeklySale[]>([]);
  const [sourceStatus, setSourceStatus] = useState<DataSourceStatus>('demo');
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [storeConfig, setStoreConfigState] = useState<StoreConfig>(() => {
    try {
      const saved = localStorage.getItem('aurelle-store-config');
      return saved ? { ...defaultStoreConfig, ...JSON.parse(saved) } : defaultStoreConfig;
    } catch {
      return defaultStoreConfig;
    }
  });
  const [dateRange, setDateRange] = useState<DateRange | null>(null);

  const loadDemo = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [arts, sales] = await Promise.all([loadDemoArticles(), loadDemoWeeklySales()]);
      setArticles(arts);
      setWeeklySales(sales);
      setSourceStatus('demo');
      setLastRefresh(new Date());
      setValidationWarnings([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load demo data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDemo();
  }, [loadDemo]);

  const setStoreConfig = useCallback((partial: Partial<StoreConfig>) => {
    setStoreConfigState(prev => {
      const next = { ...prev, ...partial };
      localStorage.setItem('aurelle-store-config', JSON.stringify(next));
      return next;
    });
  }, []);

  const uploadArticles = useCallback(async (file: File): Promise<UploadResult> => {
    setIsLoading(true);
    setError(null);
    try {
      let headers: string[] = [];
      let rows: Record<string, unknown>[] = [];

      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        const sheets = await parseExcelFile(file);
        // Prefer sheet named like Article or Master
        const preferred = sheets.find(s => /article|master|product/i.test(s.sheetName)) || sheets[0];
        if (!preferred) throw new Error('No sheets found in Excel file');
        headers = preferred.headers;
        rows = preferred.rows;
      } else {
        const parsed = await parseCsvFile(file);
        headers = parsed.headers;
        rows = parsed.rows;
      }

      const result = parseArticlesFromRows(headers, rows);
      if (result.success && result.articles) {
        setArticles(result.articles);
        setSourceStatus('uploaded');
        setLastRefresh(new Date());
        setValidationWarnings(result.warnings);
      }
      return result;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Upload failed';
      setError(msg);
      return { success: false, warnings: [], errors: [msg] };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const uploadWeeklySales = useCallback(async (file: File): Promise<UploadResult> => {
    setIsLoading(true);
    setError(null);
    try {
      let headers: string[] = [];
      let rows: Record<string, unknown>[] = [];

      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        const sheets = await parseExcelFile(file);
        const preferred = sheets.find(s => /weekly|sales|transaction/i.test(s.sheetName)) || sheets[0];
        if (!preferred) throw new Error('No sheets found in Excel file');
        headers = preferred.headers;
        rows = preferred.rows;
      } else {
        const parsed = await parseCsvFile(file);
        headers = parsed.headers;
        rows = parsed.rows;
      }

      const result = parseWeeklyFromRows(headers, rows);
      if (result.success && result.weeklySales) {
        setWeeklySales(result.weeklySales);
        setSourceStatus('uploaded');
        setLastRefresh(new Date());
        setValidationWarnings(prev => [...prev, ...result.warnings]);
      }
      return result;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Upload failed';
      setError(msg);
      return { success: false, warnings: [], errors: [msg] };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const value: DataContextValue = {
    articles,
    weeklySales,
    sourceStatus,
    lastRefresh,
    validationWarnings,
    isLoading,
    error,
    storeConfig,
    dateRange,
    setDateRange,
    setStoreConfig,
    reloadDemoData: loadDemo,
    uploadArticles,
    uploadWeeklySales,
    clearError: () => setError(null),
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
