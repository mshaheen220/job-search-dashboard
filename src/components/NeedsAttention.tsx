import { useState } from 'react';
import type { ReactNode } from 'react';
import { useIsPhone } from '../hooks/useMediaQuery';
import { getInterviewsToReview, getNextStage, getQuietJobs, withCallback, withClosed, withStatus } from '../lib/attention';
import { CLOSE_REASONS, INTERVIEW_SENTIMENTS, JOB_STATUSES } from '../lib/constants';
import { addDays, todayString } from '../lib/dates';
import { getSentimentIcon } from '../lib/labels';
import type { Job } from '../types';
import { StatusBadge } from './Common';

const SHOWN_AT_FIRST = 5;
const SHOWN_ON_PHONE = 3;

interface NeedsAttentionProps {
    jobs: Job[];
    onView: (job: Job) => void;
    /** Saves a change made with one tap. The message describes it. */
    onChange: (job: Job, message: string) => void;
}

const Item = ({ job, detail, onView, children }: { job: Job; detail: string; onView: (job: Job) => void; children: ReactNode }) => (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-0 border-t border-solid border-(--border-secondary) py-4 first:border-t-0 first:pt-0 last:pb-0">
        <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => onView(job)} className="btn-link text-left font-semibold">{job.company}: {job.role}</button>
                <StatusBadge status={job.status} />
            </div>
            <div className="mt-1 text-sm text-(--text-secondary)">{detail}</div>
        </div>
        <div className="flex flex-wrap gap-2">{children}</div>
    </li>
);

const Action = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
    <button onClick={onClick} className="cursor-pointer rounded-lg border border-solid border-(--border-primary) bg-(--bg-tertiary) px-3 py-2 text-sm font-semibold text-(--text-primary) hover:border-(--accent-primary)">{children}</button>
);

const dayCount = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

export const NeedsAttention = ({ jobs, onView, onChange }: NeedsAttentionProps) => {
    const [showAll, setShowAll] = useState(false);
    const shownAtFirst = useIsPhone() ? SHOWN_ON_PHONE : SHOWN_AT_FIRST;

    const close = (job: Job, closeReason: string) =>
        onChange(withClosed(job, closeReason), `${job.company} closed as ${closeReason}`);

    const reviews = getInterviewsToReview(jobs).map(({ job, interview }) => (
        <Item key={`interview-${interview.id}`} job={job} onView={onView}
            detail={`${interview.type} on ${new Date(interview.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}. How did it go?`}>
            {Object.values(INTERVIEW_SENTIMENTS).map(sentiment => (
                <Action key={sentiment} onClick={() => onChange(
                    { ...job, interviews: job.interviews.map(i => (i.id === interview.id ? { ...i, sentiment } : i)) },
                    `${job.company} interview marked ${sentiment}`,
                )}><span aria-hidden="true">{getSentimentIcon(sentiment)}</span> {sentiment}</Action>
            ))}
        </Item>
    ));

    const quiet = getQuietJobs(jobs).map(({ job, days, isReminder }) => {
        const snooze = <Action onClick={() => onChange({ ...job, nextFollowUp: addDays(todayString(), 7) }, `${job.company} snoozed for a week`)}>Snooze a week</Action>;
        if (job.status === JOB_STATUSES.SAVED) {
            return (
                <Item key={job.id} job={job} onView={onView} detail={`${isReminder ? 'Your reminder is due. ' : ''}Saved ${dayCount(days)} ago. Still interested?`}>
                    <Action onClick={() => onChange(withStatus(job, JOB_STATUSES.APPLIED), `${job.company} marked as applied`)}>I applied</Action>
                    <Action onClick={() => close(job, CLOSE_REASONS.NOT_PURSUED)}>Not interested</Action>
                    {snooze}
                </Item>
            );
        }
        const nextStage = getNextStage(job);
        return (
            <Item key={job.id} job={job} onView={onView} detail={isReminder ? `Your reminder is due. Last activity ${dayCount(days)} ago.` : `Nothing new for ${dayCount(days)}.`}>
                {job.status === JOB_STATUSES.APPLIED
                    ? <Action onClick={() => onChange(withCallback(job), `${job.company} moved to ${JOB_STATUSES.IN_PROGRESS}`)}>Got a callback</Action>
                    : nextStage && <Action onClick={() => onChange({ ...job, progression: nextStage }, `${job.company} moved to ${nextStage}`)}>Moved to {nextStage}</Action>}
                <Action onClick={() => close(job, CLOSE_REASONS.REJECTED)}>{CLOSE_REASONS.REJECTED}</Action>
                <Action onClick={() => close(job, CLOSE_REASONS.GHOSTED)}>{CLOSE_REASONS.GHOSTED}</Action>
                {snooze}
            </Item>
        );
    });

    const items = [...reviews, ...quiet];
    if (items.length === 0) return null;
    return (
        <section className="insights-panel mt-0! mb-8" aria-label="Needs attention">
            <h3>Needs attention ({items.length})</h3>
            <ul className="list-none">{showAll ? items : items.slice(0, shownAtFirst)}</ul>
            {items.length > shownAtFirst && <button onClick={() => setShowAll(!showAll)} className="show-more-btn-lg mt-4!">{showAll ? 'Show less' : `Show all ${items.length}`}</button>}
        </section>
    );
};
