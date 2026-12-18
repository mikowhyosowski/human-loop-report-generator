import { useSessionStore } from '../../store';
import { formatTimestamp } from '../../lib/audit';
import { Badge, Card, SectionTitle } from '../../components/ui';

const ACTION_LABELS: Record<string, string> = {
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
  'session.completed': 'sesja zakończona',
  'session.cleared': 'wyczyszczono dane',
  'history.restored': 'przywrócono z historii',
};

export function AuditLog() {
  const auditLog = useSessionStore((s) => s.auditLog);
  const events = [...auditLog].reverse();

  return (
    <Card className="overflow-hidden">
      <div className="px-5 pt-5">
        <SectionTitle hint="tylko do odczytu, od najnowszego">Audit log</SectionTitle>
      </div>
      <ul className="mt-2 max-h-80 overflow-y-auto px-5 pb-5">
        {events.length === 0 && <li className="py-4 text-sm text-slate-400">Brak zdarzeń.</li>}
        {events.map((evt) => (
          <li key={evt.id} className="flex gap-3 border-b border-slate-100 py-2 last:border-b-0 dark:border-slate-800">
            <span className="shrink-0 font-mono text-[11px] leading-5 text-slate-400 dark:text-slate-500">
              {formatTimestamp(evt.at)}
            </span>
            <Badge tone={evt.actor === 'automat' ? 'blue' : 'slate'}>{evt.actor}</Badge>
            <span className="min-w-0 flex-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {ACTION_LABELS[evt.action] ?? evt.action}
              </span>
              {' — '}
              {evt.details}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
