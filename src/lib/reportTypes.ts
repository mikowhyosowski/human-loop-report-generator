import { z } from 'zod';
import type { CsvRow, ExceptionFlag, ReportTypeId } from '../types';
import { DATE_RE } from './schemas';

/**
 * Konfiguracja jednego typu raportu.
 *
 * Aby dodać nowy typ raportu, wystarczy zarejestrować go przez `defineReportType(...)`
 * na końcu tego pliku (plus próbka CSV w `public/samples/` i `demoRows`):
 * nie trzeba edytować żadnego unionu typów — `ReportTypeId` to otwarty `string`,
 * a rejestr w tym module jest jedynym źródłem prawdy o dostępnych typach.
 */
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

const today = () => new Date().toISOString().slice(0, 10);

/* ------------------------------------------------------------------ */
/* Rejestr typów raportów                                              */
/* ------------------------------------------------------------------ */

const registry = new Map<string, ReportTypeConfig>();

/** ID wbudowanego typu domyślnego (używany jako fallback dla nieznanych id). */
export const DEFAULT_REPORT_TYPE_ID: ReportTypeId = 'invoices';

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Rejestruje nowy typ raportu w runtime. Rzuca, gdy id jest puste/niepoprawne
 * albo zajęte — rejestr ma pozostać spójny (jeden wpis na id).
 */
export function registerReportType(config: ReportTypeConfig): ReportTypeConfig {
  if (!ID_RE.test(config.id)) {
    throw new Error(`Nieprawidłowe id typu raportu: "${config.id}" (dozwolone: a-z, 0-9, myślnik).`);
  }
  if (registry.has(config.id)) {
    throw new Error(`Typ raportu "${config.id}" jest już zarejestrowany.`);
  }
  registry.set(config.id, config);
  return config;
}

/**
 * Deklaracja nowego typu raportu — skrót nad `registerReportType`.
 * Wystarczy jedno wywołanie, żeby typ pojawił się w pickerze, walidacji CSV,
 * demo data, historii i eksporcie.
 */
export function defineReportType(config: ReportTypeConfig): ReportTypeConfig {
  return registerReportType(config);
}

/** Aktualna (żywa) lista zarejestrowanych typów — kolejność rejestracji. */
export function listReportTypes(): ReportTypeConfig[] {
  return [...registry.values()];
}

/** Zwraca konfigurację typu; nieznane id → typ domyślny. Rzuca, gdy rejestr jest pusty. */
export function getReportType(id: ReportTypeId): ReportTypeConfig {
  const fallback = registry.get(DEFAULT_REPORT_TYPE_ID) ?? listReportTypes()[0];
  if (!fallback) throw new Error('Rejestr typów raportów jest pusty — zarejestruj przynajmniej jeden typ (defineReportType).');
  return registry.get(id) ?? fallback;
}

export function getDefaultReportType(): ReportTypeConfig {
  return getReportType(DEFAULT_REPORT_TYPE_ID);
}

export function validateRow(config: ReportTypeConfig, raw: Record<string, string>): ExceptionFlag[] {
  const parsed = config.rowSchema.safeParse(raw);
  return parsed.success ? [] : issuesToFlags(parsed.error.issues);
}

/* ------------------------------------------------------------------ */
/* Helper do `normalize` — mapowanie kolumn CSV na wspólne pola CsvRow */
/* ------------------------------------------------------------------ */

type FieldSource = string | ((raw: Record<string, string>) => string);

export interface NormalizeMap {
  /** Kolumna (lub funkcja) dająca `fields.name`. */
  name: FieldSource;
  /** Kolumna z kwotą/ilością/godzinami → `fields.amount`. */
  amount: string;
  /** Kolumna z walutą (domyślnie `currency`, fallback `PLN`). */
  currency?: string;
  /** Stała jednostka zamiast kolumny waluty (np. `szt.`, `h`). */
  fixedCurrency?: string;
  /** Kolumna z datą ISO. */
  date?: string;
  /** Gdy brak daty — wstaw dzisiejszą datę. */
  dateFallbackToday?: boolean;
  /** Kolumna kategorii → `fields.category`. */
  category?: string;
}

/**
 * Buduje `normalize` z prostego mapowania kolumn — większość nowych typów
 * raportu to tylko: name/amount/date/category pod innymi nagłówkami.
 */
export function simpleNormalize(map: NormalizeMap): ReportTypeConfig['normalize'] {
  const pick = (src: FieldSource, raw: Record<string, string>): string =>
    typeof src === 'function' ? src(raw) : (raw[src] ?? '').trim();
  return (raw, id, parseIssues) => ({
    id,
    raw,
    parseIssues,
    fields: {
      name: pick(map.name, raw),
      amount: num(raw, map.amount),
      currency: map.fixedCurrency ?? ((raw[map.currency ?? 'currency'] ?? '').trim().toUpperCase() || 'PLN'),
      date: map.date ? (raw[map.date] ?? '').trim() || (map.dateFallbackToday ? today() : '') : '',
      category: map.category ? raw[map.category]?.trim() || undefined : undefined,
    },
  });
}

/** `sku — nazwa` (bez wiodącego „—”, gdy brakuje SKU). */
function skuName(raw: Record<string, string>): string {
  return `${(raw.sku ?? '').trim()} — ${(raw.name ?? '').trim()}`.replace(/^—\s*/, '');
}

/* ------------------------------------------------------------------ */
/* Schemy Zod per typ                                                  */
/* ------------------------------------------------------------------ */

const currencyField = z.string().trim().length(3).optional().or(z.literal(''));
const categoryField = z.string().trim().optional();

const invoiceSchema = z.object({
  name: z.string().trim().min(1),
  amount: z.coerce.number().finite(),
  currency: currencyField,
  date: z.string().trim().regex(DATE_RE),
  category: categoryField,
});

const productSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.coerce.number().finite(),
  currency: currencyField,
  category: categoryField,
  updated: z.string().trim().regex(DATE_RE).optional().or(z.literal('')),
});

const stockSchema = z.object({
  sku: z.string().trim().min(1),
  name: z.string().trim().min(1),
  quantity: z.coerce.number().int().finite(),
  warehouse: z.string().trim().min(1),
  updated: z.string().trim().regex(DATE_RE).optional().or(z.literal('')),
});

const expenseSchema = z.object({
  employee: z.string().trim().min(1),
  amount: z.coerce.number().finite(),
  currency: currencyField,
  date: z.string().trim().regex(DATE_RE),
  category: categoryField,
});

const timesheetSchema = z.object({
  person: z.string().trim().min(1),
  hours: z.coerce.number().int().finite(),
  date: z.string().trim().regex(DATE_RE),
  project: categoryField,
});

const orderSchema = z.object({
  order_id: z.string().trim().min(1),
  customer: z.string().trim().min(1),
  amount: z.coerce.number().finite(),
  currency: currencyField,
  date: z.string().trim().regex(DATE_RE),
  status: categoryField,
});

/* ------------------------------------------------------------------ */
/* Wbudowane typy raportów — tu dopisujesz nowe (defineReportType)    */
/* ------------------------------------------------------------------ */

defineReportType({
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
  normalize: simpleNormalize({ name: 'name', amount: 'amount', date: 'date', category: 'category' }),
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
});

defineReportType({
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
  normalize: simpleNormalize({ name: skuName, amount: 'price', date: 'updated', dateFallbackToday: true, category: 'category' }),
  demoRows: [
    { sku: 'SKU-1001', name: 'Klawiatura mechaniczna', price: '349.00', currency: 'PLN', category: 'akcesoria', updated: '2026-07-01' },
    { sku: 'SKU-1002', name: 'Mysz bezprzewodowa', price: '129.99', currency: 'PLN', category: 'akcesoria', updated: '2026-07-02' },
    { sku: 'SKU-1003', name: 'Monitor 27" 4K', price: '1899.00', currency: 'PLN', category: 'monitory', updated: '2026-06-28' },
    { sku: 'SKU-1004', name: 'Laptop biznesowy 14"', price: '5499.00', currency: 'PLN', category: 'laptopy', updated: '2026-07-03' },
    { sku: 'SKU-1005', name: 'Cienka na fakturze', price: '-10.00', currency: 'PLN', category: 'inne', updated: '2026-07-04' },
    { sku: 'SKU-1006', name: 'Stacja dokująca USB-C', price: '899.00', currency: 'PLN', category: 'akcesoria', updated: 'nie-data' },
    { sku: '', name: 'Produkt bez SKU', price: '59.00', currency: 'PLN', category: '', updated: '2026-07-05' },
  ],
});

defineReportType({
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
  normalize: simpleNormalize({ name: skuName, amount: 'quantity', fixedCurrency: 'szt.', date: 'updated', dateFallbackToday: true, category: 'warehouse' }),
  demoRows: [
    { sku: 'SKU-2001', name: 'Klawiatura mechaniczna', quantity: '42', warehouse: 'MAG-A', updated: '2026-07-05' },
    { sku: 'SKU-2002', name: 'Mysz bezprzewodowa', quantity: '17', warehouse: 'MAG-A', updated: '2026-07-05' },
    { sku: 'SKU-2003', name: 'Monitor 27" 4K', quantity: '0', warehouse: 'MAG-B', updated: '2026-07-04' },
    { sku: 'SKU-2004', name: 'Laptop biznesowy 14"', quantity: '-3', warehouse: 'MAG-B', updated: '2026-07-03' },
    { sku: 'SKU-2005', name: 'Stacja dokująca USB-C', quantity: '6200', warehouse: 'MAG-C', updated: '2026-07-02' },
    { sku: 'SKU-2006', name: 'Bez nazwy magazynu', quantity: '8', warehouse: '', updated: '2026-07-01' },
  ],
});

defineReportType({
  id: 'expenses',
  label: 'Wydatki pracownicze',
  description: 'Delegacje i zwroty kosztów: pracownik, kwota, data — duplikaty i ujemne kwoty.',
  icon: '💸',
  requiredHeaders: ['employee', 'amount', 'currency', 'date'],
  optionalHeaders: ['category'],
  amountLabel: 'Kwota',
  highAmountThreshold: 5_000,
  sampleFile: '/samples/expenses.csv',
  rowSchema: expenseSchema,
  normalize: simpleNormalize({ name: 'employee', amount: 'amount', date: 'date', category: 'category' }),
  demoRows: [
    { employee: 'Anna Kowalska', amount: '1250.00', currency: 'PLN', date: '2026-06-18', category: 'delegacja' },
    { employee: 'Anna Kowalska', amount: '1250.00', currency: 'PLN', date: '2026-06-19', category: 'delegacja' },
    { employee: 'Piotr Nowak', amount: '89.90', currency: 'PLN', date: '2026-06-25', category: 'dojazd' },
    { employee: 'Ewa Wiśniewska', amount: '6400.00', currency: 'PLN', date: '2026-07-02', category: 'nocleg' },
    { employee: 'Piotr Nowak', amount: '-45.00', currency: 'PLN', date: '2026-06-27', category: 'korekta' },
    { employee: 'Anna Kowalska', amount: '210.00', currency: 'EUR', date: '2027-02-01', category: 'delegacja' },
    { employee: '', amount: '99.00', currency: 'PLN', date: '2026-06-30', category: '' },
    { employee: 'Ewa Wiśniewska', amount: '540.00', currency: 'PLN', date: 'nie-data', category: 'telefon' },
  ],
});

defineReportType({
  id: 'timesheets',
  label: 'Ewidencja czasu',
  description: 'Godziny pracy per projekt: osoba, godziny, data — anomalie > 200 h i błędne daty.',
  icon: '⏱️',
  requiredHeaders: ['person', 'hours', 'date'],
  optionalHeaders: ['project'],
  amountLabel: 'Godziny',
  highAmountThreshold: 200,
  sampleFile: '/samples/timesheets.csv',
  rowSchema: timesheetSchema,
  normalize: simpleNormalize({ name: 'person', amount: 'hours', fixedCurrency: 'h', date: 'date', category: 'project' }),
  demoRows: [
    { person: 'Anna Kowalska', hours: '152', date: '2026-06-30', project: 'workloop.pl' },
    { person: 'Anna Kowalska', hours: '152', date: '2026-07-01', project: 'workloop.pl' },
    { person: 'Piotr Nowak', hours: '168', date: '2026-06-30', project: 'klient-X' },
    { person: 'Ewa Wiśniewska', hours: '260', date: '2026-07-02', project: 'klient-Y' },
    { person: 'Piotr Nowak', hours: '-8', date: '2026-06-28', project: 'klient-X' },
    { person: 'Anna Kowalska', hours: '120', date: '2027-01-05', project: 'workloop.pl' },
    { person: '', hours: '80', date: '2026-06-30', project: '' },
    { person: 'Ewa Wiśniewska', hours: '140', date: 'nie-data', project: 'klient-Y' },
  ],
});

defineReportType({
  id: 'orders',
  label: 'Zamówienia',
  description: 'Zamówienia klientów: numer, klient, wartość, status — wysokie wartości i duplikaty.',
  icon: '🛒',
  requiredHeaders: ['order_id', 'customer', 'amount', 'currency', 'date'],
  optionalHeaders: ['status'],
  amountLabel: 'Wartość',
  highAmountThreshold: 20_000,
  sampleFile: '/samples/orders.csv',
  rowSchema: orderSchema,
  normalize: simpleNormalize({
    name: (raw) => `${(raw.order_id ?? '').trim()} — ${(raw.customer ?? '').trim()}`.replace(/^—\s*/, ''),
    amount: 'amount',
    date: 'date',
    category: 'status',
  }),
  demoRows: [
    { order_id: 'ZAM-2026-101', customer: 'ACME Sp. z o.o.', amount: '4300.00', currency: 'PLN', date: '2026-06-20', status: 'nowe' },
    { order_id: 'ZAM-2026-101', customer: 'ACME Sp. z o.o.', amount: '4300.00', currency: 'PLN', date: '2026-06-21', status: 'nowe' },
    { order_id: 'ZAM-2026-102', customer: 'BetaLog', amount: '980.50', currency: 'PLN', date: '2026-06-25', status: 'wysłane' },
    { order_id: 'ZAM-2026-103', customer: 'GammaSoft SA', amount: '27500.00', currency: 'PLN', date: '2026-07-03', status: 'nowe' },
    { order_id: 'ZAM-2026-104', customer: 'BetaLog', amount: '-150.00', currency: 'PLN', date: '2026-06-28', status: 'anulowane' },
    { order_id: 'ZAM-2026-105', customer: 'Delta Media', amount: '2100.00', currency: 'EUR', date: '2027-03-15', status: 'nowe' },
    { order_id: '', customer: 'Bez klienta', amount: '640.00', currency: 'PLN', date: '2026-07-01', status: '' },
    { order_id: 'ZAM-2026-106', customer: 'GammaSoft SA', amount: '5100.00', currency: 'PLN', date: 'nie-data', status: 'pakowanie' },
  ],
});

/**
 * Migawka typów zarejestrowanych przy ładowaniu modułu — przydatna w testach.
 * Uwaga: po późniejszym `registerReportType(...)` w runtime ta lista się nie
 * aktualizuje; UI i kod produkcyjny używają żywego `listReportTypes()`.
 */
export const REPORT_TYPE_LIST: ReportTypeConfig[] = listReportTypes();
