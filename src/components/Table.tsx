/** Filter and sort controls shared by the tables. */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SortConfig } from '../types';

export const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => (
    <div className="search-container">
        <input type="text" className="search-input" placeholder={placeholder} aria-label={placeholder} value={value} onChange={e => onChange(e.target.value)} />
        {value && <button className="clear-search" aria-label="Clear search" onClick={() => onChange('')}>×</button>}
    </div>
);

export const Dropdown = ({ label, children }: { label: string; children: (close: () => void) => ReactNode }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const closeOutside = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', closeOutside);
        return () => document.removeEventListener('mousedown', closeOutside);
    }, [open]);
    return (
        <div ref={ref} style={{ position: 'relative' }}>
            <button className="filter-select filter-select-btn" aria-expanded={open} onClick={() => setOpen(!open)}><span>{label}</span><span style={{ fontSize: '0.7rem' }}>▼</span></button>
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
