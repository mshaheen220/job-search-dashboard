import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreJob, saveJob } from '../../src/lib/appData';
import { getInterviewsToReview, getQuietJobs, withCallback } from '../../src/lib/attention';
import { formatSalary, parseSalary, salaryAmount } from '../../src/lib/salary';
import { getSuggestions } from '../../src/lib/suggestions';
import type { Interview } from '../../src/types';
import { appData, job } from './helpers';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2027-02-15T21:00:00-05:00')); });
afterEach(() => { vi.useRealTimers(); });
const interview = (fields: Partial<Interview>) => ({ id: 'i', type: 'Hiring Manager', format: 'Phone', ...fields }) as Interview;
const quietIds = (...jobs: Parameters<typeof getQuietJobs>[0]) => getQuietJobs(jobs).map(q => q.job.id);

describe('applications needing attention', () => {
    it('lists open ones after 14 quiet days, longest first', () => {
        expect(quietIds(
            job({ id: 'day 13', dateApplied: '2027-02-02' }),
            job({ id: 'day 14', dateApplied: '2027-02-01' }),
            job({ id: 'older', dateApplied: '2027-01-01' }),
            job({ id: 'closed', dateApplied: '2027-01-01', status: 'Closed' }),
        )).toEqual(['older', 'day 14']);
    });

    it('counts from the latest status change or interview', () => {
        const old = { dateApplied: '2026-12-01' };
        expect(quietIds(
            job({ ...old, id: 'changed', statusHistory: [{ date: '2027-02-10', status: 'In Progress', progression: 'Full Loop' }] }),
            job({ ...old, id: 'interviewed', interviews: [interview({ date: '2027-02-10T10:00' })] }),
            job({ ...old, id: 'coming up', interviews: [interview({ date: '2027-02-20T10:00' })] }),
        )).toEqual([]);
    });

    it('lets a follow-up date decide instead when there is one', () => {
        expect(quietIds(
            job({ id: 'snoozed', dateApplied: '2026-12-01', nextFollowUp: '2027-02-16' }),
            job({ id: 'due', dateApplied: '2027-02-14', nextFollowUp: '2027-02-15' }),
        )).toEqual(['due']);
    });

    it('asks about recent interviews with no answer yet', () => {
        const interviews = [
            interview({ id: 'recent', date: '2027-02-15T10:00' }), interview({ id: 'answered', date: '2027-02-14T10:00', sentiment: 'Great' }),
            interview({ id: 'future', date: '2027-02-16T10:00' }), interview({ id: 'long ago', date: '2027-01-01T10:00' }), interview({ id: 'undated', date: '' }),
        ];
        expect(getInterviewsToReview([job({ interviews })]).map(r => r.interview.id)).toEqual(['recent']);
    });
});

describe('status history', () => {
    it('records changes, and clears a reminder once dealt with', () => {
        const before = job({ id: '1', nextFollowUp: '2027-02-15' });
        const after = saveJob(appData({ jobs: [before] }), withCallback(before)).jobs[0];
        expect(after).toMatchObject({ status: 'In Progress', progression: 'Recruiter Screen', nextFollowUp: '' });
        expect(after.statusHistory).toEqual([{ date: '2027-02-15', status: 'In Progress', progression: 'Recruiter Screen' }]);
    });

    it('ignores other edits and keeps future reminders', () => {
        const before = job({ id: '1', nextFollowUp: '2027-03-01' });
        const data = appData({ jobs: [before] });
        expect(saveJob(data, { ...before, notes: 'x' }).jobs[0]).toMatchObject({ statusHistory: [], nextFollowUp: '2027-03-01' });
        expect(saveJob(data, withCallback(before)).jobs[0].nextFollowUp).toBe('2027-03-01');
    });

    it('uses the close date, and can be undone', () => {
        const before = job({ id: '1' });
        const closed = saveJob(appData({ jobs: [before] }), { ...before, status: 'Closed', closeReason: 'Rejected', followUp: '2027-02-10' });
        expect(closed.jobs[0].statusHistory[0].date).toBe('2027-02-10');
        expect(restoreJob(closed, before).jobs).toEqual([before]);
    });
});

describe('salary ranges', () => {
    it.each([['$150k-$180k', 150, 180], ['$150k+', 150, null], ['Up to $180k', null, 180], ['$150k', 150, 150], ['', null, null]])('reads and writes %s', (text, min, max) => {
        expect(parseSalary(text)).toEqual({ min, max });
        expect(formatSalary({ min, max })).toBe(text);
    });

    it.each(['$152k', '$75/hr', '150000', '$180k-$150k', 'competitive'])('leaves %s as text', text => {
        expect(parseSalary(text)).toBeNull();
    });

    it('sorts by amount', () => {
        expect(['$150k-$180k', '$90k', '$152,500', 'competitive'].map(salaryAmount)).toEqual([150000, 90000, 152500, 0]);
    });
});

it('suggests the most used values first', () => {
    expect(getSuggestions([job({ location: 'B' }), job({ location: 'A' }), job({ location: 'A' }), job()], 'location')).toEqual(['A', 'B']);
});
