import { useEffect, useMemo, useState } from 'react';
import { useSessionStore } from '../store';
import type { WorkMetrics } from '../types';

/** Metryki sesji z „żywym” czasem człowieka (odświeżanym co 500 ms w fazie reviewing). */
export function useMetrics(): WorkMetrics {
  const items = useSessionStore((s) => s.items);
  const phase = useSessionStore((s) => s.phase);
  const firstReviewAt = useSessionStore((s) => s.firstReviewAt);
  const lastDecisionAt = useSessionStore((s) => s.lastDecisionAt);
  const automationMs = useSessionStore((s) => s.automationMs);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (phase !== 'reviewing') return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [phase]);

  return useMemo(() => {
    const approved = items.filter((i) => i.status === 'approved').length;
    const rejected = items.filter((i) => i.status === 'rejected').length;
    const exceptionsCount = items.filter((i) => i.exceptions.length > 0).length;
    let humanMs = 0;
    if (firstReviewAt) {
      const start = new Date(firstReviewAt).getTime();
      const end = phase === 'done' && lastDecisionAt ? new Date(lastDecisionAt).getTime() : now;
      humanMs = Math.max(0, end - start);
    }
    return {
      totalItems: items.length,
      approved,
      rejected,
      pending: items.length - approved - rejected,
      exceptionsCount,
      automationMs,
      humanMs,
    };
  }, [items, phase, firstReviewAt, lastDecisionAt, automationMs, now]);
}
