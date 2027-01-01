import { validateJob } from '../../src/lib/validation';
import type { AppData, Job } from '../../src/types';

let nextId = 1;
export const job = (fields: Partial<Job> = {}): Job => validateJob({ id: String(nextId++), company: 'Acme', role: 'Engineer', ...fields });

export const appData = (fields: Partial<AppData> = {}): AppData => ({
    jobs: [], customCompanies: {}, customCategories: {}, deletedCategories: [], categoryColors: {}, blockedCompanies: [], lastBackupTime: null, ...fields,
});
