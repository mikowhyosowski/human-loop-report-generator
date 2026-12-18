export type Actor = 'automat' | 'człowiek';

export type RowStatus = 'pending' | 'approved' | 'rejected';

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
  | 'item.approved'
  | 'item.rejected'
  | 'queue.approved_all'
  | 'report.exported'
  | 'session.completed'
  | 'session.cleared';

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
}
