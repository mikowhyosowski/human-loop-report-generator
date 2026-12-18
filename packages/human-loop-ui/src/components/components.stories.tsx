import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ApprovalTable } from './ApprovalTable';
import { WorkCardView } from './WorkCardView';
import { AuditLogView } from './AuditLogView';
import type { AuditEvent, WorkItem, WorkMetrics } from '../types';

const sampleItems: WorkItem[] = [
  {
    id: 'demo-row-1',
    row: {
      id: 'demo-row-1',
      raw: {},
      fields: { name: 'Faktura FV/2026/014 — księgowość', amount: 2450, currency: 'PLN', date: '2026-06-30', category: 'księgowość' },
      parseIssues: [],
    },
    status: 'pending',
    exceptions: [],
  },
  {
    id: 'demo-row-2',
    row: {
      id: 'demo-row-2',
      raw: {},
      fields: { name: 'Usługa marketingowa — kampania Q3', amount: 12500, currency: 'PLN', date: '2026-07-05', category: 'marketing' },
      parseIssues: [],
    },
    status: 'pending',
    exceptions: ['HIGH_AMOUNT'],
  },
  {
    id: 'demo-row-3',
    row: {
      id: 'demo-row-3',
      raw: {},
      fields: { name: 'Zwrot kosztów podróży', amount: -320.5, currency: 'PLN', date: '2026-06-20', category: 'podróże' },
      parseIssues: [],
    },
    status: 'approved',
    exceptions: ['NEGATIVE_AMOUNT'],
    decision: { at: '2026-12-18T10:00:00.000Z' },
  },
];

const sampleMetrics: WorkMetrics = {
  totalItems: 3,
  approved: 1,
  rejected: 0,
  pending: 2,
  exceptionsCount: 2,
  automationMs: 42,
  humanMs: 74000,
};

const sampleEvents: AuditEvent[] = [
  { id: 'e1', at: '2026-12-18T10:00:00.000Z', actor: 'człowiek', action: 'session.started', details: 'Rozpoczęto sesję dla „demo.csv”.' },
  { id: 'e2', at: '2026-12-18T10:00:01.000Z', actor: 'automat', action: 'draft.generated', details: 'Automat wygenerował szkic w 42 ms.' },
  { id: 'e3', at: '2026-12-18T10:05:00.000Z', actor: 'człowiek', action: 'item.approved', details: 'Zatwierdzono pozycję „Zwrot kosztów podróży".', itemId: 'demo-row-3' },
];

const meta: Meta = {
  title: 'human-loop/ui',
};

export default meta;

export const ApprovalTableStory: StoryObj<typeof ApprovalTable> = {
  render: function Render() {
    const [items, setItems] = useState(sampleItems);
    return (
      <div className="max-w-3xl bg-slate-50 p-4 dark:bg-slate-950">
        <ApprovalTable
          items={items}
          onApprove={(id) =>
            setItems((prev) =>
              prev.map((i) => (i.id === id ? { ...i, status: 'approved', decision: { at: new Date().toISOString() } } : i)),
            )
          }
          onReject={(id, comment) =>
            setItems((prev) =>
              prev.map((i) => (i.id === id ? { ...i, status: 'rejected', decision: { at: new Date().toISOString(), comment } } : i)),
            )
          }
          onEdit={(id, patch) =>
            setItems((prev) =>
              prev.map((i) =>
                i.id === id
                  ? { ...i, row: { ...i.row, fields: { ...i.row.fields, ...patch } } }
                  : i,
              ),
            )
          }
          onApproveAllClean={() =>
            setItems((prev) =>
              prev.map((i) => (i.status === 'pending' && i.exceptions.length === 0 ? { ...i, status: 'approved', decision: { at: new Date().toISOString() } } : i)),
            )
          }
        />
      </div>
    );
  },
};
ApprovalTableStory.storyName = 'ApprovalTable (kolejka zatwierdzeń)';

export const WorkCardStory: StoryObj<typeof WorkCardView> = {
  render: () => (
    <div className="max-w-md bg-slate-50 p-4 dark:bg-slate-950">
      <WorkCardView metrics={sampleMetrics} items={sampleItems} />
    </div>
  ),
};
WorkCardStory.storyName = 'WorkCardView (karta pracy + wykresy)';

export const AuditLogStory: StoryObj<typeof AuditLogView> = {
  render: () => (
    <div className="max-w-2xl bg-slate-50 p-4 dark:bg-slate-950">
      <AuditLogView events={sampleEvents} />
    </div>
  ),
};
AuditLogStory.storyName = 'AuditLogView (audit trail)';
