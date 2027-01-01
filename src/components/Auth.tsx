import { useState, useSyncExternalStore } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { APP_CONFIG } from '../lib/constants';
import type { Sync } from '../lib/db';
import { supabase } from '../lib/supabase';
import { Input } from './Common';

const AuthCard = ({ children }: { children: ReactNode }) => (
    <main className="auth-page">
        <div className="auth-card">
            <div className="auth-logo"><span aria-hidden="true">🎯</span> {APP_CONFIG.APP_NAME}</div>
            {children}
        </div>
    </main>
);

interface AuthMessageProps {
    title?: string;
    text: string;
    actionLabel?: string;
    onAction?: () => void;
    secondaryLabel?: string;
    onSecondary?: () => void;
}

export const AuthMessage = ({ title, text, actionLabel, onAction, secondaryLabel, onSecondary }: AuthMessageProps) => (
    <AuthCard>
        <div role="status">
            {title && <h1 className="auth-title">{title}</h1>}
            <p className="auth-text">{text}</p>
        </div>
        {actionLabel && <button className="btn auth-submit" onClick={onAction}>{actionLabel}</button>}
        {secondaryLabel && <button className="btn btn-secondary auth-submit" onClick={onSecondary}>{secondaryLabel}</button>}
    </AuthCard>
);

export const LoginScreen = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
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
                <Input label="Email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} />
                <Input label="Password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
                {error && <p className="auth-error" role="alert">{error}</p>}
                <button type="submit" className="btn auth-submit" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
            </form>
            <p className="auth-version">v{APP_CONFIG.VERSION}</p>
        </AuthCard>
    );
};

export const SaveStatus = ({ sync }: { sync: Sync }) => {
    const status = useSyncExternalStore(sync.subscribe, sync.getState);
    // Failures go in a fixed banner so they are visible even when the mobile menu is closed.
    return (
        <>
            <span className={`save-status ${status}`} role="status">{{ saved: 'Saved', saving: 'Saving...', error: 'Not saved' }[status]}</span>
            {status === 'error' && createPortal(
                <div className="save-error" role="alert"><span>Your latest changes aren't saved yet.</span><button className="btn btn-sm" onClick={sync.flush}>Retry</button></div>,
                document.body,
            )}
        </>
    );
};
