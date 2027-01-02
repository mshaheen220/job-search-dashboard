import { version } from '../../package.json';
import type { CompaniesByCategory } from '../types';

type Overrides<T> = { [K in keyof T]?: T[K] extends Record<string, unknown> ? Overrides<T[K]> : T[K] } & Record<string, unknown>;

// Optional personal overrides in src/locals.ts, which is git-ignored. See the README.
const localModules = import.meta.glob<{ default: Record<string, Record<string, unknown>> }>('../locals.ts', { eager: true });
const locals = Object.values(localModules)[0]?.default ?? {};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function merge<T extends Record<string, unknown>>(target: T, source?: Overrides<T>): T {
    const result: Record<string, unknown> = { ...target };
    for (const [key, value] of Object.entries(source ?? {})) {
        const current = target[key];
        result[key] = isPlainObject(value) && isPlainObject(current) ? merge(current, value) : value;
    }
    return result as T;
}

export const APP_CONFIG = {
    VERSION: version,
    ...merge({
        APP_NAME: 'Job Search Dashboard',
        AUTHOR_NAME: 'Michael Shaheen',
        URLS: {
            GITHUB: 'https://github.com/mshaheen220/job-search-dashboard',
            PAYPAL: 'https://paypal.me/mlshaheen',
            PERSONAL: 'http://www.michaelshaheen.com',
        },
        ITEMS_PER_PAGE: 20,
        QUIET_AFTER_DAYS: 14,
        SAVED_QUIET_AFTER_DAYS: 7,
        MIN_APPLICATIONS_FOR_COMPANY_STATS: 2,
    }, locals.APP_CONFIG),
};

export const MS_PER_DAY = 1000 * 60 * 60 * 24;

export const STORAGE_KEYS = {
    THEME: 'jobTrackerTheme',
    COLUMNS: 'jobTrackerColumns',
    // Written by versions before 3.0, which kept all data in the browser. Only read, to offer an import.
    JOBS: 'jobTrackerJobs',
    CUSTOM_COMPANIES: 'jobTrackerCustomCompanies',
    CUSTOM_CATEGORIES: 'jobTrackerCustomCategories',
    DELETED_CATEGORIES: 'jobTrackerDeletedCategories',
    BLOCKED_COMPANIES: 'jobTrackerBlockedCompanies',
    CATEGORY_COLORS: 'jobTrackerCategoryColors',
};

export const JOB_STATUSES = merge({
    /** Found, but not applied to yet. Has no application date. */
    SAVED: 'Saved',
    APPLIED: 'Applied',
    IN_PROGRESS: 'In Progress',
    CLOSED: 'Closed',
}, locals.JOB_STATUSES);
export const STATUSES = Object.values(JOB_STATUSES);

export const CLOSE_REASONS = merge({
    GHOSTED: 'Ghosted',
    REJECTED: 'Rejected',
    DECLINED_OFFER: 'Declined Offer',
    WITHDREW: 'Withdrew',
    /** Saved, but never applied to. Left out of the dashboard's numbers. */
    NOT_PURSUED: 'Not Pursued',
}, locals.CLOSE_REASONS);

export const PROGRESSION_STAGES = merge({
    APPLICATION: 'Application',
    RECRUITER_SCREEN: 'Recruiter Screen',
    PARTIAL_LOOP: 'Partial Loop',
    FULL_LOOP: 'Full Loop',
    OFFER: 'Offer',
}, locals.PROGRESSION_STAGES);
/** In order, from first to last. */
export const PROGRESSIONS = Object.values(PROGRESSION_STAGES);

export const PRIORITY_TIERS = merge({
    TIER_1: 'Tier 1',
    TIER_2: 'Tier 2',
    TIER_3: 'Tier 3',
}, locals.PRIORITY_TIERS);
export const PRIORITIES = Object.values(PRIORITY_TIERS);

export const INTERVIEW_TYPES = [
    'Recruiter Screen', 'Technical Screen', 'Hiring Manager', 'System Design', 'Coding Round', 'Behavioral', 'Final Round',
];

export const INTERVIEW_FORMATS = merge({
    IN_PERSON: 'In Person',
    PHONE: 'Phone',
    VIDEO_ZOOM: 'Zoom',
    VIDEO_TEAMS: 'Teams',
    VIDEO_MEET: 'Google Meet',
    VIDEO_OTHER: 'Video Call',
    OTHER: 'Other',
}, locals.INTERVIEW_FORMATS);

export const INTERVIEW_SENTIMENTS = merge({
    FANTASTIC: 'Fantastic',
    GREAT: 'Great',
    GOOD: 'OK',
    NEUTRAL: 'Neutral',
    POOR: 'Poorly',
    TERRIBLE: 'Terribly',
}, locals.INTERVIEW_SENTIMENTS);

export const FIT_LEVELS: Record<'UNSET' | 'LOW' | 'MEDIUM' | 'HIGH', { label: string; value: number | null }> = merge({
    UNSET: { label: '—', value: null },
    LOW: { label: 'Long Shot', value: 1 },
    MEDIUM: { label: 'Decent', value: 2 },
    HIGH: { label: 'Great', value: 3 },
}, locals.FIT_LEVELS);

export const DEFAULT_COMPANIES: CompaniesByCategory = { ...(locals.DEFAULT_COMPANIES as CompaniesByCategory | undefined) };

/** The category for companies that have no other. It can't be deleted. */
export const NO_CATEGORY = 'None';
