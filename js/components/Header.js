window.PerformanceMonitor = () => {
    const [stats, setStats] = React.useState(null);
    const [isLoading, setIsLoading] = React.useState(true);
    React.useEffect(() => {
        setStats(window.PerformanceUtil.getReport());
        setIsLoading(false);
        const interval = setInterval(() => { setStats(window.PerformanceUtil.getReport()); }, 2000);
        return () => clearInterval(interval);
    }, []);
    if (isLoading) return (<div className="perf-loading-container"><span className="perf-loading-icon">⚙️</span><span>Loading performance metrics...</span></div>);
    if (!stats) return null;
    return (
        <div>
            <div className="perf-header">📊 Performance metrics</div>
            <div className="perf-stat-row">Cache Hit Rate: {stats.cacheStats.hitRate} (Hits: {stats.cacheStats.hits} | Misses: {stats.cacheStats.misses})</div>
            {Object.entries(stats.operationStats).slice(0, 5).map(([op, data]) => (<div key={op} className="perf-op-row">{op}: {data.avg} avg | min: {data.min} | max: {data.max} | calls: {data.count}</div>))}
        </div>
    );
};

const THEMES = {
    light: { label: 'Day', icon: '☀️', next: 'dark' },
    dark: { label: 'Night', icon: '🌙', next: 'system' },
    system: { label: 'System', icon: '🖥️', next: 'light' }
};

window.Header = ({ view, setView, onBackup, onImport, lastBackupTime, theme, setTheme, sync, email, onSignOut }) => {
    const [showPerf, setShowPerf] = React.useState(false);
    const [isMenuOpen, setIsMenuOpen] = React.useState(false);
    const currentTheme = THEMES[theme] || THEMES.system;
    const themeText = `Theme: ${currentTheme.label}. Switch to ${THEMES[currentTheme.next].label}`;
    const daysSinceBackup = lastBackupTime ? Math.floor((Date.now() - lastBackupTime.getTime()) / (1000 * 60 * 60 * 24)) : null;
    const backupWarning = daysSinceBackup === null || daysSinceBackup >= 1;

    const handleNavClick = (action) => {
        action();
        setIsMenuOpen(false);
    };

    return (
        <>
            <header className="header">
                <div className="header-content">
                    <div className="logo"><div className="theme-toggle">🎯</div><span>Job Search Dashboard</span></div>
                    
                    <button 
                        className="mobile-menu-btn" 
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        aria-label="Toggle menu"
                    >
                        {isMenuOpen ? '✕' : '☰'}
                    </button>

                    <div className={`header-controls ${isMenuOpen ? 'show' : ''}`}>
                        <nav className="nav">
                            <button className={`nav-btn ${view === "dashboard" ? "active" : ""}`} onClick={() => handleNavClick(() => setView("dashboard"))}>Dashboard</button>
                            <button className={`nav-btn ${view === "companies" ? "active" : ""}`} onClick={() => handleNavClick(() => setView("companies"))}>Companies</button>
                            <button className={`nav-btn ${view === "jobs" ? "active" : ""}`} onClick={() => handleNavClick(() => setView("jobs"))}>Applications</button>
                            <button className={`nav-btn ${view === "interviews" ? "active" : ""}`} onClick={() => handleNavClick(() => setView("interviews"))}>Interviews</button>
                            <window.Tooltip text={lastBackupTime ? `Last backup: ${lastBackupTime.toLocaleDateString()}` : "No backup yet"}><button className={`nav-btn ${backupWarning ? 'warning' : ''}`} onClick={() => handleNavClick(onBackup)}>💾 Back up {backupWarning && "⚠️"}</button></window.Tooltip>
                            <button className="nav-btn" onClick={() => handleNavClick(onImport)}>📥 Import</button>
                        </nav>
                        <div className="header-actions">
                            <window.SaveStatus sync={sync} />
                            {window.APP_CONFIG.URLS.GITHUB && <window.Tooltip text="View on GitHub"><button className="theme-toggle theme-toggle-icon" onClick={() => window.open(window.APP_CONFIG.URLS.GITHUB, '_blank')}>
                                <svg width="22" height="22" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" /></svg>
                            </button></window.Tooltip>}
                            <window.Tooltip text="Toggle performance metrics"><button className="theme-toggle theme-toggle-icon" onClick={() => setShowPerf(!showPerf)}>⚡</button></window.Tooltip>
                            <window.Tooltip text={themeText}><button className="theme-toggle" aria-label={themeText} onClick={() => setTheme(currentTheme.next)}>{currentTheme.icon}</button></window.Tooltip>
                            <window.Tooltip text={`Signed in as ${email}`}><button className="btn btn-secondary btn-sm btn-nowrap" onClick={() => handleNavClick(onSignOut)}>Sign out</button></window.Tooltip>
                        </div>
                    </div>
                </div>
            </header>
            {showPerf && (
                <div className="perf-monitor-container">
                    <window.PerformanceMonitor />
                </div>
            )}
        </>
    );
};