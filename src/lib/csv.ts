import Papa from 'papaparse';
import { parseCsvRows } from './draft';
import type { CsvRow } from '../types';

export const REQUIRED_HEADERS = ['name', 'amount', 'currency', 'date'] as const;

export interface CsvParseResult {
  ok: boolean;
  rows: CsvRow[];
  errors: string[];
  fileName: string;
}

export function parseCsvFile(file: File): Promise<CsvParseResult> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (result) => {
        const errors: string[] = [];
        const headers = result.meta.fields ?? [];
        const missing = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
        if (missing.length > 0) {
          errors.push(
            `Brak wymaganych kolumn: ${missing.join(', ')}. Wymagane: ${REQUIRED_HEADERS.join(', ')} (opcjonalnie: category).`,
          );
        }
        const data = (result.data ?? []).filter(
          (r) => Object.values(r).some((v) => v !== undefined && String(v).trim() !== ''),
        );
        if (data.length === 0) {
          errors.push('Plik nie zawiera żadnych wierszy danych.');
        }
        if (errors.length > 0) {
          resolve({ ok: false, rows: [], errors, fileName: file.name });
          return;
        }
        const rows = parseCsvRows(data, file.name.replace(/[^a-z0-9]+/gi, '-').slice(0, 24));
        resolve({ ok: true, rows, errors: [], fileName: file.name });
      },
      error: (err) => {
        resolve({ ok: false, rows: [], errors: [err.message], fileName: file.name });
      },
    });
  });
}
