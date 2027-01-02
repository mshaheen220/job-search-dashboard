import type { Job } from '../types';
import { NO_CATEGORY } from './constants';
import { collectJob } from './collectJob';
import type { Capture } from './collectJob';

const HASH = '#save-job=';

/** The address of the "Save job" bookmark. */
export const getBookmarkUrl = (appUrl: string) => `javascript:${encodeURIComponent(`(${collectJob.toString()})(${JSON.stringify(appUrl)})`)}`;

export type CapturedJob = Pick<Job, 'company' | 'role' | 'url' | 'location' | 'salary' | 'contact'> & {
    /** Empty if the page doesn't say. */
    industry: string;
};

type Obj = Record<string, unknown>;
const obj = (value: unknown): Obj => (value && typeof value === 'object' ? value as Obj : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [value]);

/** One line of plain text. */
const str = (value: unknown): string => {
    if (typeof value !== 'string') return '';
    const decoded = value.includes('&') ? new DOMParser().parseFromString(value.replaceAll('<', '&lt;'), 'text/html').body.textContent ?? '' : value;
    return decoded.trim().split('\n')[0].replace(/\s+/g, ' ').trim().slice(0, 200);
};

/** Leaves out tracking, so the same job always has the same link. */
export function cleanJobUrl(value: unknown): string {
    try {
        const url = new URL(String(value));
        if (!['http:', 'https:'].includes(url.protocol)) return '';
        if (/(^|\.)linkedin\.com$/.test(url.hostname)) {
            const id = url.searchParams.get('currentJobId') ?? /\/jobs\/view\/(?:[^/]*-)?(\d+)/.exec(url.pathname)?.[1];
            if (id && /^\d+$/.test(id)) return `https://www.linkedin.com/jobs/view/${id}/`;
        }
        for (const name of [...url.searchParams.keys()]) if (/^(utm_.*|gh_src|lever-source.*|lever-origin|trk.*|refId|trackingId)$/i.test(name)) url.searchParams.delete(name);
        url.hash = url.hash.startsWith('#/') ? url.hash : '';
        return url.href;
    } catch {
        return '';
    }
}

/** Writes pay the way the salary picker does where it can, such as "$150k-$180k". */
function formatPay(amounts: number[], isYearly: boolean, unit: string, currency = '$'): string {
    const values = [...new Set(amounts.filter(n => n > 0))].slice(0, 2)
        .map(n => (isYearly ? `${currency}${Number((n / 1000).toFixed(1))}k` : `${currency}${n}`));
    return values.length ? values.join('-') + (isYearly || !unit ? '' : `/${unit}`) : '';
}

/** Finds pay such as "$120K/yr - $150K/yr" or "$45.50/hr". */
export function findPay(text: string): string {
    const line = text.split(/\n|·/).find(part => /\$\s?\d/.test(part) && /\/\s?(yr|year|hr|hour)|\$\s?\d+(\.\d+)?k|\$\s?\d{2,3},\d{3}/i.test(part));
    if (!line) return '';
    const amounts = [...line.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)\s*(k)?/gi)].map(([, n, k]) => Number(n.replaceAll(',', '')) * (k ? 1000 : 1));
    return formatPay(amounts, !/\/\s?(hr|hour)/i.test(line), 'hr');
}

function readPosting(posting: Obj) {
    const places = list(posting.jobLocation).map(place => {
        const address = obj(place).address;
        if (typeof address === 'string') return str(address);
        const { addressLocality, addressRegion, addressCountry } = obj(address);
        const country = str(addressCountry) || str(obj(addressCountry).name);
        return [str(addressLocality), str(addressRegion)].filter(Boolean).join(', ') || country;
    }).filter(Boolean);
    const pay = obj(posting.baseSalary);
    const value = obj(pay.value);
    const unit = str(value.unitText ?? pay.unitText).toUpperCase();
    const amounts = (value.minValue ?? value.maxValue) === undefined ? [value.value ?? pay.value] : [value.minValue, value.maxValue];
    const currency = str(pay.currency);
    return {
        role: str(posting.title),
        company: str(obj(posting.hiringOrganization).name),
        location: posting.jobLocationType === 'TELECOMMUTE' ? 'Remote' : [...new Set(places)].slice(0, 3).join(' / '),
        salary: formatPay(amounts.map(Number), unit === 'YEAR' || (!unit && Number(amounts[0]) >= 1000), { HOUR: 'hr', DAY: 'day', WEEK: 'week', MONTH: 'month' }[unit] ?? '',
            !currency || currency === 'USD' ? '$' : `${currency} `),
    };
}

function readCard(card: Obj) {
    const text = typeof card.text === 'string' ? card.text : '';
    // The description that follows can mention pay and places that aren't this job's.
    const more = typeof card.more === 'string' ? card.more.split(/^\s*(?:about the (?:job|company)|meet the hiring team|similar jobs|people also viewed)/im)[0] : '';
    const parts = text.split(/\n|·/).map(part => part.trim()).filter(Boolean);
    const company = str(card.company);
    const role = str(card.role).replace(/\s+with verification$/i, '');
    const posted = parts.findIndex(part => /\bago\b/.test(part));
    let before = parts[posted - 1] ?? '';
    if (company && before.startsWith(`${company} `)) before = before.slice(company.length + 1);
    const place = before === company || before === role ? '' : before;
    const workplace = [...parts, ...more.split(/\n|·/).map(part => part.trim())].map(part => /^(remote|hybrid)\b/i.exec(part)?.[1].toLowerCase()).find(Boolean);
    const isHybrid = workplace === 'hybrid' && place && !/hybrid/i.test(place);
    return {
        role,
        company,
        location: workplace === 'remote' || /\(remote\)/i.test(place) ? 'Remote' : str(isHybrid ? `${place} (Hybrid)` : place.replace(/\s*\(on-?site\)/i, '')),
        salary: findPay(text) || findPay(more),
    };
}

/** Reads titles such as "Designer | Acme | LinkedIn", "Designer @ Acme" and "Job Application for Designer at Acme". */
function readTitle(title: string, isLinkedIn: boolean): { role: string; company: string } {
    const name = str(title).replace(/^\(\d+\+?\)\s*/, '');
    const patterns = isLinkedIn
        ? [/^(?<company>.+?) hiring (?<role>.+?)(?: in .+)? \| LinkedIn$/, /^(?<role>.+?) \| (?<company>[^|]+) \| LinkedIn$/]
        : [/^Job Application for (?<role>.+) at (?<company>.+)$/, /^(?<role>.+) @ (?<company>.+)$/];
    const groups = patterns.map(pattern => pattern.exec(name)?.groups).find(Boolean);
    return { role: groups?.role.trim() ?? '', company: groups?.company.trim() ?? '' };
}

function readIndustry(capture: Capture): string {
    const posting = obj(capture.posting);
    const listed = str(list(posting.industry)[0]);
    if (listed) return listed.slice(0, 60);
    // Such as "Software Development", then "1,001-5,000 employees" beside or below it.
    const about = typeof capture.about === 'string' ? capture.about : '';
    const industry = /([A-Z][A-Za-z,&/ -]*[A-Za-z])[\s·•]+\d[\d,]*(?:-\d[\d,]*|\+)?\s+employees/.exec(about)?.[1] ?? '';
    return /followers$/i.test(industry) ? '' : str(industry).slice(0, 60);
}

/** The person's own categories that a job seems to belong to, going by its title and industry. */
export function matchCategories(job: Pick<CapturedJob, 'role' | 'industry'>, categories: string[]): string[] {
    const words = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()} `;
    const about = [job.role, job.industry].map(words);
    return categories.filter(category => category !== NO_CATEGORY && words(category).trim() && about.some(text => text.includes(words(category))));
}

export function parseCapture(capture: Capture): CapturedJob {
    const url = cleanJobUrl(capture.url);
    const isLinkedIn = url.startsWith('https://www.linkedin.com/');
    const card = readCard(obj(capture.card));
    const posting = readPosting(obj(capture.posting));
    const title = readTitle(capture.title, isLinkedIn);
    return {
        url,
        role: card.role || posting.role || title.role || str(capture.heading),
        company: card.company || posting.company || title.company || str(capture.site),
        location: card.location || posting.location || str(capture.place),
        salary: card.salary || posting.salary,
        contact: str(capture.contact),
        industry: readIndustry(capture),
    };
}

/** The job sent by the bookmark, if this page was opened by it. */
export function readCapturedJob(hash: string): CapturedJob | null {
    if (!hash.startsWith(HASH)) return null;
    try {
        return parseCapture(JSON.parse(decodeURIComponent(hash.slice(HASH.length))) as Capture);
    } catch (error) {
        console.error("Couldn't read the saved job:", error);
        return null;
    }
}
