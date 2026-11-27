// In-memory markers that tell screens their data is out of date.

function createCounter() {
  let value = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    bump: () => {
      value += 1;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Bumped after every request that may have changed the athlete's data. */
export const dataVersion = createCounter();

/** Bumped on login and logout: data loaded before belongs to another session. */
export const sessionVersion = createCounter();
