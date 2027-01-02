import { useCallback, useEffect, useMemo, useState } from 'react';
import { Applications } from './components/Applications';
import type { JobFilters } from './components/Applications';
import { CategoryManager } from './components/CategoryManager';
import { Companies } from './components/Companies';
import { CompanyForm } from './components/CompanyForm';
import { Dashboard } from './components/Dashboard';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ImportBackup } from './components/ImportBackup';
import type { ImportMode } from './components/ImportBackup';
import { Interviews } from './components/Interviews';
import { JobDetails } from './components/JobDetails';
import { JobForm } from './components/JobForm';
import { AddInterview, QuickAdd } from './components/QuickAdd';
import { SaveJobSetup } from './components/SaveJobSetup';
import { Toast } from './components/Toast';
import * as appData from './lib/appData';
import { withCallback, withClosed } from './lib/attention';
import { cleanJobUrl, readCapturedJob } from './lib/capture';
import { inferCategories } from './lib/categories';
import { readBrowserData } from './lib/browserData';
import { launchConfetti } from './lib/confetti';
import { CLOSE_REASONS, JOB_STATUSES, NO_CATEGORY } from './lib/constants';
import type { Sync } from './lib/db';
import { downloadBackup, downloadCsv } from './lib/export';
import { parseBackup } from './lib/validation';
import type { ParsedBackup } from './lib/validation';
import type { AppData, Company, Interview, Job, JobDraft, Theme, View } from './types';

const NEW_CATEGORY_COLOR = '#3b82f6';

/** The window that is open over the page, if any. */
type OpenModal =
    | { kind: 'jobForm'; job?: Partial<Job>; interviewId?: string; notice?: string; suggestedCategory?: string }
    | { kind: 'jobDetails'; jobId: string; notice?: string }
    | { kind: 'saveJobSetup' }
    | { kind: 'addInterview' }
    | { kind: 'companyForm'; company?: Company }
    | { kind: 'categories' }
    | { kind: 'import' };

/** Opens what the "Save job" bookmark sent: a new application, or the one that was already saved. */
function openCapturedJob(data: AppData): OpenModal | null {
    const captured = readCapturedJob(location.hash);
    if (!captured) return null;
    const existing = captured.url && data.jobs.find(job => cleanJobUrl(job.url) === captured.url);
    if (existing) return { kind: 'jobDetails', jobId: existing.id, notice: "You've already added this job." };

    const { industry, ...details } = captured;
    const names = [...Object.keys(data.customCompanies), ...data.jobs.map(job => job.company)];
    const company = names.find(name => name.toLowerCase() === captured.company.toLowerCase()) ?? captured.company;
    const missing = [!company && 'company', !captured.role && 'role'].filter(Boolean).join(' or ');
    const known = data.customCompanies[company];
    const inferred = inferCategories(captured, Object.keys(appData.groupCompanies(data)), data.deletedCategories);
    return {
        kind: 'jobForm',
        job: {
            ...details, company, status: JOB_STATUSES.SAVED, dateApplied: '', fitLevel: known?.fitLevel ?? null,
            categories: known?.categories.some(c => c !== NO_CATEGORY) ? known.categories : inferred,
        },
        // Only worth offering when nothing else fits.
        suggestedCategory: inferred.length === 0 ? industry : undefined,
        notice: missing ? `Couldn't find the ${missing} on that page. Please fill in what's missing.` : 'Filled in from the job page. If you have already applied, change the status to Applied.',
    };
}

interface AppProps {
    initialData: AppData;
    sync: Sync;
    email: string;
    theme: Theme;
    setTheme: (theme: Theme) => void;
    onSignOut: () => void;
}

export function App({ initialData, sync, email, theme, setTheme, onSignOut }: AppProps) {
    const [data, setData] = useState(initialData);
    const [view, setView] = useState<View>('dashboard');
    const [modal, setModal] = useState<OpenModal | null>(() => openCapturedJob(initialData));
    const [interviewFocus, setInterviewFocus] = useState<{ company?: string; id?: string }>({});
    const [jobFilters, setJobFilters] = useState<JobFilters>({ search: '', company: '', sort: { key: 'dateApplied', direction: 'desc' } });
    // Offered only to an empty account, so it can't overwrite anything.
    const [browserData, setBrowserData] = useState(() =>
        (initialData.jobs.length === 0 && Object.keys(initialData.customCompanies).length === 0 ? readBrowserData() : null));

    const { jobs, categoryColors } = data;
    const companies = useMemo(() => appData.groupCompanies(data), [data]);
    const allCategories = Object.keys(companies);
    const closeModal = () => setModal(null);
    /** The last one-tap change, with the job as it was before. */
    const [undo, setUndo] = useState<{ job: Job; message: string } | null>(null);
    const closeToast = useCallback(() => setUndo(null), []);

    // The captured job is open now, so reloading shouldn't open it again.
    useEffect(() => {
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }, []);

    useEffect(() => {
        if (data !== initialData) sync.update(data);
    }, [data, initialData, sync]);

    useEffect(() => {
        const warnIfUnsaved = (event: BeforeUnloadEvent) => {
            if (!sync.hasPending()) return;
            void sync.flush();
            event.preventDefault();
        };
        const saveWhenHidden = () => { if (document.visibilityState === 'hidden' && sync.hasPending()) void sync.flush(); };
        window.addEventListener('beforeunload', warnIfUnsaved);
        document.addEventListener('visibilitychange', saveWhenHidden);
        return () => {
            window.removeEventListener('beforeunload', warnIfUnsaved);
            document.removeEventListener('visibilitychange', saveWhenHidden);
        };
    }, [sync]);

    /** Applies a change to the data. Returns false, after telling the user why, if it can't be made. */
    const change = (apply: (current: AppData) => AppData): boolean => {
        try {
            setData(apply(data));
            // An older undo would overwrite this change.
            setUndo(null);
            return true;
        } catch (error) {
            console.error(error);
            alert((error as Error).message);
            return false;
        }
    };

    const saveJob = (draft: JobDraft): boolean => {
        const before = jobs.find(j => j.id === draft.id);
        return change(current => {
            const next = appData.saveJob(current, draft);
            const after = next.jobs.find(j => j.id === draft.id);
            if (after && appData.isProgress(before, after)) launchConfetti();
            return next;
        });
    };
    const rejectJob = (job: Job) => saveJob(withClosed(job, CLOSE_REASONS.REJECTED));
    const quickChange = (job: Job, message: string) => {
        const before = jobs.find(j => j.id === job.id);
        if (before && saveJob(job)) setUndo({ job: before, message });
    };
    const addInterview = (job: Job, interview: Interview) => {
        const updated = job.status === JOB_STATUSES.IN_PROGRESS ? job : withCallback(job);
        quickChange({ ...updated, interviews: [...job.interviews, interview] }, `${job.company} interview added`);
        closeModal();
    };
    const deleteJob = (job: Job) => {
        if (confirm('Are you sure you want to delete this job?')) change(current => appData.deleteJob(current, job.id));
    };

    const setCompanyCategory = (names: string[], category: string) => change(current => {
        const withCategory = allCategories.includes(category) ? current : appData.addCategory(current, category, NEW_CATEGORY_COLOR);
        return names.reduce((next, name) => appData.updateCompany(next, name, { categories: [category] }), withCategory);
    });
    const updateCategory = (oldName: string, newName: string, color: string) => change(current =>
        appData.setCategoryColor(oldName === newName ? current : appData.renameCategory(current, oldName, newName), newName, color));

    const backUp = () => {
        const { lastBackupTime: _lastBackupTime, ...contents } = data;
        downloadBackup(contents);
        setData({ ...data, lastBackupTime: new Date() });
        alert('Backup downloaded successfully!');
    };

    const importBackup = (backup: ParsedBackup, mode: ImportMode): boolean => {
        const valid = backup.totalJobs - backup.skippedJobs.length;
        if (!backup.isIntact && !confirm('Warning: Data integrity check failed. The backup file may be corrupted or tampered with.\n\nDo you want to proceed anyway? (Not recommended)')) return false;
        if (backup.skippedJobs.length > 0 && !confirm(`Warning: ${backup.skippedJobs.length} out of ${backup.totalJobs} jobs failed validation and will be skipped.\n\nContinue with ${valid} valid jobs?`)) return false;
        if (mode === 'replace') {
            if (!change(current => appData.replaceWithBackup(current, backup.data))) return false;
            alert(`Import complete!\n\nImported ${valid} jobs successfully!`);
        } else {
            let message = '';
            const merged = change(current => {
                const result = appData.mergeBackup(current, backup.data);
                message = `Merge complete!\n\nAdded: ${result.added} new jobs\nSkipped: ${result.skipped} duplicates\nTotal jobs: ${result.data.jobs.length}`;
                return result.data;
            });
            if (!merged) return false;
            alert(message);
        }
        return true;
    };

    const editJob = (jobId: string, interviewId?: string) => setModal({ kind: 'jobForm', job: jobs.find(j => j.id === jobId), interviewId });
    const openInterviews = (focus: { company?: string; id?: string }) => { setInterviewFocus(focus); setView('interviews'); closeModal(); };
    const changeView = (next: View) => { setInterviewFocus({}); setView(next); };

    const renderModal = () => {
        switch (modal?.kind) {
            case 'jobForm': {
                // Start with the company's categories when the application has none of its own.
                const companyCategories = data.customCompanies[modal.job?.company ?? '']?.categories ?? [];
                const job = modal.job && { ...modal.job, categories: modal.job.categories?.length ? modal.job.categories : companyCategories };
                return <JobForm job={job} jobs={jobs} knownCompanies={Object.values(data.customCompanies)} initialInterviewId={modal.interviewId} allCategories={allCategories} categoryColors={categoryColors} suggestedCategory={modal.suggestedCategory} onClose={closeModal} notice={modal.notice}
                    onSave={draft => { if (saveJob(draft)) closeModal(); }} />;
            }
            case 'jobDetails': {
                const job = jobs.find(j => j.id === modal.jobId);
                return job && <JobDetails notice={modal.notice} job={job} jobs={jobs} onSave={saveJob} onClose={closeModal} onViewInterviews={company => openInterviews({ company })} />;
            }
            case 'saveJobSetup':
                return <SaveJobSetup onClose={closeModal} />;
            case 'addInterview':
                return <AddInterview jobs={jobs} onSave={addInterview} onClose={closeModal} />;
            case 'companyForm': {
                const { company } = modal;
                return <CompanyForm company={company} allCategories={allCategories} categoryColors={categoryColors} onClose={closeModal}
                    onSave={draft => { if (change(current => (company ? appData.updateCompany(current, company.name, draft) : appData.addCompany(current, draft)))) closeModal(); }} />;
            }
            case 'categories':
                return <CategoryManager companies={companies} categoryColors={categoryColors} onClose={closeModal} onUpdate={updateCategory}
                    onAdd={(name, color) => change(current => appData.addCategory(current, name, color))}
                    onDelete={name => change(current => appData.deleteCategory(current, name))} />;
            case 'import':
                return <ImportBackup onClose={closeModal} onImport={(backup, mode) => { if (importBackup(backup, mode)) closeModal(); }} />;
            default:
                return null;
        }
    };

    return (
        <div className="app">
            <Header view={view} onViewChange={changeView} onBackup={backUp} onImport={() => setModal({ kind: 'import' })} onExport={() => downloadCsv(jobs)} onSetUpSaving={() => setModal({ kind: 'saveJobSetup' })} lastBackupTime={data.lastBackupTime}
                theme={theme} setTheme={setTheme} sync={sync} email={email} onSignOut={onSignOut} />
            <main className="main">
                {browserData && (
                    <div className="notice" role="status">
                        <div><strong>Bring over your saved data?</strong><div className="notice-detail">This browser has {browserData.jobs.length} applications from before accounts were added. Import them into {email}?</div></div>
                        <div className="flex-gap">
                            <button className="btn btn-sm" onClick={() => { if (importBackup(parseBackup(JSON.stringify(browserData)), 'replace')) setBrowserData(null); }}>Import</button>
                            <button className="btn btn-secondary btn-sm" onClick={() => setBrowserData(null)}>Not now</button>
                        </div>
                    </div>
                )}
                {view === 'dashboard' && <Dashboard jobs={jobs} onViewJob={job => setModal({ kind: 'jobDetails', jobId: job.id })} onQuickChange={quickChange} onEditJob={editJob} onOpenInterview={(id, company) => openInterviews({ id, company })} />}
                {view === 'companies' && (
                    <Companies companies={companies} jobs={jobs} hidden={data.blockedCompanies} categoryColors={categoryColors}
                        onAdd={() => setModal({ kind: 'companyForm' })}
                        onEdit={company => setModal({ kind: 'companyForm', company })}
                        onAddJob={company => setModal({ kind: 'jobForm', job: { company: company.name, url: company.url } })}
                        onViewJobs={company => { setJobFilters({ ...jobFilters, company, search: '' }); setView('jobs'); }}
                        onHide={names => change(current => appData.hideCompanies(current, names))}
                        onUnhide={name => change(current => appData.unhideCompany(current, name))}
                        onSetCategory={setCompanyCategory}
                        onManageCategories={() => setModal({ kind: 'categories' })} />
                )}
                {view === 'jobs' && (
                    <Applications jobs={jobs} filters={jobFilters} setFilters={setJobFilters} categoryColors={categoryColors}
                        onAdd={() => setModal({ kind: 'jobForm' })}
                        onEdit={job => editJob(job.id)}
                        onView={job => setModal({ kind: 'jobDetails', jobId: job.id })}
                        onReject={rejectJob}
                        onDelete={deleteJob}
                        onQuickChange={quickChange}
                        onManageCategories={() => setModal({ kind: 'categories' })} />
                )}
                {view === 'interviews' && <Interviews jobs={jobs} initialCompany={interviewFocus.company} highlightId={interviewFocus.id} onEditInterview={editJob} />}
            </main>
            <QuickAdd onAddJob={() => setModal({ kind: 'jobForm' })} onAddInterview={() => setModal({ kind: 'addInterview' })} onAddCompany={() => setModal({ kind: 'companyForm' })} />
            {undo && <Toast key={`${undo.job.id} ${undo.message}`} message={undo.message} onClose={closeToast}
                onUndo={() => change(current => appData.restoreJob(current, undo.job))} />}
            {renderModal()}
            <Footer />
        </div>
    );
}
