import type { AuditAction, ExceptionFlag } from './types';

export const DEFAULT_EXCEPTION_LABELS: Record<ExceptionFlag, string> = {
  MISSING_FIELD: 'brak danych',
  NEGATIVE_AMOUNT: 'kwota ujemna',
  HIGH_AMOUNT: 'kwota > 10 000',
  FUTURE_DATE: 'data w przyszłości',
  DUPLICATE: 'duplikat',
  INVALID_DATE: 'zła data',
};

export const DEFAULT_ACTION_LABELS: Record<AuditAction, string> = {
  'session.started': 'start sesji',
  'csv.uploaded': 'upload CSV',
  'csv.parse.error': 'błąd CSV',
  'draft.generated': 'szkic automatu',
  'exceptions.detected': 'wykryto wyjątki',
  'item.reviewed': 'przegląd pozycji',
  'item.edited': 'edycja szkicu',
  'item.approved': 'zatwierdzenie',
  'item.rejected': 'odrzucenie',
  'queue.approved_all': 'zatwierdzenie zbiorcze',
  'report.exported': 'eksport raportu',
  'report.export.error': 'błąd eksportu',
  'session.completed': 'sesja zakończona',
  'session.cleared': 'wyczyszczono dane',
  'history.restored': 'przywrócono z historii',
};
