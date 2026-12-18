import Papa from 'papaparse';
import type { ZodIssue } from 'zod';
import type { CsvRow, ExceptionFlag } from '../types';
import { csvHeadersSchema, invoiceRowSchema, DATE_RE } from './schemas';

export const REQUIRED_HEADERS = ['name', 'amount', 'date'] as const;

export interface CsvParseResult {
  ok: boolean;
  rows: CsvRow[];
  errors: string[];
  fileName: string;
}

function issuesToFlags(issues: ZodIssue[]): ExceptionFlag[] {
  const flags = new Set<ExceptionFlag>();
  for (const issue of issues) {
    const path = String(issue.path[0] ?? '');
    if (path === 'date' || issue.code === 'invalid_format') flags.add('INVALID_DATE');
    else flags.add('MISSING_FIELD');
  }
  return [...flags];
}

function rowFromRaw(raw: Record<string, string>, id: string): CsvRow {
  const parsed = invoiceRowSchema.safeParse(raw);
  const amount = Number((raw.amount ?? '').replace(/\s/g, '').replace(',', '.'));
  const date = (raw.date ?? '').trim();
  return {
    id,
    raw,
    fields: {
      name: (raw.name ?? '').trim(),
      amount: Number.isFinite(amount) ? amount : Number.NaN,
      currency: (raw.currency ?? 'PLN').trim().toUpperCase() || 'PLN',
      date,
      category: raw.category?.trim() || undefined,
    },
    parseIssues: parsed.success ? [] : issuesToFlags(parsed.error.issues),
  };
}

export function parseCsvRows(raw: Record<string, string>[], idPrefix: string): CsvRow[] {
  return raw.map((r, i) => rowFromRaw(r, `${idPrefix}-row-${i + 1}`));
}

export function parseCsvFile(file: File): Promise<CsvParseResult> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (result) => {
        const errors: string[] = [];
        const headers = (result.meta.fields ?? []).map((h) => h.trim().toLowerCase());
        const headerCheck = csvHeadersSchema.safeParse(headers);
        if (!headerCheck.success) {
          errors.push(headerCheck.error.issues.map((i) => i.message).join(' '));
        }
        const data = (result.data ?? []).filter((r) =>
          Object.values(r).some((v) => v !== undefined && String(v).trim() !== ''),
        );
        if (data.length === 0) errors.push('Plik nie zawiera żadnych wierszy danych.');
        if (errors.length > 0) {
          resolve({ ok: false, rows: [], errors, fileName: file.name });
          return;
        }
        const idPrefix = file.name.replace(/[^a-z0-9]+/gi, '-').slice(0, 24) || 'csv';
        resolve({ ok: true, rows: parseCsvRows(data, idPrefix), errors: [], fileName: file.name });
      },
      error: (err) => resolve({ ok: false, rows: [], errors: [err.message], fileName: file.name }),
    });
  });
}

export function isValidDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  return !Number.isNaN(new Date(`${date}T00:00:00Z`).getTime());
}
