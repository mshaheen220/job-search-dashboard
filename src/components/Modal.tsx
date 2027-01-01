import { useEffect } from 'react';
import type { ReactNode } from 'react';

interface ModalProps {
    title: string;
    onClose: () => void;
    children: ReactNode;
    maxWidth?: string;
}

export const Modal = ({ title, onClose, children, maxWidth }: ModalProps) => {
    useEffect(() => {
        const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('keydown', closeOnEscape);
        return () => document.removeEventListener('keydown', closeOnEscape);
    }, [onClose]);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()} style={{ maxWidth }}>
                <div className="modal-header"><h2>{title}</h2><button type="button" className="modal-close" aria-label="Close" onClick={onClose}>×</button></div>
                {children}
            </div>
        </div>
    );
};
