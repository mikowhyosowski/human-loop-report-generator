import { ApprovalTable } from '@human-loop/ui';
import { useSessionStore } from '../../store';
import { getReportType } from '../../lib/reportTypes';

/** Connected wrapper: kolejka zatwierdzeń spięta ze store Zustand. */
export function ApprovalQueue() {
  const items = useSessionStore((s) => s.items);
  const reportType = useSessionStore((s) => s.reportType);
  const approveItem = useSessionStore((s) => s.approveItem);
  const rejectItem = useSessionStore((s) => s.rejectItem);
  const editItem = useSessionStore((s) => s.editItem);
  const approveAllClean = useSessionStore((s) => s.approveAllClean);

  return (
    <ApprovalTable
      items={items}
      amountLabel={getReportType(reportType).amountLabel}
      onApprove={approveItem}
      onReject={rejectItem}
      onEdit={editItem}
      onApproveAllClean={approveAllClean}
    />
  );
}
