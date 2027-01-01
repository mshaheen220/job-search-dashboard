import { describe, expect, it } from 'vitest';
import {
    addCompany, deleteCategory, groupCompanies, hideCompanies, isProgress, mergeBackup, renameCategory, replaceWithBackup, saveJob, updateCompany,
} from '../../src/lib/appData';
import { appData, job } from './helpers';

const acme = { name: 'Acme', url: 'https://a.com', categories: ['AI', 'Big'], fitLevel: 3 };
const withAcme = () => appData({
    jobs: [job({ id: '1', categories: ['AI'] }), job({ id: '2', company: 'Other' })],
    customCompanies: { Acme: acme },
    customCategories: { AI: [], Big: [] },
    categoryColors: { AI: '#ff0000' },
});

describe('companies', () => {
    it('lists companies that only appear on an application under "None"', () => {
        const groups = groupCompanies(withAcme());
        expect(groups.AI.map(c => c.name)).toEqual(['Acme']);
        expect(groups.None.map(c => c.name)).toEqual(['Other']);
    });

    it('renames a company on its applications and keeps it hidden', () => {
        const data = updateCompany(hideCompanies(withAcme(), ['Acme']), 'Acme', { name: 'Acme 2' });
        expect(Object.keys(data.customCompanies)).toEqual(['Acme 2']);
        expect(data.jobs.map(j => j.company)).toEqual(['Acme 2', 'Other']);
        expect(data.blockedCompanies).toEqual(['Acme 2']);
    });

    it('gives a company that was only on an application its own record when edited', () => {
        expect(updateCompany(withAcme(), 'Other', { categories: ['AI'] }).customCompanies.Other).toMatchObject({ name: 'Other', categories: ['AI'] });
    });
});

describe('categories', () => {
    it('renames one everywhere, along with its color', () => {
        const data = renameCategory({ ...withAcme(), deletedCategories: ['ML'] }, 'AI', 'ML');
        expect(data.customCompanies.Acme.categories).toEqual(['ML', 'Big']);
        expect(data.jobs[0].categories).toEqual(['ML']);
        expect(data.categoryColors).toEqual({ ML: '#ff0000' });
        expect(data.deletedCategories).toEqual([]);
        expect(Object.keys(groupCompanies(data)).sort()).toEqual(['Big', 'ML', 'None']);
    });

    it('moves companies to "None" only when a deleted category was their last', () => {
        const once = deleteCategory(withAcme(), 'AI');
        expect(once.customCompanies.Acme.categories).toEqual(['Big']);
        expect(deleteCategory(once, 'Big').customCompanies.Acme.categories).toEqual(['None']);
    });

    it('creates new ones, with their color, when a record using them is saved', () => {
        const draft = { ...job({ categories: ['New'] }), newCategoryColors: { New: '#00ff00' } };
        const data = saveJob({ ...appData(), deletedCategories: ['New'] }, draft);
        expect(groupCompanies(data)).toHaveProperty('New');
        expect(data.categoryColors.New).toBe('#00ff00');
        expect(addCompany(appData(), { ...acme, newCategoryColors: {} }).customCategories).toEqual({ AI: [], Big: [] });
    });
});

describe('jobs', () => {
    it('adds and updates without touching the original data', () => {
        const before = withAcme();
        const data = saveJob(before, { ...before.jobs[0], notes: 'hello' });
        expect([data.jobs.length, data.jobs[0].notes, before.jobs[0].notes]).toEqual([2, 'hello', '']);
        expect(saveJob(data, { ...job(), id: undefined }).jobs).toHaveLength(3);
    });

    it('rejects one without a company', () => {
        expect(() => saveJob(appData(), { ...job(), company: ' ' })).toThrow('company is required');
    });

    it('recognizes good news', () => {
        const applied = job();
        expect(isProgress(applied, { ...applied, status: 'In Progress' })).toBe(true);
        expect(isProgress(applied, { ...applied, progression: 'Offer' })).toBe(true);
        expect(isProgress(applied, { ...applied, status: 'Closed' })).toBe(false);
        expect(isProgress(undefined, applied)).toBe(false);
    });
});

describe('importing a backup', () => {
    it('merges, skipping applications that are already there and replacing clashing ids', () => {
        const existing = job({ id: '1', dateApplied: '2027-01-01' });
        const imported = [{ ...existing, id: '9', company: 'ACME' }, job({ id: '1', role: 'Designer' })];
        const { data, added, skipped } = mergeBackup(appData({ jobs: [existing] }), { jobs: imported });
        expect([added, skipped]).toEqual([1, 1]);
        expect(new Set(data.jobs.map(j => j.id)).size).toBe(2);
    });

    it('replaces only what the backup contains', () => {
        const data = replaceWithBackup(withAcme(), { jobs: [job({ id: '5' })] });
        expect(data.jobs.map(j => j.id)).toEqual(['5']);
        expect(data.customCompanies).toHaveProperty('Acme');
    });
});
