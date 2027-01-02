import { useEffect, useRef, useState } from 'react';

/** Something that opens from a button, and closes with Escape or a click elsewhere. Put `ref` around both. */
export function usePopover() {
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const closeOutside = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setIsOpen(false); };
        const closeOnEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsOpen(false); };
        document.addEventListener('mousedown', closeOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('mousedown', closeOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [isOpen]);

    return { ref, isOpen, setIsOpen };
}
