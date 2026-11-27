// Pure logic deciding when the Home and Groups screens must load again.

/** What the app knew when a load started. */
export interface LoadStamp {
  /** Counts the athlete's changes (see api/dataVersion). */
  version: number;
  /** Phone-local calendar date. */
  date: string;
}

/** `last` is the stamp of the last load, or `null` if none succeeded since. */
export function needsLoad(last: LoadStamp | null, current: LoadStamp): boolean {
  return last === null || last.version !== current.version || last.date !== current.date;
}

/** Whether a request may have changed data on the server. */
export function isDataChange(
  method: string | undefined,
  endpoint: string,
  ignoredEndpoints: readonly string[],
): boolean {
  if (!method || method.toUpperCase() === "GET") return false;
  return !ignoredEndpoints.includes(endpoint.split("?")[0]);
}

/**
 * Returns `run`, which calls `load` only when `needsLoad` says so, or always
 * when forced. Loads never overlap: calls made during one are looked at again
 * after it, so a change made in the meantime gets one more load. `load`
 * resolves `true` only when everything loaded.
 */
export function createFreshLoader(
  getStamp: () => LoadStamp,
  load: () => Promise<boolean>,
): (force?: boolean) => Promise<void> {
  let loaded: LoadStamp | null = null;
  let running = false;
  let calledAgain = false;
  let forced = false;

  return async (force = false) => {
    forced = forced || force;
    if (running) {
      calledAgain = true;
      return;
    }
    running = true;
    try {
      do {
        calledAgain = false;
        // Taken before loading, so a change during the load makes it stale.
        const stamp = getStamp();
        if (forced || needsLoad(loaded, stamp)) {
          forced = false;
          loaded = null;
          if (await load()) loaded = stamp;
        }
      } while (calledAgain);
    } finally {
      running = false;
    }
  };
}
