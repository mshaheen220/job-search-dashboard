/** Filter and sort controls shared by the tables. */
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useIsPhone } from '../hooks/useMediaQuery';
import { usePopover } from '../hooks/usePopover';
import type { SortConfig } from '../types';

export const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => (
    <div className="search-container">
        <input type="text" className="search-input" placeholder={placeholder} aria-label={placeholder} value={value} onChange={e => onChange(e.target.value)} />
        {value && <button className="clear-search" aria-label="Clear search" onClick={() => onChange('')}>×</button>}
    </div>
);

export const Dropdown = ({ label, children }: { label: string; children: (close: () => void) => ReactNode }) => {
    const { ref, isOpen: open, setIsOpen: setOpen } = usePopover();
    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <button className="filter-select filter-select-btn" aria-expanded={open} onClick={() => setOpen(!open)}><span>{label}</span><ChevronDown className="text-(--text-tertiary)" /></button>
            {open && <div className="dropdown-menu" style={{ maxHeight: '300px', overflowY: 'auto' }}>{children(() => setOpen(false))}</div>}
        </div>
    );
};

interface MultiSelectProps {
    /** Shown when nothing is selected, such as "All statuses". */
    allLabel: string;
    /** Shown with the count when something is, such as "Status". */
    label: string;
    options: string[];
    selected: string[];
    onChange: (selected: string[]) => void;
    /** An extra button beside "Clear all". */
    action?: (close: () => void) => ReactNode;
}

export const MultiSelect = ({ allLabel, label, options, selected, onChange, action }: MultiSelectProps) => (
    <Dropdown label={selected.length === 0 ? allLabel : `${label} (${selected.length})`}>
        {close => (
            <>
                {action
                    ? <div className="flex-gap mb-2"><button onClick={() => onChange([])} className="dropdown-action-btn flex-1 mb-0">Clear all</button>{action(close)}</div>
                    : <button onClick={() => onChange([])} className="dropdown-action-btn">Clear all</button>}
                {options.map(option => (
                    <label key={option} className="dropdown-item">
                        <input type="checkbox" className="checkbox-input" checked={selected.includes(option)}
                            onChange={e => onChange(e.target.checked ? [...selected, option] : selected.filter(s => s !== option))} />
                        <span>{option}</span>
                    </label>
                ))}
            </>
        )}
    </Dropdown>
);

export const sortIcon = (sort: SortConfig, key: string) => (sort.key !== key ? ' ⇅' : sort.direction === 'asc' ? ' ↑' : ' ↓');

/** The sort to use after a column heading is clicked. Clicking the current column reverses it. */
export const nextSort = <Key extends string>(sort: SortConfig<Key>, key: Key, first: SortConfig['direction'] = 'asc'): SortConfig<Key> =>
    ({ key, direction: sort.key !== key ? first : sort.direction === 'asc' ? 'desc' : 'asc' });

/** The search box and filters above a list. Phones only show the search until the filters are asked for. */
export const FilterRow = ({ search, activeCount, onClear, children }: { search: ReactNode; activeCount: number; onClear: () => void; children: ReactNode }) => {
    const isPhone = useIsPhone();
    const [isOpen, setIsOpen] = useState(false);
    return (
        <div className="filters-row">
            {search}
            {isPhone && <button className="filter-select" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}><SlidersHorizontal /> Filters{activeCount > 0 && ` (${activeCount})`}</button>}
            {(!isPhone || isOpen) && children}
            {activeCount > 0 && <button onClick={onClear} className="clear-filters-btn">Clear all</button>}
        </div>
    );
};

/** An entry in the lists that replace tables on phones. */
export const ListCard = ({ children }: { children: ReactNode }) => (
    <li className="rounded-xl border border-solid border-(--border-primary) bg-(--bg-secondary) p-4">{children}</li>
);
