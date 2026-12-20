import { describe, expect, it } from 'vitest';
import { parseCsvRows } from './csv';
import { generateDraft } from './draft';
import {
  DEFAULT_REPORT_TYPE_ID,
  REPORT_TYPE_LIST,
  defineReportType,
  getDefaultReportType,
  getReportType,
  listReportTypes,
  registerReportType,
  validateRow,
} from './reportTypes';
import { z } from 'zod';

const BUILT_IN_IDS = ['invoices', 'products', 'stock', 'expenses', 'timesheets', 'orders'];

describe('rejestr typów raportów', () => {
  it('wbudowane typy są zarejestrowane w zadanej kolejności', () => {
    expect(REPORT_TYPE_LIST.map((t) => t.id)).toEqual(BUILT_IN_IDS);
    expect(listReportTypes().map((t) => t.id)).toEqual(BUILT_IN_IDS);
  });

  it('id są unikalne, a konfiguracje kompletne', () => {
    const ids = new Set<string>();
    for (const t of listReportTypes()) {
      expect(ids.has(t.id)).toBe(false);
      ids.add(t.id);
      expect(t.label.length).toBeGreaterThan(0);
      expect(t.requiredHeaders.length).toBeGreaterThan(0);
      expect(t.sampleFile).toBe(`/samples/${t.id}.csv`);
      expect(t.demoRows.length).toBeGreaterThan(0);
      expect(t.highAmountThreshold).toBeGreaterThan(0);
      // demoRows muszą zawierać wszystkie wymagane kolumny
      for (const row of t.demoRows) {
        for (const h of t.requiredHeaders) expect(h in row).toBe(true);
      }
    }
  });

  it('nieznane id → fallback do typu domyślnego', () => {
    expect(getReportType('nie-istnieje').id).toBe(DEFAULT_REPORT_TYPE_ID);
    expect(getDefaultReportType().id).toBe(DEFAULT_REPORT_TYPE_ID);
  });

  it('każdy wbudowany typ: demoRows przechodzą przez cały pipeline i wykrywają wyjątki', () => {
    // Iterujemy po migawce wbudowanych typów (REPORT_TYPE_LIST), żeby test był
    // odporny na typy zarejestrowane dodatkowo w runtime w innych testach tego pliku.
    for (const config of REPORT_TYPE_LIST) {
      const rows = parseCsvRows(config.demoRows, `demo-${config.id}`, config);
      expect(rows).toHaveLength(config.demoRows.length);
      const draft = generateDraft(rows, config);
      const withExceptions = draft.items.filter((i) => i.exceptions.length > 0).length;
      expect(withExceptions).toBeGreaterThan(0);
    }
  });

  it('registerReportType: nowy typ działa end-to-end, duplikat i złe id rzucają', () => {
    const custom = defineReportType({
      id: 'test-custom',
      label: 'Testowy typ',
      description: 'typ testowy',
      icon: '🧪',
      requiredHeaders: ['ref', 'value', 'date'],
      optionalHeaders: [],
      amountLabel: 'Wartość',
      highAmountThreshold: 100,
      sampleFile: '/samples/test-custom.csv',
      rowSchema: z.object({
        ref: z.string().trim().min(1),
        value: z.coerce.number().finite(),
        date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
      normalize: (raw, id, parseIssues) => ({
        id,
        raw,
        parseIssues,
        fields: {
          name: (raw.ref ?? '').trim(),
          amount: Number(raw.value ?? ''),
          currency: 'PLN',
          date: (raw.date ?? '').trim(),
        },
      }),
      demoRows: [{ ref: 'R-1', value: '10', date: '2026-01-01' }],
    });
    expect(getReportType('test-custom')).toBe(custom);
    expect(listReportTypes().map((t) => t.id)).toContain('test-custom');

    const rows = parseCsvRows([{ ref: 'R-1', value: '250', date: '2026-01-01' }], 'c', custom);
    const draft = generateDraft(rows, custom);
    expect(draft.items[0].exceptions).toContain('HIGH_AMOUNT'); // 250 > próg 100

    expect(() => registerReportType({ ...custom, id: 'test-custom' })).toThrow('już zarejestrowany');
    expect(() => registerReportType({ ...custom, id: 'Złe ID!' })).toThrow('Nieprawidłowe id');
  });
});

describe('nowe typy raportów', () => {
  it('expenses: mapuje employee→name, wykrywa duplikat/ujemną/wysoką kwotę', () => {
    const config = getReportType('expenses');
    const rows = parseCsvRows(config.demoRows, 'exp', config);
    const draft = generateDraft(rows, config);
    expect(rows[0].fields.name).toBe('Anna Kowalska');
    expect(rows[0].fields.currency).toBe('PLN');
    const flags = draft.items.flatMap((i) => i.exceptions);
    expect(flags).toContain('DUPLICATE');
    expect(flags).toContain('NEGATIVE_AMOUNT');
    expect(flags).toContain('HIGH_AMOUNT'); // 6400 > 5000
    expect(flags).toContain('FUTURE_DATE');
    expect(flags).toContain('INVALID_DATE');
    expect(flags).toContain('MISSING_FIELD');
  });

  it('timesheets: stała jednostka „h”, kategoria z projektu, próg godzin', () => {
    const config = getReportType('timesheets');
    const rows = parseCsvRows(config.demoRows, 'ts', config);
    expect(rows[0].fields.currency).toBe('h');
    expect(rows[0].fields.category).toBe('workloop.pl');
    expect(rows[0].fields.amount).toBe(152);
    const draft = generateDraft(rows, config);
    const flags = draft.items.flatMap((i) => i.exceptions);
    expect(flags).toContain('HIGH_AMOUNT'); // 260 h > 200
    expect(flags).toContain('NEGATIVE_AMOUNT'); // -8 h
    expect(draft.items.some((i) => i.row.parseIssues.includes('MISSING_FIELD'))).toBe(true); // pusty person
  });

  it('orders: name = „order_id — klient”, kategoria ze statusu', () => {
    const config = getReportType('orders');
    const rows = parseCsvRows(config.demoRows, 'ord', config);
    expect(rows[0].fields.name).toBe('ZAM-2026-101 — ACME Sp. z o.o.');
    expect(rows[0].fields.category).toBe('nowe');
    const draft = generateDraft(rows, config);
    const flags = draft.items.flatMap((i) => i.exceptions);
    expect(flags).toContain('DUPLICATE');
    expect(flags).toContain('HIGH_AMOUNT'); // 27500 > 20000
    expect(flags).toContain('FUTURE_DATE');
  });

  it('walidacja nagłówków działa per typ (orders wymaga order_id)', async () => {
    const { parseCsvFile } = await import('./csv');
    const file = new File(['name,amount,date\nA,1,2026-01-01\n'], 'zle.csv', { type: 'text/csv' });
    const result = await parseCsvFile(file, 'orders');
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('order_id');
  });

  it('validateRow zwraca INVALID_DATE dla kolumny daty i MISSING_FIELD dla pustego wymaganego pola', () => {
    const config = getReportType('timesheets');
    expect(validateRow(config, { person: 'A', hours: '8', date: 'zła' })).toContain('INVALID_DATE');
    expect(validateRow(config, { person: '', hours: '8', date: '2026-01-01' })).toContain('MISSING_FIELD');
  });
});
