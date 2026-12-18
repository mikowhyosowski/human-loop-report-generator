import { create } from 'zustand';
import type { AuditAction, CsvRow, SessionState, WorkMetrics } from '../types';
import { createAuditEvent } from '../lib/audit';
import { generateDraft } from '../lib/draft';
import { parseCsvFile } from '../lib/csv';
import { elapsedHumanMs } from '../lib/time';
import { demoRows } from '../data/sample';

interface SessionStore extends SessionState {
  loadCsv: (file: File) => Promise<void>;
  loadDemo: () => void;
  approveItem: (id: string, comment?: string) => void;
  rejectItem: (id: string, comment?: string) => void;
  approveAllClean: () => void;
  exportReport: () => Promise<void>;
  clearSession: () => void;
  metrics: () => WorkMetrics;
}

const initialState: SessionState = {
  phase: 'idle',
  items: [],
  auditLog: [],
  automationMs: 0,
};

export const useSessionStore = create<SessionStore>((set, get) => {
  const log = (actor: 'automat' | 'człowiek', action: AuditAction, details: string, itemId?: string) =>
    set((s) => ({
      auditLog: [...s.auditLog, createAuditEvent(actor, action, details, itemId)],
    }));

  const startDraft = (rows: CsvRow[], fileName: string) => {
    const draft = generateDraft(rows);
    const exceptionCount = draft.items.filter((i) => i.exceptions.length > 0).length;
    const totalAutomationMs = draft.elapsedMs;
    const base = createAuditEvent('człowiek', 'session.started', `Rozpoczęto sesję dla źródła „${fileName}” (${rows.length} wierszy).`);
    set({
      ...initialState,
      phase: 'ready',
      items: draft.items,
      sourceFileName: fileName,
      startedAt: new Date().toISOString(),
      automationMs: totalAutomationMs,
      auditLog: [
        base,
        createAuditEvent('człowiek', 'csv.uploaded', `Wczytano dane: „${fileName}” — ${rows.length} pozycji.`),
        createAuditEvent('automat', 'draft.generated', `Automat wygenerował szkic raportu w ${Math.round(totalAutomationMs)} ms.`),
        createAuditEvent('automat', 'exceptions.detected', `Wykryto wyjątki w ${exceptionCount}/${draft.items.length} pozycjach (m.in. próg kwoty > 10 000, duplikaty, daty).`),
      ],
    });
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

    if (get().items.every((i) => i.status !== 'pending')) {
      log('automat', 'session.completed', 'Wszystkie pozycje rozstrzygnięte — sesja zakończona. Raport gotowy do eksportu PDF.');
      set({ phase: 'done' });
    }
  };

  return {
    ...initialState,

    loadCsv: async (file) => {
      const result = await parseCsvFile(file);
      if (!result.ok) {
        log('człowiek', 'csv.parse.error', `Błąd parsowania pliku „${file.name}": ${result.errors.join(' ')}`);
        return;
      }
      startDraft(result.rows, result.fileName);
    },

    loadDemo: () => {
      startDraft(demoRows(), 'dane-demo.csv');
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
      if (get().items.every((i) => i.status !== 'pending')) {
        log('automat', 'session.completed', 'Wszystkie pozycje rozstrzygnięte — sesja zakończona. Raport gotowy do eksportu PDF.');
        set({ phase: 'done' });
      }
    },

    exportReport: async () => {
      const s = get();
      if (s.items.length === 0) return;
      const { buildReportPdf } = await import('../lib/pdf');
      const bytes = await buildReportPdf(s, s.metrics());
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `raport-${(s.sourceFileName ?? 'sesja').replace(/\.csv$/i, '')}-${new Date().toISOString().slice(0, 10)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      log('człowiek', 'report.exported', `Wyeksportowano raport PDF (${s.items.length} pozycji, pełny audit trail).`);
    },

    clearSession: () => {
      const cleared = createAuditEvent('człowiek', 'session.cleared', 'Wyczyszczono wszystkie dane lokalne sesji.');
      set({ ...initialState, auditLog: [...get().auditLog, cleared] });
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
