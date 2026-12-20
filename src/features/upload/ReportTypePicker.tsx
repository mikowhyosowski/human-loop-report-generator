import { useSessionStore } from '../../store';
import { getReportType, listReportTypes } from '../../lib/reportTypes';
import { cn } from '../../lib/utils';

export function ReportTypePicker() {
  const reportType = useSessionStore((s) => s.reportType);
  const setReportType = useSessionStore((s) => s.setReportType);
  const config = getReportType(reportType);

  return (
    <fieldset className="mb-6">
      <legend className="mb-2 text-center text-xs font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
        Typ raportu
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Typ raportu">
        {listReportTypes().map((t) => {
          const selected = t.id === reportType;
          return (
            <button
              key={t.id}
              role="radio"
              aria-checked={selected}
              onClick={() => setReportType(t.id)}
              className={cn(
                'rounded-xl border p-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500',
                selected
                  ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200 dark:border-blue-400 dark:bg-blue-950/50 dark:ring-blue-900'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700',
              )}
            >
              <p className="text-base" aria-hidden="true">{t.icon}</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{t.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{t.description}</p>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-center text-xs text-slate-400 dark:text-slate-500">
        Wymagane kolumny dla „{config.label}":{' '}
        <code className="font-mono">{[...config.requiredHeaders, ...config.optionalHeaders].join(', ')}</code>{' '}
        · <a href={config.sampleFile} download className="text-blue-600 underline dark:text-blue-400">przykładowy plik CSV</a>
      </p>
    </fieldset>
  );
}
