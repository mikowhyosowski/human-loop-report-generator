import { create } from 'zustand';
import type { AuditAction, CsvRow, SessionState, WorkMetrics } from '../types';
import { createAuditEvent } from '../lib/audit';
import { generateDraft } from '../lib/draft';
import { parseCsvFile, parseCsvRows } from '../lib/csv';
import { elapsedHumanMs } from '../lib/time';
import { useToastStore } from './toastStore';

export type ExportFormat = 'pdf' | 'csv' | 'json';

interface SessionStore extends SessionState {
  loadCsv: (file: File) => Promise<void>;
  loadDemo: () => void;
  approveItem: (id: string, comment?: string) => void;
  rejectItem: (id: string, comment?: string) => void;
  approveAllClean: () => void;
  exportReport: (format: ExportFormat) => Promise<void>;
  clearSession: () => void;
  metrics: () => WorkMetrics;
}

export const initialSessionState: SessionState = {
  phase: 'idle',
  items: [],
  auditLog: [],
  automationMs: 0,
  reportType: 'invoices',
};

const demoCsvRows: Record<string, string>[] = [
  { name: 'Faktura FV/2026/014 — księgowość', amount: '2450.00', currency: 'PLN', date: '2026-06-30', category: 'księgowość' },
  { name: 'Faktura FV/2026/015 — księgowość', amount: '2450.00', currency: 'PLN', date: '2026-07-01', category: 'księgowość' },
  { name: 'Licencja oprogramowania — czerwiec', amount: '899.99', currency: 'PLN', date: '2026-06-15', category: 'IT' },
  { name: 'Usługa marketingowa — kampania Q3', amount: '12500.00', currency: 'PLN', date: '2026-07-05', category: 'marketing' },
  { name: 'Zwrot kosztów podróży', amount: '-320.50', currency: 'PLN', date: '2026-06-20', category: 'podróże' },
  { name: 'Faktura za hosting', amount: '149.00', currency: 'PLN', date: '2027-01-10', category: 'IT' },
  { name: '', amount: '350.00', currency: 'PLN', date: '2026-06-28', category: '' },
  { name: 'Usługa konsultingowa', amount: '7800.00', currency: 'EUR', date: 'nie-data', category: 'konsulting' },
];

export const useSessionStore = create<SessionStore>((set, get) => {
  const toast = useToastStore.getState;

  const log = (actor: 'automat' | 'człowiek', action: AuditAction, details: string, itemId?: string) =>
    set((s) => ({
      auditLog: [...s.auditLog, createAuditEvent(actor, action, details, itemId)],
    }));

  const startDraft = (rows: CsvRow[], fileName: string) => {
    const draft = generateDraft(rows);
    const exceptionCount = draft.items.filter((i) => i.exceptions.length > 0).length;
    const totalAutomationMs = draft.elapsedMs;
    set({
      ...initialSessionState,
      phase: 'ready',
      items: draft.items,
      sourceFileName: fileName,
      startedAt: new Date().toISOString(),
      automationMs: totalAutomationMs,
      auditLog: [
        createAuditEvent('człowiek', 'session.started', `Rozpoczęto sesję dla źródła „${fileName}” (${rows.length} wierszy).`),
        createAuditEvent('człowiek', 'csv.uploaded', `Wczytano dane: „${fileName}” — ${rows.length} pozycji.`),
        createAuditEvent('automat', 'draft.generated', `Automat wygenerował szkic raportu w ${Math.round(totalAutomationMs)} ms.`),
        createAuditEvent('automat', 'exceptions.detected', `Wykryto wyjątki w ${exceptionCount}/${draft.items.length} pozycjach.`),
      ],
    });
    toast().push({
      tone: 'info',
      title: 'Szkic raportu gotowy',
      description: `${draft.items.length} pozycji, ${exceptionCount} z wyjątkami — kolejka zatwierdzeń czeka.`,
    });
  };

  const finishIfDone = () => {
    if (get().items.every((i) => i.status !== 'pending') && get().items.length > 0) {
      log('automat', 'session.completed', 'Wszystkie pozycje rozstrzygnięte — sesja zakończona. Raport gotowy do eksportu.');
      set({ phase: 'done' });
    }
  };

  const decide = (id: string, status: 'approved' | 'rejected', comment?: string) => {
    const item = get().items.find((i) => i.id === id);
    if (!item || item.status !== 'pending') return;
    const now = new Date().toISOString();
    const action: AuditAction = status === 'approved' ? 'item.approved' : 'item.rejected';
    const verb = status === 'approved' ? 'Zatwierdzono' : 'Odrzucono';
    const extra = comment ? (status === 'approved' ? ` — komentarz: ${comment}` : ` — powód: ${comment}`) : status === 'rejected' ? ' (bez podania powodu).' : '.';

    set((s) => ({
      phase: 'reviewing',
      firstReviewAt: s.firstReviewAt ?? now,
      lastDecisionAt: now,
      items: s.items.map((i) =>
        i.id === id
          ? { ...i, status, reviewedAt: i.reviewedAt ?? now, decision: { at: now, comment } }
          : i,
      ),
      auditLog: [
        ...s.auditLog,
        ...(item.reviewedAt
          ? []
          : [createAuditEvent('człowiek', 'item.reviewed', `Pierwszy przegląd pozycji „${item.row.fields.name}”.`, id)]),
        createAuditEvent('człowiek', action, `${verb} pozycję „${item.row.fields.name}”${extra}`, id),
      ],
    }));
    toast().push({
      tone: status === 'approved' ? 'success' : 'info',
      title: status === 'approved' ? 'Pozycja zatwierdzona' : 'Pozycja odrzucona',
      description: item.row.fields.name || item.id,
    });
    finishIfDone();
  };

  return {
    ...initialSessionState,

    loadCsv: async (file) => {
      const result = await parseCsvFile(file);
      if (!result.ok) {
        log('człowiek', 'csv.parse.error', `Błąd parsowania pliku „${file.name}": ${result.errors.join(' ')}`);
        toast().push({ tone: 'error', title: 'Nie udało się wczytać CSV', description: result.errors.join(' ') });
        return;
      }
      startDraft(result.rows, result.fileName);
    },

    loadDemo: () => {
      startDraft(parseCsvRows(demoCsvRows, 'demo'), 'dane-demo.csv');
    },

    approveItem: (id, comment) => decide(id, 'approved', comment),

    rejectItem: (id, comment) => decide(id, 'rejected', comment),

    approveAllClean: () => {
      const clean = get().items.filter((i) => i.status === 'pending' && i.exceptions.length === 0);
      if (clean.length === 0) return;
      const now = new Date().toISOString();
      const cleanIds = new Set(clean.map((c) => c.id));
      set((s) => ({
        phase: 'reviewing',
        firstReviewAt: s.firstReviewAt ?? now,
        lastDecisionAt: now,
        items: s.items.map((i) =>
          cleanIds.has(i.id)
            ? { ...i, status: 'approved', reviewedAt: i.reviewedAt ?? now, decision: { at: now } }
            : i,
        ),
        auditLog: [
          ...s.auditLog,
          createAuditEvent('człowiek', 'queue.approved_all', `Zbiorczo zatwierdzono ${clean.length} pozycji bez wyjątków.`),
        ],
      }));
      toast().push({ tone: 'success', title: `Zbiorczo zatwierdzono ${clean.length} pozycji` });
      finishIfDone();
    },

    exportReport: async (format) => {
      const s = get();
      if (s.items.length === 0) return;
      const stamp = new Date().toISOString().slice(0, 10);
      const base = `raport-${(s.sourceFileName ?? 'sesja').replace(/\.csv$/i, '')}-${stamp}`;
      if (format === 'pdf') {
        const { buildReportPdf } = await import('../lib/pdf');
        const bytes = await buildReportPdf(s, s.metrics());
        const { downloadBlob } = await import('../lib/utils');
        downloadBlob(`${base}.pdf`, new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
      } else if (format === 'csv') {
        const { itemsToCsv } = await import('../lib/export');
        const { downloadBlob } = await import('../lib/utils');
        downloadBlob(`${base}.csv`, new Blob([itemsToCsv(s.items)], { type: 'text/csv;charset=utf-8' }));
      } else {
        const { sessionToJson } = await import('../lib/export');
        const { downloadBlob } = await import('../lib/utils');
        downloadBlob(`${base}.json`, new Blob([sessionToJson(s, s.metrics())], { type: 'application/json' }));
      }
      log('człowiek', 'report.exported', `Wyeksportowano raport w formacie ${format.toUpperCase()} (${s.items.length} pozycji, pełny audit trail).`);
      toast().push({ tone: 'success', title: `Wyeksportowano ${format.toUpperCase()}`, description: `${base}.${format}` });
    },

    clearSession: () => {
      const cleared = createAuditEvent('człowiek', 'session.cleared', 'Wyczyszczono wszystkie dane lokalne sesji.');
      set({ ...initialSessionState, auditLog: [...get().auditLog, cleared] });
      toast().push({ tone: 'info', title: 'Dane sesji wyczyszczone' });
    },

    metrics: () => {
      const s = get();
      const approved = s.items.filter((i) => i.status === 'approved').length;
      const rejected = s.items.filter((i) => i.status === 'rejected').length;
      const exceptionsCount = s.items.filter((i) => i.exceptions.length > 0).length;
      return {
        totalItems: s.items.length,
        approved,
        rejected,
        pending: s.items.length - approved - rejected,
        exceptionsCount,
        automationMs: s.automationMs,
        humanMs: elapsedHumanMs(s),
      };
    },
  };
});
