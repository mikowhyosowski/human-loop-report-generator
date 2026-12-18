import { AuditLogView } from '@human-loop/ui';
import { useSessionStore } from '../../store';

/** Connected wrapper: audit log ze store. */
export function AuditLog() {
  const auditLog = useSessionStore((s) => s.auditLog);
  return <AuditLogView events={auditLog} />;
}
