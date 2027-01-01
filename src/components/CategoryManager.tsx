import { useState } from 'react';
import { NO_CATEGORY } from '../lib/constants';
import { getCategoryColor } from '../lib/labels';
import type { CategoryColors, CompaniesByCategory } from '../types';
import { Tooltip } from './Common';
import { Modal } from './Modal';

const DEFAULT_COLOR = '#3b82f6';
const headingStyle = { marginBottom: '1rem', fontSize: '0.95rem', fontWeight: 600 };

interface CategoryManagerProps {
    companies: CompaniesByCategory;
    categoryColors: CategoryColors;
    onAdd: (name: string, color: string) => void;
    onUpdate: (oldName: string, newName: string, color: string) => void;
    onDelete: (name: string) => void;
    onClose: () => void;
}

export const CategoryManager = ({ companies, categoryColors, onAdd, onUpdate, onDelete, onClose }: CategoryManagerProps) => {
    const categories = Object.keys(companies).sort();
    const [name, setName] = useState('');
    const [color, setColor] = useState(DEFAULT_COLOR);
    const [editing, setEditing] = useState<{ category: string; name: string; color: string } | null>(null);

    const add = () => {
        const newName = name.trim();
        if (!newName) return;
        if (categories.includes(newName)) { alert('Category already exists'); return; }
        onAdd(newName, color);
        setName('');
        setColor(DEFAULT_COLOR);
    };
    const save = () => {
        const newName = editing?.name.trim();
        if (!editing || !newName) return;
        if (newName !== editing.category && categories.includes(newName)) { alert('Category name already exists'); return; }
        onUpdate(editing.category, newName, editing.color);
        setEditing(null);
    };
    const remove = (category: string) => {
        if (confirm(`Delete category "${category}"? Companies in this category will be moved to "${NO_CATEGORY}".`)) onDelete(category);
    };

    return (
        <Modal title="Manage categories" onClose={onClose}>
            <div className="modal-body modal-body-scrollable">
                <div className="category-manager-add">
                    <h3 style={headingStyle}>Add new category</h3>
                    <div className="category-manager-row">
                        <input type="text" placeholder="Category name" aria-label="Category name" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} className="category-manager-input" autoFocus />
                        <Tooltip text="Choose category color"><input type="color" value={color} onChange={e => setColor(e.target.value)} className="category-manager-color" /></Tooltip>
                        <button onClick={add} className="btn btn-nowrap">Add</button>
                    </div>
                </div>
                <div>
                    <h3 style={headingStyle}>Categories ({categories.length})</h3>
                    {categories.length === 0 ? <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No categories yet</p> : (
                        <div className="category-list">
                            {categories.map(category => {
                                const count = companies[category].length;
                                const isFixed = category === NO_CATEGORY;
                                if (editing?.category === category) return (
                                    <div key={category} className="category-list-item">
                                        <div className="category-edit-container">
                                            <input type="text" aria-label={`New name for ${category}`} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} onKeyDown={e => e.key === 'Enter' && save()} className="category-manager-input category-edit-input" autoFocus />
                                            <input type="color" aria-label={`Color for ${category}`} value={editing.color} onChange={e => setEditing({ ...editing, color: e.target.value })} className="color-picker-sm" title="Choose color" />
                                        </div>
                                        <div className="flex-gap-2"><button onClick={save} className="btn-xs primary">Save</button><button onClick={() => setEditing(null)} className="btn-xs secondary">Cancel</button></div>
                                    </div>
                                );
                                return (
                                    <div key={category} className="category-list-item">
                                        <div className="flex-center"><div className="category-dot" style={{ backgroundColor: getCategoryColor(category, categoryColors) }}></div><div><span className="font-medium">{category}</span><span className="text-sm-secondary">({count} {count === 1 ? 'company' : 'companies'})</span></div></div>
                                        <div className="flex-gap-2">
                                            <button onClick={() => setEditing({ category, name: category, color: categoryColors[category] || DEFAULT_COLOR })} disabled={isFixed} title={isFixed ? "Can't edit default category" : ''} className={`btn-xs secondary ${isFixed ? 'btn-disabled-look' : ''}`}>Edit</button>
                                            <button onClick={() => remove(category)} disabled={isFixed} title={isFixed ? "Can't delete default category" : ''} className={`btn-xs danger-light ${isFixed ? 'btn-disabled-look' : ''}`}>Delete</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
            <div className="modal-footer"><button className="btn" onClick={onClose}>Close</button></div>
        </Modal>
    );
};
