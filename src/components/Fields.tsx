/** Form fields that save typing. */
import { useId, useState } from 'react';
import type { ComponentProps } from 'react';
import { addDays, todayString } from '../lib/dates';
import { formatSalary, parseSalary, SALARY_STEPS } from '../lib/salary';
import { Field, Input } from './Common';

/** A text box that suggests values used before. */
export const SuggestInput = ({ suggestions, ...props }: ComponentProps<typeof Input> & { suggestions: string[] }) => {
    const listId = useId();
    return (
        <>
            <Input list={listId} autoComplete="off" {...props} />
            <datalist id={listId}>{suggestions.map(value => <option key={value} value={value} />)}</datalist>
        </>
    );
};

/** Picks a range in steps, or takes any text. */
export const SalaryField = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => {
    const range = parseSalary(value);
    const [wantsExact, setWantsExact] = useState(false);
    // The lists can't show every amount, and one can be filled in from elsewhere at any time.
    const isExact = wantsExact || range === null;
    const min = range?.min ?? null;
    const max = range?.max ?? null;
    const toggle = () => {
        if (isExact && !range) onChange('');
        setWantsExact(!isExact);
    };
    const toNumber = (text: string) => (text ? Number(text) : null);

    return (
        <div className="form-group" role="group" aria-label="Salary">
            <div className="category-selector-header">
                <label className="mb-0">Salary range</label>
                <button type="button" className="btn-text-action" onClick={toggle}>{isExact ? 'Pick a range' : 'Type exact amount'}</button>
            </div>
            {isExact ? (
                <input type="text" aria-label="Salary" placeholder="e.g., $152,500 or $75/hr" value={value} onChange={e => { setWantsExact(true); onChange(e.target.value); }} />
            ) : (
                <div className="grid grid-cols-2 gap-2">
                    <select aria-label="Lowest salary" value={min ?? ''} onChange={e => {
                        const newMin = toNumber(e.target.value);
                        onChange(formatSalary({ min: newMin, max: max !== null && newMin !== null && max < newMin ? newMin : max }));
                    }}>
                        <option value="">From...</option>
                        {SALARY_STEPS.map(step => <option key={step} value={step}>${step}k</option>)}
                    </select>
                    <select aria-label="Highest salary" value={max ?? ''} onChange={e => onChange(formatSalary({ min, max: toNumber(e.target.value) }))}>
                        <option value="">To...</option>
                        {SALARY_STEPS.filter(step => step >= (min ?? 0)).map(step => <option key={step} value={step}>${step}k</option>)}
                    </select>
                </div>
            )}
        </div>
    );
};

const FOLLOW_UP_CHOICES = [{ label: '3 days', days: 3 }, { label: '1 week', days: 7 }, { label: '2 weeks', days: 14 }];

export const FollowUpField = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <Field label="Remind me on">
        {id => (
            <>
                <input id={id} type="date" value={value} onChange={e => onChange(e.target.value)} />
                <div className="mt-2 flex flex-wrap gap-2">
                    {FOLLOW_UP_CHOICES.map(({ label, days }) => (
                        <button key={days} type="button" className="btn-xs secondary" onClick={() => onChange(addDays(todayString(), days))}>{label}</button>
                    ))}
                    {value && <button type="button" className="btn-xs secondary" onClick={() => onChange('')}>Clear</button>}
                </div>
            </>
        )}
    </Field>
);
