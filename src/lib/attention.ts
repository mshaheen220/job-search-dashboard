/** Works out what the user should act on next. */
import type { Interview, Job, JobDraft, StatusChange } from '../types';
import { APP_CONFIG, CLOSE_REASONS, JOB_STATUSES, PROGRESSION_STAGES, PROGRESSIONS } from './constants';
import { addDays, compareDates, daysBetween, parseDate, todayString, toDateString } from './dates';

/** Interviews stop asking how they went after this long. */
const INTERVIEW_REVIEW_DAYS = 30;

export interface QuietJob {
    job: Job;
    /** Days since anything happened. */
    days: number;
    /** The user asked to be reminded, rather than the job having gone quiet on its own. */
    isReminder: boolean;
}

const isUpcoming = (interview: Interview) => interview.date !== '' && new Date(interview.date) >= new Date();

/** The last day something happened: applying, a change of status, or an interview. */
export function getLastActivity(job: Job): string {
    const interviews = job.interviews.filter(i => i.date && !isUpcoming(i)).map(i => toDateString(new Date(i.date)));
    return [job.dateApplied, ...job.statusHistory.map(h => h.date), ...interviews].sort().at(-1) ?? '';
}

/** Open applications that are due for a follow-up, longest wait first. */
export function getQuietJobs(jobs: Job[]): QuietJob[] {
    const today = todayString();
    return jobs.flatMap(job => {
        if (job.status === JOB_STATUSES.CLOSED || job.interviews.some(isUpcoming)) return [];
        const last = parseDate(getLastActivity(job));
        const days = last ? daysBetween(last, parseDate(today)!) : 0;
        const isReminder = job.nextFollowUp !== '';
        const limit = job.status === JOB_STATUSES.SAVED ? APP_CONFIG.SAVED_QUIET_AFTER_DAYS : APP_CONFIG.QUIET_AFTER_DAYS;
        const isDue = isReminder ? job.nextFollowUp <= today : days >= limit;
        return isDue ? [{ job, days, isReminder }] : [];
    }).sort((a, b) => b.days - a.days);
}

/** Recent interviews with no record of how they went, latest first. */
export function getInterviewsToReview(jobs: Job[]): { job: Job; interview: Interview }[] {
    const earliest = addDays(todayString(), -INTERVIEW_REVIEW_DAYS);
    return jobs
        .filter(job => job.status !== JOB_STATUSES.CLOSED)
        .flatMap(job => job.interviews.map(interview => ({ job, interview })))
        .filter(({ interview }) => interview.date >= earliest && !isUpcoming(interview) && !interview.sentiment)
        .sort((a, b) => compareDates(b.interview.date, a.interview.date));
}

/** The stage after the current one, or undefined at the last. */
export const getNextStage = (job: Job): string | undefined => PROGRESSIONS[PROGRESSIONS.indexOf(job.progression) + 1];

/** What changes when an application gets a response. */
export const withCallback = (job: Job): Job => ({
    ...withStatus(job, JOB_STATUSES.IN_PROGRESS),
    progression: job.progression === PROGRESSION_STAGES.APPLICATION ? PROGRESSION_STAGES.RECRUITER_SCREEN : job.progression,
});

/** Changes the status along with what depends on it: a saved job has no application date, and the others usually do. */
export function withStatus<T extends JobDraft>(job: T, status: string): T {
    if (status === job.status) return job;
    if (status === JOB_STATUSES.SAVED) return { ...job, status, dateApplied: '', progression: PROGRESSION_STAGES.APPLICATION };
    const appliesNow = job.status === JOB_STATUSES.SAVED && status !== JOB_STATUSES.CLOSED;
    return {
        ...job,
        status,
        ...(appliesNow && { dateApplied: job.dateApplied || todayString(), nextFollowUp: '' }),
        ...(job.status === JOB_STATUSES.SAVED && status === JOB_STATUSES.CLOSED && { closeReason: CLOSE_REASONS.NOT_PURSUED }),
    };
}

export const withClosed = (job: Job, closeReason: string): Job => ({ ...job, status: JOB_STATUSES.CLOSED, closeReason, followUp: todayString() });

/** What happened to an application, oldest first. */
export function getHistory(job: Job): StatusChange[] {
    const hasApplied = job.statusHistory.some(change => change.status === JOB_STATUSES.APPLIED);
    const applied = { date: job.dateApplied, status: JOB_STATUSES.APPLIED, progression: '' };
    // The stage says nothing until the application has moved past the first one.
    const changes = job.statusHistory.map(change => (change.progression === PROGRESSION_STAGES.APPLICATION ? { ...change, progression: '' } : change));
    return job.dateApplied && !hasApplied ? changes.toSpliced(changes.findLastIndex(change => change.status === JOB_STATUSES.SAVED) + 1, 0, applied) : changes;
}
