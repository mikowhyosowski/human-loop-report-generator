import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useMetrics } from '../../hooks';
import { formatDuration } from '../../lib/time';
import { useSessionStore } from '../../store';
import type { ExceptionFlag } from '../../types';
import { Card, SectionTitle } from '../../components/ui';

const EXCEPTION_LABELS: Record<ExceptionFlag, string> = {
  MISSING_FIELD: 'brak danych',
  NEGATIVE_AMOUNT: 'kwota ujemna',
  HIGH_AMOUNT: 'kwota > 10 000',
  FUTURE_DATE: 'data w przyszłości',
  DUPLICATE: 'duplikat',
  INVALID_DATE: 'zła data',
};

const PIE_COLORS = ['#ef4444', '#f59e0b', '#8b5cf6', '#3b82f6', '#10b981', '#64748b'];

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200/70 dark:bg-slate-800/60 dark:ring-slate-700">
      <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">{label}</p>
      <p className={`mt-0.5 font-mono text-lg font-semibold ${tone ?? 'text-slate-900 dark:text-slate-100'}`}>{value}</p>
    </div>
  );
}

function MiniChart({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200/70 dark:bg-slate-800/60 dark:ring-slate-700">
      <figcaption className="mb-1 text-[11px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
        {title}
      </figcaption>
      <div className="h-32 w-full">{children}</div>
    </figure>
  );
}

export function WorkCard() {
  const m = useMetrics();
  const items = useSessionStore((s) => s.items);
  const ratio = m.humanMs > 0 ? m.automationMs / m.humanMs : null;

  const exceptionsData = useMemo(() => {
    const counts = new Map<ExceptionFlag, number>();
    for (const item of items) for (const e of item.exceptions) counts.set(e, (counts.get(e) ?? 0) + 1);
    return [...counts.entries()].map(([name, value]) => ({ name: EXCEPTION_LABELS[name], value }));
  }, [items]);

  const decisionsData = useMemo(
    () => [
      { name: 'zatwierdzone', value: m.approved, fill: '#10b981' },
      { name: 'odrzucone', value: m.rejected, fill: '#ef4444' },
      { name: 'oczekujące', value: m.pending, fill: '#f59e0b' },
    ],
    [m.approved, m.rejected, m.pending],
  );

  const timeData = useMemo(
    () => [
      { name: 'automat', ms: Math.round(m.automationMs), fill: '#3b82f6' },
      { name: 'człowiek', ms: Math.round(m.humanMs), fill: '#8b5cf6' },
    ],
    [m.automationMs, m.humanMs],
  );

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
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

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <MiniChart title="Decyzje">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={decisionsData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                  cursor={{ fill: 'rgba(148,163,184,0.15)' }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {decisionsData.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </MiniChart>
          <MiniChart title="Wyjątki wg typu">
            {exceptionsData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={exceptionsData} dataKey="value" nameKey="name" innerRadius={28} outerRadius={46} paddingAngle={2}>
                    {exceptionsData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-full items-center justify-center text-xs text-slate-400">Brak wyjątków 🎉</p>
            )}
          </MiniChart>
          <MiniChart title="Czas: automat vs człowiek">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                  cursor={{ fill: 'rgba(148,163,184,0.15)' }}
                  formatter={(v) => formatDuration(Number(v))}
                />
                <Bar dataKey="ms" radius={[4, 4, 0, 0]}>
                  {timeData.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </MiniChart>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Automat przygotował szkic i oznaczył wyjątki — każda pozycja czeka na Twoją decyzję. Czas człowieka liczony
          jest od pierwszego przeglądu do ostatniej decyzji.
        </p>
      </Card>
    </motion.div>
  );
}
