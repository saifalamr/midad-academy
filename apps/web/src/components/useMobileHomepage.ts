import { useSyncExternalStore } from 'react';

export function useMobileHomepage() {
  return useSyncExternalStore(
    (change) => {
      const media = window.matchMedia('(max-width: 767px)');
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    },
    () => window.matchMedia('(max-width: 767px)').matches,
    () => false,
  );
}
