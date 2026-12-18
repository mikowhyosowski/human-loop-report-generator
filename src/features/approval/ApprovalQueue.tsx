import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSessionStore } from '../../store';
import type { ExceptionFlag, RowStatus, WorkItem } from '../../types';
import { Badge, Button, Card, SectionTitle, SkeletonRows } from '../../components/ui';
import { formatAmount } from '../../lib/format';

const EXCEPTION_LABELS: Record<ExceptionFlag, string> = {
  MISSING_FIELD: 'brak danych',
  NEGATIVE_AMOUNT: 'kwota ujemna',
  HIGH_AMOUNT: 'kwota > 10 000',
  FUTURE_DATE: 'data w przyszłości',
  DUPLICATE: 'duplikat',
  INVALID_DATE: 'zła data',
};

function ItemRow({ item }: { item: WorkItem }) {
  const approveItem = useSessionStore((s) => s.approveItem);
  const rejectItem = useSessionStore((s) => s.rejectItem);
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState('');

  const pending = item.status === 'pending';

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="border-b border-slate-100 px-5 py-4 last:border-b-0 dark:border-slate-800"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100" title={item.row.fields.name}>
            {item.row.fields.name || '(brak nazwy)'}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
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
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {item.status === 'approved' ? '✅ Zatwierdzono' : '⛔ Odrzucono'} ·{' '}
              {new Date(item.decision.at).toLocaleString('pl-PL')}
              {item.decision.comment ? ` — „${item.decision.comment}”` : ''}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {pending && (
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
                    aria-label={`Powód odrzucenia pozycji ${item.row.fields.name || item.id}`}
                    className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-red-400 focus:ring-2 focus:ring-red-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-red-900"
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
                <Button
                  variant="outline"
                  className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
                  onClick={() => setRejecting(true)}
                >
                  Odrzuć
                </Button>
              )}
            </>
          )}
          {item.status === 'approved' && <Badge tone="green">zatwierdzona</Badge>}
          {item.status === 'rejected' && <Badge tone="red">odrzucona</Badge>}
        </div>
      </div>
    </motion.li>
  );
}

type StatusFilter = 'all' | RowStatus;
type SortKey = 'name' | 'amount' | 'date';

export function ApprovalQueue() {
  const items = useSessionStore((s) => s.items);
  const phase = useSessionStore((s) => s.phase);
  const approveAllClean = useSessionStore((s) => s.approveAllClean);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [onlyExceptions, setOnlyExceptions] = useState(false);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const pendingClean = items.filter((i) => i.status === 'pending' && i.exceptions.length === 0).length;

  const visible = useMemo(() => {
    let list = items.filter((i) => statusFilter === 'all' || i.status === statusFilter);
    if (onlyExceptions) list = list.filter((i) => i.exceptions.length > 0);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((i) => i.row.fields.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q));
    }
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'name') return dir * a.row.fields.name.localeCompare(b.row.fields.name, 'pl-PL');
      if (sortKey === 'amount') return dir * (a.row.fields.amount - b.row.fields.amount);
      return dir * a.row.fields.date.localeCompare(b.row.fields.date);
    });
  }, [items, statusFilter, onlyExceptions, search, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <SectionTitle hint={`${items.length} pozycji`}>Kolejka zatwierdzeń</SectionTitle>
        <Button variant="outline" onClick={approveAllClean} disabled={pendingClean === 0}>
          Zatwierdź wszystkie bez wyjątków ({pendingClean})
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-5 pb-3 pt-1">
        <label className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          Status:
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filtr statusu"
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">wszystkie</option>
            <option value="pending">oczekujące</option>
            <option value="approved">zatwierdzone</option>
            <option value="rejected">odrzucone</option>
          </select>
        </label>
        <label className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <input
            type="checkbox"
            checked={onlyExceptions}
            onChange={(e) => setOnlyExceptions(e.target.checked)}
            className="rounded accent-blue-600"
          />
          tylko z wyjątkami
        </label>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Szukaj po nazwie…"
          aria-label="Szukaj po nazwie"
          className="w-40 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
        />
        <label className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          Sortuj:
          <select
            value={sortKey}
            onChange={(e) => toggleSort(e.target.value as SortKey)}
            aria-label="Sortuj po"
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="name">nazwa</option>
            <option value="amount">kwota</option>
            <option value="date">data</option>
          </select>
          <Button variant="ghost" onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))} aria-label="Zmień kierunek sortowania">
            {sortDir === 'asc' ? '↑' : '↓'}
          </Button>
        </label>
      </div>

      {phase === 'ready' && items.length > 0 ? (
        <ul className="max-h-[560px] overflow-y-auto">
          <AnimatePresence initial={false}>
            {visible.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
          </AnimatePresence>
          {visible.length === 0 && (
            <li className="px-5 py-10 text-center">
              <p className="text-2xl" aria-hidden="true">🗂️</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Brak pozycji spełniających filtr.</p>
            </li>
          )}
        </ul>
      ) : (
        <div className="px-5 pb-5">
          <SkeletonRows count={4} />
        </div>
      )}
    </Card>
  );
}
