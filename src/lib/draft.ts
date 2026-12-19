import type { CsvRow, ExceptionFlag, WorkItem } from '../types';
import { isValidDate } from './csv';
import { getReportType, type ReportTypeConfig } from './reportTypes';

export const HIGH_AMOUNT_THRESHOLD = 10_000;

export function rowExceptions(row: CsvRow, config: ReportTypeConfig = getReportType('invoices')): ExceptionFlag[] {
  const exceptions: ExceptionFlag[] = [...row.parseIssues];
  const { name, amount, date } = row.fields;

  if (!name.trim() && !exceptions.includes('MISSING_FIELD')) exceptions.push('MISSING_FIELD');
  // Po edycji ręcznej kwota może być NaN — też musi być widać jako wyjątek, a nie „cicho”.
  if (!Number.isFinite(amount) && !exceptions.includes('MISSING_FIELD')) exceptions.push('MISSING_FIELD');
  if (Number.isFinite(amount) && amount < 0 && !exceptions.includes('NEGATIVE_AMOUNT')) {
    exceptions.push('NEGATIVE_AMOUNT');
  }
  if (Number.isFinite(amount) && amount > config.highAmountThreshold && !exceptions.includes('HIGH_AMOUNT')) {
    exceptions.push('HIGH_AMOUNT');
  }
  if (date && !isValidDate(date) && !exceptions.includes('INVALID_DATE')) {
    exceptions.push('INVALID_DATE');
  } else if (date && isValidDate(date) && date > new Date().toISOString().slice(0, 10)) {
    exceptions.push('FUTURE_DATE');
  }
  return exceptions;
}

export function rowToWorkItem(row: CsvRow, config?: ReportTypeConfig): WorkItem {
  return { id: row.id, row, status: 'pending', exceptions: rowExceptions(row, config) };
}

export interface DraftResult {
  items: WorkItem[];
  duplicateCount: number;
  elapsedMs: number;
}

export function generateDraft(rows: CsvRow[], config: ReportTypeConfig = getReportType('invoices')): DraftResult {
  const start = performance.now();

  const seen = new Map<string, number>();
  const items = rows.map((row) => {
    const item = rowToWorkItem(row, config);
    const key = `${row.fields.name.trim().toLowerCase()}|${row.fields.amount}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count > 0 && !item.exceptions.includes('DUPLICATE')) item.exceptions.push('DUPLICATE');
    return item;
  });

  const duplicateCount = items.filter((i) => i.exceptions.includes('DUPLICATE')).length;
  return { items, duplicateCount, elapsedMs: performance.now() - start };
}
