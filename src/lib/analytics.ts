import type { Job } from '../types';
import { APP_CONFIG, CLOSE_REASONS, JOB_STATUSES, PROGRESSION_STAGES } from './constants';
import { daysBetween, monthKey, parseDate, todayString } from './dates';

export interface ActivityPoint {
    label: string;
    applications: number;
    /** Applications closed in the period. */
    followUps: number;
    /** The ones that got past the application stage first. */
    responded: number;
}

export interface ChartSlice {
    label: string;
    value: number;
}

const rate = (count: number, total: number) => ({ count, percentage: total > 0 ? Math.round((count / total) * 100) : 0 });
const gotPastApplication = (job: Job) => job.progression !== PROGRESSION_STAGES.APPLICATION;

export function getOverview(jobs: Job[]) {
    const now = new Date();
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const appliedSince = (start: Date) => jobs.filter(job => {
        const date = parseDate(job.dateApplied);
        return date !== null && date >= start;
    }).length;

    const dated = jobs.filter(job => job.dateApplied);
    const idle = jobs.filter(job => job.status === JOB_STATUSES.APPLIED);
    const inProgress = jobs.filter(job => job.status === JOB_STATUSES.IN_PROGRESS);
    const responded = dated.filter(job => job.status === JOB_STATUSES.IN_PROGRESS || gotPastApplication(job)
        || (job.status === JOB_STATUSES.CLOSED && job.closeReason === CLOSE_REASONS.WITHDREW));
    const today = parseDate(todayString())!;
    const waitingOver60Days = idle.filter(job => {
        const date = parseDate(job.dateApplied);
        return !gotPastApplication(job) && date !== null && daysBetween(date, today) > 60;
    });

    return {
        totalApplications: dated.length,
        thisWeek: appliedSince(startOfWeek),
        thisMonth: appliedSince(startOfMonth),
        responseRate: rate(responded.length, dated.length),
        interviewRate: rate(dated.filter(gotPastApplication).length, dated.length),
        offerRate: rate(dated.filter(job => job.progression === PROGRESSION_STAGES.OFFER).length, dated.length),
        idle: idle.length,
        inProgress: inProgress.length,
        waitingOver60Days: waitingOver60Days.length,
    };
}

const countBy = (jobs: Job[], labels: string[], getLabel: (job: Job) => string): ChartSlice[] =>
    labels.map(label => ({ label, value: jobs.filter(job => getLabel(job) === label).length }));

export const getPipeline = (jobs: Job[]) =>
    countBy(jobs.filter(job => job.status !== JOB_STATUSES.CLOSED && job.status !== JOB_STATUSES.SAVED), Object.values(PROGRESSION_STAGES), job => job.progression);

export const getProgressionOfResponded = (jobs: Job[]) =>
    countBy(jobs.filter(gotPastApplication), Object.values(PROGRESSION_STAGES), job => job.progression).filter(slice => slice.value > 0);

export function getClosureReasons(jobs: Job[]): ChartSlice[] {
    const closed = jobs.filter(job => job.status === JOB_STATUSES.CLOSED && job.closeReason !== CLOSE_REASONS.NOT_PURSUED);
    return countBy(closed, [...Object.values(CLOSE_REASONS), 'Unknown'], job => job.closeReason || 'Unknown').filter(slice => slice.value > 0);
}

function addToPoints(jobs: Job[], getPoint: (date: Date) => ActivityPoint | undefined) {
    for (const job of jobs) {
        const applied = parseDate(job.dateApplied);
        const appliedPoint = applied && getPoint(applied);
        if (appliedPoint) appliedPoint.applications++;

        if (job.closeReason === CLOSE_REASONS.NOT_PURSUED) continue;
        const closed = parseDate(job.followUp);
        const closedPoint = closed && getPoint(closed);
        if (!closedPoint) continue;
        closedPoint.followUps++;
        if (gotPastApplication(job)) closedPoint.responded++;
    }
}

const emptyPoint = (label: string): ActivityPoint => ({ label, applications: 0, followUps: 0, responded: 0 });

/** One entry per day for the last `days` days, ending today. */
export function getDailyActivity(jobs: Job[], days: number): ActivityPoint[] {
    const today = parseDate(todayString())!;
    const points = Array.from({ length: days }, (_, i) => {
        const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - i));
        return emptyPoint(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    });
    addToPoints(jobs, date => points[days - 1 - daysBetween(date, today)]);
    return points;
}

/** One entry per month that has any activity, within the optional limits. */
export function getMonthlyActivity(jobs: Job[], from?: Date, to?: Date): ActivityPoint[] {
    const points = new Map<string, ActivityPoint>();
    addToPoints(jobs, date => {
        const month = new Date(date.getFullYear(), date.getMonth(), 1);
        if ((from && month < from) || (to && month > to)) return undefined;
        const key = monthKey(date);
        if (!points.has(key)) points.set(key, emptyPoint(month.toLocaleDateString('en-US', { year: 'numeric', month: 'short' })));
        return points.get(key);
    });
    return [...points].sort(([a], [b]) => a.localeCompare(b)).map(([, point]) => point);
}

/** The company most likely to respond, among those applied to more than once. */
export function getMostResponsiveCompany(jobs: Job[]) {
    const byCompany = new Map<string, Job[]>();
    for (const job of jobs.filter(j => j.dateApplied)) byCompany.set(job.company, [...(byCompany.get(job.company) ?? []), job]);
    return [...byCompany]
        .map(([name, applications]) => ({
            name,
            total: applications.length,
            responseRate: rate(applications.filter(job => job.status === JOB_STATUSES.IN_PROGRESS || gotPastApplication(job)).length, applications.length).percentage,
        }))
        .filter(company => company.total >= APP_CONFIG.MIN_APPLICATIONS_FOR_COMPANY_STATS)
        .sort((a, b) => b.responseRate - a.responseRate || b.total - a.total)[0];
}
