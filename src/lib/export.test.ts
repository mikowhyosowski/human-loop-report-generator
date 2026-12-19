import { describe, expect, it } from 'vitest';
import { itemsToCsv, sessionToJson } from './export';
import type { CsvRow, WorkItem } from '../types';

function row(fields: Partial<CsvRow['fields']>): CsvRow {
  return {
    id: 'r-1',
    raw: {},
    fields: { name: 'Pozycja', amount: 10, currency: 'PLN', date: '2026-01-01', ...fields },
    parseIssues: [],
  };
}

function item(over: Partial<WorkItem> & { fields?: Partial<CsvRow['fields']> }): WorkItem {
  const { fields, ...rest } = over;
  return { id: 'r-1', row: row(fields ?? {}), status: 'pending', exceptions: [], ...rest };
}

describe('itemsToCsv — cytowanie i formula injection', () => {
  it('cytuje komórki zawierające przecinek, cudzysłów lub średnik', () => {
    const csv = itemsToCsv([item({ fields: { name: 'A, "B"; C' } })]);
    expect(csv).toContain('"A, ""B""; C"');
  });

  it('neutralizuje komórki zaczynające się od = + @ (formula injection w Excelu)', () => {
    const csv = itemsToCsv([
      item({ id: 'e1', fields: { name: '=1+1' } }),
      item({ id: 'e2', fields: { name: '@SUM(A1)' } }),
    ]);
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).toContain(`"'@SUM(A1)"`);
  });

  it('nie traktuje ujemnej kwoty jako formuły (zostaje liczbą)', () => {
    const csv = itemsToCsv([item({ fields: { name: 'Zwrot', amount: -5 } })]);
    expect(csv).toContain(',-5.00,');
  });

  it('eksportuje decyzję człowieka z datą i komentarzem', () => {
    const csv = itemsToCsv([
      item({ status: 'rejected', decision: { at: '2026-01-02T10:00:00.000Z', comment: 'duplikat' } }),
    ]);
    expect(csv).toContain('rejected');
    expect(csv).toContain('2026-01-02T10:00:00.000Z');
    expect(csv).toContain('duplikat');
  });
});

describe('sessionToJson', () => {
  it('zawiera pełny audit log i metryki', () => {
    const json = JSON.parse(
      sessionToJson(
        {
          phase: 'done',
          items: [],
          auditLog: [{ id: 'e1', at: '2026-01-01T00:00:00.000Z', actor: 'człowiek', action: 'session.started', details: 'start' }],
          automationMs: 5,
          reportType: 'invoices',
        },
        { totalItems: 0, approved: 0, rejected: 0, pending: 0, exceptionsCount: 0, automationMs: 5, humanMs: 0 },
      ),
    );
    expect(json.auditLog).toHaveLength(1);
    expect(json.metrics.automationMs).toBe(5);
    expect(json.tool).toBe('human-loop-report-generator');
  });
});
