export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(2)} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s % 60)} s`;
}

export function elapsedHumanMs(state: {
  firstReviewAt?: string;
  lastDecisionAt?: string;
  phase: string;
}): number {
  if (!state.firstReviewAt) return 0;
  const start = new Date(state.firstReviewAt).getTime();
  const end =
    state.phase === 'done' && state.lastDecisionAt
      ? new Date(state.lastDecisionAt).getTime()
      : Date.now();
  return Math.max(0, end - start);
}
