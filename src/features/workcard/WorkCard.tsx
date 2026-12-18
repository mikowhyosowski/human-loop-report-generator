import { useMetrics } from '../../hooks';
import { formatDuration } from '../../lib/time';
import { Card, SectionTitle } from '../../components/ui';

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200/70 dark:bg-slate-800/60 dark:ring-slate-700">
      <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">{label}</p>
      <p className={`mt-0.5 font-mono text-lg font-semibold ${tone ?? 'text-slate-900 dark:text-slate-100'}`}>{value}</p>
    </div>
  );
}

export function WorkCard() {
  const m = useMetrics();
  const ratio = m.humanMs > 0 ? m.automationMs / m.humanMs : null;

  return (
    <Card className="p-5">
      <SectionTitle hint="live">Karta pracy</SectionTitle>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Metric label="Pozycje razem" value={String(m.totalItems)} />
        <Metric label="Zatwierdzone" value={String(m.approved)} tone="text-emerald-600 dark:text-emerald-400" />
        <Metric label="Odrzucone" value={String(m.rejected)} tone="text-red-600 dark:text-red-400" />
        <Metric label="Oczekujące" value={String(m.pending)} tone="text-amber-600 dark:text-amber-400" />
        <Metric label="Z wyjątkami" value={String(m.exceptionsCount)} tone="text-red-600 dark:text-red-400" />
        <Metric label="Decyzje człowieka" value={String(m.approved + m.rejected)} />
        <Metric label="Czas automatu" value={formatDuration(m.automationMs)} tone="text-blue-700 dark:text-blue-400" />
        <Metric label="Czas człowieka" value={formatDuration(m.humanMs)} />
        <Metric
          label="Automat vs człowiek"
          value={ratio === null ? '—' : `${(ratio * 100).toFixed(1)}%`}
          tone="text-blue-700 dark:text-blue-400"
        />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Automat przygotował szkic i oznaczył wyjątki — każda pozycja czeka na Twoją decyzję. Czas człowieka liczony
        jest od pierwszego przeglądu do ostatniej decyzji.
      </p>
    </Card>
  );
}
