export { formatDuration } from '@human-loop/ui/utils';

/**
 * Czas człowieka liczony od pierwszego przeglądu (firstReviewAt).
 * W fazie „done” kończy się na ostatniej decyzji; w innych fazach — na podanym `now` (domyślnie Date.now()).
 */
export function elapsedHumanMs(
  state: {
    firstReviewAt?: string;
    lastDecisionAt?: string;
    phase: string;
  },
  now: number = Date.now(),
): number {
  if (!state.firstReviewAt) return 0;
  const start = new Date(state.firstReviewAt).getTime();
  const end =
    state.phase === 'done' && state.lastDecisionAt ? new Date(state.lastDecisionAt).getTime() : now;
  return Math.max(0, end - start);
}
