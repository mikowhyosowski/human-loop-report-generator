import { useCallback, useRef, useState } from 'react';
import { useSessionStore } from '../../store';
import { getReportType } from '../../lib/reportTypes';
import { Button, SkeletonRows } from '../../components/ui';

export function UploadZone() {
  const loadCsv = useSessionStore((s) => s.loadCsv);
  const loadDemo = useSessionStore((s) => s.loadDemo);
  const reportType = useSessionStore((s) => s.reportType);
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const config = getReportType(reportType);
  const allHeaders = [...config.requiredHeaders, ...config.optionalHeaders];

  const handleFile = useCallback(
    async (file: File | undefined | null) => {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.csv')) {
        setError(`Wybierz plik .csv (wymagane kolumny dla „${config.label}": ${config.requiredHeaders.join(', ')}).`);
        return;
      }
      setBusy(true);
      setError(null);
      await loadCsv(file);
      setBusy(false);
      const last = useSessionStore.getState().auditLog.at(-1);
      if (last?.action === 'csv.parse.error') setError(last.details);
    },
    [loadCsv, config.label, config.requiredHeaders],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void handleFile(e.dataTransfer.files?.[0]);
      }}
      className={`flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-8 py-12 text-center transition-colors ${
        dragOver
          ? 'border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/40'
          : 'border-slate-300 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        aria-label="Wybierz plik CSV"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <svg
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-slate-400 dark:text-slate-500"
        aria-hidden="true"
      >
        <path d="M12 16V4m0 0 4 4m-4-4-4 4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" strokeLinecap="round" />
      </svg>
      {busy ? (
        <div className="w-full max-w-md">
          <p className="mb-3 text-sm font-medium text-slate-800 dark:text-slate-200">Parsowanie CSV…</p>
          <SkeletonRows count={3} />
        </div>
      ) : (
        <>
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Przeciągnij plik CSV lub kliknij, aby wybrać
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Wymagane kolumny dla „{config.label}”: <code className="font-mono">{allHeaders.join(', ')}</code>.
              Dane nigdy nie opuszczają przeglądarki.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => inputRef.current?.click()} disabled={busy}>
              Wybierz plik CSV
            </Button>
            <Button onClick={loadDemo} disabled={busy}>
              Wczytaj dane demo
            </Button>
          </div>
        </>
      )}
      {error && (
        <p
          role="alert"
          className="max-w-md rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 ring-1 ring-inset ring-red-200 dark:bg-red-950 dark:text-red-300 dark:ring-red-900"
        >
          {error}
        </p>
      )}
    </div>
  );
}
