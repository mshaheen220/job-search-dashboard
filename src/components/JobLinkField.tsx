import { useEffect, useRef, useState } from 'react';
import type { CapturedJob } from '../lib/capture';
import { isSameJob, JobNotFoundError, LOOKUP_SITES, lookUpJob, parseJobLink } from '../lib/lookup';
import type { Job } from '../types';
import { Input } from './Common';

/** Long enough to skip the lookups while a link is being typed. */
const DELAY_MS = 400;
const TIMEOUT_MS = 15_000;

interface JobLinkFieldProps {
    value: string;
    onChange: (url: string) => void;
    /** Used to notice jobs that were already added. */
    jobs: Job[];
    onFound: (job: CapturedJob) => void;
    onViewJob: (job: Job) => void;
}

const isWebAddress = (text: string) => /^https?:\/\/[^\s/]+\.[^\s/]+\/./i.test(text.trim());

/** The link to a job, which fills in the rest of the form if the site allows it. */
export const JobLinkField = ({ value, onChange, jobs, onFound, onViewJob }: JobLinkFieldProps) => {
    // Ready for pasting, except on a touch screen, where it would bring up the keyboard.
    const [startsFocused] = useState(() => !value && window.matchMedia('(pointer: fine)').matches);
    const [message, setMessage] = useState('');
    // Only looks up what the person enters, not a link the form opened with or one it tidied up.
    const [entered, setEntered] = useState('');
    const found = useRef(onFound);
    useEffect(() => { found.current = onFound; });
    const existing = entered ? jobs.find(job => isSameJob(job.url, entered)) : undefined;
    const isKnown = existing !== undefined;

    useEffect(() => {
        if (!isWebAddress(entered) || isKnown) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            const link = parseJobLink(entered);
            if (!link) {
                setMessage("This site's jobs can't be looked up from a link. On a computer, the Save job button may be able to fill them in.");
                return;
            }
            setMessage('Looking up the job...');
            try {
                const job = await lookUpJob(link, entered, AbortSignal.any([controller.signal, AbortSignal.timeout(TIMEOUT_MS)]));
                if (controller.signal.aborted) return;
                found.current(job);
                setMessage('Filled in from the link. Check the details before you save.');
            } catch (error) {
                if (controller.signal.aborted) return;
                console.error('Looking up the job failed:', error);
                setMessage(error instanceof JobNotFoundError ? "Couldn't find that job. It may have closed." : "Couldn't look up that job right now. You can fill in the details yourself.");
            }
        }, DELAY_MS);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [entered, isKnown]);

    return (
        <div className="mb-6">
            <div className="[&>.form-group]:mb-2!"><Input label="Job URL" type="url" placeholder="Paste a link to fill in the rest" autoFocus={startsFocused} value={value} onChange={e => { onChange(e.target.value); setEntered(e.target.value); setMessage(''); }} /></div>
            <p role="status" className="text-sm text-(--text-secondary)">
                {existing ? <>You've already added this job. <button type="button" className="btn-text-action" onClick={() => onViewJob(existing)}>View it</button></>
                    : message || (value ? '' : `Works with ${LOOKUP_SITES}.`)}
            </p>
        </div>
    );
};
