import { Pencil } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { CLOSE_REASONS, JOB_STATUSES, PRIORITIES, PROGRESSIONS, STATUSES } from '../lib/constants';
import type { Job } from '../types';
import { ExternalLink, Field, Input, Linkify, Options, Select, Tooltip } from './Common';
import { Modal } from './Modal';

interface JobDetailsProps {
    job: Job;
    onClose: () => void;
    /** Returns false if the job couldn't be saved. */
    onSave: (job: Job) => boolean;
    onViewInterviews: (company: string) => void;
}

type TextField = { [K in keyof Job]: Job[K] extends string ? K : never }[keyof Job];

export const JobDetails = ({ job, onClose, onSave, onViewInterviews }: JobDetailsProps) => {
    /** The unsaved copy while editing. */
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

    const text = (name: TextField, label: string, type = 'text') => <Input label={label} type={type} readOnly={!draft} className={draft ? '' : 'view-field'} {...bind(name)} />;
    const choice = (name: TextField, label: string, values: string[], emptyLabel?: string) => (draft
        ? <Select label={label} {...bind(name)}>{emptyLabel && <option value="">{emptyLabel}</option>}<Options values={values} /></Select>
        : text(name, label));
    const link = (name: TextField, label: string) => (draft
        ? <Input label={label} type="url" {...bind(name)} />
        : <div className="form-group"><label>{label}</label>{job[name] ? <div className="view-field job-url-display"><ExternalLink href={job[name]}>{job[name]}</ExternalLink></div> : <div className="view-field">-</div>}</div>);

    return (
        <Modal title="Application details" onClose={onClose} maxWidth="700px">
            <div className="modal-body">
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
                    {draft ? <button className="btn btn-sm" onClick={save}>Save</button> : <Tooltip text="Edit"><button className="icon-btn" onClick={() => setDraft(job)}><Pencil /></button></Tooltip>}
                </div>
                <div className="job-details-header">
                    <h3 className="job-details-title">{current.role} @ {current.company}</h3>
                    <div className="form-row">{text('company', 'Company')}{text('role', 'Role')}</div>
                    {link('url', 'Job URL')}
                    <div className="form-row">{link('resumeUrl', 'Resume URL')}{link('coverLetterUrl', 'Cover letter URL')}</div>
                    <div className="form-row">{choice('status', 'Status', STATUSES)}{text('dateApplied', 'Date applied', 'date')}</div>
                    <div className="form-row">{choice('progression', 'Progression', PROGRESSIONS)}{choice('priority', 'Priority', PRIORITIES)}</div>
                    {job.interviews.length > 0 && (
                        <div className="form-group"><label>Interviews</label><div className="modal-interviews-summary"><span className="text-primary">{job.interviews.length} round{job.interviews.length !== 1 ? 's' : ''}</span><button onClick={() => onViewInterviews(job.company)} className="btn-link">View details →</button></div></div>
                    )}
                    {((draft && current.status === JOB_STATUSES.CLOSED) || current.closeReason || current.followUp) && (
                        <div className="form-row">{choice('closeReason', 'Close reason', Object.values(CLOSE_REASONS), 'Select a reason...')}{text('followUp', 'Close date', 'date')}</div>
                    )}
                    <div className="form-row">{text('salary', 'Salary')}{text('location', 'Location')}</div>
                    {text('contact', 'Contact name')}
                    {draft
                        ? <Field label="Notes">{id => <textarea id={id} ref={notesRef} className="notes-edit" {...bind('notes')} />}</Field>
                        : <div className="form-group"><label>Notes</label><div className="view-field notes-view">{job.notes ? <Linkify text={job.notes} /> : '-'}</div></div>}
                    {draft && <div className="modal-footer-custom"><button className="btn btn-secondary" onClick={() => setDraft(null)}>Cancel</button><button className="btn" onClick={save}>Save</button></div>}
                </div>
            </div>
        </Modal>
    );
};
