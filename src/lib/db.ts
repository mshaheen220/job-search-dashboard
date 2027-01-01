/** Loads a user's data and saves changes back. Tables are defined in supabase/migrations. */
import type { AppData, Company, Job } from '../types';
import { supabase } from './supabase';
import { validateCompany, validateJob } from './validation';

const PAGE_SIZE = 1000;
const UPSERT_BATCH = 200;
const DELETE_BATCH = 10;
const SAVE_DELAY_MS = 800;
const RETRY_DELAY_MS = 15000;

type Row = Record<string, unknown>;
type RecordTable = 'jobs' | 'companies';
export type SaveState = 'saved' | 'saving' | 'error';

const KEY_COLUMN: Record<RecordTable, string> = { jobs: 'id', companies: 'name' };

function check<T>({ data, error }: { data: T; error: unknown }): T {
    if (error) throw error;
    return data;
}

const jobToRow = (job: Job): Row => ({
    id: job.id,
    company: job.company,
    role: job.role,
    status: job.status,
    priority: job.priority,
    progression: job.progression || null,
    close_reason: job.closeReason || null,
    date_applied: job.dateApplied || null,
    follow_up: job.followUp || null,
    next_follow_up: job.nextFollowUp || null,
    status_history: job.statusHistory,
    url: job.url || null,
    resume_url: job.resumeUrl || null,
    cover_letter_url: job.coverLetterUrl || null,
    salary: job.salary || null,
    location: job.location || null,
    contact: job.contact || null,
    notes: job.notes || null,
    fit_level: job.fitLevel,
    categories: job.categories,
    interviews: job.interviews,
});

const rowToJob = (row: Row) => validateJob({
    ...row,
    closeReason: row.close_reason,
    dateApplied: row.date_applied,
    followUp: row.follow_up,
    nextFollowUp: row.next_follow_up,
    statusHistory: row.status_history,
    resumeUrl: row.resume_url,
    coverLetterUrl: row.cover_letter_url,
    fitLevel: row.fit_level,
});

const companyToRow = (name: string, company: Company): Row => ({
    name,
    url: company.url || null,
    categories: company.categories,
    fit_level: company.fitLevel,
});

const settingsToRow = (data: AppData): Row => ({
    custom_categories: data.customCategories,
    deleted_categories: data.deletedCategories,
    category_colors: data.categoryColors,
    blocked_companies: data.blockedCompanies,
    last_backup: data.lastBackupTime?.toISOString() ?? null,
});

async function fetchAll(table: RecordTable, userId: string): Promise<Row[]> {
    const rows: Row[] = [];
    for (;;) {
        const page: Row[] = check(await supabase.from(table).select('*').eq('user_id', userId)
            .order(KEY_COLUMN[table]).range(rows.length, rows.length + PAGE_SIZE - 1)) ?? [];
        rows.push(...page);
        if (page.length < PAGE_SIZE) return rows;
    }
}

export async function loadData(userId: string): Promise<AppData> {
    const [jobRows, companyRows, settings] = await Promise.all([
        fetchAll('jobs', userId),
        fetchAll('companies', userId),
        supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle().then(check),
    ]);

    // A row that fails validation is left out of the app and, because saving only
    // deletes rows it knows about, is left untouched in the database.
    const jobs: Job[] = [];
    for (const row of jobRows) {
        try {
            jobs.push(rowToJob(row));
        } catch (error) {
            console.warn(`Skipping invalid job ${row.id}:`, error);
        }
    }
    const customCompanies: Record<string, Company> = {};
    for (const row of companyRows) {
        try {
            customCompanies[String(row.name)] = validateCompany({ ...row, fitLevel: row.fit_level });
        } catch (error) {
            console.warn(`Skipping invalid company ${row.name}:`, error);
        }
    }

    return {
        jobs,
        customCompanies,
        customCategories: settings?.custom_categories ?? {},
        deletedCategories: settings?.deleted_categories ?? [],
        categoryColors: settings?.category_colors ?? {},
        blockedCompanies: settings?.blocked_companies ?? [],
        lastBackupTime: settings?.last_backup ? new Date(settings.last_backup) : null,
    };
}

const toRows = (data: AppData) => ({
    jobs: new Map(data.jobs.map(job => [job.id, jobToRow(job)])),
    companies: new Map(Object.entries(data.customCompanies).map(([name, company]) => [name, companyToRow(name, company)])),
    settings: new Map(Object.entries(settingsToRow(data))),
});

const serialize = (rows: Map<string, unknown>) => new Map([...rows].map(([key, value]) => [key, JSON.stringify(value)]));

/**
 * Keeps the database in step with the app's state. Each save compares the
 * state with what was last stored and sends only the records that differ.
 */
export class Sync {
    private readonly saved: { jobs: Map<string, string>; companies: Map<string, string>; settings: Map<string, string> };
    private readonly listeners = new Set<() => void>();
    private latest: AppData;
    private dirty = false;
    private state: SaveState = 'saved';
    private timer: ReturnType<typeof setTimeout> | undefined;
    private running: Promise<void> | null = null;
    private stopped = false;

    constructor(private readonly userId: string, initial: AppData) {
        const rows = toRows(initial);
        this.saved = { jobs: serialize(rows.jobs), companies: serialize(rows.companies), settings: serialize(rows.settings) };
        this.latest = initial;
        window.addEventListener('online', this.retryWhenOnline);
    }

    update(data: AppData) {
        this.latest = data;
        this.dirty = true;
        this.setState('saving');
        this.schedule(SAVE_DELAY_MS);
    }

    /** Saves anything outstanding now. Resolves to true if everything is stored. */
    flush = async (): Promise<boolean> => {
        clearTimeout(this.timer);
        while (this.running) await this.running;
        if (this.dirty && !this.stopped) {
            this.running = this.run().finally(() => { this.running = null; });
            await this.running;
        }
        return !this.dirty;
    };

    hasPending = () => this.dirty || this.running !== null;
    getState = () => this.state;
    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };

    stop() {
        this.stopped = true;
        clearTimeout(this.timer);
        window.removeEventListener('online', this.retryWhenOnline);
    }

    private retryWhenOnline = () => { if (this.dirty) void this.flush(); };

    private setState(state: SaveState) {
        this.state = state;
        this.listeners.forEach(listener => listener());
    }

    private schedule(delay: number) {
        clearTimeout(this.timer);
        if (!this.stopped) this.timer = setTimeout(this.flush, delay);
    }

    private async run() {
        this.setState('saving');
        try {
            while (this.dirty && !this.stopped) {
                this.dirty = false;
                const rows = toRows(this.latest);
                await this.saveRecords('companies', rows.companies);
                await this.saveRecords('jobs', rows.jobs);
                await this.saveSettings(rows.settings);
            }
            this.setState('saved');
        } catch (error) {
            this.dirty = true;
            console.error('Saving failed:', error);
            this.setState('error');
            this.schedule(RETRY_DELAY_MS);
        }
    }

    private async saveRecords(table: RecordTable, rows: Map<string, Row>) {
        const saved = this.saved[table];
        const keyColumn = KEY_COLUMN[table];
        const changed = [...serialize(rows)].filter(([key, json]) => saved.get(key) !== json);
        for (let i = 0; i < changed.length; i += UPSERT_BATCH) {
            const batch = changed.slice(i, i + UPSERT_BATCH);
            check(await supabase.from(table).upsert(
                batch.map(([, json]) => ({ ...JSON.parse(json), user_id: this.userId })), { onConflict: `user_id,${keyColumn}` }));
            batch.forEach(([key, json]) => saved.set(key, json));
        }

        // Deletes go last, so a failed save never removes data before its replacement is stored.
        const removed = [...saved.keys()].filter(key => !rows.has(key));
        for (let i = 0; i < removed.length; i += DELETE_BATCH) {
            await Promise.all(removed.slice(i, i + DELETE_BATCH).map(async key => {
                check(await supabase.from(table).delete().eq('user_id', this.userId).eq(keyColumn, key));
                saved.delete(key);
            }));
        }
    }

    private async saveSettings(settings: Map<string, unknown>) {
        const changed = [...serialize(settings)].filter(([column, json]) => this.saved.settings.get(column) !== json);
        if (changed.length === 0) return;
        const values = Object.fromEntries(changed.map(([column, json]) => [column, JSON.parse(json)]));
        check(await supabase.from('user_settings').upsert({ ...values, user_id: this.userId }, { onConflict: 'user_id' }));
        changed.forEach(([column, json]) => this.saved.settings.set(column, json));
    }
}
