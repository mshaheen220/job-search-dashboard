import { useLayoutEffect, useState } from 'react';
import { STORAGE_KEYS } from '../lib/constants';
import type { Theme } from '../types';

const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark' || value === 'system';

export function useTheme() {
    const [theme, setTheme] = useState<Theme>(() => {
        const saved = localStorage.getItem(STORAGE_KEYS.THEME);
        return isTheme(saved) ? saved : 'system';
    });

    // Layout effect: applies before the screen is drawn, so the wrong theme never flashes.
    useLayoutEffect(() => {
        localStorage.setItem(STORAGE_KEYS.THEME, theme);
        const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
        const apply = () => {
            document.documentElement.dataset.theme = theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : theme;
        };
        apply();
        systemDark.addEventListener('change', apply);
        return () => systemDark.removeEventListener('change', apply);
    }, [theme]);

    return { theme, setTheme };
}
