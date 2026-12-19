import { z } from 'zod';
import type { CsvRow, ExceptionFlag, ReportTypeId } from '../types';
import { DATE_RE } from './schemas';

export interface ReportTypeConfig {
  id: ReportTypeId;
  label: string;
  description: string;
  icon: string;
  requiredHeaders: string[];
  optionalHeaders: string[];
  amountLabel: string;
  highAmountThreshold: number;
  sampleFile: string;
  rowSchema: z.ZodTypeAny;
  normalize: (raw: Record<string, string>, id: string, parseIssues: ExceptionFlag[]) => CsvRow;
  demoRows: Record<string, string>[];
}

function issuesToFlags(issues: z.ZodIssue[]): ExceptionFlag[] {
  const flags = new Set<ExceptionFlag>();
  for (const issue of issues) {
    const path = String(issue.path[0] ?? '');
    if (path === 'date' || path === 'updated') flags.add('INVALID_DATE');
    else flags.add('MISSING_FIELD');
  }
  return [...flags];
}

function num(raw: Record<string, string>, key: string): number {
  const s = (raw[key] ?? '').trim().replace(/\s/g, '');
  if (s === '') return Number.NaN;
  // "1,234.56" → przecinki to tysiące; "1234,56" → przecinek to separator dziesiętny
  const normalized = s.includes('.') && s.includes(',') ? s.replace(/,/g, '') : s.replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : Number.NaN;
}

const invoiceSchema = z.object({
  name: z.string().trim().min(1),
  amount: z.coerce.number().finite(),
  currency: z.string().trim().length(3).optional().or(z.literal('')),
  date: z.string().trim().regex(DATE_RE),
  category: z.string().trim().optional(),
});

const productSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.coerce.number().finite(),
  currency: z.string().trim().length(3).optional().or(z.literal('')),
  category: z.string().trim().optional(),
  updated: z.string().trim().regex(DATE_RE).optional().or(z.literal('')),
});

const stockSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  quantity: z.coerce.number().int().finite(),
  warehouse: z.string().trim().min(1),
  updated: z.string().trim().regex(DATE_RE).optional().or(z.literal('')),
});

const today = () => new Date().toISOString().slice(0, 10);

export const REPORT_TYPES: Record<ReportTypeId, ReportTypeConfig> = {
  invoices: {
    id: 'invoices',
    label: 'Faktury',
    description: 'Weryfikacja faktur kosztowych: kwoty, waluty, daty, duplikaty.',
    icon: '🧾',
    requiredHeaders: ['name', 'amount', 'currency', 'date'],
    optionalHeaders: ['category'],
    amountLabel: 'Kwota',
    highAmountThreshold: 10_000,
    sampleFile: '/samples/invoices.csv',
    rowSchema: invoiceSchema,
    normalize: (raw, id, parseIssues) => ({
      id,
      raw,
      fields: {
        name: (raw.name ?? '').trim(),
        amount: num(raw, 'amount'),
        currency: (raw.currency ?? 'PLN').trim().toUpperCase() || 'PLN',
        date: (raw.date ?? '').trim(),
        category: raw.category?.trim() || undefined,
      },
      parseIssues,
    }),
    demoRows: [
      { name: 'Faktura FV/2026/014 — księgowość', amount: '2450.00', currency: 'PLN', date: '2026-06-30', category: 'księgowość' },
      { name: 'Faktura FV/2026/015 — księgowość', amount: '2450.00', currency: 'PLN', date: '2026-07-01', category: 'księgowość' },
      { name: 'Licencja oprogramowania — czerwiec', amount: '899.99', currency: 'PLN', date: '2026-06-15', category: 'IT' },
      { name: 'Usługa marketingowa — kampania Q3', amount: '12500.00', currency: 'PLN', date: '2026-07-05', category: 'marketing' },
      { name: 'Zwrot kosztów podróży', amount: '-320.50', currency: 'PLN', date: '2026-06-20', category: 'podróże' },
      { name: 'Faktura za hosting', amount: '149.00', currency: 'PLN', date: '2027-01-10', category: 'IT' },
      { name: '', amount: '350.00', currency: 'PLN', date: '2026-06-28', category: '' },
      { name: 'Usługa konsultingowa', amount: '7800.00', currency: 'EUR', date: 'nie-data', category: 'konsulting' },
    ],
  },
  products: {
    id: 'products',
    label: 'Opisy produktów',
    description: 'Katalog produktów: SKU, nazwa, cena, kategoria — kontrola kompletności opisów.',
    icon: '📦',
    requiredHeaders: ['sku', 'name', 'price', 'currency'],
    optionalHeaders: ['category', 'updated'],
    amountLabel: 'Cena',
    highAmountThreshold: 50_000,
    sampleFile: '/samples/products.csv',
    rowSchema: productSchema,
    normalize: (raw, id, parseIssues) => ({
      id,
      raw,
      fields: {
        name: `${(raw.sku ?? '').trim()} — ${(raw.name ?? '').trim()}`.replace(/^—\s*/, ''),
        amount: num(raw, 'price'),
        currency: (raw.currency ?? 'PLN').trim().toUpperCase() || 'PLN',
        date: (raw.updated ?? '').trim() || today(),
        category: raw.category?.trim() || undefined,
      },
      parseIssues,
    }),
    demoRows: [
      { sku: 'SKU-1001', name: 'Klawiatura mechaniczna', price: '349.00', currency: 'PLN', category: 'akcesoria', updated: '2026-07-01' },
      { sku: 'SKU-1002', name: 'Mysz bezprzewodowa', price: '129.99', currency: 'PLN', category: 'akcesoria', updated: '2026-07-02' },
      { sku: 'SKU-1003', name: 'Monitor 27" 4K', price: '1899.00', currency: 'PLN', category: 'monitory', updated: '2026-06-28' },
      { sku: 'SKU-1004', name: 'Laptop biznesowy 14"', price: '5499.00', currency: 'PLN', category: 'laptopy', updated: '2026-07-03' },
      { sku: 'SKU-1005', name: 'Cienka na fakturze', price: '-10.00', currency: 'PLN', category: 'inne', updated: '2026-07-04' },
      { sku: 'SKU-1006', name: 'Stacja dokująca USB-C', price: '899.00', currency: 'PLN', category: 'akcesoria', updated: 'nie-data' },
      { sku: '', name: 'Produkt bez SKU', price: '59.00', currency: 'PLN', category: '', updated: '2026-07-05' },
    ],
  },
  stock: {
    id: 'stock',
    label: 'Stany magazynowe',
    description: 'Stany magazynowe: SKU, ilość, magazyn — ujemne stany i anomalie ilościowe.',
    icon: '🏬',
    requiredHeaders: ['sku', 'name', 'quantity', 'warehouse'],
    optionalHeaders: ['updated'],
    amountLabel: 'Ilość',
    highAmountThreshold: 5_000,
    sampleFile: '/samples/stock.csv',
    rowSchema: stockSchema,
    normalize: (raw, id, parseIssues) => ({
      id,
      raw,
      fields: {
        name: `${(raw.sku ?? '').trim()} — ${(raw.name ?? '').trim()}`.replace(/^—\s*/, ''),
        amount: num(raw, 'quantity'),
        currency: 'szt.',
        date: (raw.updated ?? '').trim() || today(),
        category: raw.warehouse?.trim() || undefined,
      },
      parseIssues,
    }),
    demoRows: [
      { sku: 'SKU-2001', name: 'Klawiatura mechaniczna', quantity: '42', warehouse: 'MAG-A', updated: '2026-07-05' },
      { sku: 'SKU-2002', name: 'Mysz bezprzewodowa', quantity: '17', warehouse: 'MAG-A', updated: '2026-07-05' },
      { sku: 'SKU-2003', name: 'Monitor 27" 4K', quantity: '0', warehouse: 'MAG-B', updated: '2026-07-04' },
      { sku: 'SKU-2004', name: 'Laptop biznesowy 14"', quantity: '-3', warehouse: 'MAG-B', updated: '2026-07-03' },
      { sku: 'SKU-2005', name: 'Stacja dokująca USB-C', quantity: '6200', warehouse: 'MAG-C', updated: '2026-07-02' },
      { sku: 'SKU-2006', name: 'Bez nazwy magazynu', quantity: '8', warehouse: '', updated: '2026-07-01' },
    ],
  },
};

export const REPORT_TYPE_LIST: ReportTypeConfig[] = [
  REPORT_TYPES.invoices,
  REPORT_TYPES.products,
  REPORT_TYPES.stock,
];

export function getReportType(id: ReportTypeId): ReportTypeConfig {
  return REPORT_TYPES[id] ?? REPORT_TYPES.invoices;
}

export function validateRow(config: ReportTypeConfig, raw: Record<string, string>): ExceptionFlag[] {
  const parsed = config.rowSchema.safeParse(raw);
  return parsed.success ? [] : issuesToFlags(parsed.error.issues);
}
