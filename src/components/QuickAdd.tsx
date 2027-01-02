import { Briefcase, Building2, CalendarPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import { usePopover } from '../hooks/usePopover';
import { JOB_STATUSES } from '../lib/constants';
import { getLastActivity } from '../lib/attention';
import type { Interview, Job } from '../types';
import { Select } from './Common';
import { InterviewForm, newInterview } from './InterviewManager';
import { Modal } from './Modal';

interface QuickAddProps {
    onAddJob: () => void;
    onAddInterview: () => void;
    onAddCompany: () => void;
}

/** The button for adding things from any page. It's in the header, or floats over the page when the header is folded up. */
export const QuickAdd = ({ onAddJob, onAddInterview, onAddCompany, isFloating = false }: QuickAddProps & { isFloating?: boolean }) => {
    const { ref, isOpen, setIsOpen } = usePopover();
    const choices = [
        { label: 'Application', Icon: Briefcase, action: onAddJob },
        { label: 'Interview', Icon: CalendarPlus, action: onAddInterview },
        { label: 'Company', Icon: Building2, action: onAddCompany },
    ];
    const button = { onClick: () => setIsOpen(!isOpen), 'aria-label': 'Quick add', 'aria-expanded': isOpen, 'aria-controls': isOpen ? 'quick-add-menu' : undefined };

    if (!isFloating) {
        return (
            <div ref={ref} className="relative">
                <button {...button} className="btn btn-sm btn-nowrap"><Plus /> Add</button>
                {isOpen && (
                    <div id="quick-add-menu" role="group" aria-label="Quick add" className="absolute top-full right-0 z-10 mt-2 w-44 rounded-xl border border-solid border-(--border-primary) bg-(--bg-elevated) p-2 shadow-lg">
                        {choices.map(({ label, Icon, action }) => (
                            <button key={label} onClick={() => { setIsOpen(false); action(); }}
                                className="flex w-full cursor-pointer items-center gap-3 rounded-lg border-none bg-transparent px-3 py-2 text-left text-sm text-(--text-primary) hover:bg-(--bg-hover)">
                                <Icon /> {label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    return (
        <div ref={ref} className="fixed right-5 bottom-5 z-[90] flex flex-col items-end gap-3">
            {isOpen && (
                <div id="quick-add-menu" className="flex flex-col items-end gap-2" role="group" aria-label="Quick add">
                    {choices.toReversed().map(({ label, Icon, action }) => (
                        <button key={label} onClick={() => { setIsOpen(false); action(); }}
                            className="flex cursor-pointer items-center gap-2 rounded-full border border-solid border-(--border-primary) bg-(--bg-elevated) px-4 py-3 text-sm font-semibold text-(--text-primary) shadow-lg hover:border-(--accent-primary)">
                            <Icon /> {label}
                        </button>
                    ))}
                </div>
            )}
            <button {...button}
                className="flex size-14 cursor-pointer items-center justify-center rounded-full border-none bg-(--accent-primary) text-2xl text-white shadow-lg transition-transform hover:scale-105">
                <Plus className={`transition-transform ${isOpen ? 'rotate-45' : ''}`} />
            </button>
        </div>
    );
};

/** Adds an interview without opening its application first. */
export const AddInterview = ({ jobs, onSave, onClose }: { jobs: Job[]; onSave: (job: Job, interview: Interview) => void; onClose: () => void }) => {
    const openJobs = jobs
        .filter(job => job.status !== JOB_STATUSES.CLOSED)
        .sort((a, b) => getLastActivity(b).localeCompare(getLastActivity(a)));
    const [jobId, setJobId] = useState(openJobs.length === 1 ? openJobs[0].id : '');
    const [interview] = useState(newInterview);
    const [draft, setDraft] = useState<Interview | null>(null);
    const job = openJobs.find(j => j.id === jobId);

    return (
        <Modal title="Add interview" onClose={onClose} hasChanges={draft !== null}>
            <div className="modal-body">
                {openJobs.length === 0 ? <p>Interviews belong to an application, and you don't have any open ones yet. Add the application first.</p> : (
                    <Select label="Application" value={jobId} onChange={e => setJobId(e.target.value)}>
                        <option value="">Choose an application...</option>
                        {openJobs.map(j => <option key={j.id} value={j.id}>{j.company}: {j.role}</option>)}
                    </Select>
                )}
                {job && (
                    <>
                        {job.status !== JOB_STATUSES.IN_PROGRESS && <p className="mb-4 text-sm text-(--text-secondary)">Adding this also marks the application as {JOB_STATUSES.IN_PROGRESS}.</p>}
                        <div className="interview-form"><InterviewForm interview={interview} isNew onSave={saved => onSave(job, saved)} onCancel={onClose} onDraft={setDraft} /></div>
                    </>
                )}
            </div>
            {!job && <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button></div>}
        </Modal>
    );
};
