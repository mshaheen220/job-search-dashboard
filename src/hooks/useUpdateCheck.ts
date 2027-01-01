import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../lib/constants';

const CHECK_INTERVAL_MS = 5 * 60 * 1000;

/** Notices when the site has been redeployed since this browser last acknowledged an update. */
export function useUpdateCheck() {
    const [available, setAvailable] = useState<string | null>(null);

    useEffect(() => {
        const check = async () => {
            try {
                const response = await fetch(window.location.href, { method: 'HEAD' });
                const lastModified = response.headers.get('Last-Modified');
                if (!lastModified) return;
                const seen = localStorage.getItem(STORAGE_KEYS.LAST_MODIFIED);
                if (!seen) localStorage.setItem(STORAGE_KEYS.LAST_MODIFIED, lastModified);
                else if (seen !== lastModified) setAvailable(lastModified);
            } catch (error) {
                console.debug('Update check failed:', error);
            }
        };
        void check();
        const interval = setInterval(check, CHECK_INTERVAL_MS);
        return () => clearInterval(interval);
    }, []);

    const acknowledge = () => {
        if (available) localStorage.setItem(STORAGE_KEYS.LAST_MODIFIED, available);
        setAvailable(null);
    };
    return { updateAvailable: available !== null, acknowledge };
}
