import type { BackupData, Company, Interview, Job, StatusChange } from '../types';
import { CLOSE_REASONS, INTERVIEW_FORMATS, JOB_STATUSES, NO_CATEGORY, PRIORITY_TIERS, PROGRESSION_STAGES } from './constants';
import { todayString } from './dates';

export const MAX_JOBS = 10000;
export const MAX_COMPANIES = 5000;
const MAX_URL_LENGTH = 2048;
const MAX_IMPORT_SIZE_MB = 10;
const MAX_JOB_SIZE = 50000;

/** Data of unknown shape, from a file, the database, or an older version. */
type Raw = Record<string, unknown>;

export const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

export const cleanText = (value: unknown, maxLength: number) =>
    typeof value === 'string' ? value.slice(0, maxLength).replaceAll('\0', '').trim() : '';

/** Returns an empty string unless the value is an http or https address, so links can't run code. */
export function cleanUrl(value: unknown): string {
    if (typeof value !== 'string' || !value || value.length > MAX_URL_LENGTH) return '';
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

const oneOf = (value: unknown, allowed: string[], fallback: string) =>
    typeof value === 'string' && allowed.includes(value) ? value : fallback;

function cleanDate(value: unknown, fallback: string): string {
    if (typeof value !== 'string' || !value) return fallback;
    const date = new Date(value);
    if (isNaN(date.getTime()) || date.getUTCFullYear() < 2000 || date.getUTCFullYear() >= 2100) return fallback;
    return date.toISOString().slice(0, 10);
}

function cleanFitLevel(value: unknown): number | null {
    const level = Number(value);
    return [1, 2, 3].includes(level) ? level : null;
}

function cleanCategories(raw: Raw): string[] {
    if (Array.isArray(raw.categories)) return raw.categories.map(c => cleanText(c, 100)).filter(Boolean);
    // Older versions allowed a single category.
    return typeof raw.category === 'string' && raw.category ? [cleanText(raw.category, 100)] : [];
}

function cleanInterview(raw: unknown): Interview {
    const i = isObject(raw) ? raw : {};
    // Older versions stored the interviewer as plain text.
    const people = typeof i.interviewers === 'string' && i.interviewers ? [{ name: i.interviewers }] : i.interviewers;
    return {
        id: cleanText(i.id, 100) || newId(),
        type: cleanText(i.type, 50),
        format: cleanText(i.format, 50) || INTERVIEW_FORMATS.VIDEO_OTHER,
        sentiment: cleanText(i.sentiment, 20),
        connectionDetails: cleanText(i.connectionDetails, 500),
        date: cleanText(i.date, 50),
        duration: parseInt(String(i.duration)) || 0,
        interviewers: Array.isArray(people) ? people.filter(isObject).map(p => ({
            name: cleanText(p.name, 100),
            title: cleanText(p.title, 100),
            email: cleanText(p.email, 100),
            linkedin: cleanUrl(p.linkedin),
        })) : [],
        notes: cleanText(i.notes, 2000),
        round: parseInt(String(i.round)) || 1,
    };
}

function cleanHistory(raw: unknown): StatusChange[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter(isObject).map(change => ({
        date: cleanDate(change.date, ''),
        status: oneOf(change.status, Object.values(JOB_STATUSES), ''),
        progression: oneOf(change.progression, Object.values(PROGRESSION_STAGES), ''),
    })).filter(change => change.date && change.status);
}

/** Returns a complete job built from `raw`, or throws if it can't be one. */
export function validateJob(raw: unknown): Job {
    if (!isObject(raw)) throw new Error('Invalid job data: must be an object');
    const company = cleanText(raw.company, 200);
    const role = cleanText(raw.role, 200);
    if (!company) throw new Error('Invalid job data: company is required');
    if (!role) throw new Error('Invalid job data: role is required');

    const status = oneOf(raw.status, Object.values(JOB_STATUSES), JOB_STATUSES.APPLIED);
    const isSaved = status === JOB_STATUSES.SAVED;
    const job: Job = {
        id: raw.id ? String(raw.id) : newId(),
        company,
        role,
        status,
        priority: oneOf(raw.priority, Object.values(PRIORITY_TIERS), PRIORITY_TIERS.TIER_2),
        progression: isSaved ? PROGRESSION_STAGES.APPLICATION : oneOf(raw.progression, Object.values(PROGRESSION_STAGES), PROGRESSION_STAGES.APPLICATION),
        closeReason: oneOf(raw.closeReason, Object.values(CLOSE_REASONS), ''),
        // A job can be closed without ever applying.
        dateApplied: isSaved ? '' : cleanDate(raw.dateApplied, status === JOB_STATUSES.CLOSED ? '' : todayString()),
        followUp: cleanDate(raw.followUp, ''),
        nextFollowUp: cleanDate(raw.nextFollowUp, ''),
        statusHistory: cleanHistory(raw.statusHistory),
        url: cleanUrl(raw.url),
        resumeUrl: cleanUrl(raw.resumeUrl),
        coverLetterUrl: cleanUrl(raw.coverLetterUrl),
        salary: cleanText(raw.salary, 100),
        location: cleanText(raw.location, 200),
        contact: cleanText(raw.contact, 200),
        notes: cleanText(raw.notes, 5000),
        fitLevel: cleanFitLevel(raw.fitLevel),
        categories: cleanCategories(raw),
        interviews: Array.isArray(raw.interviews) ? raw.interviews.map(cleanInterview) : [],
    };
    if (JSON.stringify(job).length > MAX_JOB_SIZE) throw new Error('Invalid job data: too much text');
    return job;
}

/** Returns a complete company built from `raw`, or throws if it can't be one. */
export function validateCompany(raw: unknown): Company {
    if (!isObject(raw)) throw new Error('Invalid company data');
    const name = cleanText(raw.name, 200);
    if (!name) throw new Error('Invalid company data: name is required');
    const categories = cleanCategories(raw);
    return {
        name,
        url: cleanUrl(raw.url),
        categories: categories.length > 0 ? categories : [NO_CATEGORY],
        fitLevel: cleanFitLevel(raw.fitLevel),
    };
}

/** Records are stored by id, which older or hand-edited backups don't guarantee to be unique. */
export function withUniqueIds(imported: Job[], existing: Job[] = []): Job[] {
    const used = new Set(existing.map(j => j.id));
    return imported.map(job => {
        const id = used.has(job.id) ? newId() : job.id;
        used.add(id);
        return { ...job, id };
    });
}

export function checksum(data: unknown): string {
    const text = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
    return hash.toString(36);
}

export interface ParsedBackup {
    data: Partial<BackupData>;
    /** Entries that couldn't be read, with the reason. */
    skippedJobs: string[];
    totalJobs: number;
    exportDate: string | null;
    isIntact: boolean;
}

/** Reads a backup file, keeping the records that are valid. Throws if it isn't a backup at all. */
export function parseBackup(text: string): ParsedBackup {
    if (new Blob([text]).size > MAX_IMPORT_SIZE_MB * 1024 * 1024) throw new Error(`Invalid backup: larger than ${MAX_IMPORT_SIZE_MB}MB`);
    let file: unknown;
    try {
        file = JSON.parse(text);
    } catch {
        throw new Error('Invalid backup: not a JSON file');
    }
    if (!isObject(file)) throw new Error('Invalid backup: must be an object');
    // Backups wrap their data with a checksum; the earliest ones didn't.
    const raw = isObject(file.data) ? file.data : file;
    if (!Array.isArray(raw.jobs)) throw new Error('Invalid backup: missing jobs data');
    if (raw.jobs.length > MAX_JOBS) throw new Error(`Invalid backup: more than ${MAX_JOBS} jobs`);

    const jobs: Job[] = [];
    const skippedJobs: string[] = [];
    raw.jobs.forEach((job, i) => {
        try {
            jobs.push(validateJob(job));
        } catch (error) {
            skippedJobs.push(`Job ${i + 1}: ${(error as Error).message}`);
        }
    });
    const data: Partial<BackupData> = { jobs };

    if (isObject(raw.customCompanies)) {
        const entries = Object.entries(raw.customCompanies);
        if (entries.length > MAX_COMPANIES) throw new Error(`Invalid backup: more than ${MAX_COMPANIES} companies`);
        data.customCompanies = {};
        for (const [name, company] of entries) {
            try {
                data.customCompanies[name] = validateCompany({ ...(company as Raw), name });
            } catch (error) {
                console.warn(`Skipping invalid company ${name}:`, error);
            }
        }
    }
    const strings = (value: unknown[]) => value.map(v => cleanText(v, 200)).filter(Boolean);
    if (Array.isArray(raw.blockedCompanies)) data.blockedCompanies = strings(raw.blockedCompanies);
    if (Array.isArray(raw.deletedCategories)) data.deletedCategories = strings(raw.deletedCategories);
    if (isObject(raw.categoryColors)) {
        data.categoryColors = Object.fromEntries(Object.entries(raw.categoryColors)
            .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && /^#[0-9a-f]{6}$/i.test(entry[1])));
    }
    if (isObject(raw.customCategories)) {
        data.customCategories = Object.fromEntries(Object.entries(raw.customCategories)
            .map(([name, companies]) => [name, Array.isArray(companies) ? companies.filter(isObject).filter(c => cleanText(c.name, 200)).map(validateCompany) : []]));
    }

    return {
        data,
        skippedJobs,
        totalJobs: raw.jobs.length,
        exportDate: typeof file.exportDate === 'string' ? file.exportDate : null,
        isIntact: typeof file.checksum !== 'string' || checksum(raw) === file.checksum,
    };
}
