import type { CsvRow, ExceptionFlag, WorkItem } from '../types';

export const HIGH_AMOUNT_THRESHOLD = 10_000;

function parseAmount(raw: string): number | null {
  const normalized = raw.replace(/\s/g, '').replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
}

export function rowToWorkItem(row: CsvRow): WorkItem {
  const exceptions: ExceptionFlag[] = [];
  const { name, amount, date } = row.fields;

  if (!name.trim() || row.raw.amount === undefined || row.raw.amount === '') {
    exceptions.push('MISSING_FIELD');
  }
  if (Number.isFinite(amount) && amount < 0) exceptions.push('NEGATIVE_AMOUNT');
  if (Number.isFinite(amount) && amount > HIGH_AMOUNT_THRESHOLD) {
    exceptions.push('HIGH_AMOUNT');
  }
  if (!isValidDate(date)) {
    exceptions.push('INVALID_DATE');
  } else if (date > new Date().toISOString().slice(0, 10)) {
    exceptions.push('FUTURE_DATE');
  }

  return { id: row.id, row, status: 'pending', exceptions };
}

export interface DraftResult {
  items: WorkItem[];
  duplicateCount: number;
  elapsedMs: number;
}

export function generateDraft(rows: CsvRow[]): DraftResult {
  const start = performance.now();

  const seen = new Map<string, number>();
  const items = rows.map((row) => {
    const item = rowToWorkItem(row);
    const key = `${row.fields.name.trim().toLowerCase()}|${row.fields.amount}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count > 0) item.exceptions.push('DUPLICATE');
    return item;
  });

  const duplicateCount = items.filter((i) => i.exceptions.includes('DUPLICATE')).length;

  return { items, duplicateCount, elapsedMs: performance.now() - start };
}

export function parseCsvRows(raw: Record<string, string>[], idPrefix: string): CsvRow[] {
  return raw.map((r, i) => {
    const amount = parseAmount(r.amount ?? '') ?? Number.NaN;
    return {
      id: `${idPrefix}-row-${i + 1}`,
      raw: r,
      fields: {
        name: (r.name ?? '').trim(),
        amount,
        currency: (r.currency ?? 'PLN').trim().toUpperCase() || 'PLN',
        date: (r.date ?? '').trim(),
        category: r.category?.trim() || undefined,
      },
    };
  });
}
