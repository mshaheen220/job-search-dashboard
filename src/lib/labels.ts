import { CATEGORY_POOL } from './categories';
import type { CategoryColors } from '../types';
import { FIT_LEVELS, INTERVIEW_FORMATS, NO_CATEGORY } from './constants';

const fitLevels = Object.values(FIT_LEVELS);

export const getFitLevelLabel = (value: number | null) => fitLevels.find(l => l.value === value)?.label ?? FIT_LEVELS.UNSET.label;
export const getFitLevelValue = (label: string) => fitLevels.find(l => l.label === label)?.value ?? null;

/** Unset levels go last in either direction. */
export function compareFitLevels(a: number | null, b: number | null, direction: 'asc' | 'desc'): number {
    if (a === null || b === null) return Number(a === null) - Number(b === null);
    return direction === 'desc' ? b - a : a - b;
}

export function getCategoryColor(category: string, colors: CategoryColors): string {
    if (category === NO_CATEGORY) return '#6b7280';
    return colors[category] || CATEGORY_POOL.find(c => c.name === category)?.color || 'var(--accent-primary)';
}

export const tint = (color: string) => (color.startsWith('#') ? `${color}20` : `color-mix(in srgb, ${color}, transparent 85%)`);

const SENTIMENT_ICONS: [string, string][] = [
    ['fantastic', '💯'], ['great', '🔥'], ['ok', '👍'], ['well', '👍'], ['neutral', '🤷'], ['poor', '👎'], ['terribl', '🤢'], ['bad', '🤢'],
];
export const getSentimentIcon = (sentiment: string) => SENTIMENT_ICONS.find(([word]) => sentiment.toLowerCase().includes(word))?.[1] ?? '';

const VIDEO_FORMATS = [INTERVIEW_FORMATS.VIDEO_ZOOM, INTERVIEW_FORMATS.VIDEO_TEAMS, INTERVIEW_FORMATS.VIDEO_MEET, INTERVIEW_FORMATS.VIDEO_OTHER];
export const isVideoFormat = (format: string) => VIDEO_FORMATS.includes(format);
