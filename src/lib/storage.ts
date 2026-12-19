import type { HistoryEntry } from '../types';

const HISTORY_KEY = 'hlrg:history:v1';
const MAX_ENTRIES = 20;

/** Lekka walidacja kształtu — localStorage może zawierać uszkodzone lub obce dane. */
function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.at === 'string' &&
    typeof v.fileName === 'string' &&
    typeof v.reportType === 'string' &&
    Array.isArray(v.items) &&
    Array.isArray(v.auditLog)
  );
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isHistoryEntry) : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): HistoryEntry[] {
  const capped = entries.slice(0, MAX_ENTRIES);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(capped));
  } catch {
    // localStorage może być niedostępny (tryb prywatny) — historia wtedy tylko w pamięci
  }
  return capped;
}
