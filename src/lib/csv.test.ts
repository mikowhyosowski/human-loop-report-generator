import { describe, expect, it } from 'vitest';
import { parseCsvFile } from './csv';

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
