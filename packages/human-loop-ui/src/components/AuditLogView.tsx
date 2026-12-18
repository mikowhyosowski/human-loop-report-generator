import type { AuditEvent } from '../types';
import { formatTimestamp } from '../utils';
import { Badge, Card, SectionTitle } from '../ui';
import { DEFAULT_ACTION_LABELS } from '../labels';

export interface AuditLogViewProps {
  events: AuditEvent[];
  actionLabels?: Record<string, string>;
  title?: string;
}

export function AuditLogView({ events, actionLabels, title = 'Audit log' }: AuditLogViewProps) {
  const labels = { ...DEFAULT_ACTION_LABELS, ...actionLabels };
  const sorted = [...events].reverse();

  return (
    <Card className="overflow-hidden">
      <div className="px-5 pt-5">
        <SectionTitle hint="tylko do odczytu, od najnowszego">{title}</SectionTitle>
      </div>
      <ul className="mt-2 max-h-80 overflow-y-auto px-5 pb-5">
        {sorted.length === 0 && <li className="py-4 text-sm text-slate-400">Brak zdarzeń.</li>}
        {sorted.map((evt) => (
          <li key={evt.id} className="flex gap-3 border-b border-slate-100 py-2 last:border-b-0 dark:border-slate-800">
            <span className="shrink-0 font-mono text-[11px] leading-5 text-slate-400 dark:text-slate-500">
              {formatTimestamp(evt.at)}
            </span>
            <Badge tone={evt.actor === 'automat' ? 'blue' : 'slate'}>{evt.actor}</Badge>
            <span className="min-w-0 flex-1 text-xs leading-5 text-slate-700 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-slate-100">{labels[evt.action] ?? evt.action}</span>
              {' — '}
              {evt.details}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
