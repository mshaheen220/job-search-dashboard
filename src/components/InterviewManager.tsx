import { Pencil, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { INTERVIEW_FORMATS, INTERVIEW_SENTIMENTS, INTERVIEW_TYPES } from '../lib/constants';
import { compareDates } from '../lib/dates';
import { newId } from '../lib/validation';
import type { Interview, Interviewer } from '../types';
import { Options, Tooltip } from './Common';

const NEW_INTERVIEWER: Interviewer = { name: '', title: '', email: '', linkedin: '' };
export const newInterview = (): Interview => ({
    id: newId(), type: INTERVIEW_TYPES[0], format: INTERVIEW_FORMATS.VIDEO_OTHER, sentiment: '', date: '', duration: 30, connectionDetails: '', interviewers: [], notes: '', round: 1,
});

interface InterviewFormProps {
    interview: Interview;
    isNew: boolean;
    onSave: (interview: Interview) => void;
    onCancel: () => void;
    /** Told about unsaved changes as they are made, or null if there are none. */
    onDraft: (draft: Interview | null) => void;
}

export const InterviewForm = ({ interview, isNew, onSave, onCancel, onDraft }: InterviewFormProps) => {
    const [draft, setDraft] = useState(interview);
    const [person, setPerson] = useState(NEW_INTERVIEWER);
    const update = (changes: Partial<Interview>) => setDraft(prev => ({ ...prev, ...changes }));

    // A name typed without pressing "Add Interviewer" still counts.
    const withPerson = person.name.trim() ? [...draft.interviewers, person] : draft.interviewers;
    useEffect(() => {
        const current = { ...draft, interviewers: person.name.trim() ? [...draft.interviewers, person] : draft.interviewers };
        onDraft(JSON.stringify(current) === JSON.stringify(interview) ? null : current);
    }, [draft, person, interview, onDraft]);
    const addInterviewer = () => { update({ interviewers: withPerson }); setPerson(NEW_INTERVIEWER); };

    const personField = (field: keyof Interviewer, type: string, label: string) => (
        <input type={type} placeholder={label} aria-label={`Interviewer ${label}`} value={person[field]} onChange={e => setPerson({ ...person, [field]: e.target.value })} className="form-input-sm form-input-compact" />
    );

    return (
        <>
            <div className="form-grid-2">
                <select aria-label="Interview type" value={draft.type} onChange={e => update({ type: e.target.value })} className="form-input-sm"><Options values={[...new Set([...INTERVIEW_TYPES, draft.type])]} /></select>
                <select aria-label="Interview format" value={draft.format} onChange={e => update({ format: e.target.value })} className="form-input-sm"><Options values={[...new Set([...Object.values(INTERVIEW_FORMATS), draft.format])]} /></select>
            </div>
            <input type="text" placeholder="Meeting link, phone number, or location" aria-label="Meeting link, phone number, or location" value={draft.connectionDetails} onChange={e => update({ connectionDetails: e.target.value })} className="form-input-sm" />
            <div className="form-grid-2-1">
                <input type="datetime-local" aria-label="Interview date and time" value={draft.date} onChange={e => update({ date: e.target.value })} className="form-input-sm" />
                <input type="number" min="0" placeholder="Mins" aria-label="Length in minutes" value={draft.duration || ''} onChange={e => update({ duration: Number(e.target.value) })} className="form-input-sm" />
            </div>

            <div className="interviewer-section">
                <div className="section-title">Interviewers</div>
                {draft.interviewers.map((iv, i) => (
                    <div key={i} className="interviewer-tag">
                        <span>{iv.name} {iv.title && `(${iv.title})`}</span>
                        <button type="button" aria-label={`Remove ${iv.name}`} onClick={() => update({ interviewers: draft.interviewers.filter((_, j) => j !== i) })} style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', marginRight: '0.25rem' }}>×</button>
                    </div>
                ))}
                <div className="interviewer-inputs">
                    {personField('name', 'text', 'Name')}
                    {personField('title', 'text', 'Title')}
                    {personField('email', 'email', 'Email')}
                    {personField('linkedin', 'url', 'LinkedIn URL')}
                </div>
                <button type="button" onClick={addInterviewer} disabled={!person.name.trim()} className="btn-add-interviewer">+ Add Interviewer</button>
            </div>

            <textarea placeholder="Notes / Focus areas" aria-label="Interview notes" value={draft.notes} onChange={e => update({ notes: e.target.value })} className="form-input-sm textarea-compact" />
            <select aria-label="How did it go?" value={draft.sentiment} onChange={e => update({ sentiment: e.target.value })} className="form-input-sm"><option value="">How did it go?</option><Options values={Object.values(INTERVIEW_SENTIMENTS)} /></select>
            <div className="form-actions"><button type="button" onClick={onCancel} className="btn btn-sm btn-secondary">Cancel</button><button type="button" onClick={() => onSave({ ...draft, interviewers: withPerson })} className="btn btn-sm">{isNew ? 'Add' : 'Update'}</button></div>
        </>
    );
};

/** Adds an interview, or replaces the earlier version of it. */
export const withInterview = (interviews: Interview[], interview: Interview): Interview[] =>
    (interviews.some(i => i.id === interview.id) ? interviews.map(i => (i.id === interview.id ? interview : i)) : [...interviews, interview]);

interface InterviewManagerProps {
    interviews: Interview[];
    onChange: (interviews: Interview[]) => void;
    /** Told about a round being edited, so it isn't lost if the person never presses "Add" or "Update". */
    onDraft: (draft: Interview | null) => void;
    /** An interview to open for editing straight away. */
    initialInterviewId?: string;
}

export const InterviewManager = ({ interviews, onChange, onDraft, initialInterviewId }: InterviewManagerProps) => {
    const [editing, setEditing] = useState<Interview | null>(() => interviews.find(i => i.id === initialInterviewId) ?? null);
    const formRef = useRef<HTMLDivElement>(null);
    const isNew = editing !== null && !interviews.some(i => i.id === editing.id);

    useEffect(() => {
        if (initialInterviewId) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [initialInterviewId]);

    const stopEditing = () => { setEditing(null); onDraft(null); };
    const save = (interview: Interview) => {
        onChange(withInterview(interviews, interview));
        stopEditing();
    };
    const remove = (id: string) => {
        onChange(interviews.filter(i => i.id !== id));
        if (editing?.id === id) stopEditing();
    };

    return (
        <div className="form-group interview-manager-container" role="group" aria-label="Interviews">
            <div className="interview-manager-header">
                <label className="mb-0">Interviews ({interviews.length})</label>
                {!editing && <button type="button" onClick={() => setEditing(newInterview())} className="btn-text-action">+ Add Round</button>}
            </div>

            {interviews.length > 0 && (
                <div className={`interview-list ${editing ? 'mb-4' : ''}`}>
                    {[...interviews].sort((a, b) => compareDates(a.date, b.date)).map(interview => (
                        <div key={interview.id} className="interview-item">
                            <div>
                                <div className="interview-item-title">{interview.type}</div>
                                <div className="interview-item-details">{interview.date ? new Date(interview.date).toLocaleString() : 'No date'} · {interview.format} · {interview.duration}m</div>
                                {interview.interviewers.length > 0 && (
                                    <div className="interview-item-interviewers">
                                        {interview.interviewers.map((iv, i) => (
                                            <div key={i} className="interviewer-item-row"><span><User /> {iv.name}</span>{iv.title && <span className="text-tertiary">- {iv.title}</span>}</div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="interview-item-actions">
                                <Tooltip text="Edit round"><button type="button" onClick={() => setEditing(interview)} className="icon-btn-sm"><Pencil /></button></Tooltip>
                                <Tooltip text="Delete round"><button type="button" onClick={() => remove(interview.id)} className="icon-btn-sm danger">×</button></Tooltip>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {editing && <div ref={formRef} className="interview-form"><InterviewForm key={editing.id} interview={editing} isNew={isNew} onSave={save} onCancel={stopEditing} onDraft={onDraft} /></div>}
        </div>
    );
};
