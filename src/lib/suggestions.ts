import type { Job } from '../types';

/** Values already used in a field, most used first. */
export function getSuggestions(jobs: Job[], field: 'company' | 'location' | 'contact'): string[] {
    const counts = new Map<string, number>();
    for (const job of jobs) if (job[field]) counts.set(job[field], (counts.get(job[field]) ?? 0) + 1);
    return [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([value]) => value);
}
