/** Changes to a user's data. Each function returns new data and leaves the original alone. */
import type { AppData, BackupData, CompaniesByCategory, Company, CompanyDraft, Job, JobDraft } from '../types';
import { DEFAULT_COMPANIES, JOB_STATUSES, NO_CATEGORY, PROGRESSIONS } from './constants';
import { MAX_COMPANIES, MAX_JOBS, validateCompany, validateJob, withUniqueIds } from './validation';

/** Every company, grouped by category: added ones, defaults, and any that only appear on an application. */
export function groupCompanies(data: AppData): CompaniesByCategory {
    const isDeleted = (category: string) => data.deletedCategories.includes(category);
    const groups: CompaniesByCategory = {};
    for (const [category, companies] of Object.entries({ ...DEFAULT_COMPANIES, ...data.customCategories })) {
        if (!isDeleted(category)) groups[category] = companies.filter(c => !data.customCompanies[c.name]);
    }

    const add = (category: string, company: Company) => { (groups[category] ??= []).push(company); };
    for (const [name, company] of Object.entries(data.customCompanies)) {
        const categories = [...new Set(company.categories.map(c => (isDeleted(c) ? NO_CATEGORY : c)))];
        for (const category of categories.length > 0 ? categories : [NO_CATEGORY]) add(category, { ...company, name, categories });
    }

    const known = new Set(Object.values(groups).flat().map(c => c.name));
    for (const job of data.jobs) {
        if (known.has(job.company)) continue;
        known.add(job.company);
        const url = job.url || `https://www.google.com/search?q=${encodeURIComponent(`${job.company} careers`)}`;
        add(NO_CATEGORY, { name: job.company, url, categories: [NO_CATEGORY], fitLevel: null });
    }
    return groups;
}

const findCompany = (data: AppData, name: string) =>
    data.customCompanies[name] ?? Object.values(groupCompanies(data)).flat().find(c => c.name === name);

/** Makes sure categories used by a saved record exist, and applies colors picked for new ones. */
function withCategories(data: AppData, categories: string[], newColors: Record<string, string> = {}): AppData {
    const missing = categories.filter(c => !data.customCategories[c] && !DEFAULT_COMPANIES[c]);
    return {
        ...data,
        customCategories: { ...data.customCategories, ...Object.fromEntries(missing.map(c => [c, []])) },
        categoryColors: { ...data.categoryColors, ...newColors },
        // Creating a category again brings it back.
        deletedCategories: data.deletedCategories.filter(c => !(c in newColors)),
    };
}

export function saveJob(data: AppData, draft: JobDraft): AppData {
    const job = validateJob(draft);
    const exists = data.jobs.some(j => j.id === job.id);
    if (!exists && data.jobs.length >= MAX_JOBS) throw new Error(`Invalid: the limit is ${MAX_JOBS} applications`);
    const jobs = exists ? data.jobs.map(j => (j.id === job.id ? job : j)) : [...data.jobs, job];
    return withCategories({ ...data, jobs }, job.categories, draft.newCategoryColors);
}

export const deleteJob = (data: AppData, id: string): AppData => ({ ...data, jobs: data.jobs.filter(j => j.id !== id) });

/** True when an edit is good news: work on the application started, or it reached a later stage. */
export function isProgress(before: Job | undefined, after: Job): boolean {
    if (!before) return false;
    const started = before.status === JOB_STATUSES.APPLIED && after.status === JOB_STATUSES.IN_PROGRESS;
    return started || PROGRESSIONS.indexOf(after.progression) > PROGRESSIONS.indexOf(before.progression);
}

export function addCompany(data: AppData, draft: CompanyDraft): AppData {
    const company = validateCompany(draft);
    if (Object.keys(data.customCompanies).length >= MAX_COMPANIES) throw new Error(`Invalid: the limit is ${MAX_COMPANIES} companies`);
    const customCompanies = { ...data.customCompanies, [company.name]: company };
    return withCategories({ ...data, customCompanies }, company.categories, draft.newCategoryColors);
}

/** Edits a company. Renaming it also updates its applications. */
export function updateCompany(data: AppData, name: string, updates: Partial<CompanyDraft>): AppData {
    const current = findCompany(data, name);
    if (!current) return data;
    const company = validateCompany({ ...current, ...updates, name: updates.name || name, url: updates.url || current.url });
    const { [name]: _previous, ...others } = data.customCompanies;
    return withCategories({
        ...data,
        customCompanies: { ...others, [company.name]: company },
        jobs: company.name === name ? data.jobs : data.jobs.map(j => (j.company === name ? { ...j, company: company.name } : j)),
        blockedCompanies: data.blockedCompanies.map(c => (c === name ? company.name : c)),
    }, company.categories, updates.newCategoryColors);
}

export const hideCompanies = (data: AppData, names: string[]): AppData =>
    ({ ...data, blockedCompanies: [...new Set([...data.blockedCompanies, ...names])] });

export const unhideCompany = (data: AppData, name: string): AppData =>
    ({ ...data, blockedCompanies: data.blockedCompanies.filter(c => c !== name) });

export const addCategory = (data: AppData, name: string, color: string): AppData => withCategories(data, [name], { [name]: color });

export const setCategoryColor = (data: AppData, name: string, color: string): AppData =>
    ({ ...data, categoryColors: { ...data.categoryColors, [name]: color } });

const mapCompanies = (companies: AppData['customCompanies'], change: (company: Company) => Company) =>
    Object.fromEntries(Object.entries(companies).map(([name, company]) => [name, change(company)]));

/** Companies left without a category move to "None". */
export function deleteCategory(data: AppData, category: string): AppData {
    const { [category]: _removed, ...customCategories } = data.customCategories;
    const members = Object.fromEntries((groupCompanies(data)[category] ?? []).map(c => [c.name, c]));
    return {
        ...data,
        customCategories,
        deletedCategories: [...new Set([...data.deletedCategories, category])],
        customCompanies: mapCompanies({ ...members, ...data.customCompanies }, company => {
            if (!company.categories.includes(category)) return company;
            const categories = company.categories.filter(c => c !== category);
            return { ...company, categories: categories.length > 0 ? categories : [NO_CATEGORY] };
        }),
    };
}

/** Companies and applications refer to categories by name, so they are updated too. */
export function renameCategory(data: AppData, oldName: string, newName: string): AppData {
    const withNewName = <T extends { categories: string[] }>(item: T): T => (item.categories.includes(oldName)
        ? { ...item, categories: [...new Set(item.categories.map(c => (c === oldName ? newName : c)))] }
        : item);
    const members = (groupCompanies(data)[oldName] ?? []).map(withNewName);
    const { [oldName]: _companies, ...customCategories } = data.customCategories;
    const { [oldName]: color, ...categoryColors } = data.categoryColors;
    return {
        ...data,
        jobs: data.jobs.map(withNewName),
        customCompanies: mapCompanies(data.customCompanies, withNewName),
        customCategories: { ...customCategories, [newName]: members.filter(c => !data.customCompanies[c.name]) },
        categoryColors: color ? { ...categoryColors, [newName]: color } : categoryColors,
        deletedCategories: data.deletedCategories.filter(c => c !== newName),
    };
}

const jobKey = (job: Job) => `${job.company}-${job.role}-${job.dateApplied}`.toLowerCase();

/** Adds a backup's contents to the existing data, skipping applications that are already there. */
export function mergeBackup(data: AppData, backup: Partial<BackupData>): { data: AppData; added: number; skipped: number } {
    const existing = new Set(data.jobs.map(jobKey));
    const imported = backup.jobs ?? [];
    const newJobs = imported.filter(job => !existing.has(jobKey(job)));
    if (data.jobs.length + newJobs.length > MAX_JOBS) throw new Error(`Invalid: this would exceed ${MAX_JOBS} applications`);
    return {
        added: newJobs.length,
        skipped: imported.length - newJobs.length,
        data: {
            ...data,
            jobs: [...data.jobs, ...withUniqueIds(newJobs, data.jobs)],
            customCompanies: { ...data.customCompanies, ...backup.customCompanies },
            customCategories: { ...data.customCategories, ...backup.customCategories },
            categoryColors: { ...data.categoryColors, ...backup.categoryColors },
            blockedCompanies: [...new Set([...data.blockedCompanies, ...(backup.blockedCompanies ?? [])])],
            deletedCategories: [...new Set([...data.deletedCategories, ...(backup.deletedCategories ?? [])])],
        },
    };
}

/** Swaps in a backup's contents. Anything the backup doesn't mention is kept. */
export const replaceWithBackup = (data: AppData, backup: Partial<BackupData>): AppData =>
    ({ ...data, ...backup, jobs: withUniqueIds(backup.jobs ?? []) });
