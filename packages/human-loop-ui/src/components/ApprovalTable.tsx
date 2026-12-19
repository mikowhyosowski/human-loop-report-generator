import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ExceptionFlag, RowStatus, WorkItem } from '../types';
import { cn, formatAmount } from '../utils';
import { Badge, Button, Card, SectionTitle, SkeletonRows } from '../ui';
import { DEFAULT_EXCEPTION_LABELS } from '../labels';

export interface EditPatch {
  name?: string;
  amount?: number;
  date?: string;
}

export interface ApprovalTableProps {
  items: WorkItem[];
  onApprove: (id: string) => void;
  onReject: (id: string, comment?: string) => void;
  onEdit?: (id: string, patch: EditPatch) => void;
  onApproveAllClean?: () => void;
  amountLabel?: string;
  exceptionLabels?: Partial<Record<ExceptionFlag, string>>;
  title?: string;
  loading?: boolean;
}

type StatusFilter = 'all' | RowStatus;
type SortKey = 'name' | 'amount' | 'date';

function ItemRow({
  item,
  onApprove,
  onReject,
  onEdit,
  amountLabel,
  exceptionLabels,
}: {
  item: WorkItem;
  onApprove: (id: string) => void;
  onReject: (id: string, comment?: string) => void;
  onEdit?: (id: string, patch: EditPatch) => void;
  amountLabel: string;
  exceptionLabels: Record<ExceptionFlag, string>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: '', amount: '', date: '' });

  const pending = item.status === 'pending';

  const startEdit = () => {
    setDraft({
      name: item.row.fields.name,
      amount: Number.isFinite(item.row.fields.amount) ? String(item.row.fields.amount) : '',
      date: item.row.fields.date,
    });
    setEditing(true);
  };

  const saveEdit = () => {
    if (!onEdit) return;
    const amount = draft.amount.trim() === '' ? Number.NaN : Number(draft.amount.replace(',', '.'));
    onEdit(item.id, { name: draft.name, amount, date: draft.date });
    setEditing(false);
  };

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
          {editing ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                aria-label="Nazwa pozycji"
                className="w-48 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                value={draft.amount}
                onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
                aria-label={amountLabel}
                inputMode="decimal"
                className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                value={draft.date}
                onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
                aria-label="Data (YYYY-MM-DD)"
                placeholder="YYYY-MM-DD"
                className="w-32 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <Button variant="primary" className="px-2 py-1 text-xs" onClick={saveEdit}>
                Zapisz
              </Button>
              <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(false)}>
                Anuluj
              </Button>
            </div>
          ) : (
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100" title={item.row.fields.name}>
              {item.row.fields.name || '(brak nazwy)'}
            </p>
          )}
          <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            {formatAmount(item.row.fields.amount, item.row.fields.currency)} · {item.row.fields.date || 'brak daty'}
            {item.row.fields.category ? ` · ${item.row.fields.category}` : ''}
          </p>
          {item.exceptions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {item.exceptions.map((e) => (
                <Badge key={e} tone="red">
                  {exceptionLabels[e]}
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
          {pending && onEdit && !editing && (
            <Button variant="ghost" className="px-2 py-1 text-xs" onClick={startEdit}>
              Edytuj
            </Button>
          )}
          {pending && (
            <>
              <Button variant="primary" onClick={() => onApprove(item.id)} disabled={editing}>
                Zatwierdź
              </Button>
              {rejecting ? (
                <div className="flex items-center gap-1">
                  <input
                    autoFocus
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onReject(item.id, comment.trim() || undefined);
                        setRejecting(false);
                        setComment('');
                      }
                      if (e.key === 'Escape') setRejecting(false);
                    }}
                    placeholder="powód (opcjonalnie)"
                    aria-label={`Powód odrzucenia pozycji ${item.row.fields.name || item.id}`}
                    className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-red-400 focus:ring-2 focus:ring-red-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-red-900"
                  />
                  <Button
                    variant="danger"
                    onClick={() => {
                      onReject(item.id, comment.trim() || undefined);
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
                  disabled={editing}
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

export function ApprovalTable({
  items,
  onApprove,
  onReject,
  onEdit,
  onApproveAllClean,
  amountLabel = 'Kwota',
  exceptionLabels,
  title = 'Kolejka zatwierdzeń',
  loading = false,
}: ApprovalTableProps) {
  const labels = useMemo(
    () => ({ ...DEFAULT_EXCEPTION_LABELS, ...exceptionLabels }),
    [exceptionLabels],
  );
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
    <Card className={cn('overflow-hidden')}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <SectionTitle hint={`${items.length} pozycji`}>{title}</SectionTitle>
        {onApproveAllClean && (
          <Button variant="outline" onClick={onApproveAllClean} disabled={pendingClean === 0}>
            Zatwierdź wszystkie bez wyjątków ({pendingClean})
          </Button>
        )}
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
            <option value="amount">{amountLabel.toLowerCase()}</option>
            <option value="date">data</option>
          </select>
          <Button
            variant="ghost"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            aria-label="Zmień kierunek sortowania"
          >
            {sortDir === 'asc' ? '↑' : '↓'}
          </Button>
        </label>
      </div>

      {loading || items.length === 0 ? (
        <div className="px-5 pb-5">
          {loading ? <SkeletonRows count={4} /> : null}
        </div>
      ) : (
        <ul className="max-h-[560px] overflow-y-auto">
          <AnimatePresence initial={false}>
            {visible.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                onApprove={onApprove}
                onReject={onReject}
                onEdit={onEdit}
                amountLabel={amountLabel}
                exceptionLabels={labels}
              />
            ))}
          </AnimatePresence>
          {visible.length === 0 && (
            <li className="px-5 py-10 text-center">
              <p className="text-2xl" aria-hidden="true">🗂️</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Brak pozycji spełniających filtr.</p>
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}
