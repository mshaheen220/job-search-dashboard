import { FileUp, Menu, Monitor, Moon, Save, Sun, TriangleAlert, X, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { APP_CONFIG, MS_PER_DAY } from '../lib/constants';
import type { Sync } from '../lib/db';
import { getTimings } from '../lib/performance';
import type { Theme, View } from '../types';
import { SaveStatus } from './Auth';
import { GitHubIcon } from './Brands';
import { Tooltip } from './Common';

const PerformanceMonitor = () => {
    const [timings, setTimings] = useState(getTimings);
    useEffect(() => {
        const interval = setInterval(() => setTimings(getTimings()), 2000);
        return () => clearInterval(interval);
    }, []);
    return (
        <div>
            <div className="perf-header">Performance metrics</div>
            {timings.map(({ operation, calls, avg, min, max }) => (
                <div key={operation} className="perf-op-row">{operation}: {avg} avg | min: {min} | max: {max} | calls: {calls}</div>
            ))}
        </div>
    );
};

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
    lastBackupTime: Date | null;
    theme: Theme;
    setTheme: (theme: Theme) => void;
    sync: Sync;
    email: string;
    onSignOut: () => void;
}

export const Header = ({ view, onViewChange, onBackup, onImport, lastBackupTime, theme, setTheme, sync, email, onSignOut }: HeaderProps) => {
    const [showPerf, setShowPerf] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const { label, Icon: ThemeIcon, next } = THEMES[theme];
    const needsBackup = !lastBackupTime || Date.now() - lastBackupTime.getTime() >= MS_PER_DAY;
    const closeMenuAnd = (action: () => void) => () => { setIsMenuOpen(false); action(); };

    return (
        <>
            <header className="header">
                <div className="header-content">
                    <div className="logo"><div className="theme-toggle">🎯</div><span>{APP_CONFIG.APP_NAME}</span></div>
                    <button className="mobile-menu-btn" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Toggle menu" aria-expanded={isMenuOpen}>{isMenuOpen ? <X /> : <Menu />}</button>
                    <div className={`header-controls ${isMenuOpen ? 'show' : ''}`}>
                        <nav className="nav">
                            {VIEWS.map(item => (
                                <button key={item.view} className={`nav-btn ${view === item.view ? 'active' : ''}`} aria-current={view === item.view ? 'page' : undefined} onClick={closeMenuAnd(() => onViewChange(item.view))}>{item.label}</button>
                            ))}
                            <Tooltip text={lastBackupTime ? `Last backup: ${lastBackupTime.toLocaleDateString()}` : 'No backup yet'}><button className={`nav-btn ${needsBackup ? 'warning' : ''}`} aria-label="Back up" onClick={closeMenuAnd(onBackup)}><Save /> Back up {needsBackup && <TriangleAlert />}</button></Tooltip>
                            <button className="nav-btn" onClick={closeMenuAnd(onImport)}><FileUp /> Import</button>
                        </nav>
                        <div className="header-actions">
                            <SaveStatus sync={sync} />
                            {APP_CONFIG.URLS.GITHUB && <Tooltip text="View on GitHub"><button className="theme-toggle theme-toggle-icon" onClick={() => window.open(APP_CONFIG.URLS.GITHUB, '_blank', 'noopener')}><GitHubIcon width="22" height="22" /></button></Tooltip>}
                            <Tooltip text="Toggle performance metrics"><button className="theme-toggle theme-toggle-icon" onClick={() => setShowPerf(!showPerf)}><Zap /></button></Tooltip>
                            <Tooltip text={`Theme: ${label}. Switch to ${THEMES[next].label}`}><button className="theme-toggle" onClick={() => setTheme(next)}><ThemeIcon /></button></Tooltip>
                            <Tooltip text={`Signed in as ${email}`}><button className="btn btn-secondary btn-sm btn-nowrap" aria-label="Sign out" onClick={closeMenuAnd(onSignOut)}>Sign out</button></Tooltip>
                        </div>
                    </div>
                </div>
            </header>
            {showPerf && <div className="perf-monitor-container"><PerformanceMonitor /></div>}
        </>
    );
};
