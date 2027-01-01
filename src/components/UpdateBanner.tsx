import { useUpdateCheck } from '../hooks/useUpdateCheck';
import { APP_CONFIG } from '../lib/constants';

export const UpdateBanner = () => {
    const { updateAvailable, acknowledge } = useUpdateCheck();
    if (!updateAvailable) return null;
    return (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 px-8 py-3 text-white shadow-md" style={{ background: 'linear-gradient(90deg, var(--accent-primary), var(--accent-hover))' }}>
            <div className="flex items-center gap-3">
                <span className="text-xl" aria-hidden="true">✨</span><span>New updates available! Refresh to get the latest features.</span>
                {APP_CONFIG.URLS.GITHUB && <a href={`${APP_CONFIG.URLS.GITHUB}/commits/main/`} target="_blank" rel="noopener noreferrer" className="ml-2 underline opacity-90 hover:opacity-100" style={{ color: 'white' }}>What's new?</a>}
            </div>
            <div className="flex gap-2">
                <button onClick={() => { acknowledge(); window.location.reload(); }} className="cursor-pointer rounded-md border border-solid border-white/30 bg-white/20 px-4 py-2 text-sm font-semibold text-white hover:bg-white/30">Refresh now</button>
                <button onClick={acknowledge} aria-label="Dismiss" className="cursor-pointer border-none bg-transparent px-4 py-2 text-xl text-white hover:opacity-80">×</button>
            </div>
        </div>
    );
};
