import { beforeEach, describe, expect, it } from 'vitest';
import { loadHistory, saveHistory } from './storage';
import type { HistoryEntry } from '../types';

function makeEntry(i: number): HistoryEntry {
  return {
    id: `h${i}`,
    at: '2026-01-01T00:00:00.000Z',
    fileName: `f${i}.csv`,
    reportType: 'invoices',
    phase: 'done',
    items: [],
    auditLog: [],
    automationMs: 1,
    metrics: { totalItems: 0, approved: 0, rejected: 0, pending: 0, exceptionsCount: 0, automationMs: 1, humanMs: 0 },
  };
}

describe('storage — historia sesji w localStorage', () => {
  beforeEach(() => localStorage.clear());

  it('loadHistory odrzuca uszkodzone wpisy i zwraca tylko poprawne', () => {
    localStorage.setItem(
      'hlrg:history:v1',
      JSON.stringify([makeEntry(1), { id: 'broken' }, 'napis', null, 42]),
    );
    const h = loadHistory();
    expect(h).toHaveLength(1);
    expect(h[0].id).toBe('h1');
  });

  it('loadHistory zwraca [] dla uszkodzonego JSON i dla nie-tablicy', () => {
    localStorage.setItem('hlrg:history:v1', '{nie-json');
    expect(loadHistory()).toEqual([]);
    localStorage.setItem('hlrg:history:v1', '{"obiekt":true}');
    expect(loadHistory()).toEqual([]);
  });

  it('saveHistory obcina historię do 20 wpisów i zwraca to, co zapisało', () => {
    const entries = Array.from({ length: 25 }, (_, i) => makeEntry(i));
    const saved = saveHistory(entries);
    expect(saved).toHaveLength(20);
    expect(saved[0].id).toBe('h0');
    expect(loadHistory()).toHaveLength(20);
  });
});
