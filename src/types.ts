export interface Interviewer {
    name: string;
    title: string;
    email: string;
    linkedin: string;
}

export interface Interview {
    id: string;
    type: string;
    format: string;
    sentiment: string;
    connectionDetails: string;
    /** Local date and time from a datetime-local input, or empty if not scheduled. */
    date: string;
    duration: number;
    interviewers: Interviewer[];
    notes: string;
    round: number;
}

/** A change to an application's status or stage. */
export interface StatusChange {
    date: string;
    status: string;
    progression: string;
}

/** Dates are YYYY-MM-DD in the user's time zone, or empty. */
export interface Job {
    id: string;
    company: string;
    role: string;
    status: string;
    priority: string;
    progression: string;
    closeReason: string;
    /** Empty for jobs that haven't been applied to. */
    dateApplied: string;
    /** Shown in the app as the close date. */
    followUp: string;
    /** When to be reminded about the application. Empty means after a quiet spell. */
    nextFollowUp: string;
    /** Oldest first. Applying is only included for jobs that were saved first; otherwise `dateApplied` covers it. */
    statusHistory: StatusChange[];
    url: string;
    resumeUrl: string;
    coverLetterUrl: string;
    salary: string;
    location: string;
    contact: string;
    notes: string;
    fitLevel: number | null;
    categories: string[];
    interviews: Interview[];
}

export interface Company {
    name: string;
    url: string;
    categories: string[];
    fitLevel: number | null;
}

export type CategoryColors = Record<string, string>;
export type CompaniesByCategory = Record<string, Company[]>;

/** Everything stored for one user. */
export interface AppData {
    jobs: Job[];
    customCompanies: Record<string, Company>;
    customCategories: CompaniesByCategory;
    deletedCategories: string[];
    categoryColors: CategoryColors;
    blockedCompanies: string[];
    lastBackupTime: Date | null;
}

/** What a backup file contains. */
export type BackupData = Omit<AppData, 'lastBackupTime'>;

/** A job as the form submits it, with colors for any categories created along the way. */
export type JobDraft = Omit<Job, 'id'> & { id?: string; newCategoryColors?: CategoryColors };
export type CompanyDraft = Company & { newCategoryColors?: CategoryColors };

export type Theme = 'light' | 'dark' | 'system';
export type View = 'dashboard' | 'companies' | 'jobs' | 'interviews';

export interface SortConfig<Key extends string = string> {
    key: Key;
    direction: 'asc' | 'desc';
}
