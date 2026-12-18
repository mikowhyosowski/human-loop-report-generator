import { useSessionStore } from '../../store';
import { getReportType } from '../../lib/reportTypes';
import { formatTimestamp } from '../../lib/audit';
import { Badge, Button, Dialog } from '../../components/ui';

export function HistoryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const history = useSessionStore((s) => s.history);
  const restoreHistory = useSessionStore((s) => s.restoreHistory);
  const removeHistoryEntry = useSessionStore((s) => s.removeHistoryEntry);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Historia sesji (${history.length}) — przechowywana lokalnie`}
      footer={
        <Button variant="outline" onClick={onClose}>
          Zamknij
        </Button>
      }
    >
      {history.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-2xl" aria-hidden="true">🕘</p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Brak zapisanych sesji. Historia zapisuje się automatycznie po eksporcie raportu lub zakończeniu sesji.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {history.map((h) => {
            const config = getReportType(h.reportType);
            const approved = h.items.filter((i) => i.status === 'approved').length;
            const rejected = h.items.filter((i) => i.status === 'rejected').length;
            return (
              <li
                key={h.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 dark:border-slate-800"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {config.icon} {h.fileName}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {formatTimestamp(h.at)} · {config.label} · {h.items.length} poz. (
                    <span className="text-emerald-600 dark:text-emerald-400">{approved} ✅</span>{' '}
                    <span className="text-red-600 dark:text-red-400">{rejected} ⛔</span>)
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Badge tone={h.phase === 'done' ? 'green' : 'amber'}>{h.phase}</Badge>
                  <Button
                    variant="primary"
                    className="px-2 py-1 text-xs"
                    onClick={() => {
                      restoreHistory(h.id);
                      onClose();
                    }}
                  >
                    Przywróć
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 py-1 text-xs text-red-600 dark:text-red-400"
                    aria-label={`Usuń sesję ${h.fileName} z historii`}
                    onClick={() => removeHistoryEntry(h.id)}
                  >
                    Usuń
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
