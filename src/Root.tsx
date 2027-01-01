import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { App } from './App';
import { AuthMessage, LoginScreen } from './components/Auth';
import { useTheme } from './hooks/useTheme';
import { loadData, Sync } from './lib/db';
import { supabase } from './lib/supabase';
import type { AppData, Theme } from './types';

interface AccountProps {
    user: User;
    theme: Theme;
    setTheme: (theme: Theme) => void;
}

/** Loads the signed-in user's data and keeps it saved. */
const Account = ({ user, theme, setTheme }: AccountProps) => {
    const [session, setSession] = useState<{ data: AppData; sync: Sync } | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        let sync: Sync | undefined;
        loadData(user.id).then(data => {
            if (cancelled) return;
            sync = new Sync(user.id, data);
            setSession({ data, sync });
        }).catch((error: unknown) => {
            console.error('Loading failed:', error);
            if (!cancelled) setFailed(true);
        });
        return () => { cancelled = true; sync?.stop(); };
    }, [user.id, attempt]);

    const signOut = async () => {
        if (session && !(await session.sync.flush()) && !confirm('Some changes could not be saved and will be lost. Sign out anyway?')) return;
        await supabase.auth.signOut({ scope: 'local' });
    };

    if (failed) {
        return <AuthMessage title="Couldn't load your data" text="Your data hasn't been changed. Check your connection and try again."
            actionLabel="Try again" onAction={() => { setFailed(false); setAttempt(attempt + 1); }} secondaryLabel="Sign out" onSecondary={signOut} />;
    }
    if (!session) return <AuthMessage text="Loading..." />;
    return <App initialData={session.data} sync={session.sync} email={user.email ?? ''} theme={theme} setTheme={setTheme} onSignOut={signOut} />;
};

export const Root = () => {
    const themeProps = useTheme();
    // undefined while checking, null when signed out
    const [user, setUser] = useState<User | null>();

    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
        return () => data.subscription.unsubscribe();
    }, []);

    if (user === undefined) return <AuthMessage text="Loading..." />;
    if (user === null) return <LoginScreen />;
    // Keyed by user, so nothing carries over from one account to another.
    return <Account key={user.id} user={user} {...themeProps} />;
};
