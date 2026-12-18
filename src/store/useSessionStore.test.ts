import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionStore, initialSessionState } from './useSessionStore';

vi.mock('../lib/pdf', () => ({
  buildReportPdf: vi.fn(async () => new Uint8Array([1, 2, 3])),
}));

function reset() {
  useSessionStore.setState({ ...initialSessionState, history: [] });
}

describe('useSessionStore — logika zatwierdzania', () => {
  beforeEach(reset);

  it('loadDemo tworzy szkic z wyjątkami i fazą ready', () => {
    useSessionStore.getState().loadDemo();
    const s = useSessionStore.getState();
    expect(s.phase).toBe('ready');
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.items.every((i) => i.status === 'pending')).toBe(true);
    expect(s.metrics().exceptionsCount).toBeGreaterThan(0);
    expect(s.auditLog.some((e) => e.action === 'draft.generated' && e.actor === 'automat')).toBe(true);
  });

  it('approveItem zmienia status, loguje decyzję i ustawia fazę reviewing', () => {
    useSessionStore.getState().loadDemo();
    const id = useSessionStore.getState().items[0].id;
    useSessionStore.getState().approveItem(id);
    const s = useSessionStore.getState();
    expect(s.items.find((i) => i.id === id)?.status).toBe('approved');
    expect(s.phase).toBe('reviewing');
    expect(s.firstReviewAt).toBeDefined();
    const evt = s.auditLog.find((e) => e.action === 'item.approved');
    expect(evt?.actor).toBe('człowiek');
    expect(evt?.itemId).toBe(id);
  });

  it('rejectItem z komentarzem zapisuje komentarz w decyzji', () => {
    useSessionStore.getState().loadDemo();
    const id = useSessionStore.getState().items[0].id;
    useSessionStore.getState().rejectItem(id, 'duplikat księgowania');
    const item = useSessionStore.getState().items.find((i) => i.id === id);
    expect(item?.status).toBe('rejected');
    expect(item?.decision?.comment).toBe('duplikat księgowania');
  });

  it('nie można podjąć decyzji dwa razy dla tej samej pozycji', () => {
    useSessionStore.getState().loadDemo();
    const id = useSessionStore.getState().items[0].id;
    useSessionStore.getState().approveItem(id);
    const logLen = useSessionStore.getState().auditLog.length;
    useSessionStore.getState().rejectItem(id, 'próba nadpisania');
    const item = useSessionStore.getState().items.find((i) => i.id === id);
    expect(item?.status).toBe('approved');
    expect(useSessionStore.getState().auditLog.length).toBe(logLen);
  });

  it('approveAllClean zatwierdza tylko pozycje bez wyjątków', () => {
    useSessionStore.getState().loadDemo();
    useSessionStore.getState().approveAllClean();
    const s = useSessionStore.getState();
    const clean = s.items.filter((i) => i.exceptions.length === 0);
    expect(clean.every((i) => i.status === 'approved')).toBe(true);
    expect(s.items.some((i) => i.status === 'pending')).toBe(true);
    expect(s.auditLog.some((e) => e.action === 'queue.approved_all')).toBe(true);
  });

  it('gdy wszystkie pozycje rozstrzygnięte — faza done i zapis do historii', () => {
    useSessionStore.getState().loadDemo();
    for (const item of useSessionStore.getState().items) {
      useSessionStore.getState().approveItem(item.id);
    }
    const s = useSessionStore.getState();
    expect(s.phase).toBe('done');
    expect(s.auditLog.some((e) => e.action === 'session.completed')).toBe(true);
    expect(s.history.length).toBe(1);
  });

  it('editItem zmienia szkic i przelicza wyjątki (log item.edited)', () => {
    useSessionStore.getState().loadDemo();
    const withExc = useSessionStore.getState().items.find((i) => i.exceptions.length > 0)!;
    useSessionStore.getState().editItem(withExc.id, { amount: 1 });
    const item = useSessionStore.getState().items.find((i) => i.id === withExc.id)!;
    expect(item.row.fields.amount).toBe(1);
    expect(item.exceptions).not.toContain('HIGH_AMOUNT');
    expect(useSessionStore.getState().auditLog.some((e) => e.action === 'item.edited')).toBe(true);
  });

  it('clearSession zeruje sesję i zostawia wpis session.cleared', () => {
    useSessionStore.getState().loadDemo();
    useSessionStore.getState().clearSession();
    const s = useSessionStore.getState();
    expect(s.phase).toBe('idle');
    expect(s.items).toHaveLength(0);
    expect(s.auditLog.at(-1)?.action).toBe('session.cleared');
  });

  it('restoreHistory przywraca zapisaną sesję', () => {
    useSessionStore.getState().loadDemo();
    for (const item of useSessionStore.getState().items) {
      useSessionStore.getState().approveItem(item.id);
    }
    useSessionStore.getState().clearSession();
    expect(useSessionStore.getState().items).toHaveLength(0);
    const entryId = useSessionStore.getState().history[0].id;
    useSessionStore.getState().restoreHistory(entryId);
    const s = useSessionStore.getState();
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.auditLog.some((e) => e.action === 'history.restored')).toBe(true);
  });

  it('setReportType działa tylko na ekranie startowym', () => {
    useSessionStore.getState().setReportType('stock');
    expect(useSessionStore.getState().reportType).toBe('stock');
    useSessionStore.getState().loadDemo();
    useSessionStore.getState().setReportType('products');
    expect(useSessionStore.getState().reportType).toBe('stock');
  });
});
