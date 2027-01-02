import { Bookmark } from 'lucide-react';
import { useState } from 'react';
import { getBookmarkUrl } from '../lib/capture';
import { Modal } from './Modal';

/** Explains how to install the "Save job" bookmark. */
export const SaveJobSetup = ({ onClose }: { onClose: () => void }) => {
    const [bookmarkUrl] = useState(() => getBookmarkUrl(location.origin + location.pathname));
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(bookmarkUrl);
            setCopied(true);
        } catch {
            prompt('Copy this address:', bookmarkUrl);
        }
    };

    return (
        <Modal title="Save jobs in one click" onClose={onClose}>
            <div className="modal-body">
                <p className="mb-4">Add this button to your browser's bookmarks bar. Click it on a job page, and a new application opens here with the details filled in.</p>
                <p className="my-6 text-center">
                    {/* React removes javascript: links, so the address is set directly. */}
                    <a ref={link => link?.setAttribute('href', bookmarkUrl)} className="btn cursor-grab no-underline"
                        onClick={e => { e.preventDefault(); alert('Drag this button to your bookmarks bar, then click it there when you are looking at a job.'); }}>Save job</a>
                </p>
                <ol className="mb-6 list-decimal pl-6 [&>li]:mb-2">
                    <li>Show your bookmarks bar: press <strong>⌘ Shift B</strong> on a Mac, or <strong>Ctrl Shift B</strong> on Windows.</li>
                    <li>Drag the <strong>Save job</strong> button above onto the bar.</li>
                    <li>Open a job on LinkedIn or a company's careers site, and click <strong>Save job</strong> in the bar.</li>
                </ol>
                <p className="text-sm text-(--text-secondary)">
                    Can't drag it? Bookmark any page, then edit the bookmark and replace its address with this one:{' '}
                    <button type="button" className="btn-text-action" onClick={copy}><Bookmark /> {copied ? 'Copied' : 'Copy address'}</button>
                </p>
            </div>
        </Modal>
    );
};
