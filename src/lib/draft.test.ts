import { describe, expect, it } from 'vitest';
import { generateDraft, rowExceptions } from './draft';
import { parseCsvRows } from './csv';
import { getReportType } from './reportTypes';

const config = getReportType('invoices');

function rows(raw: Record<string, string>[]) {
  return parseCsvRows(raw, 't', config);
}

describe('generateDraft — wykrywanie wyjątków', () => {
  it('flaguje wysokie kwoty powyżej progu', () => {
    const [row] = rows([{ name: 'Duża faktura', amount: '25000', currency: 'PLN', date: '2026-01-10' }]);
    const draft = generateDraft([row], config);
    expect(draft.items[0].exceptions).toContain('HIGH_AMOUNT');
  });

  it('flaguje ujemne kwoty', () => {
    const [row] = rows([{ name: 'Zwrot', amount: '-5', currency: 'PLN', date: '2026-01-10' }]);
    expect(rowExceptions(row, config)).toContain('NEGATIVE_AMOUNT');
  });

  it('flaguje datę w przyszłości i błędną datę', () => {
    const [future] = rows([{ name: 'A', amount: '1', currency: 'PLN', date: '2999-01-01' }]);
    const [bad] = rows([{ name: 'B', amount: '1', currency: 'PLN', date: 'nie-data' }]);
    expect(rowExceptions(future, config)).toContain('FUTURE_DATE');
    expect(rowExceptions(bad, config)).toContain('INVALID_DATE');
  });

  it('flaguje duplikaty (ta sama nazwa + kwota)', () => {
    const data = rows([
      { name: 'Ta sama', amount: '100', currency: 'PLN', date: '2026-01-10' },
      { name: 'Ta sama', amount: '100', currency: 'PLN', date: '2026-01-11' },
    ]);
    const draft = generateDraft(data, config);
    expect(draft.duplicateCount).toBe(1);
    expect(draft.items[1].exceptions).toContain('DUPLICATE');
    expect(draft.items[0].exceptions).not.toContain('DUPLICATE');
  });

  it('wiersz bez nazwy dostaje MISSING_FIELD już z walidacji Zod', () => {
    const [row] = rows([{ name: '', amount: '10', currency: 'PLN', date: '2026-01-10' }]);
    expect(row.parseIssues).toContain('MISSING_FIELD');
    expect(rowExceptions(row, config)).toContain('MISSING_FIELD');
  });

  it('czysty wiersz nie ma wyjątków', () => {
    const [row] = rows([{ name: 'OK', amount: '10', currency: 'PLN', date: '2026-01-10' }]);
    expect(rowExceptions(row, config)).toEqual([]);
  });

  it('niepoliczalna kwota (np. po ręcznej edycji) dostaje MISSING_FIELD', () => {
    const [row] = rows([{ name: 'X', amount: '10', currency: 'PLN', date: '2026-01-10' }]);
    const broken = { ...row, fields: { ...row.fields, amount: Number.NaN } };
    expect(rowExceptions(broken, config)).toContain('MISSING_FIELD');
  });
});

describe('generateDraft — typy raportów', () => {
  it('stany magazynowe używają własnego progu HIGH_AMOUNT', () => {
    const stock = getReportType('stock');
    const [row] = parseCsvRows(
      [{ sku: 'S-1', name: 'Towar', quantity: '6200', warehouse: 'MAG-A' }],
      's',
      stock,
    );
    const draft = generateDraft([row], stock);
    expect(draft.items[0].exceptions).toContain('HIGH_AMOUNT');
    expect(draft.items[0].row.fields.currency).toBe('szt.');
  });
});
