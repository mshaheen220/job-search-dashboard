import { Bookmark, CircleUser, FileUp, LogOut, Menu, Monitor, Moon, Save, Sheet, Sun, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { usePopover } from '../hooks/usePopover';
import { APP_CONFIG } from '../lib/constants';
import type { Sync } from '../lib/db';
import type { Theme, View } from '../types';
import { SaveStatus } from './Auth';
import { Tooltip } from './Common';

const THEMES: Record<Theme, { label: string; Icon: LucideIcon; next: Theme }> = {
    light: { label: 'Day', Icon: Sun, next: 'dark' },
    dark: { label: 'Night', Icon: Moon, next: 'system' },
    system: { label: 'System', Icon: Monitor, next: 'light' },
};

const VIEWS: { view: View; label: string }[] = [
    { view: 'dashboard', label: 'Dashboard' },
    { view: 'companies', label: 'Companies' },
    { view: 'jobs', label: 'Applications' },
    { view: 'interviews', label: 'Interviews' },
];

interface HeaderProps {
    view: View;
    onViewChange: (view: View) => void;
    onBackup: () => void;
    onImport: () => void;
    onExport: () => void;
    /** Opens the instructions for the "Save job" bookmark. */
    onSetUpSaving: () => void;
    lastBackupTime: Date | null;
    theme: Theme;
    setTheme: (theme: Theme) => void;
    sync: Sync;
    email: string;
    onSignOut: () => void;
    /** The button for adding things, when there is room for it. */
    quickAdd?: ReactNode;
}

/** The things that are only needed now and then. */
const AccountMenu = ({ onBackup, onImport, onExport, onSetUpSaving, lastBackupTime, email, onSignOut, onChoose }: Pick<HeaderProps, 'onBackup' | 'onImport' | 'onExport' | 'onSetUpSaving' | 'lastBackupTime' | 'email' | 'onSignOut'> & { onChoose: () => void }) => {
    const { ref, isOpen, setIsOpen } = usePopover();
    const item = (label: string, Icon: LucideIcon, action: () => void, { detail = '', className = '' } = {}) => (
        <button onClick={() => { setIsOpen(false); onChoose(); action(); }}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border-none bg-transparent px-3 py-2 text-left text-sm text-(--text-primary) hover:bg-(--bg-hover) ${className}`}>
            <Icon className="shrink-0" /><span>{label}{detail && <span className="block text-xs text-(--text-tertiary)">{detail}</span>}</span>
        </button>
    );
    return (
        <div ref={ref} className="relative max-lg:ml-auto">
            <button className="theme-toggle" aria-label="Account and data" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}><CircleUser /></button>
            {isOpen && (
                <div role="group" aria-label="Account and data" className="absolute top-full right-0 z-10 mt-2 w-64 rounded-xl border border-solid border-(--border-primary) bg-(--bg-elevated) p-2 shadow-lg">
                    <div className="mb-1 truncate border-0 border-b border-solid border-(--border-secondary) px-3 pt-1 pb-3 text-xs text-(--text-secondary)" title={email}>{email}</div>
                    {item('Save job button', Bookmark, onSetUpSaving, { detail: 'For LinkedIn and careers sites', className: 'max-md:hidden' })}
                    {item('Export CSV', Sheet, onExport)}
                    {item('Back up', Save, onBackup, { detail: lastBackupTime ? `Last backup: ${lastBackupTime.toLocaleDateString()}` : 'No backup yet' })}
                    {item('Import', FileUp, onImport)}
                    {item('Sign out', LogOut, onSignOut)}
                </div>
            )}
        </div>
    );
};

export const Header = ({ view, onViewChange, theme, setTheme, sync, quickAdd, ...menu }: HeaderProps) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const { label, Icon: ThemeIcon, next } = THEMES[theme];

    return (
        <header className="header">
            <div className="header-content">
                <div className="logo"><div className="theme-toggle">🎯</div><span>{APP_CONFIG.APP_NAME}</span></div>
                <button className="mobile-menu-btn" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Toggle menu" aria-expanded={isMenuOpen}>{isMenuOpen ? <X /> : <Menu />}</button>
                <div className={`header-controls ${isMenuOpen ? 'show' : ''}`}>
                    <nav className="nav">
                        {VIEWS.map(item => (
                            <button key={item.view} className={`nav-btn ${view === item.view ? 'active' : ''}`} aria-current={view === item.view ? 'page' : undefined} onClick={() => { setIsMenuOpen(false); onViewChange(item.view); }}>{item.label}</button>
                        ))}
                    </nav>
                    <div className="header-actions">
                        <SaveStatus sync={sync} />
                        {quickAdd}
                        <Tooltip text={`Theme: ${label}. Switch to ${THEMES[next].label}`}><button className="theme-toggle" onClick={() => setTheme(next)}><ThemeIcon /></button></Tooltip>
                        <AccountMenu {...menu} onChoose={() => setIsMenuOpen(false)} />
                    </div>
                </div>
            </div>
        </header>
    );
};
