import { useState } from 'react';
import { useSessionStore } from './store/useSessionStore';
import { UploadZone } from './components/UploadZone';
import { WorkCard } from './components/WorkCard';
import { ApprovalQueue } from './components/ApprovalQueue';
import { AuditLog } from './components/AuditLog';
import { Button } from './components/ui';

function Header() {
  const phase = useSessionStore((s) => s.phase);
  const sourceFileName = useSessionStore((s) => s.sourceFileName);
  const clearSession = useSessionStore((s) => s.clearSession);

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-blue-700">
            <circle cx="12" cy="12" r="9" strokeDasharray="42 14" strokeLinecap="round" />
            <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
          </svg>
          <div>
            <p className="text-sm font-semibold leading-tight text-slate-900">human-loop-report-generator</p>
            <p className="text-[11px] leading-tight text-slate-500">
              {phase === 'idle' ? 'local-first · bez backendu' : `źródło: ${sourceFileName ?? '—'}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 sm:inline">
            dane nie opuszczają przeglądarki
          </span>
          {phase !== 'idle' && (
            <Button variant="ghost" onClick={clearSession}>
              Wyczyść dane
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-14 pb-8 text-center">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        Automat przygotowuje raport. <span className="text-blue-700">Człowiek podejmuje decyzję.</span>
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
        Wrzuć CSV z pozycjami do weryfikacji — automat wygeneruje szkic i oznaczy wyjątki, ale każda pozycja
        przechodzi przez Twoją bramkę decyzyjną (Zatwierdź / Odrzuć). Każda akcja ląduje w pełnym audit logu,
        a raport eksportujesz do PDF. Wszystko lokalnie w przeglądarce: bez backendu, bez chmury, bez wysyłki danych.
      </p>
      <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
        {[
          ['🧭', 'Human-in-the-loop', 'Żadna pozycja nie zostaje zatwierdzona bez człowieka.'],
          ['🧾', 'Audit trail', 'Każda decyzja z timestampem UTC i aktorem — eksportowana do PDF.'],
          ['💶', 'Rozliczenie za efekt', 'Karta pracy pokazuje osobno czas automatu i czas człowieka.'],
        ].map(([icon, title, desc]) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-lg">{icon}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Workspace() {
  const exportReport = useSessionStore((s) => s.exportReport);
  const phase = useSessionStore((s) => s.phase);
  const items = useSessionStore((s) => s.items);
  const [exporting, setExporting] = useState(false);

  const onExport = async () => {
    setExporting(true);
    await exportReport();
    setExporting(false);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Faza sesji: <span className="font-semibold text-slate-900">{phase}</span>
          {' · '}
          {items.length} pozycji w kolejce
        </p>
        <Button variant="primary" onClick={onExport} disabled={exporting || items.length === 0}>
          {exporting ? 'Generowanie PDF…' : 'Eksportuj raport PDF (z audit trail)'}
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <WorkCard />
        </div>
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

  return (
    <div className="min-h-screen">
      <Header />
      {phase === 'idle' ? (
        <main>
          <Hero />
          <div className="mx-auto max-w-3xl px-4 pb-16">
            <UploadZone />
            <p className="mt-4 text-center text-xs text-slate-400">
              Format CSV: <code className="font-mono">name,amount,currency,date,category</code> — zobacz{' '}
              <code className="font-mono">public/sample-data.csv</code> w repozytorium.
            </p>
          </div>
        </main>
      ) : (
        <main className="pt-6">
          <Workspace />
        </main>
      )}
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        human-loop-report-generator · open source (MIT) · 100% local-first — żadne dane nie są wysyłane na serwer
      </footer>
    </div>
  );
}
