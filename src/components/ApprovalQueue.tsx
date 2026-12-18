import { useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import type { ExceptionFlag } from '../types';
import { Badge, Button, Card, SectionTitle } from './ui';

const EXCEPTION_LABELS: Record<ExceptionFlag, string> = {
  MISSING_FIELD: 'brak danych',
  NEGATIVE_AMOUNT: 'kwota ujemna',
  HIGH_AMOUNT: 'kwota > 10 000',
  FUTURE_DATE: 'data w przyszłości',
  DUPLICATE: 'duplikat',
  INVALID_DATE: 'zła data',
};

function formatAmount(amount: number, currency: string): string {
  if (!Number.isFinite(amount)) return '—';
  return `${amount.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function ItemRow({ item }: { item: ReturnType<typeof useSessionStore.getState>['items'][number] }) {
  const approveItem = useSessionStore((s) => s.approveItem);
  const rejectItem = useSessionStore((s) => s.rejectItem);
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState('');

  const pending = item.status === 'pending';

  return (
    <li className="border-b border-slate-100 px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900" title={item.row.fields.name}>
            {item.row.fields.name || '(brak nazwy)'}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-500">
            {formatAmount(item.row.fields.amount, item.row.fields.currency)} · {item.row.fields.date || 'brak daty'}
            {item.row.fields.category ? ` · ${item.row.fields.category}` : ''}
          </p>
          {item.exceptions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.exceptions.map((e) => (
                <Badge key={e} tone="red">
                  {EXCEPTION_LABELS[e]}
                </Badge>
              ))}
            </div>
          )}
          {!pending && item.decision && (
            <p className="mt-1.5 text-xs text-slate-500">
              {item.status === 'approved' ? '✅ Zatwierdzono' : '⛔ Odrzucono'} ·{' '}
              {new Date(item.decision.at).toLocaleString('pl-PL')}
              {item.decision.comment ? ` — „${item.decision.comment}”` : ''}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {item.status === 'pending' && (
            <>
              <Button variant="primary" onClick={() => approveItem(item.id)}>
                Zatwierdź
              </Button>
              {rejecting ? (
                <div className="flex items-center gap-1">
                  <input
                    autoFocus
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') rejectItem(item.id, comment.trim() || undefined);
                      if (e.key === 'Escape') setRejecting(false);
                    }}
                    placeholder="powód (opcjonalnie)"
                    className="w-36 rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-red-400"
                  />
                  <Button
                    variant="danger"
                    onClick={() => {
                      rejectItem(item.id, comment.trim() || undefined);
                      setRejecting(false);
                      setComment('');
                    }}
                  >
                    Odrzuć
                  </Button>
                </div>
              ) : (
                <Button variant="outline" className="text-red-600 hover:bg-red-50" onClick={() => setRejecting(true)}>
                  Odrzuć
                </Button>
              )}
            </>
          )}
          {item.status === 'approved' && <Badge tone="green">zatwierdzona</Badge>}
          {item.status === 'rejected' && <Badge tone="red">odrzucona</Badge>}
        </div>
      </div>
    </li>
  );
}

export function ApprovalQueue() {
  const items = useSessionStore((s) => s.items);
  const approveAllClean = useSessionStore((s) => s.approveAllClean);
  const pendingClean = items.filter((i) => i.status === 'pending' && i.exceptions.length === 0).length;

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-5 pt-5">
        <SectionTitle hint={`${items.length} pozycji`}>Kolejka zatwierdzeń</SectionTitle>
        <Button variant="outline" onClick={approveAllClean} disabled={pendingClean === 0}>
          Zatwierdź wszystkie bez wyjątków ({pendingClean})
        </Button>
      </div>
      <ul className="mt-2 max-h-[560px] overflow-y-auto">
        {items.map((item) => (
          <ItemRow key={item.id} item={item} />
        ))}
      </ul>
    </Card>
  );
}
