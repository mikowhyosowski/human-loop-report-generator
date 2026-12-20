import { create } from 'zustand';
import type { AuditAction, CsvRow, HistoryEntry, ReportTypeId, SessionState, WorkItem, WorkMetrics } from '../types';
import { createAuditEvent } from '../lib/audit';
import { generateDraft, rowExceptions } from '../lib/draft';
import { parseCsvFile, parseCsvRows } from '../lib/csv';
import { elapsedHumanMs } from '../lib/time';
import { DEFAULT_REPORT_TYPE_ID, getReportType, listReportTypes } from '../lib/reportTypes';
import { loadHistory, saveHistory } from '../lib/storage';
import { uid } from '../lib/utils';
import { useToastStore } from './toastStore';

export type ExportFormat = 'pdf' | 'csv' | 'json';

export interface EditableFields {
  name?: string;
  amount?: number;
  date?: string;
}

interface SessionStore extends SessionState {
  history: HistoryEntry[];
  setReportType: (id: ReportTypeId) => void;
  loadCsv: (file: File) => Promise<void>;
  loadDemo: () => void;
  editItem: (id: string, patch: EditableFields) => void;
  approveItem: (id: string, comment?: string) => void;
  rejectItem: (id: string, comment?: string) => void;
  approveAllClean: () => void;
  exportReport: (format: ExportFormat) => Promise<void>;
  clearSession: () => void;
  restoreHistory: (id: string) => void;
  removeHistoryEntry: (id: string) => void;
  metrics: () => WorkMetrics;
}

export const initialSessionState: SessionState = {
  phase: 'idle',
  items: [],
  auditLog: [],
  automationMs: 0,
  reportType: DEFAULT_REPORT_TYPE_ID,
};

export const useSessionStore = create<SessionStore>((set, get) => {
  const toast = useToastStore.getState;

  const log = (actor: 'automat' | 'człowiek', action: AuditAction, details: string, itemId?: string) =>
    set((s) => ({
      auditLog: [...s.auditLog, createAuditEvent(actor, action, details, itemId)],
    }));

  const pushHistory = () => {
    const s = get();
    if (s.items.length === 0) return;
    const entry: HistoryEntry = {
      id: uid('hist'),
      at: new Date().toISOString(),
      fileName: s.sourceFileName ?? 'sesja',
      reportType: s.reportType,
      phase: s.phase,
      items: s.items,
      auditLog: s.auditLog,
      automationMs: s.automationMs,
      startedAt: s.startedAt,
      firstReviewAt: s.firstReviewAt,
      lastDecisionAt: s.lastDecisionAt,
      metrics: s.metrics(),
    };
    set({ history: saveHistory([entry, ...get().history.filter((h) => h.fileName !== entry.fileName)]) });
  };

  const startDraft = (rows: CsvRow[], fileName: string) => {
    const config = getReportType(get().reportType);
    const draft = generateDraft(rows, config);
    const exceptionCount = draft.items.filter((i) => i.exceptions.length > 0).length;
    const totalAutomationMs = draft.elapsedMs;
    set({
      ...initialSessionState,
      reportType: get().reportType,
      phase: 'ready',
      items: draft.items,
      sourceFileName: fileName,
      startedAt: new Date().toISOString(),
      automationMs: totalAutomationMs,
      // Audit trail jest tylko dopisywany (append-only) w ramach sesji przeglądarki —
      // nowa sesja nie może wymazać historii poprzednich zdarzeń.
      auditLog: [
        ...get().auditLog,
        createAuditEvent('człowiek', 'session.started', `Rozpoczęto sesję „${config.label}” dla źródła „${fileName}” (${rows.length} wierszy).`),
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
    if (get().items.length > 0 && get().items.every((i) => i.status !== 'pending')) {
      log('automat', 'session.completed', 'Wszystkie pozycje rozstrzygnięte — sesja zakończona. Raport gotowy do eksportu.');
      set({ phase: 'done' });
      pushHistory();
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
    history: loadHistory(),

    setReportType: (id) => {
      if (get().phase !== 'idle') return;
      // ReportTypeId to otwarty string — odrzuć id spoza rejestru, żeby literówka
      // nie zamieniła sesji w milczący fallback na typ domyślny.
      if (!listReportTypes().some((t) => t.id === id)) return;
      set({ reportType: id });
    },

    loadCsv: async (file) => {
      const result = await parseCsvFile(file, get().reportType);
      if (!result.ok) {
        log('człowiek', 'csv.parse.error', `Błąd parsowania pliku „${file.name}": ${result.errors.join(' ')}`);
        toast().push({ tone: 'error', title: 'Nie udało się wczytać CSV', description: result.errors.join(' ') });
        return;
      }
      startDraft(result.rows, result.fileName);
    },

    loadDemo: () => {
      const config = getReportType(get().reportType);
      startDraft(parseCsvRows(config.demoRows, 'demo', config), `demo-${config.id}.csv`);
    },

    editItem: (id, patch) => {
      const item = get().items.find((i) => i.id === id);
      if (!item || item.status !== 'pending') return;
      const config = getReportType(get().reportType);
      const now = new Date().toISOString();
      set((s) => ({
        phase: s.phase === 'ready' ? 'reviewing' : s.phase,
        firstReviewAt: s.firstReviewAt ?? now,
        items: s.items.map((i) => {
          if (i.id !== id) return i;
          const fields: WorkItem['row']['fields'] = {
            ...i.row.fields,
            ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
            ...(patch.amount !== undefined ? { amount: patch.amount } : {}),
            ...(patch.date !== undefined ? { date: patch.date.trim() } : {}),
          };
          const row: CsvRow = { ...i.row, fields };
          const kept = i.exceptions.filter((e) => e === 'DUPLICATE');
          return { ...i, row, exceptions: [...new Set([...rowExceptions(row, config), ...kept])], reviewedAt: i.reviewedAt ?? now };
        }),
        auditLog: [
          ...s.auditLog,
          createAuditEvent(
            'człowiek',
            'item.edited',
            `Zmieniono szkic pozycji „${item.row.fields.name}”: ${Object.entries(patch).map(([k, v]) => `${k}=${String(v)}`).join(', ')}.`,
            id,
          ),
        ],
      }));
      toast().push({ tone: 'info', title: 'Szkic pozycji zmieniony', description: item.row.fields.name || id });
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
      try {
        const { downloadBlob } = await import('../lib/utils');
        if (format === 'pdf') {
          const { buildReportPdf } = await import('../lib/pdf');
          const bytes = await buildReportPdf(s, s.metrics());
          downloadBlob(`${base}.pdf`, new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
        } else if (format === 'csv') {
          const { itemsToCsv } = await import('../lib/export');
          downloadBlob(`${base}.csv`, new Blob([itemsToCsv(s.items)], { type: 'text/csv;charset=utf-8' }));
        } else {
          const { sessionToJson } = await import('../lib/export');
          downloadBlob(`${base}.json`, new Blob([sessionToJson(s, s.metrics())], { type: 'application/json' }));
        }
        log('człowiek', 'report.exported', `Wyeksportowano raport w formacie ${format.toUpperCase()} (${s.items.length} pozycji, pełny audit trail).`);
        toast().push({ tone: 'success', title: `Wyeksportowano ${format.toUpperCase()}`, description: `${base}.${format}` });
        pushHistory();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log('człowiek', 'report.export.error', `Nie udało się wyeksportować raportu (${format.toUpperCase()}): ${msg}`);
        toast().push({ tone: 'error', title: `Błąd eksportu ${format.toUpperCase()}`, description: msg });
      }
    },

    clearSession: () => {
      pushHistory();
      const cleared = createAuditEvent('człowiek', 'session.cleared', 'Wyczyszczono wszystkie dane lokalne sesji.');
      set({ ...initialSessionState, history: get().history, auditLog: [...get().auditLog, cleared] });
      toast().push({ tone: 'info', title: 'Dane sesji wyczyszczone' });
    },

    restoreHistory: (id) => {
      const entry = get().history.find((h) => h.id === id);
      if (!entry) return;
      // Nie trać bieżącej, niezapisanej sesji — najpierw zapisz ją do historii.
      pushHistory();
      set({
        phase: entry.phase,
        items: entry.items,
        auditLog: [...entry.auditLog, createAuditEvent('człowiek', 'history.restored', `Przywrócono sesję „${entry.fileName}” z historii (${entry.at.slice(0, 10)}).`)],
        startedAt: entry.startedAt,
        firstReviewAt: entry.firstReviewAt,
        lastDecisionAt: entry.lastDecisionAt,
        automationMs: entry.automationMs,
        sourceFileName: entry.fileName,
        reportType: entry.reportType,
      });
      toast().push({ tone: 'info', title: 'Przywrócono sesję z historii', description: entry.fileName });
    },

    removeHistoryEntry: (id) => {
      set({ history: saveHistory(get().history.filter((h) => h.id !== id)) });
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
