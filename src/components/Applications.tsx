import { Ban, Calendar, Eye, FileText, Pencil, Send, Settings, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { APP_CONFIG, CLOSE_REASONS, FIT_LEVELS, JOB_STATUSES, MS_PER_DAY, NO_CATEGORY, PRIORITIES, PROGRESSIONS, STATUSES, STORAGE_KEYS } from '../lib/constants';
import { useIsPhone } from '../hooks/useMediaQuery';
import { getLastActivity, withClosed, withStatus } from '../lib/attention';
import { formatDate, parseDate } from '../lib/dates';
import { compareFitLevels, getFitLevelLabel } from '../lib/labels';
import { salaryAmount } from '../lib/salary';
import type { CategoryColors, Job, SortConfig } from '../types';
import { CategoryList, ExternalLink, Input, PriorityBadge, StatusBadge, Tooltip } from './Common';
import { FilterRow, ListCard, MultiSelect, nextSort, SearchBox, sortIcon } from './Table';

/** Filters and sorting that are kept while other pages are open. */
export interface JobFilters {
    search: string;
    company: string;
    sort: SortConfig<ColumnKey>;
}

const COLUMNS = {
    company: 'Company',
    role: 'Role',
    status: 'Status',
    categories: 'Categories',
    priority: 'Priority',
    fitLevel: 'Fit Level',
    dateApplied: 'Date applied',
    salary: 'Salary',
    closeReason: 'Reason',
    progression: 'Progress',
    followUp: 'Close date',
    notes: 'Notes',
    resumeUrl: 'Resume',
    coverLetterUrl: 'Cover letter',
};
type ColumnKey = keyof typeof COLUMNS;
const COLUMN_KEYS = Object.keys(COLUMNS) as ColumnKey[];
const DEFAULT_COLUMNS: ColumnKey[] = ['company', 'role', 'status', 'categories', 'fitLevel', 'dateApplied', 'progression'];

/** The columns chosen on this device last time. */
function readColumns(): ColumnKey[] {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.COLUMNS) ?? '');
        return Array.isArray(saved) ? COLUMN_KEYS.filter(key => saved.includes(key)) : DEFAULT_COLUMNS;
    } catch {
        return DEFAULT_COLUMNS;
    }
}
const UNSORTABLE: ColumnKey[] = ['categories', 'notes', 'resumeUrl', 'coverLetterUrl'];

/** Columns whose values have a natural order that isn't alphabetical. */
const VALUE_ORDER: Partial<Record<ColumnKey, string[]>> = { status: STATUSES, priority: PRIORITIES, progression: PROGRESSIONS };

/** When the application was sent, or for a saved job, when it was saved. */
const shownDate = (job: Job) => job.dateApplied || getLastActivity(job);

const categoriesOf = (job: Job) => (job.categories.length > 0 ? job.categories : [NO_CATEGORY]);

function sortJobs(jobs: Job[], { key, direction }: SortConfig<ColumnKey>): Job[] {
    if (key === 'fitLevel') return [...jobs].sort((a, b) => compareFitLevels(a.fitLevel, b.fitLevel, direction));
    const order = VALUE_ORDER[key];
    const sign = direction === 'asc' ? 1 : -1;
    const text = (job: Job) => String(job[key]).toLowerCase();
    if (key === 'salary') return [...jobs].sort((a, b) => sign * (salaryAmount(a.salary) - salaryAmount(b.salary)));
    if (key === 'dateApplied') return [...jobs].sort((a, b) => sign * shownDate(a).localeCompare(shownDate(b)));
    return [...jobs].sort((a, b) => {
        if (order) return sign * (order.indexOf(String(a[key])) - order.indexOf(String(b[key])));
        return sign * (text(a) < text(b) ? -1 : text(a) > text(b) ? 1 : 0);
    });
}

const AgeDot = ({ job }: { job: Job }) => {
    const applied = parseDate(job.dateApplied);
    const days = applied ? (Date.now() - applied.getTime()) / MS_PER_DAY : 0;
    const [className, title] = days < 1.5 ? ['new', 'New application (< 36 hours)']
        : job.status === JOB_STATUSES.CLOSED || days < 7 ? []
        : days >= 14 ? ['stale', 'Stale (> 2 weeks)'] : ['warning', 'Warning (> 1 week)'];
    if (!title) return <span className="status-dot" style={{ backgroundColor: 'transparent' }} />;
    return <Tooltip text={title}><span role="img" className={`status-dot ${className}`} /></Tooltip>;
};

const Pagination = ({ page, totalPages, totalItems, onChange }: { page: number; totalPages: number; totalItems: number; onChange: (page: number) => void }) => {
    const button = (label: string, symbol: string, target: number, disabled: boolean) => (
        <button className="pagination-btn" aria-label={label} onClick={() => onChange(target)} disabled={disabled}>{symbol}</button>
    );
    return (
        <div className="pagination">
            {button('First page', '««', 1, page === 1)}
            {button('Previous page', '‹', page - 1, page === 1)}
            <span className="text-secondary-sm">Page {page} of {totalPages} ({totalItems} total)</span>
            {button('Next page', '›', page + 1, page === totalPages)}
            {button('Last page', '»»', totalPages, page === totalPages)}
        </div>
    );
};

/** Enough to see where things stand. Tapping one shows the rest. */
const PhoneList = ({ jobs, onView }: { jobs: Job[]; onView: (job: Job) => void }) => (
    <ul className="flex list-none flex-col gap-3" aria-label="Applications">
        {jobs.map(job => (
            <ListCard key={job.id}>
                <button onClick={() => onView(job)} className="block w-full cursor-pointer border-none bg-transparent text-left text-(--text-primary)">
                    <span className="flex items-start justify-between gap-3"><strong className="text-base">{job.company}</strong><StatusBadge status={job.status} /></span>
                    <span className="mt-1 block text-sm">{job.role}</span>
                    <span className="mt-2 block text-sm text-(--text-secondary)">
                        {job.dateApplied ? 'Applied' : 'Saved'} {formatDate(shownDate(job))}
                        {job.progression !== PROGRESSIONS[0] && ` · ${job.progression}`}
                        {job.closeReason && ` · ${job.closeReason}`}
                    </span>
                </button>
            </ListCard>
        ))}
    </ul>
);

interface ApplicationsProps {
    jobs: Job[];
    filters: JobFilters;
    setFilters: (filters: JobFilters) => void;
    categoryColors: CategoryColors;
    onAdd: () => void;
    onEdit: (job: Job) => void;
    onView: (job: Job) => void;
    onReject: (job: Job) => void;
    /** Saves a change made with one tap. The message describes it. */
    onQuickChange: (job: Job, message: string) => void;
    onDelete: (job: Job) => void;
    onManageCategories: () => void;
}

export const Applications = ({ jobs, filters, setFilters, categoryColors, onAdd, onEdit, onView, onReject, onQuickChange, onDelete, onManageCategories }: ApplicationsProps) => {
    const { search, company, sort } = filters;
    const isPhone = useIsPhone();
    const [columns, setColumns] = useState(readColumns);
    const changeColumns = (next: ColumnKey[]) => {
        setColumns(next);
        localStorage.setItem(STORAGE_KEYS.COLUMNS, JSON.stringify(next));
    };
    const [showColumnSelector, setShowColumnSelector] = useState(false);
    const [showDates, setShowDates] = useState(false);
    const [dates, setDates] = useState({ start: '', end: '' });
    const [statuses, setStatuses] = useState<string[]>([]);
    const [priorities, setPriorities] = useState<string[]>([]);
    const [fitLevels, setFitLevels] = useState<string[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    // Includes chosen ones that are no longer used, so they can be turned off.
    const categoryOptions = [...new Set([...jobs.flatMap(categoriesOf), ...categories])].sort((a, b) => a.localeCompare(b));

    const sortedJobs = useMemo(() => sortJobs(jobs, sort), [jobs, sort]);
    const filteredJobs = useMemo(() => {
        const term = search.toLowerCase();
        return sortedJobs.filter(job => (!company || job.company === company)
            && (job.role.toLowerCase().includes(term) || job.company.toLowerCase().includes(term))
            && (statuses.length === 0 || statuses.includes(job.status))
            && (priorities.length === 0 || priorities.includes(job.priority))
            && (categories.length === 0 || categoriesOf(job).some(c => categories.includes(c)))
            && (fitLevels.length === 0 || fitLevels.includes(getFitLevelLabel(job.fitLevel)))
            && (!dates.start || job.dateApplied >= dates.start)
            && (!dates.end || job.dateApplied <= dates.end));
    }, [sortedJobs, search, company, statuses, priorities, fitLevels, categories, dates]);

    const activeFilters = [search, company, statuses.length, priorities.length, fitLevels.length, categories.length, dates.start || dates.end].filter(Boolean).length;
    const clearFilters = () => {
        setFilters({ ...filters, search: '', company: '' });
        setStatuses([]);
        setPriorities([]);
        setFitLevels([]);
        setCategories([]);
        setDates({ start: '', end: '' });
    };

    // Changing the filters starts again at page 1.
    const filterKey = JSON.stringify([search, company, statuses, priorities, fitLevels, categories, dates]);
    const [lastFilterKey, setLastFilterKey] = useState(filterKey);
    const [chosenPage, setChosenPage] = useState(1);
    if (filterKey !== lastFilterKey) {
        setLastFilterKey(filterKey);
        setChosenPage(1);
    }
    const totalPages = Math.ceil(filteredJobs.length / APP_CONFIG.ITEMS_PER_PAGE);
    const page = Math.max(1, Math.min(chosenPage, totalPages));
    const pageJobs = filteredJobs.slice((page - 1) * APP_CONFIG.ITEMS_PER_PAGE, page * APP_CONFIG.ITEMS_PER_PAGE);

    const quickReject = (job: Job) => {
        if (confirm(`Close "${job.role}" at ${job.company} as ${CLOSE_REASONS.REJECTED} today?`)) onReject(job);
    };

    const cells: Record<ColumnKey, (job: Job) => ReactNode> = {
        company: job => <strong>{job.company}</strong>,
        role: job => (
            <div className="flex-center-gap">
                <button className="icon-btn" title="View" aria-label="View" onClick={() => onView(job)}><Eye /></button>
                {job.url ? <ExternalLink href={job.url}>{job.role}&nbsp;<span className="link-arrow">↗</span></ExternalLink> : job.role}
            </div>
        ),
        status: job => <StatusBadge status={job.status} />,
        categories: job => <CategoryList categories={job.categories} categoryColors={categoryColors} />,
        priority: job => <PriorityBadge priority={job.priority} />,
        fitLevel: job => getFitLevelLabel(job.fitLevel),
        dateApplied: job => (job.dateApplied ? <div className="flex-center-gap"><AgeDot job={job} /> {formatDate(job.dateApplied)}</div>
            : job.status === JOB_STATUSES.SAVED && shownDate(job) ? <span className="text-(--text-tertiary)">Saved {formatDate(shownDate(job))}</span> : '-'),
        salary: job => job.salary || '-',
        closeReason: job => job.closeReason || '-',
        progression: job => (job.status === JOB_STATUSES.SAVED ? '-' : job.progression),
        followUp: job => formatDate(job.followUp) || '-',
        notes: job => job.notes || '-',
        resumeUrl: job => (job.resumeUrl ? <ExternalLink href={job.resumeUrl}><FileText />&nbsp;View</ExternalLink> : '-'),
        coverLetterUrl: job => (job.coverLetterUrl ? <ExternalLink href={job.coverLetterUrl}><FileText />&nbsp;View</ExternalLink> : '-'),
    };
    const cellClass: Partial<Record<ColumnKey, string>> = { notes: 'notes-cell' };
    const visibleColumns = COLUMN_KEYS.filter(key => columns.includes(key));

    return (
        <div>
            <div className="page-header">
                <div className="page-title-group"><h1 className="page-title">Applications</h1><span className="text-tertiary-sm">{filteredJobs.length === jobs.length ? `${jobs.length} ${jobs.length === 1 ? 'application' : 'applications'}` : `${filteredJobs.length} of ${jobs.length}`}</span></div>
                <div className="page-controls">{!isPhone && <button className="btn" onClick={onAdd}>Add application</button>}</div>
            </div>
            <div className="action-bar mt-4">
                <div className="filters-section" style={{ flex: 1 }}>
                    <FilterRow activeCount={activeFilters} onClear={clearFilters}
                        search={<SearchBox placeholder="Search applications by role or company" value={search} onChange={value => setFilters({ ...filters, search: value })} />}>
                        {company && (
                            <div className="filter-pill">
                                <span>Company: <strong>{company}</strong></span>
                                <button onClick={() => setFilters({ ...filters, company: '' })} aria-label="Show all companies" className="filter-pill-remove">×</button>
                            </div>
                        )}
                        <MultiSelect allLabel="All statuses" label="Status" options={STATUSES} selected={statuses} onChange={setStatuses} />
                        <MultiSelect allLabel="All categories" label="Category" options={categoryOptions} selected={categories} onChange={setCategories} />
                        <MultiSelect allLabel="All priorities" label="Priority" options={PRIORITIES} selected={priorities} onChange={setPriorities} />
                        {columns.includes('fitLevel') && <MultiSelect allLabel="All fit levels" label="Fit level" options={[FIT_LEVELS.HIGH, FIT_LEVELS.MEDIUM, FIT_LEVELS.LOW, FIT_LEVELS.UNSET].map(l => l.label)} selected={fitLevels} onChange={setFitLevels} />}
                        <button className={`advanced-filters-toggle ${showDates ? 'active' : ''}`} aria-expanded={showDates} onClick={() => setShowDates(!showDates)}><Calendar /> Date applied</button>
                    </FilterRow>
                </div>
                {!isPhone && <button className="btn btn-secondary" aria-expanded={showColumnSelector} onClick={() => setShowColumnSelector(!showColumnSelector)}><Settings /> Columns</button>}
            </div>
            {showDates && (
                <div className="advanced-filters-panel">
                    <div className="grid-responsive">
                        <Input label="Date from" type="date" value={dates.start} onChange={e => setDates({ ...dates, start: e.target.value })} />
                        <Input label="Date to" type="date" value={dates.end} onChange={e => setDates({ ...dates, end: e.target.value })} />
                    </div>
                </div>
            )}
            {showColumnSelector && !isPhone && (
                <div className="column-selector-panel">
                    <h4 className="panel-title">Visible columns</h4>
                    <div className="grid-columns">
                        {COLUMN_KEYS.map(key => (
                            <label key={key} className="column-selector-item">
                                <input type="checkbox" className="checkbox-input" checked={columns.includes(key)} onChange={e => changeColumns(e.target.checked ? [...columns, key] : columns.filter(c => c !== key))} />
                                <span>{COLUMNS[key]}</span>
                            </label>
                        ))}
                    </div>
                </div>
            )}
            {filteredJobs.length === 0 ? (
                <div className="empty-state"><div className="empty-state-icon">🔍</div><h3>No applications. Let's change that!</h3><p>Add an application or adjust your filters</p></div>
            ) : (
                <>
                    {isPhone ? <PhoneList jobs={pageJobs} onView={onView} /> : <div className="table-container">
                        <table className="table">
                            <thead>
                                <tr>
                                    {visibleColumns.map(key => (key === 'categories'
                                        ? <th key={key}><div className="sortable-header-content">Categories<button onClick={onManageCategories} title="Manage categories" aria-label="Manage categories" className="btn-icon-text"><Settings /></button></div></th>
                                        : UNSORTABLE.includes(key) ? <th key={key}>{COLUMNS[key]}</th>
                                        : <th key={key} onClick={() => setFilters({ ...filters, sort: nextSort(sort, key, key === 'fitLevel' ? 'desc' : 'asc') })} className="sortable-header">{COLUMNS[key]}{sortIcon(sort, key)}</th>))}
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pageJobs.map(job => (
                                    <tr key={job.id}>
                                        {visibleColumns.map(key => <td key={key} className={cellClass[key]}>{cells[key](job)}</td>)}
                                        <td>
                                            <div className="flex-gap">
                                                <Tooltip text="Edit"><button className="icon-btn" onClick={() => onEdit(job)}><Pencil /></button></Tooltip>
                                                {job.status === JOB_STATUSES.SAVED ? (
                                                    <>
                                                        <Tooltip text="Mark as applied today"><button className="icon-btn" onClick={() => onQuickChange(withStatus(job, JOB_STATUSES.APPLIED), `${job.company} marked as applied`)}><Send /></button></Tooltip>
                                                        <Tooltip text="Not interested"><button className="icon-btn" onClick={() => onQuickChange(withClosed(job, CLOSE_REASONS.NOT_PURSUED), `${job.company} closed as ${CLOSE_REASONS.NOT_PURSUED}`)}><Ban /></button></Tooltip>
                                                    </>
                                                ) : <Tooltip text="Close as rejected today"><button className="icon-btn" onClick={() => quickReject(job)}><Ban /></button></Tooltip>}
                                                <Tooltip text="Delete"><button className="icon-btn danger" onClick={() => onDelete(job)}><Trash2 /></button></Tooltip>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>}
                    {totalPages > 1 && <Pagination page={page} totalPages={totalPages} totalItems={filteredJobs.length} onChange={setChosenPage} />}
                </>
            )}
        </div>
    );
};
