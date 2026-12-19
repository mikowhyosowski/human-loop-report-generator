import { useState } from 'react';
import { useSessionStore, type ExportFormat } from '../../store';
import { Button, Skeleton } from '../../components/ui';

const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
  { id: 'pdf', label: 'PDF', hint: 'podsumowanie + pozycje + audit trail' },
  { id: 'csv', label: 'CSV', hint: 'pozycje z decyzjami' },
  { id: 'json', label: 'JSON', hint: 'pełna sesja + audit log' },
];

export function ExportBar() {
  const exportReport = useSessionStore((s) => s.exportReport);
  const items = useSessionStore((s) => s.items);
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  const onExport = async (format: ExportFormat) => {
    setBusy(format);
    try {
      await exportReport(format);
    } finally {
      // Błąd eksportu nie może zostawić przycisków zablokowanych na stałe.
      setBusy(null);
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-xs font-medium text-slate-500 uppercase dark:text-slate-400">Eksport:</span>
      {FORMATS.map((f) => (
        <Button
          key={f.id}
          variant={f.id === 'pdf' ? 'primary' : 'outline'}
          onClick={() => void onExport(f.id)}
          disabled={busy !== null}
          title={f.hint}
          aria-label={`Eksportuj raport do ${f.label} (${f.hint})`}
        >
          {busy === f.id ? <Skeleton className="h-4 w-16" /> : f.label}
        </Button>
      ))}
    </div>
  );
}
