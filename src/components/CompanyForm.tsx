import { useState } from 'react';
import type { FormEvent } from 'react';
import type { CategoryColors, Company, CompanyDraft } from '../types';
import { CategorySelector, FitLevelSelect, Input } from './Common';
import { Modal } from './Modal';

interface CompanyFormProps {
    /** The company to edit. Left out when adding one. */
    company?: Company;
    allCategories: string[];
    categoryColors: CategoryColors;
    onSave: (draft: CompanyDraft) => void;
    onClose: () => void;
}

export const CompanyForm = ({ company, allCategories, categoryColors, onSave, onClose }: CompanyFormProps) => {
    const [draft, setDraft] = useState<Company>(company ?? { name: '', url: '', categories: [], fitLevel: null });
    const [newCategoryColors, setNewCategoryColors] = useState<CategoryColors>({});
    const [initial] = useState(draft);
    const update = (changes: Partial<Company>) => setDraft(prev => ({ ...prev, ...changes }));

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!draft.name.trim()) { alert('Company name is required'); return; }
        onSave({ ...draft, name: draft.name.trim(), newCategoryColors });
    };

    return (
        <Modal title={company ? 'Edit company' : 'Add company'} onClose={onClose} hasChanges={JSON.stringify(draft) !== JSON.stringify(initial)}>
            <form onSubmit={handleSubmit}>
                <div className="modal-body">
                    <Input label="Company name *" required placeholder="e.g., Acme Corp" value={draft.name} onChange={e => update({ name: e.target.value })} />
                    <Input label={company ? 'Careers page URL' : 'Careers page URL *'} type="url" required={!company} placeholder="https://company.com/careers/jobs" value={draft.url} onChange={e => update({ url: e.target.value })} />
                    <CategorySelector
                        allCategories={[...new Set([...allCategories, ...draft.categories, ...Object.keys(newCategoryColors)])].sort()}
                        selected={draft.categories}
                        categoryColors={{ ...categoryColors, ...newCategoryColors }}
                        onChange={categories => update({ categories })}
                        onCreate={(name, color) => setNewCategoryColors(prev => ({ ...prev, [name]: color }))}
                    />
                    <FitLevelSelect value={draft.fitLevel} onChange={fitLevel => update({ fitLevel })} />
                </div>
                <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn">{company ? 'Save' : 'Add company'}</button></div>
            </form>
        </Modal>
    );
};
