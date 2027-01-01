import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { CLOSE_REASONS, JOB_STATUSES, PRIORITIES, PRIORITY_TIERS, PROGRESSION_STAGES, PROGRESSIONS, STATUSES } from '../lib/constants';
import { todayString } from '../lib/dates';
import type { CategoryColors, Job, JobDraft } from '../types';
import { CategorySelector, Field, FitLevelSelect, Input, Options, Select } from './Common';
import { InterviewManager } from './InterviewManager';
import { Modal } from './Modal';

const newJob = (): JobDraft => ({
    company: '', role: '', url: '', status: JOB_STATUSES.APPLIED, priority: PRIORITY_TIERS.TIER_2, salary: '', location: '', contact: '', notes: '', followUp: '', dateApplied: todayString(),
    closeReason: '', progression: PROGRESSION_STAGES.APPLICATION, resumeUrl: '', coverLetterUrl: '', fitLevel: null, categories: [], interviews: [],
});

interface JobFormProps {
    /** The application to edit, or details to start a new one with. */
    job?: Partial<Job>;
    allCategories: string[];
    categoryColors: CategoryColors;
    initialInterviewId?: string;
    onSave: (draft: JobDraft) => void;
    onClose: () => void;
}

export const JobForm = ({ job, allCategories, categoryColors, initialInterviewId, onSave, onClose }: JobFormProps) => {
    const [draft, setDraft] = useState<JobDraft>(() => ({ ...newJob(), ...job }));
    const [newCategoryColors, setNewCategoryColors] = useState<CategoryColors>({});
    const isClosed = draft.status === JOB_STATUSES.CLOSED;

    const update = (changes: Partial<JobDraft>) => setDraft(prev => ({ ...prev, ...changes }));
    const field = (name: keyof JobDraft) => ({
        value: String(draft[name] ?? ''),
        onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => update({ [name]: e.target.value }),
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!draft.company.trim() || !draft.role.trim()) { alert('Company and Role are required'); return; }
        onSave({ ...draft, newCategoryColors });
    };

    return (
        <Modal title={job?.id ? 'Edit application' : 'Add application'} onClose={onClose}>
            <form onSubmit={handleSubmit}>
                <div className="modal-body">
                    <div className="form-row">
                        <Input label="Company *" required {...field('company')} />
                        <Input label="Role title *" required {...field('role')} />
                    </div>
                    <Input label="Job URL" type="url" {...field('url')} />
                    <div className="form-row">
                        <Input label="Resume URL" type="url" placeholder="Link to resume" {...field('resumeUrl')} />
                        <Input label="Cover letter URL" type="url" placeholder="Link to cover letter" {...field('coverLetterUrl')} />
                    </div>
                    <div className="form-row">
                        <Select label="Status *" {...field('status')}><Options values={STATUSES} /></Select>
                        <Input label="Date applied" type="date" {...field('dateApplied')} />
                    </div>
                    <CategorySelector
                        allCategories={[...new Set([...allCategories, ...draft.categories])].sort()}
                        selected={draft.categories}
                        categoryColors={{ ...categoryColors, ...newCategoryColors }}
                        onChange={categories => update({ categories })}
                        onCreate={(name, color) => setNewCategoryColors(prev => ({ ...prev, [name]: color }))}
                    />
                    <div className="form-row">
                        {draft.status !== JOB_STATUSES.APPLIED && <Select label={`Progression ${isClosed ? '(final stage)' : ''}`} {...field('progression')}><Options values={PROGRESSIONS} /></Select>}
                        <Select label="Priority" {...field('priority')}><Options values={PRIORITIES} /></Select>
                    </div>
                    <div className="form-row"><FitLevelSelect value={draft.fitLevel} onChange={fitLevel => update({ fitLevel })} /></div>
                    <InterviewManager interviews={draft.interviews} onChange={interviews => update({ interviews })} initialInterviewId={initialInterviewId} />
                    {isClosed && (
                        <div className="form-row">
                            <Select label="Close reason *" required {...field('closeReason')}><option value="">Select a reason...</option><Options values={Object.values(CLOSE_REASONS)} /></Select>
                            <Input label="Close date" type="date" {...field('followUp')} />
                        </div>
                    )}
                    <div className="form-row">
                        <Input label="Salary range" placeholder="e.g., $150k-$180k" {...field('salary')} />
                        <Input label="Location" placeholder="Remote, Pittsburgh, etc." {...field('location')} />
                    </div>
                    <Input label="Contact name" placeholder="Recruiter or hiring manager" {...field('contact')} />
                    <Field label="Notes">{id => <textarea id={id} placeholder="Interview notes, referral info, etc." {...field('notes')} />}</Field>
                </div>
                <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn">Save application</button></div>
            </form>
        </Modal>
    );
};
