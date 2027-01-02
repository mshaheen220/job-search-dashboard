/** Looks up a job from its link, on careers sites that let any web page ask about their jobs. */
import { cleanJobUrl, findPay, formatPay, obj, str } from './capture';
import type { CapturedJob, Obj } from './capture';

type Site = 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'workable';

export interface JobLink {
    site: Site;
    /** The company's name on that site, as used in links. */
    board: string;
    id: string;
}

/** Shown to people, so they know which links work. */
export const LOOKUP_SITES = 'Greenhouse, Lever, Ashby, SmartRecruiters, and Workable';

/** Works out which job a link is for, or returns null if the site isn't one that can be looked up. */
export function parseJobLink(link: string): JobLink | null {
    let url: URL;
    try {
        url = new URL(link.trim());
    } catch {
        return null;
    }
    const { hostname, searchParams } = url;
    const [first = '', second = '', third = ''] = url.pathname.split('/').filter(Boolean).map(part => part.replaceAll('%20', ' '));
    const found = (site: Site, board: string | null, id: string | null | undefined): JobLink | null =>
        (board && id && /^\w[\w. -]*$/.test(board) && /^[\w-]+$/.test(id) ? { site, board: board.toLowerCase(), id: id.toLowerCase() } : null);

    if (/^(job-)?boards\.greenhouse\.io$/.test(hostname)) {
        if (first === 'embed') return found('greenhouse', searchParams.get('for'), searchParams.get('token'));
        return second === 'jobs' ? found('greenhouse', first, /^\d+/.exec(third)?.[0]) : null;
    }
    if (hostname === 'jobs.lever.co') return found('lever', first, second);
    if (hostname === 'jobs.ashbyhq.com') return found('ashby', first, second);
    if (hostname === 'jobs.smartrecruiters.com') return found('smartrecruiters', first, /^\d+/.exec(second)?.[0]);
    if (hostname === 'apply.workable.com') return second === 'j' ? found('workable', first, third) : null;

    // Companies can show these jobs on their own site. Their name on the job site is usually the same as their web address.
    const company = hostname.split('.').at(-2) ?? '';
    return found('greenhouse', company, searchParams.get('gh_jid')) ?? found('ashby', company, searchParams.get('ashby_jid'));
}

/** Whether two links go to the same job, even if they are written differently. */
export function isSameJob(a: string, b: string): boolean {
    if (!a || !b) return false;
    const [x, y] = [parseJobLink(a), parseJobLink(b)];
    return x && y ? x.site === y.site && x.board === y.board && x.id === y.id : cleanJobUrl(a) !== '' && cleanJobUrl(a) === cleanJobUrl(b);
}

/** Thrown when the site answered, but doesn't have the job. */
export class JobNotFoundError extends Error {}

const describePlace = (place: string, workplace: { remote?: boolean; hybrid?: boolean }) => {
    const name = place.split(/\s*•\s*/).join(' / ').slice(0, 200);
    if (workplace.remote) return 'Remote';
    return workplace.hybrid && name && !/hybrid/i.test(name) ? `${name} (Hybrid)` : name;
};
const joinPlace = (...parts: unknown[]) => parts.map(str).filter(Boolean).join(', ');
const currencySign = (code: unknown) => (!code || code === 'USD' ? '$' : `${str(code)} `);
/** Where a site only gives the company's name as written in the link. */
const nameFromBoard = (board: string) => board.split(/[-_ ]+/).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

type Details = Partial<Omit<CapturedJob, 'url'>>;

const readers: Record<Site, (link: JobLink, get: (url: string) => Promise<Obj>) => Promise<Details>> = {
    async greenhouse({ board, id }, get) {
        const job = await get(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs/${id}?pay_transparency=true`);
        const pay = obj((job.pay_input_ranges as unknown[] | undefined)?.[0]);
        const amounts = [pay.min_cents, pay.max_cents].map(cents => Number(cents) / 100);
        return {
            role: str(job.title),
            company: str(job.company_name) || nameFromBoard(board),
            location: describePlace(str(obj(job.location).name), {}),
            salary: formatPay(amounts, amounts[0] >= 1000, 'hr', currencySign(pay.currency_type)),
        };
    },
    async lever({ board, id }, get) {
        const job = await get(`https://api.lever.co/v0/postings/${encodeURIComponent(board)}/${id}`);
        const pay = obj(job.salaryRange);
        const interval = str(pay.interval);
        return {
            role: str(job.text),
            company: nameFromBoard(board),
            location: describePlace(str(obj(job.categories).location), { remote: job.workplaceType === 'remote', hybrid: job.workplaceType === 'hybrid' }),
            salary: formatPay([Number(pay.min), Number(pay.max)], !interval || interval.includes('year'), /hour|day|week|month/.exec(interval)?.[0].replace('hour', 'hr') ?? '', currencySign(pay.currency)),
        };
    },
    // It can only list all of a company's jobs.
    async ashby({ board, id }, get) {
        const { jobs } = await get(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`);
        const job = Array.isArray(jobs) ? jobs.map(obj).find(j => str(j.id).toLowerCase() === id) : undefined;
        if (!job) throw new JobNotFoundError();
        const pay = str(obj(job.compensation).scrapeableCompensationSalarySummary);
        return {
            role: str(job.title),
            company: nameFromBoard(board),
            location: describePlace(str(job.location), { remote: job.workplaceType === 'Remote', hybrid: job.workplaceType === 'Hybrid' }),
            salary: findPay(pay) || pay,
        };
    },
    async smartrecruiters({ board, id }, get) {
        const job = await get(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(board)}/postings/${id}`);
        const place = obj(job.location);
        return {
            role: str(job.name),
            company: str(obj(job.company).name),
            location: describePlace(joinPlace(place.city, place.region), { remote: place.remote === true, hybrid: place.hybrid === true }),
            industry: str(obj(job.industry).label),
        };
    },
    async workable({ board, id }, get) {
        const account = await get(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(board)}`);
        const job = Array.isArray(account.jobs) ? account.jobs.map(obj).find(j => str(j.shortcode).toLowerCase() === id) : undefined;
        if (!job) throw new JobNotFoundError();
        return {
            role: str(job.title),
            company: str(account.name),
            location: describePlace(joinPlace(job.city, job.state), { remote: job.telecommuting === true }),
            industry: str(job.industry),
        };
    },
};

/** Gets a job's details. Throws JobNotFoundError if it isn't there, or another error if the site can't be reached. */
export async function lookUpJob(link: JobLink, url: string, signal: AbortSignal): Promise<CapturedJob> {
    const get = async (address: string) => {
        const response = await fetch(address, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (response.status === 404) throw new JobNotFoundError();
        if (!response.ok) throw new Error(`${link.site} answered ${response.status}`);
        return obj(await response.json());
    };
    const details = await readers[link.site](link, get);
    if (!details.role) throw new JobNotFoundError();
    return { role: '', company: '', location: '', salary: '', contact: '', industry: '', ...details, url: cleanJobUrl(url).replace(/\/(apply|application)\/?(?=\?|$)/, '') };
}
