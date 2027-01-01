import { Merge, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { parseBackup } from '../lib/validation';
import type { ParsedBackup } from '../lib/validation';
import { Modal } from './Modal';

export type ImportMode = 'merge' | 'replace';

const Figure = ({ label, value }: { label: string; value: number }) => (
    <div><div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{label}</div><div style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontWeight: 'bold' }}>{value}</div></div>
);

const Preview = ({ backup }: { backup: ParsedBackup }) => {
    const companies = [...new Set((backup.data.jobs ?? []).map(j => j.company))];
    return (
        <div className="preview-box">
            <h3 style={{ color: 'var(--accent-primary)', marginBottom: '1rem' }}>Preview</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <Figure label="Jobs to import" value={backup.totalJobs} />
                <Figure label="Companies" value={Object.keys(backup.data.customCompanies ?? {}).length} />
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.5rem' }}>Backup created: {backup.exportDate ? new Date(backup.exportDate).toLocaleString() : 'Unknown'}</div>
            {companies.length > 0 && (
                <div style={{ marginTop: '1rem' }}><div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '0.5rem' }}>Companies (first 10):</div><div style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>{companies.slice(0, 10).join(', ')}{companies.length > 10 && '...'}</div></div>
            )}
        </div>
    );
};

export const ImportBackup = ({ onImport, onClose }: { onImport: (backup: ParsedBackup, mode: ImportMode) => void; onClose: () => void }) => {
    const [dragActive, setDragActive] = useState(false);
    const [backup, setBackup] = useState<ParsedBackup | null>(null);
    const [mode, setMode] = useState<ImportMode>('replace');

    const readFile = async (file: File | undefined) => {
        if (!file) return;
        if (!file.name.endsWith('.json')) { alert('Please select a JSON backup file'); return; }
        try {
            setBackup(parseBackup(await file.text()));
        } catch (error) {
            alert(`Error reading file: ${(error as Error).message}`);
        }
    };
    const dragHandler = (active: boolean, drop = false) => (e: DragEvent) => {
        e.preventDefault();
        setDragActive(active);
        if (drop) void readFile(e.dataTransfer.files[0]);
    };
    const option = (value: ImportMode, title: ReactNode, description: string) => (
        <label className={`import-option ${mode === value ? 'selected' : ''}`}>
            <input type="radio" name="importMode" value={value} checked={mode === value} onChange={() => setMode(value)} className="radio-input" />
            <div><div className="import-text-title">{title}</div><div className="import-text-desc">{description}</div></div>
        </label>
    );

    return (
        <Modal title="Import backup" onClose={onClose} maxWidth="700px">
            <div className="modal-body">
                {!backup ? (
                    <div style={{ border: `2px dashed ${dragActive ? 'var(--accent-primary)' : 'var(--border-primary)'}`, borderRadius: '8px', padding: '3rem 2rem', textAlign: 'center', background: dragActive ? 'var(--bg-hover)' : 'var(--bg-tertiary)', transition: 'all 0.3s' }}
                        onDragEnter={dragHandler(true)} onDragOver={dragHandler(true)} onDragLeave={dragHandler(false)} onDrop={dragHandler(false, true)}>
                        <div style={{ fontSize: '3rem', marginBottom: '1rem' }} aria-hidden="true">📁</div>
                        <h3 style={{ marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Drop your backup file here</h3>
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>or click to browse</p>
                        <input type="file" accept=".json" onChange={e => void readFile(e.target.files?.[0])} className="hidden" id="backup-file-input" />
                        <label htmlFor="backup-file-input"><span className="btn">Choose file</span></label>
                    </div>
                ) : (
                    <>
                        <Preview backup={backup} />
                        <div className="preview-box">
                            <h3 style={{ color: 'var(--accent-primary)', marginBottom: '1rem' }}>Import mode</h3>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {option('merge', <><Merge /> Merge (recommended for historical data)</>, 'Adds new jobs and companies without deleting existing data. Skips duplicates based on company + role + date.')}
                                {option('replace', <><TriangleAlert /> Replace all</>, 'Deletes all current data and replaces with backup. Use when restoring from backup.')}
                            </div>
                        </div>
                        <button className="btn btn-secondary w-full" onClick={() => setBackup(null)}>← Choose different file</button>
                    </>
                )}
            </div>
            <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>{backup && <button type="button" className="btn" onClick={() => onImport(backup, mode)}>{mode === 'merge' ? <><Merge /> Merge data</> : <><TriangleAlert /> Replace all data</>}</button>}</div>
        </Modal>
    );
};
