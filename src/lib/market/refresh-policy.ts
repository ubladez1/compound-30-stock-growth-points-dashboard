import type { Snapshot } from "./types";

/** A live fetch that returns fewer than this many priced names is treated as a failure. */
export const MIN_LIVE_PRICED = 80;

export const LIVE_TOO_FEW = "Live prices returned too few names. Showing the last good board.";

/** Keep the last good board (memory, then the baked seed) when a live fetch is unusable. */
export function adoptLiveSnapshot(live: Snapshot, fallback: Snapshot): Snapshot {
  if (live.pricedCount < MIN_LIVE_PRICED) {
    return { ...fallback, error: LIVE_TOO_FEW };
  }
  return live;
}

export function adoptRefreshError(fallback: Snapshot, err: unknown): Snapshot {
  return {
    ...fallback,
    error: err instanceof Error ? err.message : "Refresh failed",
  };
}
