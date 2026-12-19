import { describe, expect, it } from 'vitest';
import { parseCsvFile, parseCsvRows } from './csv';
import { getReportType } from './reportTypes';

function csvFile(content: string, name = 'test.csv'): File {
  return new File([content], name, { type: 'text/csv' });
}

describe('parseCsvFile', () => {
  it('parsuje poprawny plik CSV faktur', async () => {
    const result = await parseCsvFile(
      csvFile('name,amount,currency,date\nFaktura A,100.50,PLN,2026-01-10\nFaktura B,200,EUR,2026-01-11\n'),
      'invoices',
    );
    expect(result.ok).toBe(true);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].fields.amount).toBeCloseTo(100.5);
    expect(result.rows[1].fields.currency).toBe('EUR');
  });

  it('odrzuca plik bez wymaganych nagłówków', async () => {
    const result = await parseCsvFile(csvFile('foo,bar\n1,2\n'), 'invoices');
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('Brak wymaganych kolumn');
  });

  it('odrzuca pusty plik', async () => {
    const result = await parseCsvFile(csvFile('name,amount,currency,date\n'), 'invoices');
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('żadnych wierszy');
  });

  it('wiersz z błędną datą przechodzi parsowanie, ale ma parseIssues', async () => {
    const result = await parseCsvFile(
      csvFile('name,amount,currency,date\nFaktura A,100,PLN,zła-data\n'),
      'invoices',
    );
    expect(result.ok).toBe(true);
    expect(result.rows[0].parseIssues).toContain('INVALID_DATE');
  });

  it('dla typu „stock” wymaga innych kolumn', async () => {
    const result = await parseCsvFile(csvFile('name,amount,date\nA,1,2026-01-01\n'), 'stock');
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('sku');
  });

  it('akceptuje poprawny plik stanów magazynowych', async () => {
    const result = await parseCsvFile(
      csvFile('sku,name,quantity,warehouse\nS-1,Towar,5,MAG-A\n', 'stany.csv'),
      'stock',
    );
    expect(result.ok).toBe(true);
    expect(result.rows[0].fields.amount).toBe(5);
    expect(result.rows[0].fields.category).toBe('MAG-A');
  });
});

describe('parseCsvRows — formatowanie kwot', () => {
  const config = getReportType('invoices');

  it('przecinek dziesiętny: „1234,56” → 1234.56', () => {
    const [r] = parseCsvRows([{ name: 'A', amount: '1234,56', currency: 'PLN', date: '2026-01-10' }], 't', config);
    expect(r.fields.amount).toBeCloseTo(1234.56);
  });

  it('przecinki tysięcy z kropką: „1,234.56” → 1234.56', () => {
    const [r] = parseCsvRows([{ name: 'B', amount: '1,234.56', currency: 'PLN', date: '2026-01-10' }], 't', config);
    expect(r.fields.amount).toBeCloseTo(1234.56);
  });

  it('spacje jako tysiące: „12 500” → 12500', () => {
    const [r] = parseCsvRows([{ name: 'C', amount: '12 500', currency: 'PLN', date: '2026-01-10' }], 't', config);
    expect(r.fields.amount).toBe(12500);
  });

  it('nie-liczba → NaN (i flaga MISSING_FIELD z walidacji Zod)', () => {
    const [r] = parseCsvRows([{ name: 'D', amount: 'abc', currency: 'PLN', date: '2026-01-10' }], 't', config);
    expect(Number.isNaN(r.fields.amount)).toBe(true);
    expect(r.parseIssues).toContain('MISSING_FIELD');
  });
});
