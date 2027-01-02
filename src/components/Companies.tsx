import { CirclePlus, EyeOff, Lightbulb, Pencil, Settings } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useIsPhone } from '../hooks/useMediaQuery';
import { FIT_LEVELS, NO_CATEGORY } from '../lib/constants';
import { compareFitLevels, getFitLevelLabel } from '../lib/labels';
import type { CategoryColors, CompaniesByCategory, Company, Job, SortConfig } from '../types';
import { CategoryList, ExternalLink, Tooltip } from './Common';
import { Dropdown, FilterRow, ListCard, MultiSelect, nextSort, SearchBox, sortIcon } from './Table';

const APPLIED_FILTERS = { all: 'All companies', applied: 'Applied', 'not-applied': 'Not applied' };
type AppliedFilter = keyof typeof APPLIED_FILTERS;
type SortKey = 'company' | 'category' | 'fitLevel' | 'applications';
const NEW_CATEGORY = '\0new';

const BulkCategoryPanel = ({ count, categories, onApply, onCancel }: { count: number; categories: string[]; onApply: (category: string) => void; onCancel: () => void }) => {
    const [choice, setChoice] = useState('');
    const [newName, setNewName] = useState('');
    const category = choice === NEW_CATEGORY ? newName.trim() : choice;
    return (
        <div className="bulk-edit-panel">
            <h3 className="panel-title">Change category for {count} companies</h3>
            <div className="flex-gap items-end">
                <div className="flex-1">
                    <label className="filter-label" htmlFor="bulk-category">Category</label>
                    <select id="bulk-category" value={choice} onChange={e => setChoice(e.target.value)} className="form-select">
                        <option value="">Select category...</option>
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                        <option value={NEW_CATEGORY}>Create new category</option>
                    </select>
                </div>
                {choice === NEW_CATEGORY && (
                    <div className="flex-1">
                        <label className="filter-label" htmlFor="bulk-new-category">New category name</label>
                        <input id="bulk-new-category" type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g., AI/ML" className="form-input" />
                    </div>
                )}
                <button onClick={() => onApply(category)} disabled={!category} className="btn">Apply</button>
                <button onClick={onCancel} className="btn btn-secondary">Cancel</button>
            </div>
        </div>
    );
};

interface CompaniesProps {
    companies: CompaniesByCategory;
    jobs: Job[];
    hidden: string[];
    categoryColors: CategoryColors;
    onAdd: () => void;
    onEdit: (company: Company) => void;
    onAddJob: (company: Company) => void;
    onViewJobs: (name: string) => void;
    onHide: (names: string[]) => void;
    onUnhide: (name: string) => void;
    onSetCategory: (names: string[], category: string) => void;
    onManageCategories: () => void;
}

export const Companies = ({ companies, jobs, hidden, categoryColors, onAdd, onEdit, onAddJob, onViewJobs, onHide, onUnhide, onSetCategory, onManageCategories }: CompaniesProps) => {
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState<SortConfig<SortKey>>({ key: 'company', direction: 'asc' });
    const isPhone = useIsPhone();
    const [showHidden, setShowHidden] = useState(false);
    const [categories, setCategories] = useState<string[]>([]);
    const [fitLevels, setFitLevels] = useState<string[]>([]);
    const [applied, setApplied] = useState<AppliedFilter>('all');
    const [selected, setSelected] = useState<string[]>([]);
    const [showBulkCategory, setShowBulkCategory] = useState(false);

    const allCategories = Object.keys(companies).sort();
    const jobCounts = useMemo(() => {
        const counts = new Map<string, number>();
        for (const job of jobs) counts.set(job.company, (counts.get(job.company) ?? 0) + 1);
        return counts;
    }, [jobs]);
    const appliedTo = new Set(jobs.filter(job => job.dateApplied).map(job => job.company));
    const countFor = (company: Company) => jobCounts.get(company.name) ?? 0;

    const unique = [...new Map(Object.values(companies).flat().map(c => [c.name, c])).values()];
    const filtered = unique.filter(company => (showHidden || !hidden.includes(company.name))
        && company.name.toLowerCase().includes(search.toLowerCase())
        && (categories.length === 0 || company.categories.some(c => categories.includes(c)))
        && (applied === 'all' || appliedTo.has(company.name) === (applied === 'applied'))
        && (fitLevels.length === 0 || fitLevels.includes(getFitLevelLabel(company.fitLevel))));

    const compare = (a: Company, b: Company) => {
        const sign = sort.direction === 'asc' ? 1 : -1;
        switch (sort.key) {
            case 'company': return sign * a.name.toLowerCase().localeCompare(b.name.toLowerCase());
            case 'category': return sign * a.categories.join(', ').toLowerCase().localeCompare(b.categories.join(', ').toLowerCase());
            case 'applications': return sign * (countFor(a) - countFor(b));
            case 'fitLevel': return compareFitLevels(a.fitLevel, b.fitLevel, sort.direction);
        }
    };
    const shown = filtered.sort(compare);
    const allSelected = shown.length > 0 && shown.every(c => selected.includes(c.name));

    const sortableHeader = (key: SortKey) => ({
        className: 'sortable-header',
        onClick: () => setSort(nextSort(sort, key, key === 'fitLevel' ? 'desc' : 'asc')),
    });
    const clearSelection = () => { setSelected([]); setShowBulkCategory(false); };

    return (
        <div>
            <div className="page-header">
                <div className="page-title-group"><h1 className="page-title">Target companies</h1><span className="text-tertiary-sm">{shown.length} {shown.length === 1 ? 'company' : 'companies'}</span>{selected.length > 0 && <span className="text-accent-sm font-medium ml-2">({selected.length} selected)</span>}</div>
                <div className="page-controls"><label className="checkbox-label"><input type="checkbox" checked={showHidden} onChange={e => setShowHidden(e.target.checked)} className="checkbox-input" />Show hidden ({hidden.length})</label>{!isPhone && <button className="btn" onClick={onAdd}>Add company</button>}</div>
            </div>
            {selected.length > 0 && (
                <div className="bulk-actions-bar">
                    <div className="bulk-selection-info"><span className="font-medium">{selected.length} companies selected</span><button onClick={clearSelection} className="bulk-clear-btn">Clear selection</button></div>
                    <div className="flex-gap">
                        <button onClick={() => setShowBulkCategory(!showBulkCategory)} className="bulk-action-btn">Change category</button>
                        <button onClick={() => { if (confirm(`Hide ${selected.length} selected companies?`)) { onHide(selected); clearSelection(); } }} className="bulk-action-btn secondary">Hide</button>
                    </div>
                </div>
            )}
            {selected.length > 0 && showBulkCategory && (
                <BulkCategoryPanel count={selected.length} categories={allCategories} onCancel={() => setShowBulkCategory(false)}
                    onApply={category => { onSetCategory(selected, category); clearSelection(); }} />
            )}
            <div className="action-bar mb-8">
                <div className="flex-1">
                    <FilterRow activeCount={[search, categories.length, fitLevels.length, applied !== 'all'].filter(Boolean).length} onClear={() => { setSearch(''); setCategories([]); setFitLevels([]); setApplied('all'); }}
                        search={<SearchBox placeholder="Search companies..." value={search} onChange={setSearch} />}>
                    <MultiSelect allLabel="All categories" label="Categories" options={allCategories} selected={categories} onChange={setCategories}
                        action={close => <button onClick={() => { close(); onManageCategories(); }} title="Manage categories" aria-label="Manage categories" className="dropdown-action-btn w-9 flex-center justify-center mb-0"><Settings /></button>} />
                    <MultiSelect allLabel="All fit levels" label="Fit level" options={[FIT_LEVELS.HIGH, FIT_LEVELS.MEDIUM, FIT_LEVELS.LOW, FIT_LEVELS.UNSET].map(l => l.label)} selected={fitLevels} onChange={setFitLevels} />
                    <Dropdown label={applied === 'all' ? 'Applied or not' : APPLIED_FILTERS[applied]}>
                        {close => (Object.keys(APPLIED_FILTERS) as AppliedFilter[]).map(option => (
                            <label key={option} className="dropdown-item" style={{ background: applied === option ? 'var(--bg-hover)' : 'transparent' }}>
                                <input type="radio" name="applied-filter" checked={applied === option} onChange={() => { setApplied(option); close(); }} className="checkbox-input" /><span>{APPLIED_FILTERS[option]}</span>
                            </label>
                        ))}
                    </Dropdown>
                    </FilterRow>
                </div>
            </div>
            {shown.length === 0 ? (
                <div className="empty-state"><div className="empty-state-icon">🔍</div><h3>No companies found</h3><p>Try adjusting your search</p></div>
            ) : isPhone ? (
                <ul className="flex list-none flex-col gap-3" aria-label="Companies">
                    {shown.map(company => (
                        <ListCard key={company.name}>
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <strong><ExternalLink href={company.url}>{company.name} ↗</ExternalLink></strong>
                                    <div className="mt-1 text-sm text-(--text-secondary)">
                                        {[company.categories.filter(c => c !== NO_CATEGORY).join(', '), company.fitLevel && `${getFitLevelLabel(company.fitLevel)} fit`].filter(Boolean).join(' · ') || 'No category'}
                                    </div>
                                    {countFor(company) > 0 && <button onClick={() => onViewJobs(company.name)} className="btn-link mt-2 text-sm">{countFor(company)} {countFor(company) === 1 ? 'application' : 'applications'}</button>}
                                </div>
                                <button className="icon-btn" aria-label={`Edit ${company.name}`} onClick={() => onEdit(company)}><Pencil /></button>
                            </div>
                        </ListCard>
                    ))}
                </ul>
            ) : (
                <div className="table-container">
                    <table className="table">
                        <thead>
                            <tr>
                                <th style={{ width: '40px' }}><Tooltip text={allSelected ? 'Deselect all' : 'Select all'}><input type="checkbox" checked={allSelected} onChange={e => setSelected(e.target.checked ? shown.map(c => c.name) : [])} className="checkbox-input" /></Tooltip></th>
                                <th {...sortableHeader('company')}>Company{sortIcon(sort, 'company')}</th>
                                <th {...sortableHeader('category')}><div className="sortable-header-content">Category{sortIcon(sort, 'category')}<button onClick={e => { e.stopPropagation(); onManageCategories(); }} title="Manage categories" aria-label="Manage categories" className="btn-icon-text"><Settings /></button></div></th>
                                <th {...sortableHeader('fitLevel')}><Tooltip text="Fit level reflects how well this company tends to match your goals based on role availability, location, hiring patterns, or past experience. It's subjective and can change over time.">Fit level{sortIcon(sort, 'fitLevel')}</Tooltip></th>
                                <th {...sortableHeader('applications')}>Applications{sortIcon(sort, 'applications')}</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {shown.map(company => {
                                const { name } = company;
                                const isHidden = hidden.includes(name);
                                return (
                                    <tr key={name} className={isHidden ? 'row-hidden' : ''}>
                                        <td><input type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(name)} onChange={e => setSelected(e.target.checked ? [...selected, name] : selected.filter(n => n !== name))} className="checkbox-input" /></td>
                                        <td><ExternalLink href={company.url}>{name}&nbsp;<span style={{ fontSize: '0.85em', marginLeft: '0.25rem' }}>↗</span></ExternalLink></td>
                                        <td><CategoryList categories={company.categories} categoryColors={categoryColors} /></td>
                                        <td><span style={{ fontSize: '0.875rem', fontWeight: company.fitLevel === 3 ? 600 : 400, opacity: company.fitLevel === 1 ? 0.7 : 1 }}>{getFitLevelLabel(company.fitLevel)}</span></td>
                                        <td>{countFor(company) > 0
                                            ? <button onClick={() => onViewJobs(name)} aria-label={`View ${countFor(company)} applications to ${name}`} style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', textDecoration: 'underline', fontSize: 'inherit', padding: 0 }}>{countFor(company)}</button>
                                            : <span style={{ color: '#6b7280' }}>0</span>}</td>
                                        <td>
                                            {isHidden ? (
                                                <Tooltip text="Unhide company"><button className="icon-btn warning" onClick={() => onUnhide(name)} style={{ marginRight: '0.5rem' }}><Lightbulb /></button></Tooltip>
                                            ) : (
                                                <>
                                                    <Tooltip text={`Add application to ${name}`}><button className="icon-btn" onClick={() => onAddJob(company)} style={{ marginRight: '0.5rem' }}><CirclePlus /></button></Tooltip>
                                                    <Tooltip text="Hide company"><button className="icon-btn" onClick={() => { if (confirm(`Hide ${name} from this list?`)) onHide([name]); }} style={{ marginRight: '0.5rem' }}><EyeOff /></button></Tooltip>
                                                </>
                                            )}
                                            <Tooltip text="Edit company"><button className="icon-btn" onClick={() => onEdit(company)}><Pencil /></button></Tooltip>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};
