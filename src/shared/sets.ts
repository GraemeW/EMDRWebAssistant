import type { SessionState } from './types.js';

type SetTimingState = Pick<SessionState, 'running' | 'runStartedAt' | 'lastRunMs'>;

// Length of the current run while running, or of the most recent run while paused
export function currentRunMs(state: SetTimingState, now: number): number {
  if (state.running && state.runStartedAt !== null) { return Math.max(0, now - state.runStartedAt); }
  return state.lastRunMs;
}
