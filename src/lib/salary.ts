/** Salaries are stored as text. Ones made with the range picker look like "$150k-$180k", "$150k+" or "Up to $180k". */
export interface SalaryRange {
    /** Thousands of dollars, or null for no limit. */
    min: number | null;
    max: number | null;
}

const STEP = 10;
const LOWEST = 30;
const HIGHEST = 500;
export const SALARY_STEPS = Array.from({ length: (HIGHEST - LOWEST) / STEP + 1 }, (_, i) => LOWEST + i * STEP);

export function formatSalary({ min, max }: SalaryRange): string {
    if (min === null) return max === null ? '' : `Up to $${max}k`;
    if (max === null) return `$${min}k+`;
    return min === max ? `$${min}k` : `$${min}k-$${max}k`;
}

/** Returns null for text that the range picker can't show. */
export function parseSalary(text: string): SalaryRange | null {
    const [, upTo, first, plus, second] = /^(up to )?\$?(\d+)k(\+)?(?:\s*[-–]\s*\$?(\d+)k)?$/i.exec(text.trim()) ?? [];
    if (!text.trim()) return { min: null, max: null };
    if (!first || (second && (upTo || plus))) return null;
    const low = Number(first);
    const range = upTo ? { min: null, max: low } : { min: low, max: plus ? null : Number(second ?? first) };
    const fits = [range.min, range.max].every(n => n === null || SALARY_STEPS.includes(n));
    return fits && (range.min ?? 0) <= (range.max ?? Infinity) ? range : null;
}

/** The first amount mentioned, in dollars, for sorting. */
export function salaryAmount(text: string): number {
    const match = /(\d[\d,]*(?:\.\d+)?)\s*(k)?/i.exec(text);
    return match ? Number(match[1].replaceAll(',', '')) * (match[2] ? 1000 : 1) : 0;
}
