import type { BackupData } from '../types';
import { STORAGE_KEYS } from './constants';

function read(key: string): unknown {
    try {
        return JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined;
    } catch {
        return undefined;
    }
}

/** Data saved by versions before 3.0, which kept everything in this browser. It is never modified. */
export function readBrowserData(): { [K in keyof BackupData]?: unknown } & { jobs: unknown[] } | null {
    const jobs = read(STORAGE_KEYS.JOBS);
    const customCompanies = read(STORAGE_KEYS.CUSTOM_COMPANIES);
    const data = {
        jobs: Array.isArray(jobs) ? jobs : [],
        customCompanies,
        customCategories: read(STORAGE_KEYS.CUSTOM_CATEGORIES),
        deletedCategories: read(STORAGE_KEYS.DELETED_CATEGORIES),
        categoryColors: read(STORAGE_KEYS.CATEGORY_COLORS),
        blockedCompanies: read(STORAGE_KEYS.BLOCKED_COMPANIES),
    };
    return data.jobs.length > 0 || Object.keys(customCompanies ?? {}).length > 0 ? data : null;
}
