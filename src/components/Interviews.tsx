import { Calendar, Mail, MapPin, Pencil, Phone, Video } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { compareDates } from '../lib/dates';
import type { Interview, Job } from '../types';
import { FormatIcon, Tooltip } from './Common';

const SENTIMENT_ICONS: [string, string][] = [
    ['fantastic', '💯'], ['great', '🔥'], ['ok', '👍'], ['well', '👍'], ['neutral', '🤷'], ['poor', '👎'], ['terribl', '🤢'], ['bad', '🤢'],
];
const getSentimentIcon = (sentiment: string) => SENTIMENT_ICONS.find(([word]) => sentiment.toLowerCase().includes(word))?.[1] ?? '';

const isPhoneNumber = (text: string) => /^[+\d\s\-().]+$/.test(text) && text.replace(/\D/g, '').length >= 7;
const endOf = (interview: Interview) => new Date(new Date(interview.date).getTime() + (interview.duration || 30) * 60000);

function getDayClass(interview: Interview, now: Date): string {
    if (!interview.date) return '';
    const day = new Date(interview.date).toDateString();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString();
    if (day === now.toDateString()) return now <= endOf(interview) ? ' interview-today' : '';
    return day === tomorrow ? ' interview-tomorrow' : '';
}

const ConnectionDetails = ({ details }: { details: string }) => (
    <div className="connection-details">
        {details.startsWith('http') ? <a href={details} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-join"><Video /> Join Meeting</a>
            : isPhoneNumber(details) ? <a href={`tel:${details}`} className="btn btn-sm btn-join"><Phone /> Call</a>
            : <div className="location-box"><MapPin /><span>{details}</span></div>}
    </div>
);

const InterviewCard = ({ interview, job, isPast, onEdit }: { interview: Interview; job: Job; isPast: boolean; onEdit: () => void }) => {
    const now = new Date();
    const date = interview.date ? new Date(interview.date) : null;
    return (
        <div id={`interview-${interview.id}`} className={`stat-card interview-card${getDayClass(interview, now)}`}>
            <div className="interview-card-header">
                <div>
                    <div className="interview-meta">
                        <FormatIcon format={interview.format} size="1.1em" />
                        {date ? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Date TBD'}
                    </div>
                    <h3 className="interview-type">{interview.type}</h3>
                    <div className="interview-company">{job.company}</div>
                    <div className="interview-role">{job.role}</div>
                </div>
                <div className={`interview-time-container${isPast ? ' past-time' : ''}`}>
                    {date && (
                        <div className="interview-time-box">
                            <div className="time-text">{date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })}</div>
                            <div className="duration-text">{interview.duration}m</div>
                        </div>
                    )}
                </div>
            </div>

            {interview.connectionDetails && (!date || now <= endOf(interview)) && <ConnectionDetails details={interview.connectionDetails} />}

            {interview.interviewers.length > 0 && (
                <div className="interviewers-container">
                    <div className="section-title">Interviewers</div>
                    <div className="interviewers-list">
                        {interview.interviewers.map((person, i) => (
                            <div key={i} className="interviewer-item">
                                <span>{person.name}</span>
                                {person.title && <span className="text-xs-secondary">{person.title}</span>}
                                {person.linkedin && <a href={person.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${person.name} on LinkedIn`} className="link-linkedin">in</a>}
                                {person.email && <a href={`mailto:${person.email}`} aria-label={`Email ${person.name}`} className="link-email"><Mail /></a>}
                            </div>
                        ))}
                    </div>
                </div>
            )}
            {interview.notes && <div className="notes-container"><div className="section-title">Notes</div>{interview.notes}</div>}

            <div className="card-footer">
                {interview.sentiment
                    ? <Tooltip text={`This interview round went ${interview.sentiment}`}><div role="img" className="sentiment-display"><span>{getSentimentIcon(interview.sentiment)}</span></div></Tooltip>
                    : <div></div>}
                <Tooltip text="Edit interview details"><button className="btn btn-secondary btn-sm" onClick={onEdit}><Pencil /></button></Tooltip>
            </div>
        </div>
    );
};

interface InterviewsProps {
    jobs: Job[];
    onEditInterview: (jobId: string, interviewId: string) => void;
    initialCompany?: string;
    /** An interview to scroll to when the page opens. */
    highlightId?: string;
}

const isPast = (interview: Interview) => interview.date !== '' && new Date(interview.date) < new Date();

export const Interviews = ({ jobs, onEditInterview, initialCompany = '', highlightId }: InterviewsProps) => {
    const all = useMemo(() => jobs.flatMap(job => job.interviews.map(interview => ({ interview, job }))), [jobs]);
    const [company, setCompany] = useState(initialCompany);
    const [viewType, setViewType] = useState<'upcoming' | 'past'>(() =>
        (all.some(({ interview }) => interview.id === highlightId && isPast(interview)) ? 'past' : 'upcoming'));

    useEffect(() => {
        const card = highlightId && document.getElementById(`interview-${highlightId}`);
        if (!card) return;
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('highlight-pulse');
    }, [highlightId]);

    const companies = [...new Set(all.map(({ job }) => job.company))].sort();
    const shown = all
        .filter(({ job }) => !company || job.company === company)
        .sort((a, b) => compareDates(a.interview.date, b.interview.date));
    // Interviews without a date yet count as upcoming.
    const upcoming = shown.filter(({ interview }) => !isPast(interview));
    const past = shown.filter(({ interview }) => isPast(interview)).reverse();
    const list = viewType === 'upcoming' ? upcoming : past;

    return (
        <div className="interviews-view">
            <div className="action-bar">
                <h1 className="page-title">Interview Schedule</h1>
                <div className="filters">
                    <select aria-label="Company" value={company} onChange={e => setCompany(e.target.value)} className="filter-select filter-select-inline">
                        <option value="">All companies</option>
                        {companies.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button className={`btn ${viewType === 'upcoming' ? '' : 'btn-secondary'}`} aria-pressed={viewType === 'upcoming'} onClick={() => setViewType('upcoming')}>Upcoming ({upcoming.length})</button>
                    <button className={`btn ${viewType === 'past' ? '' : 'btn-secondary'}`} aria-pressed={viewType === 'past'} onClick={() => setViewType('past')}>Past ({past.length})</button>
                </div>
            </div>
            {list.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state-icon"><Calendar /></div>
                    <h3>No {viewType} interviews found</h3>
                    <p>Add interviews to your applications to track them here.</p>
                </div>
            ) : (
                <div className="interviews-grid">
                    {list.map(({ interview, job }) => (
                        <InterviewCard key={interview.id} interview={interview} job={job} isPast={viewType === 'past'} onEdit={() => onEditInterview(job.id, interview.id)} />
                    ))}
                </div>
            )}
        </div>
    );
};
