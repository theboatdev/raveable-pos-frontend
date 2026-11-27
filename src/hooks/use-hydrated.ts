import { useSyncExternalStore } from 'react';

const noSubscription = () => () => {};

/**
 * False on the server and during hydration, true afterwards. While hydrating, React uses
 * the server snapshot, so the first client render matches the server's HTML; it then
 * re-renders with `true`. No setState-in-effect (react-hooks lint rule).
 */
export function useHydrated() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
