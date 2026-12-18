import type { Actor, AuditAction, AuditEvent } from '../types';

let counter = 0;

export function createAuditEvent(
  actor: Actor,
  action: AuditAction,
  details: string,
  itemId?: string,
): AuditEvent {
  counter += 1;
  return {
    id: `evt-${Date.now()}-${counter}`,
    at: new Date().toISOString(),
    actor,
    action,
    details,
    itemId,
  };
}

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`
  );
}
