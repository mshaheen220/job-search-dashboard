import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { CapturedJob } from '../lib/capture';
import { CLOSE_REASONS, JOB_STATUSES, NO_CATEGORY, PRIORITIES, PRIORITY_TIERS, PROGRESSION_STAGES, PROGRESSIONS, STATUSES } from '../lib/constants';
import { withStatus } from '../lib/attention';
import { todayString } from '../lib/dates';
import { fillIn } from '../lib/fillIn';
import { getSuggestions } from '../lib/suggestions';
import type { CategoryColors, Company, Interview, Job, JobDraft } from '../types';
import { CategorySelector, Field, FitLevelSelect, Input, Options, Select } from './Common';
import { FollowUpField, SalaryField, SuggestInput } from './Fields';
import { JobLinkField } from './JobLinkField';
import { InterviewManager, withInterview } from './InterviewManager';
import { Modal } from './Modal';

const newJob = (): JobDraft => ({
    company: '', role: '', url: '', status: JOB_STATUSES.APPLIED, priority: PRIORITY_TIERS.TIER_2, salary: '', location: '', contact: '', notes: '', followUp: '', nextFollowUp: '', statusHistory: [], dateApplied: todayString(),
    closeReason: '', progression: PROGRESSION_STAGES.APPLICATION, resumeUrl: '', coverLetterUrl: '', fitLevel: null, categories: [], interviews: [],
});

interface JobFormProps {
    /** The application to edit, or details to start a new one with. */
    job?: Partial<Job>;
    /** Used to suggest values. */
    jobs: Job[];
    knownCompanies: Company[];
    allCategories: string[];
    categoryColors: CategoryColors;
    /** Not chosen for a job automatically. */
    deletedCategories: string[];
    /** A category to offer that may not exist yet. */
    suggestedCategory?: string;
    initialInterviewId?: string;
    /** Shown at the top of the form. */
    notice?: string;
    /** Leaves the form to show an application that already exists. */
    onViewJob: (job: Job) => void;
    onSave: (draft: JobDraft) => void;
    onClose: () => void;
}

export const JobForm = ({ job, jobs, knownCompanies, allCategories, categoryColors, deletedCategories, suggestedCategory, initialInterviewId, notice, onViewJob, onSave, onClose }: JobFormProps) => {
    const [draft, setDraft] = useState<JobDraft>(() => ({ ...newJob(), ...job }));
    const [newCategoryColors, setNewCategoryColors] = useState<CategoryColors>({});
    /** An interview round that is still being edited. */
    const [round, setRound] = useState<Interview | null>(null);
    const [initial] = useState(() => JSON.stringify(draft));
    // Details sent by the Save job bookmark aren't stored anywhere yet.
    const hasChanges = JSON.stringify(draft) !== initial || round !== null || (!job?.id && notice !== undefined);
    const isClosed = draft.status === JOB_STATUSES.CLOSED;

    const update = (changes: Partial<JobDraft>) => setDraft(prev => ({ ...prev, ...changes }));
    const field = (name: keyof JobDraft) => ({
        value: String(draft[name] ?? ''),
        onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => update({ [name]: e.target.value }),
    });

    /** Details filled in from a known company, which a different company may replace. */
    const [filledIn, setFilledIn] = useState<Pick<JobDraft, 'categories' | 'fitLevel'>>({ categories: [], fitLevel: null });
    const changeCompany = (name: string) => {
        const known = knownCompanies.find(c => c.name.toLowerCase() === name.trim().toLowerCase());
        const details = { categories: known?.categories.filter(c => c !== NO_CATEGORY) ?? [], fitLevel: known?.fitLevel ?? null };
        const isUntouched = draft.categories.join() === filledIn.categories.join();
        update({
            company: name,
            ...(isUntouched && { categories: details.categories }),
            ...(draft.fitLevel === filledIn.fitLevel && { fitLevel: details.fitLevel }),
        });
        setFilledIn(details);
    };
    const matchCase = () => {
        const known = companyNames.find(name => name.toLowerCase() === draft.company.trim().toLowerCase());
        if (known) update({ company: known });
    };
    /** What the last link filled in. Another link may replace it, but not what the person typed. */
    const [fromLink, setFromLink] = useState<Partial<JobDraft>>({});
    const [offered, setOffered] = useState({ category: suggestedCategory, key: 0 });
    const fillFromLink = (found: CapturedJob) => {
        const { job: details, suggestedCategory: category } = fillIn(found, { jobs, companies: knownCompanies, categories: allCategories, deletedCategories });
        const { categories, fitLevel, url, ...texts } = details;
        setDraft(prev => {
            const names = (Object.keys(texts) as (keyof typeof texts)[]).filter(name => !prev[name] || prev[name] === fromLink[name]);
            return {
                ...prev,
                url,
                ...Object.fromEntries(names.map(name => [name, texts[name]])),
                ...(prev.categories.join() === filledIn.categories.join() && { categories }),
                ...(prev.fitLevel === filledIn.fitLevel && { fitLevel }),
            };
        });
        setFromLink(texts);
        setFilledIn({ categories, fitLevel });
        setOffered(({ key }) => ({ category, key: key + 1 }));
    };
    const companyNames = [...new Set([...getSuggestions(jobs, 'company'), ...knownCompanies.map(c => c.name).sort()])];

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!draft.company.trim() || !draft.role.trim()) { alert('Company and Role are required'); return; }
        onSave({ ...draft, interviews: round ? withInterview(draft.interviews, round) : draft.interviews, newCategoryColors });
    };

    return (
        <Modal title={job?.id ? 'Edit application' : 'Add application'} onClose={onClose} hasChanges={hasChanges}>
            <form onSubmit={handleSubmit}>
                <div className="modal-body">
                    {notice && <p role="status" className="mb-6 rounded-lg bg-(--bg-tertiary) px-4 py-3 text-sm">{notice}</p>}
                    {job?.id ? <Input label="Job URL" type="url" {...field('url')} /> : <JobLinkField value={draft.url} onChange={url => update({ url })} jobs={jobs} onFound={fillFromLink} onViewJob={onViewJob} />}
                    <div className="form-row">
                        <SuggestInput label="Company *" required suggestions={companyNames} value={draft.company} onChange={e => changeCompany(e.target.value)} onBlur={matchCase} />
                        <Input label="Role title *" required {...field('role')} />
                    </div>
                    <div className="form-row">
                        <Input label="Resume URL" type="url" placeholder="Link to resume" {...field('resumeUrl')} />
                        <Input label="Cover letter URL" type="url" placeholder="Link to cover letter" {...field('coverLetterUrl')} />
                    </div>
                    <div className="form-row">
                        <Select label="Status *" value={draft.status} onChange={e => setDraft(prev => withStatus(prev, e.target.value))}><Options values={STATUSES} /></Select>
                        {draft.status !== JOB_STATUSES.SAVED && <Input label="Date applied" type="date" {...field('dateApplied')} />}
                    </div>
                    <CategorySelector
                        key={offered.key}
                        allCategories={[...new Set([...allCategories, ...draft.categories, ...Object.keys(newCategoryColors)])].sort()}
                        selected={draft.categories}
                        suggestion={offered.category}
                        categoryColors={{ ...categoryColors, ...newCategoryColors }}
                        onChange={categories => update({ categories })}
                        onCreate={(name, color) => setNewCategoryColors(prev => ({ ...prev, [name]: color }))}
                    />
                    <div className="form-row">
                        {draft.status !== JOB_STATUSES.APPLIED && draft.status !== JOB_STATUSES.SAVED && <Select label={`Progression ${isClosed ? '(final stage)' : ''}`} {...field('progression')}><Options values={PROGRESSIONS} /></Select>}
                        <Select label="Priority" {...field('priority')}><Options values={PRIORITIES} /></Select>
                    </div>
                    <div className="form-row"><FitLevelSelect value={draft.fitLevel} onChange={fitLevel => update({ fitLevel })} /></div>
                    <InterviewManager interviews={draft.interviews} onChange={interviews => update({ interviews })} onDraft={setRound} initialInterviewId={initialInterviewId} />
                    {isClosed && (
                        <div className="form-row">
                            <Select label="Close reason *" required {...field('closeReason')}><option value="">Select a reason...</option><Options values={Object.values(CLOSE_REASONS)} /></Select>
                            <Input label="Close date" type="date" {...field('followUp')} />
                        </div>
                    )}
                    <div className="form-row">
                        <SalaryField value={draft.salary} onChange={salary => update({ salary })} />
                        <SuggestInput label="Location" placeholder="Remote, Pittsburgh, etc." suggestions={getSuggestions(jobs, 'location')} {...field('location')} />
                    </div>
                    <div className="form-row">
                        <SuggestInput label="Contact name" placeholder="Recruiter or hiring manager" suggestions={getSuggestions(jobs, 'contact')} {...field('contact')} />
                        {!isClosed && <FollowUpField value={draft.nextFollowUp} onChange={nextFollowUp => update({ nextFollowUp })} />}
                    </div>
                    <Field label="Notes">{id => <textarea id={id} placeholder="Interview notes, referral info, etc." {...field('notes')} />}</Field>
                </div>
                <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn">Save application</button></div>
            </form>
        </Modal>
    );
};
