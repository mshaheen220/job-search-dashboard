import { CircleQuestionMark, Phone, Users, Video } from 'lucide-react';
import { cloneElement, Component, isValidElement, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { FIT_LEVELS, INTERVIEW_FORMATS } from '../lib/constants';
import { getCategoryColor, getFitLevelLabel, getFitLevelValue, isVideoFormat, tint } from '../lib/labels';
import type { CategoryColors } from '../types';

export const StatusBadge = ({ status }: { status: string }) => (
    <span className={`status-badge status-${status.toLowerCase().replace(/\s+/g, '-')}`}>{status}</span>
);

export const PriorityBadge = ({ priority }: { priority: string }) => (
    <span className={`priority-badge priority-${priority.toLowerCase().replace(/\s+/g, '')}`}>{priority}</span>
);

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
    state: { error: Error | null } = { error: null };

    static getDerivedStateFromError(error: Error) {
        return { error };
    }

    componentDidCatch(error: Error) {
        console.error('Something went wrong while drawing the page:', error);
    }

    render() {
        const { error } = this.state;
        if (!error) return this.props.children;
        return (
            <div className="error-boundary-container">
                <h1 className="error-title">Something went wrong</h1>
                <p>Error: {error.message}</p>
                <button onClick={() => window.location.reload()} className="error-reload-btn">Reload Page</button>
                <pre className="error-stack">{error.stack}</pre>
            </div>
        );
    }
}

/** A label and its control, connected for screen readers. */
export const Field = ({ label, children }: { label: string; children: (id: string) => ReactNode }) => {
    const id = useId();
    return <div className="form-group"><label htmlFor={id}>{label}</label>{children(id)}</div>;
};

export const Input = ({ label, type = 'text', ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => (
    <Field label={label}>{id => <input id={id} type={type} {...props} />}</Field>
);

export const Select = ({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) => (
    <Field label={label}>{id => <select id={id} {...props}>{children}</select>}</Field>
);

export const Options = ({ values }: { values: string[] }) => values.map(value => <option key={value} value={value}>{value}</option>);

export const FitLevelSelect = ({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) => (
    <Select label="Fit Level" value={getFitLevelLabel(value)} onChange={e => onChange(getFitLevelValue(e.target.value))} className="fit-level-select">
        <Options values={Object.values(FIT_LEVELS).map(level => level.label)} />
    </Select>
);

/** Shows a tooltip on hover. A control without its own accessible name is given the same text. */
export const Tooltip = ({ text, children, style }: { text: string; children: ReactNode; style?: CSSProperties }) => {
    const [position, setPosition] = useState<CSSProperties | null>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);

    const show = () => {
        const rect = wrapperRef.current?.getBoundingClientRect();
        if (!rect) return;
        const left = rect.left + rect.width / 2;
        setPosition(rect.top < 40
            ? { left, top: rect.bottom + 8, transform: 'translate(-50%, 0)' }
            : { left, top: rect.top - 8, transform: 'translate(-50%, -100%)' });
    };

    return (
        <div ref={wrapperRef} className="tooltip-wrapper" onMouseEnter={show} onMouseLeave={() => setPosition(null)}
            style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', ...style }}>
            {isValidElement<{ 'aria-label'?: string }>(children) ? cloneElement(children, { 'aria-label': children.props['aria-label'] ?? text }) : children}
            {position && text && createPortal(
                <div className="tooltip-popup" style={{ position: 'fixed', margin: 0, bottom: 'auto', zIndex: 10000, ...position }}>{text}</div>,
                document.body,
            )}
        </div>
    );
};

/** Lets a list grow past its height limit, offering a toggle only when something is cut off. */
function useExpandable(items: unknown) {
    const [expanded, setExpanded] = useState(false);
    const [overflows, setOverflows] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const element = ref.current;
        if (element && !expanded) setOverflows(element.scrollHeight > element.clientHeight);
    }, [items, expanded]);
    return { ref, expanded, showToggle: overflows || expanded, toggle: () => setExpanded(e => !e) };
}

export const CategoryList = ({ categories, categoryColors }: { categories: string[]; categoryColors: CategoryColors }) => {
    const { ref, expanded, showToggle, toggle } = useExpandable(categories);
    return (
        <div className="category-list-container">
            <div ref={ref} className="category-list-wrapper" style={{ maxHeight: expanded ? 'none' : '60px' }}>
                {categories.map(category => {
                    const color = getCategoryColor(category, categoryColors);
                    return <span key={category} className="category-pill" style={{ backgroundColor: tint(color), color, border: `1px solid ${color}` }}>{category}</span>;
                })}
            </div>
            {showToggle && <button onClick={toggle} className="show-more-btn">{expanded ? 'Show less' : 'Show more'}</button>}
        </div>
    );
};

interface CategorySelectorProps {
    allCategories: string[];
    selected: string[];
    categoryColors: CategoryColors;
    onChange: (categories: string[]) => void;
    /** Called with the color of a newly created category, which is also selected. */
    onCreate: (name: string, color: string) => void;
}

const DEFAULT_NEW_COLOR = '#3b82f6';

export const CategorySelector = ({ allCategories, selected, categoryColors, onChange, onCreate }: CategorySelectorProps) => {
    const [newName, setNewName] = useState('');
    const [newColor, setNewColor] = useState(DEFAULT_NEW_COLOR);
    const { ref, expanded, showToggle, toggle } = useExpandable(allCategories);

    const handleAdd = () => {
        const name = newName.trim();
        if (!name) return;
        if (!allCategories.includes(name)) onCreate(name, newColor);
        if (!selected.includes(name)) onChange([...selected, name]);
        setNewName('');
        setNewColor(DEFAULT_NEW_COLOR);
    };

    return (
        <div className="form-group" role="group" aria-label="Categories">
            <div className="category-selector-header">
                <label className="mb-0">Categories</label>
                <button type="button" onClick={() => onChange([])} className="clear-btn">Clear</button>
            </div>
            <div ref={ref} className="category-selector-wrapper" style={{ maxHeight: expanded ? 'none' : '85px' }}>
                {allCategories.map(category => {
                    const isSelected = selected.includes(category);
                    const color = getCategoryColor(category, categoryColors);
                    return (
                        <button
                            type="button"
                            key={category}
                            onClick={() => onChange(isSelected ? selected.filter(c => c !== category) : [...selected, category])}
                            className="category-selector-btn"
                            aria-pressed={isSelected}
                            style={{
                                borderColor: color,
                                ...(isSelected && { boxShadow: `inset 0 0 0 1px ${color}`, background: tint(color), color }),
                            }}
                        >
                            <span className="category-selector-mark" aria-hidden="true" style={{ color }}>{isSelected ? '✓' : '●'}</span>
                            {category}
                        </button>
                    );
                })}
            </div>
            {showToggle && <button type="button" onClick={toggle} className="show-more-btn-lg">{expanded ? 'Show less' : 'Show more'}</button>}
            <div className="category-add-row">
                <input type="text" aria-label="New category name" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Or create new category..." className="flex-1"
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(); } }} />
                {newName && <Tooltip text="Choose category color"><input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="color-picker-btn" /></Tooltip>}
                <button type="button" onClick={handleAdd} className="btn btn-sm" disabled={!newName.trim()}>Add</button>
            </div>
        </div>
    );
};

/** Text with its web addresses turned into links. */
export const Linkify = ({ text }: { text: string }) => text.split(/((?:https?:\/\/|www\.)\S+)/g).map((part, i) => (
    i % 2 === 0 ? part : <a key={i} href={part.startsWith('http') ? part : `http://${part}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'underline' }}>{part}</a>
));

export const FormatIcon = ({ format, size }: { format: string; size: string }) => {
    const Icon = format === INTERVIEW_FORMATS.IN_PERSON ? Users
        : format === INTERVIEW_FORMATS.PHONE ? Phone
        : isVideoFormat(format) ? Video : CircleQuestionMark;
    return <Tooltip text={format}><span role="img" style={{ cursor: 'help', fontSize: size }}><Icon /></span></Tooltip>;
};

export const ExternalLink = ({ href, className = 'link', children }: { href: string; className?: string; children: ReactNode }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
);
