import { useCallback, useSyncExternalStore } from 'react';

function useMediaQuery(query: string): boolean {
    const subscribe = useCallback((onChange: () => void) => {
        const media = window.matchMedia(query);
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, [query]);
    return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

/** Phones are mostly used to look things up, so they get lists instead of tables. */
export const useIsPhone = () => useMediaQuery('(max-width: 768px)');

/** Whether the header's controls are folded into a menu. Matches the breakpoint in index.css. */
export const useIsHeaderFolded = () => useMediaQuery('(max-width: 1024px)');
