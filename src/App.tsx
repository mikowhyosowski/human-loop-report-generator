import { useState } from 'react';
import { motion } from 'framer-motion';
import { useSessionStore } from './store';
import { getReportType } from './lib/reportTypes';
import { ReportTypePicker, UploadZone } from './features/upload';
import { ApprovalQueue } from './features/approval';
import { WorkCard } from './features/workcard';
import { AuditLog, ExportBar, HistoryDialog } from './features/reports';
import { Button } from './components/ui';
import { ThemeToggle } from './components/ThemeToggle';

function Header() {
  const phase = useSessionStore((s) => s.phase);
  const sourceFileName = useSessionStore((s) => s.sourceFileName);
  const clearSession = useSessionStore((s) => s.clearSession);
  const history = useSessionStore((s) => s.history);
  const [historyOpen, setHistoryOpen] = useState(false);

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-blue-700 dark:text-blue-400" aria-hidden="true">
            <circle cx="12" cy="12" r="9" strokeDasharray="42 14" strokeLinecap="round" />
            <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
          </svg>
          <div>
            <p className="text-sm font-semibold leading-tight text-slate-900 dark:text-slate-100">
              human-loop-report-generator
            </p>
            <p className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              {phase === 'idle' ? 'local-first · bez backendu' : `źródło: ${sourceFileName ?? '—'}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900 sm:inline">
            dane nie opuszczają przeglądarki
          </span>
          <ThemeToggle />
          <Button variant="ghost" onClick={() => setHistoryOpen(true)} aria-haspopup="dialog">
            Historia ({history.length})
          </Button>
          {phase !== 'idle' && (
            <Button variant="ghost" onClick={clearSession}>
              Wyczyść dane
            </Button>
          )}
        </div>
      </div>
      <HistoryDialog open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </header>
  );
}

function Hero() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-8 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
        Automat przygotowuje raport. <span className="text-blue-700 dark:text-blue-400">Człowiek podejmuje decyzję.</span>
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
        Wrzuć CSV z pozycjami do weryfikacji — automat wygeneruje szkic i oznaczy wyjątki, ale każda pozycja
        przechodzi przez Twoją bramkę decyzyjną (Zatwierdź / Odrzuć). Każda akcja ląduje w pełnym audit logu,
        a raport eksportujesz do PDF / CSV / JSON. Wszystko lokalnie w przeglądarce.
      </p>
      <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
        {[
          ['🧭', 'Human-in-the-loop', 'Żadna pozycja nie zostaje zatwierdzona bez człowieka.'],
          ['🧾', 'Audit trail', 'Każda decyzja z timestampem UTC i aktorem — eksportowana z raportem.'],
          ['💶', 'Rozliczenie za efekt', 'Karta pracy pokazuje osobno czas automatu i czas człowieka.'],
        ].map(([icon, title, desc]) => (
          <div
            key={title}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-lg" aria-hidden="true">{icon}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Workspace() {
  const phase = useSessionStore((s) => s.phase);
  const items = useSessionStore((s) => s.items);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Faza sesji: <span className="font-semibold text-slate-900 dark:text-slate-100">{phase}</span>
          {' · '}
          {items.length} pozycji w kolejce
        </p>
        <ExportBar />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
        <WorkCard />
        <ApprovalQueue />
      </div>
      <div className="mt-4">
        <AuditLog />
      </div>
    </div>
  );
}

export default function App() {
  const phase = useSessionStore((s) => s.phase);
  const reportType = useSessionStore((s) => s.reportType);
  const config = getReportType(reportType);
  const demoHeaders = [...config.requiredHeaders, ...config.optionalHeaders].join(', ');

  return (
    <div className="min-h-screen">
      <Header />
      {phase === 'idle' ? (
        <main>
          <Hero />
          <div className="mx-auto max-w-3xl px-4 pb-16">
            <ReportTypePicker />
            <UploadZone />
            <p className="mt-4 text-center text-xs text-slate-400 dark:text-slate-500">
              Format CSV: <code className="font-mono">{demoHeaders}</code> — przykład:{' '}
              <a className="text-blue-600 underline dark:text-blue-400" href={config.sampleFile} download>
                pobierz próbkę dla „{config.label}”
              </a>
            </p>
          </div>
        </main>
      ) : (
        <motion.main
          className="pt-6"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Workspace />
        </motion.main>
      )}
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
        human-loop-report-generator · open source (MIT) · 100% local-first — żadne dane nie są wysyłane na serwer
      </footer>
    </div>
  );
}
