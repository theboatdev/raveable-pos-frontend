import { useSyncExternalStore } from 'react';

/** The current time, updated every `stepMs`. 0 during server rendering. */
export function useNow(stepMs = 30_000) {
  return useSyncExternalStore(
    (onChange) => {
      const timer = setInterval(onChange, stepMs);
      return () => clearInterval(timer);
    },
    () => Math.floor(Date.now() / stepMs) * stepMs,
    () => 0,
  );
}
