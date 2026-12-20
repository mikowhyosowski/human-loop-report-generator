export type Actor = 'automat' | 'człowiek';

export type RowStatus = 'pending' | 'approved' | 'rejected';

/**
 * Identyfikator typu raportu. Celowo otwarty `string` (nie union) — dostępne id
 * definiuje rejestr w `src/lib/reportTypes.ts` (`defineReportType`), więc dodanie
 * nowego typu raportu nie wymaga zmiany tego typu. Nieznane id obsługuje fallback
 * w `getReportType()` (typ domyślny).
 */
export type ReportTypeId = string;

export interface CsvRow {
  id: string;
  raw: Record<string, string>;
  fields: {
    name: string;
    amount: number;
    currency: string;
    date: string;
    category?: string;
  };
  /** Problemy walidacji wiersza wykryte już na etapie parsowania (Zod). */
  parseIssues: ExceptionFlag[];
}

export type ExceptionFlag =
  | 'MISSING_FIELD'
  | 'NEGATIVE_AMOUNT'
  | 'HIGH_AMOUNT'
  | 'FUTURE_DATE'
  | 'DUPLICATE'
  | 'INVALID_DATE';

export interface WorkItem {
  id: string;
  row: CsvRow;
  status: RowStatus;
  exceptions: ExceptionFlag[];
  decision?: {
    at: string;
    comment?: string;
  };
  reviewedAt?: string;
}

export type AuditAction =
  | 'session.started'
  | 'csv.uploaded'
  | 'csv.parse.error'
  | 'draft.generated'
  | 'exceptions.detected'
  | 'item.reviewed'
  | 'item.edited'
  | 'item.approved'
  | 'item.rejected'
  | 'queue.approved_all'
  | 'report.exported'
  | 'report.export.error'
  | 'session.completed'
  | 'session.cleared'
  | 'history.restored';

export interface AuditEvent {
  id: string;
  at: string;
  actor: Actor;
  action: AuditAction;
  details: string;
  itemId?: string;
}

export interface WorkMetrics {
  totalItems: number;
  approved: number;
  rejected: number;
  pending: number;
  exceptionsCount: number;
  automationMs: number;
  humanMs: number;
}

export type SessionPhase = 'idle' | 'ready' | 'reviewing' | 'done';

export interface SessionState {
  phase: SessionPhase;
  items: WorkItem[];
  auditLog: AuditEvent[];
  startedAt?: string;
  firstReviewAt?: string;
  lastDecisionAt?: string;
  automationMs: number;
  sourceFileName?: string;
  reportType: ReportTypeId;
}

export interface HistoryEntry {
  id: string;
  at: string;
  fileName: string;
  reportType: ReportTypeId;
  phase: SessionPhase;
  items: WorkItem[];
  auditLog: AuditEvent[];
  automationMs: number;
  startedAt?: string;
  firstReviewAt?: string;
  lastDecisionAt?: string;
  metrics: WorkMetrics;
}
