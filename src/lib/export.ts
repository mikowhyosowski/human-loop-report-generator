import type { SessionState, WorkItem, WorkMetrics } from '../types';

/**
 * Bezpieczna komórka CSV: cytuje wartości zawierające separator/quote/nową linię
 * oraz neutralizuje formula injection (komórka zaczynająca się od = + @ tab CR dostaje prefiks ').
 */
function csvCell(value: string | number | undefined): string {
  const s = value === undefined ? '' : String(value);
  const formulaRisk = /^[=+@\t\r]/.test(s);
  const body = formulaRisk ? `'${s}` : s;
  return formulaRisk || /[",\n;]/.test(s) ? `"${body.replace(/"/g, '""')}"` : body;
}

/** Eksport pozycji wraz z decyzjami człowieka do CSV. */
export function itemsToCsv(items: WorkItem[]): string {
  const header = ['id', 'name', 'amount', 'currency', 'date', 'category', 'status', 'exceptions', 'decision_at', 'decision_comment'];
  const lines = [header.join(',')];
  for (const item of items) {
    lines.push(
      [
        item.id,
        item.row.fields.name,
        Number.isFinite(item.row.fields.amount) ? item.row.fields.amount.toFixed(2) : '',
        item.row.fields.currency,
        item.row.fields.date,
        item.row.fields.category ?? '',
        item.status,
        item.exceptions.join('|'),
        item.decision?.at ?? '',
        item.decision?.comment ?? '',
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

/** Pełny zrzut sesji (pozycje + audit trail + metryki) do JSON. */
export function sessionToJson(state: SessionState, metrics: WorkMetrics): string {
  return JSON.stringify(
    {
      tool: 'human-loop-report-generator',
      exportedAt: new Date().toISOString(),
      sourceFileName: state.sourceFileName,
      reportType: state.reportType,
      phase: state.phase,
      metrics,
      items: state.items,
      auditLog: state.auditLog,
    },
    null,
    2,
  );
}
