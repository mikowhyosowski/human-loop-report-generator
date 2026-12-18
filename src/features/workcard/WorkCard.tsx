import { WorkCardView } from '@human-loop/ui';
import { useMetrics } from '../../hooks';
import { useSessionStore } from '../../store';

/** Connected wrapper: karta pracy ze store + żywymi metrykami. */
export function WorkCard() {
  const metrics = useMetrics();
  const items = useSessionStore((s) => s.items);
  return <WorkCardView metrics={metrics} items={items} />;
}
