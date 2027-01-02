import { useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';

interface ModalProps {
    title: string;
    onClose: () => void;
    children: ReactNode;
    maxWidth?: string;
    /** Asks before closing by clicking outside, pressing Escape, or the × button. */
    hasChanges?: boolean;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

export const Modal = ({ title, onClose, children, maxWidth, hasChanges = false }: ModalProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const pressedOutside = useRef(false);
    const close = useRef(() => {});
    useEffect(() => {
        close.current = () => { if (!hasChanges || confirm("Close without saving? What you've entered will be lost.")) onClose(); };
    });

    useEffect(() => {
        const closeOnEscape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, []);

    // Move keyboard users into the window, and back to where they were afterwards.
    useEffect(() => {
        const before = document.activeElement;
        if (!ref.current?.contains(before)) ref.current?.focus({ preventScroll: true });
        return () => { if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); };
    }, []);

    const keepFocusInside = (event: KeyboardEvent) => {
        if (event.key !== 'Tab' || !ref.current) return;
        const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(item => item.offsetParent !== null);
        const [first, last] = [items[0], items.at(-1)];
        const isAtEnd = event.shiftKey ? document.activeElement === first || document.activeElement === ref.current : document.activeElement === last;
        if (!isAtEnd) return;
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
    };

    // Only a click that starts outside counts, so selecting text past the edge doesn't close it.
    const isOutside = (event: MouseEvent) => event.target === event.currentTarget;
    return (
        <div className="modal-overlay" onMouseDown={e => { pressedOutside.current = isOutside(e); }} onClick={e => { if (isOutside(e) && pressedOutside.current) close.current(); }}>
            <div ref={ref} className="modal outline-none" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={keepFocusInside} style={{ maxWidth }}>
                <div className="modal-header"><h2>{title}</h2><button type="button" className="modal-close" aria-label="Close" onClick={() => close.current()}>×</button></div>
                {children}
            </div>
        </div>
    );
};
