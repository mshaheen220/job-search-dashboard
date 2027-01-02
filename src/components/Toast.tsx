import { useEffect } from 'react';

const SHOWN_FOR_MS = 8000;

/** A short confirmation at the bottom of the screen. Give each message its own key, so each gets its full time. */
export const Toast = ({ message, onUndo, onClose }: { message: string; onUndo: () => void; onClose: () => void }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, SHOWN_FOR_MS);
        return () => clearTimeout(timer);
    }, [onClose]);
    return (
        <div role="status" className="fixed bottom-5 left-5 z-[95] flex max-w-[calc(100vw-7rem)] items-center gap-4 rounded-xl border border-solid border-(--border-primary) bg-(--bg-elevated) px-4 py-3 text-sm text-(--text-primary) shadow-lg">
            <span>{message}</span>
            <button onClick={onUndo} className="btn btn-sm">Undo</button>
        </div>
    );
};
