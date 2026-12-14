import { useSyncExternalStore } from 'react';

/**
 * Small screens (the 5" test display at 800×480, phones) get a compact layout.
 * The 1920×1080 wall is well outside both limits.
 */
export const COMPACT_QUERY = '(max-width: 1100px), (max-height: 640px)';

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(COMPACT_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

export function useCompact(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(COMPACT_QUERY).matches);
}
