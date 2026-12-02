import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { ARTICLE_FIELD_MAP, WEEKLY_FIELD_MAP } from './schema';
import type { Article, WeeklySale, ColumnMapping, UploadResult } from '../types';

function findColumn(headers: string[], candidates: string[]): string | null {
  const lowerHeaders = headers.map(h => h.toLowerCase().trim());
  for (const c of candidates) {
    const idx = lowerHeaders.indexOf(c.toLowerCase());
    if (idx >= 0) return headers[idx];
  }
  return null;
}

function buildMapping(headers: string[], fieldMap: Record<string, string[]>): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const [target, candidates] of Object.entries(fieldMap)) {
    const found = findColumn(headers, candidates);
    if (found) mapping[target] = found;
  }
  return mapping;
}

function parseNumber(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  const n = Number(String(val).replace(/,/g, ''));
  return isNaN(n) ? 0 : n;
}

function parseNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(String(val).replace(/,/g, ''));
  return isNaN(n) ? null : n;
}

function normalizeArticleRow(row: Record<string, unknown>, mapping: ColumnMapping): Article {
  const get = (key: string) => {
    const col = mapping[key];
    return col ? row[col] : undefined;
  };

  return {
    epc: String(get('epc') ?? ''),
    articleId: String(get('articleId') ?? ''),
    name: String(get('name') ?? 'Unknown'),
    articleType: String(get('articleType') ?? 'Other'),
    metal: String(get('metal') ?? 'Unknown'),
    purity: String(get('purity') ?? ''),
    stone: String(get('stone') ?? 'None'),
    weight: parseNumber(get('weight')),
    unitSellingPriceInr: parseNumber(get('unitSellingPriceInr')),
    openingStock: parseNumber(get('openingStock')),
    articlesSold8Weeks: parseNumber(get('articlesSold8Weeks')),
    articlesSoldLastWeek: parseNumber(get('articlesSoldLastWeek')),
    articlesSoldPreviousWeek: parseNumber(get('articlesSoldPreviousWeek')),
    stockLeft: parseNumber(get('stockLeft')),
    revenue8WeeksInr: parseNumber(get('revenue8WeeksInr')),
    sellThroughPct: parseNumber(get('sellThroughPct')),
    reorderPointUnits: parseNumber(get('reorderPointUnits')),
    stockStatus: String(get('stockStatus') ?? (parseNumber(get('stockLeft')) <= parseNumber(get('reorderPointUnits')) ? 'Reorder' : 'Healthy')),
    weeklySalesGrowthPct: parseNullableNumber(get('weeklySalesGrowthPct')),
  };
}

function normalizeWeeklyRow(row: Record<string, unknown>, mapping: ColumnMapping): WeeklySale {
  const get = (key: string) => {
    const col = mapping[key];
    return col ? row[col] : undefined;
  };

  const units = parseNumber(get('unitsSold'));
  const price = parseNumber(get('unitSellingPriceInr'));
  let revenue = parseNumber(get('salesRevenueInr'));
  if (revenue === 0 && units > 0 && price > 0) {
    revenue = units * price; // estimate if missing
  }

  return {
    weekStart: String(get('weekStart') ?? ''),
    weekEnd: String(get('weekEnd') ?? ''),
    articleId: String(get('articleId') ?? ''),
    name: String(get('name') ?? ''),
    articleType: String(get('articleType') ?? ''),
    metal: String(get('metal') ?? ''),
    unitsSold: units,
    unitSellingPriceInr: price,
    salesRevenueInr: revenue,
  };
}

export async function parseCsvFile(file: File | string): Promise<{ headers: string[]; rows: Record<string, unknown>[] }> {
  const csvText = typeof file === 'string' ? file : await file.text();
  const results = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
  });
  if (results.errors.length > 0 && results.data.length === 0) {
    throw new Error(results.errors[0].message);
  }
  return { headers: results.meta.fields || [], rows: results.data };
}

export async function parseExcelFile(file: File): Promise<{ sheetName: string; headers: string[]; rows: Record<string, unknown>[] }[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const results: { sheetName: string; headers: string[]; rows: Record<string, unknown>[] }[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (json.length > 0) {
      const headers = Object.keys(json[0]);
      results.push({ sheetName, headers, rows: json });
    }
  }
  return results;
}

export function parseArticlesFromRows(
  headers: string[],
  rows: Record<string, unknown>[],
  customMapping?: ColumnMapping
): UploadResult {
  const mapping = customMapping || buildMapping(headers, ARTICLE_FIELD_MAP);
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!mapping.articleId) {
    errors.push('Missing required column for article_id / SKU');
  }
  if (!mapping.name) {
    warnings.push('No name column found; articles will be labeled Unknown');
  }

  const articles: Article[] = [];
  const seenIds = new Set<string>();

  for (const row of rows) {
    const article = normalizeArticleRow(row, mapping);
    if (!article.articleId) continue;
    if (seenIds.has(article.articleId)) {
      warnings.push(`Duplicate article_id: ${article.articleId}`);
      continue;
    }
    seenIds.add(article.articleId);
    articles.push(article);
  }

  if (articles.length === 0) {
    errors.push('No valid articles could be parsed');
  }

  return {
    success: errors.length === 0,
    articles,
    warnings,
    errors,
  };
}

export function parseWeeklyFromRows(
  headers: string[],
  rows: Record<string, unknown>[],
  customMapping?: ColumnMapping
): UploadResult {
  const mapping = customMapping || buildMapping(headers, WEEKLY_FIELD_MAP);
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!mapping.weekStart) {
    errors.push('Missing required column for week_start / date');
  }
  if (!mapping.articleId) {
    errors.push('Missing required column for article_id');
  }
  if (!mapping.unitsSold) {
    errors.push('Missing required column for units_sold');
  }

  const weeklySales: WeeklySale[] = [];

  for (const row of rows) {
    const sale = normalizeWeeklyRow(row, mapping);
    if (!sale.articleId || !sale.weekStart) continue;
    weeklySales.push(sale);
  }

  if (weeklySales.length === 0 && errors.length === 0) {
    warnings.push('No weekly sales records found');
  }

  return {
    success: errors.length === 0,
    weeklySales,
    warnings,
    errors,
  };
}

export async function loadDemoArticles(): Promise<Article[]> {
  const response = await fetch('/data/article_master.csv');
  const text = await response.text();
  const { headers, rows } = await parseCsvFile(text);
  const result = parseArticlesFromRows(headers, rows);
  if (!result.success || !result.articles) {
    throw new Error(result.errors.join('; ') || 'Failed to load demo articles');
  }
  return result.articles;
}

export async function loadDemoWeeklySales(): Promise<WeeklySale[]> {
  const response = await fetch('/data/weekly_sales.csv');
  const text = await response.text();
  const { headers, rows } = await parseCsvFile(text);
  const result = parseWeeklyFromRows(headers, rows);
  if (!result.success || !result.weeklySales) {
    throw new Error(result.errors.join('; ') || 'Failed to load demo weekly sales');
  }
  return result.weeklySales;
}
