import type { Actor, AuditAction, AuditEvent } from '../types';

export { formatTimestamp } from '@human-loop/ui/utils';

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
