import { useSyncExternalStore } from 'react';

// Match the shell's lg breakpoint. Reserve space for a second workspace only on wide screens.
function mediaStore(query: string) {
  const media = window.matchMedia(query);
  return {
    subscribe(notify: () => void) {
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    matches: () => media.matches,
  };
}

const desktop = mediaStore('(min-width: 64rem)');
const wide = mediaStore('(min-width: 85rem)');

export function useDesktop() {
  return useSyncExternalStore(desktop.subscribe, desktop.matches);
}

export function useWideWorkspace() {
  return useSyncExternalStore(wide.subscribe, wide.matches);
}
