import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDailyActivity, getMonthlyActivity, getOverview } from '../../src/lib/analytics';
import { compareDates, parseDate, todayString } from '../../src/lib/dates';
import { job } from './helpers';

// These run in New York time (see the test script), where reading dates as UTC shifts them by a day.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const setNow = (time: string) => vi.setSystemTime(new Date(time));

describe('dates', () => {
    it('reads a date as that day in the local time zone', () => {
        expect(parseDate('2027-01-01')?.getDate()).toBe(1);
        expect(parseDate('not a date')).toBeNull();
        expect(parseDate('')).toBeNull();
    });

    it('still means today late in the evening', () => {
        setNow('2026-12-31T20:30:00-05:00');
        expect(todayString()).toBe('2026-12-31');
    });

    it('sorts undated items last', () => {
        expect(['', '2027-02-01T10:00', '2027-01-01T10:00'].sort(compareDates)).toEqual(['2027-01-01T10:00', '2027-02-01T10:00', '']);
    });
});

describe('activity over time', () => {
    it('counts this week from Sunday and this month from the 1st', () => {
        setNow('2027-02-03T12:00:00-05:00');
        const overview = getOverview(['2027-02-01', '2027-01-31', '2027-01-30'].map(dateApplied => job({ dateApplied })));
        expect(overview).toMatchObject({ thisMonth: 1, thisWeek: 2 });
    });

    it('puts each event on the right day of the past 30', () => {
        setNow('2027-01-01T21:00:00-05:00');
        const days = getDailyActivity([
            job({ dateApplied: '2027-01-01' }),
            job({ dateApplied: '2026-12-31', followUp: '2027-01-01', progression: 'Recruiter Screen' }),
            job({ dateApplied: '2026-12-03' }),
            job({ dateApplied: '2026-12-02', followUp: '2026-12-20' }),
            job({ dateApplied: '2027-01-02' }),
        ], 30);
        const active = days.filter(d => d.applications || d.followUps);
        expect([days.length, days[0].label, days[29].label]).toEqual([30, 'Dec 3', 'Jan 1']);
        expect(active).toEqual([
            { label: 'Dec 3', applications: 1, followUps: 0, responded: 0 },
            { label: 'Dec 20', applications: 0, followUps: 1, responded: 0 },
            { label: 'Dec 31', applications: 1, followUps: 0, responded: 0 },
            { label: 'Jan 1', applications: 1, followUps: 1, responded: 1 },
        ]);
    });

    it.each([['2027-03-20T12:00:00-04:00', '2027-03-01', 'Mar 1'], ['2027-11-20T12:00:00-05:00', '2027-11-01', 'Nov 1']])(
        'is not thrown off by a clock change (%s)', (now, dateApplied, label) => {
            setNow(now);
            expect(getDailyActivity([job({ dateApplied })], 30).find(d => d.applications)?.label).toBe(label);
        });

    it('groups by month within limits', () => {
        const jobs = [job({ dateApplied: '2026-11-30' }), job({ dateApplied: '2026-12-01' }), job({ dateApplied: '2027-01-31' })];
        expect(getMonthlyActivity(jobs).map(m => m.label)).toEqual(['Nov 2026', 'Dec 2026', 'Jan 2027']);
        expect(getMonthlyActivity(jobs, new Date(2026, 11, 1), new Date(2026, 11, 31)).map(m => m.label)).toEqual(['Dec 2026']);
    });
});
