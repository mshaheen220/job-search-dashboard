import { MS_PER_DAY } from './constants';

const pad = (n: number) => String(n).padStart(2, '0');

export function parseDate(dateString: string | null | undefined): Date | null {
    if (!dateString) return null;
    // A bare YYYY-MM-DD is read as midnight UTC, which is the previous day in the Americas. Read it as local.
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(dateString);
    const date = new Date(isDateOnly ? `${dateString}T00:00:00` : dateString);
    return isNaN(date.getTime()) ? null : date;
}

/** YYYY-MM */
export const monthKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

/** A date in the user's time zone, as YYYY-MM-DD. */
export const toDateString = (date: Date) => `${monthKey(date)}-${pad(date.getDate())}`;
export const todayString = () => toDateString(new Date());

export function addDays(dateString: string, days: number): string {
    const date = parseDate(dateString);
    return date ? toDateString(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)) : '';
}

/** Whole days from one local midnight to another. Rounding absorbs daylight saving changes. */
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);

export const formatDate = (dateString: string) => parseDate(dateString)?.toLocaleDateString() ?? '';

/** For sorting interviews by date. Undated ones go last. */
export function compareDates(a: string, b: string): number {
    if (!a || !b) return Number(!a) - Number(!b);
    return new Date(a).getTime() - new Date(b).getTime();
}
