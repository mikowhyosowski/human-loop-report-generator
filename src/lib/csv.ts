import Papa from 'papaparse';
import type { CsvRow, ReportTypeId } from '../types';
import { DATE_RE } from './schemas';
import { DEFAULT_REPORT_TYPE_ID, getDefaultReportType, getReportType, validateRow, type ReportTypeConfig } from './reportTypes';

export interface CsvParseResult {
  ok: boolean;
  rows: CsvRow[];
  errors: string[];
  fileName: string;
}

export function parseCsvRows(
  raw: Record<string, string>[],
  idPrefix: string,
  config: ReportTypeConfig = getDefaultReportType(),
): CsvRow[] {
  return raw.map((r, i) => config.normalize(r, `${idPrefix}-row-${i + 1}`, validateRow(config, r)));
}

export function parseCsvFile(file: File, reportType: ReportTypeId = DEFAULT_REPORT_TYPE_ID): Promise<CsvParseResult> {
  const config = getReportType(reportType);
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (result) => {
        const errors: string[] = [];
        const headers = (result.meta.fields ?? []).map((h) => h.trim().toLowerCase());
        const missing = config.requiredHeaders.filter((h) => !headers.includes(h));
        if (missing.length > 0) {
          errors.push(
            `Brak wymaganych kolumn dla raportu „${config.label}": ${missing.join(', ')}. ` +
              `Wymagane: ${config.requiredHeaders.join(', ')}${config.optionalHeaders.length ? ` (opcjonalnie: ${config.optionalHeaders.join(', ')})` : ''}.`,
          );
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
        resolve({ ok: true, rows: parseCsvRows(data, idPrefix, config), errors: [], fileName: file.name });
      },
      error: (err) => resolve({ ok: false, rows: [], errors: [err.message], fileName: file.name }),
    });
  });
}

export function isValidDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  return !Number.isNaN(new Date(`${date}T00:00:00Z`).getTime());
}
