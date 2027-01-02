import { Pencil } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { CLOSE_REASONS, JOB_STATUSES, PRIORITIES, PROGRESSIONS, STATUSES } from '../lib/constants';
import { getHistory, withStatus } from '../lib/attention';
import { formatDate } from '../lib/dates';
import { getSuggestions } from '../lib/suggestions';
import type { Job } from '../types';
import { ExternalLink, Field, Input, Linkify, Options, Select, Tooltip } from './Common';
import { FollowUpField, SalaryField, SuggestInput } from './Fields';
import { Modal } from './Modal';

interface JobDetailsProps {
    job: Job;
    /** Used to suggest values. */
    jobs: Job[];
    /** Shown at the top. */
    notice?: string;
    onClose: () => void;
    /** Returns false if the job couldn't be saved. */
    onSave: (job: Job) => boolean;
    onViewInterviews: (company: string) => void;
}

type TextField = { [K in keyof Job]: Job[K] extends string ? K : never }[keyof Job];

export const JobDetails = ({ job, jobs, notice, onClose, onSave, onViewInterviews }: JobDetailsProps) => {
    /** The unsaved copy while editing. Without it, empty fields are left out. */
    const [draft, setDraft] = useState<Job | null>(null);
    const current = draft ?? job;
    const notesRef = useRef<HTMLTextAreaElement>(null);

    useLayoutEffect(() => {
        const notes = notesRef.current;
        if (!notes) return;
        notes.style.height = 'auto';
        notes.style.height = `${Math.max(notes.scrollHeight, 120)}px`;
    }, [draft]);

    const save = () => { if (draft && onSave(draft)) setDraft(null); };
    const bind = (name: TextField) => ({
        value: current[name],
        onChange: (e: { target: { value: string } }) => setDraft(prev => prev && { ...prev, [name]: e.target.value }),
    });

    const text = (name: TextField, label: string, type = 'text') => (draft || job[name]) && <Input label={label} type={type} readOnly={!draft} className={draft ? '' : 'view-field'} {...bind(name)} />;
    const choice = (name: TextField, label: string, values: string[], emptyLabel?: string) => (draft
        ? <Select label={label} {...bind(name)}>{emptyLabel && <option value="">{emptyLabel}</option>}<Options values={values} /></Select>
        : text(name, label));
    const suggest = (name: 'location' | 'contact', label: string) => (draft
        ? <SuggestInput label={label} suggestions={getSuggestions(jobs, name)} {...bind(name)} />
        : text(name, label));
    const set = (name: TextField) => (value: string) => setDraft(prev => prev && { ...prev, [name]: value });
    const history = getHistory(job);
    const isClosed = current.status === JOB_STATUSES.CLOSED;
    const link = (name: TextField, label: string) => (draft
        ? <Input label={label} type="url" {...bind(name)} />
        : job[name] && <div className="form-group"><label>{label}</label><div className="view-field job-url-display"><ExternalLink href={job[name]}>{job[name]}</ExternalLink></div></div>);

    return (
        <Modal title="Application details" onClose={onClose} maxWidth="700px" hasChanges={draft !== null && JSON.stringify(draft) !== JSON.stringify(job)}>
            <div className="modal-body">
                {notice && <p role="status" className="mb-6 rounded-lg bg-(--bg-tertiary) px-4 py-3 text-sm">{notice}</p>}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
                    {draft ? <button className="btn btn-sm" onClick={save}>Save</button> : <Tooltip text="Edit"><button className="icon-btn" onClick={() => setDraft(job)}><Pencil /></button></Tooltip>}
                </div>
                <div className="job-details-header">
                    <h3 className="job-details-title">{current.role} @ {current.company}</h3>
                    <div className="form-row">{text('company', 'Company')}{text('role', 'Role')}</div>
                    {link('url', 'Job URL')}
                    <div className="form-row">{link('resumeUrl', 'Resume URL')}{link('coverLetterUrl', 'Cover letter URL')}</div>
                    <div className="form-row">{draft
                        ? <Select label="Status" value={draft.status} onChange={e => setDraft(withStatus(draft, e.target.value))}><Options values={STATUSES} /></Select>
                        : text('status', 'Status')}{current.status !== JOB_STATUSES.SAVED && text('dateApplied', 'Date applied', 'date')}</div>
                    <div className="form-row">{choice('progression', 'Progression', PROGRESSIONS)}{choice('priority', 'Priority', PRIORITIES)}</div>
                    {job.interviews.length > 0 && (
                        <div className="form-group"><label>Interviews</label><div className="modal-interviews-summary"><span className="text-primary">{job.interviews.length} round{job.interviews.length !== 1 ? 's' : ''}</span><button onClick={() => onViewInterviews(job.company)} className="btn-link">View details →</button></div></div>
                    )}
                    {((draft && isClosed) || current.closeReason || current.followUp) && (
                        <div className="form-row">{choice('closeReason', 'Close reason', Object.values(CLOSE_REASONS), 'Select a reason...')}{text('followUp', 'Close date', 'date')}</div>
                    )}
                    <div className="form-row">{draft ? <SalaryField value={draft.salary} onChange={set('salary')} /> : text('salary', 'Salary')}{suggest('location', 'Location')}</div>
                    <div className="form-row">
                        {suggest('contact', 'Contact name')}
                        {!isClosed && (draft ? <FollowUpField value={draft.nextFollowUp} onChange={set('nextFollowUp')} /> : job.nextFollowUp && text('nextFollowUp', 'Remind me on', 'date'))}
                    </div>
                    {draft
                        ? <Field label="Notes">{id => <textarea id={id} ref={notesRef} className="notes-edit" {...bind('notes')} />}</Field>
                        : job.notes && <div className="form-group"><label>Notes</label><div className="view-field notes-view"><Linkify text={job.notes} /></div></div>}
                    {!draft && history.length > (job.dateApplied ? 1 : 0) && (
                        <div className="form-group">
                            <label>History</label>
                            <ol className="list-none rounded-lg border border-solid border-(--border-primary) px-4 py-2 text-sm" aria-label="History">
                                {history.map((change, i) => (
                                    <li key={i} className="flex py-1"><span className="w-28 shrink-0 text-(--text-secondary)">{formatDate(change.date)}</span><span>{change.status}{change.progression && ` · ${change.progression}`}</span></li>
                                ))}
                            </ol>
                        </div>
                    )}
                    {draft && <div className="modal-footer-custom"><button className="btn btn-secondary" onClick={() => setDraft(null)}>Cancel</button><button className="btn" onClick={save}>Save</button></div>}
                </div>
            </div>
        </Modal>
    );
};
