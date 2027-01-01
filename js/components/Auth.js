const AuthCard = ({ children }) => (
    <main className="auth-page">
        <div className="auth-card">
            <div className="auth-logo"><span aria-hidden="true">🎯</span> {window.APP_CONFIG.APP_NAME}</div>
            {children}
        </div>
    </main>
);

window.AuthMessage = ({ title, text, actionLabel, onAction, secondaryLabel, onSecondary }) => (
    <AuthCard>
        <div role="status">
            {title && <h1 className="auth-title">{title}</h1>}
            <p className="auth-text">{text}</p>
        </div>
        {actionLabel && <button className="btn auth-submit" onClick={onAction}>{actionLabel}</button>}
        {secondaryLabel && <button className="btn btn-secondary auth-submit" onClick={onSecondary}>{secondaryLabel}</button>}
    </AuthCard>
);

window.LoginScreen = ({ version }) => {
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [error, setError] = React.useState('');
    const [busy, setBusy] = React.useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const { error: authError } = await window.Db.client.auth.signInWithPassword({ email: email.trim(), password });
        // On success the auth listener swaps this screen out.
        if (authError) {
            setError(authError.code === 'invalid_credentials' ? 'That email and password don\'t match.'
                : authError.code === 'email_not_confirmed' ? 'This account\'s email hasn\'t been confirmed yet.'
                : 'Couldn\'t sign in. Check your connection and try again.');
            setBusy(false);
        }
    };

    return (
        <AuthCard>
            <form onSubmit={handleSubmit}>
                <div className="form-group"><label htmlFor="login-email">Email</label><input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="form-group"><label htmlFor="login-password">Password</label><input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button type="submit" className="btn auth-submit" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
            </form>
            {version && <p className="auth-version">v{version}</p>}
        </AuthCard>
    );
};

window.SaveStatus = ({ sync }) => {
    const [status, setStatus] = React.useState(sync.getStatus());
    React.useEffect(() => { setStatus(sync.getStatus()); return sync.subscribe(setStatus); }, [sync]);
    // Failures go in a fixed banner so they are visible even when the mobile menu is closed.
    return (
        <>
            <span className={`save-status ${status}`} role="status">{{ saved: 'Saved', saving: 'Saving...', error: 'Not saved' }[status]}</span>
            {status === 'error' && ReactDOM.createPortal(
                <div className="save-error" role="alert"><span>Your latest changes aren't saved yet.</span><button className="btn btn-sm" onClick={() => sync.flush()}>Retry</button></div>,
                document.body
            )}
        </>
    );
};
