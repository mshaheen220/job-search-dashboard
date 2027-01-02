import { afterEach, describe, expect, test, vi } from 'vitest';
import { isSameJob, JobNotFoundError, lookUpJob, parseJobLink } from '../../src/lib/lookup';

const ID = '6ed76ce8-4156-4b60-b120-403538bd66cd';

describe('parseJobLink', () => {
    test.each([
        ['https://boards.greenhouse.io/figma/jobs/628?gh_jid=628', 'greenhouse', 'figma', '628'],
        ['https://job-boards.greenhouse.io/Figma/jobs/628', 'greenhouse', 'figma', '628'],
        ['https://boards.greenhouse.io/embed/job_app?for=figma&token=628', 'greenhouse', 'figma', '628'],
        ['https://www.figma.com/careers/job/?gh_jid=628', 'greenhouse', 'figma', '628'],
        [`https://jobs.lever.co/palantir/${ID}/apply?lever-source=x`, 'lever', 'palantir', ID],
        [` https://jobs.ashbyhq.com/ramp/${ID}/application `, 'ashby', 'ramp', ID],
        [`https://ramp.com/careers?ashby_jid=${ID}`, 'ashby', 'ramp', ID],
        [`https://jobs.ashbyhq.com/The%20Browser%20Company/${ID}`, 'ashby', 'the browser company', ID],
        ['https://jobs.smartrecruiters.com/BoschGroup/744000169531709-werkstudent', 'smartrecruiters', 'boschgroup', '744000169531709'],
        ['https://apply.workable.com/huggingface/j/81B46579FE/', 'workable', 'huggingface', '81b46579fe'],
    ])('%s', (link, site, board, id) => expect(parseJobLink(link)).toEqual({ site, board, id }));

    test.each(['', 'nonsense', 'https://www.linkedin.com/jobs/view/1/', 'https://jobs.lever.co/palantir', 'https://boards.greenhouse.io/figma', 'https://apply.workable.com/j/81B46579FE', 'https://jobs.lever.co/..%2Fx/1'])(
        'ignores %s', link => expect(parseJobLink(link)).toBeNull());
});

test('isSameJob', () => {
    expect(isSameJob('https://boards.greenhouse.io/figma/jobs/628?gh_jid=628', 'https://job-boards.greenhouse.io/figma/jobs/628')).toBe(true);
    expect(isSameJob('https://a.com/1?utm_source=x', 'https://a.com/1')).toBe(true);
    expect(isSameJob('https://a.com/1', 'https://a.com/2')).toBe(false);
    expect(isSameJob('', '')).toBe(false);
});

describe('lookUpJob', () => {
    afterEach(() => vi.unstubAllGlobals());
    const look = (url: string, answer: unknown, status = 200) => {
        const fetched = vi.fn((_url: string) => Promise.resolve(new Response(JSON.stringify(answer), { status })));
        vi.stubGlobal('fetch', fetched);
        return lookUpJob(parseJobLink(url)!, url, new AbortController().signal);
    };

    test('Greenhouse', async () => {
        const job = { title: 'Account Executive', company_name: 'Figma', location: { name: 'San Francisco, CA • New York, NY' }, pay_input_ranges: [{ min_cents: 12500000, max_cents: 15000000, currency_type: 'USD' }] };
        expect(await look('https://boards.greenhouse.io/figma/jobs/628?utm_source=x', job)).toEqual(
            { role: 'Account Executive', company: 'Figma', location: 'San Francisco, CA / New York, NY', salary: '$125k-$150k', contact: '', industry: '', url: 'https://boards.greenhouse.io/figma/jobs/628' });
        expect(await look('https://boards.greenhouse.io/figma/jobs/628', { title: 'Barista', pay_input_ranges: [] })).toMatchObject({ company: 'Figma', location: '', salary: '' });
    });

    test('Lever', async () => {
        const job = { text: 'Partner', categories: { location: 'Singapore' }, workplaceType: 'hybrid', salaryRange: { min: 40, max: 50, currency: 'USD', interval: 'per-hour-wage' } };
        expect(await look(`https://jobs.lever.co/acme-labs/${ID}/apply`, job)).toMatchObject({ role: 'Partner', company: 'Acme Labs', location: 'Singapore (Hybrid)', salary: '$40-$50/hr', url: `https://jobs.lever.co/acme-labs/${ID}` });
    });

    test('Ashby', async () => {
        const url = `https://jobs.ashbyhq.com/ramp/${ID}`;
        const jobs = [{ id: 'other' }, { id: ID, title: 'Growth Lead', location: 'London, UK', workplaceType: 'OnSite', compensation: { scrapeableCompensationSalarySummary: '£92K - £126K' } }];
        expect(await look(url, { jobs })).toMatchObject({ role: 'Growth Lead', company: 'Ramp', location: 'London, UK', salary: '£92K - £126K' });
        await expect(look(url, { jobs: [] })).rejects.toThrow(JobNotFoundError);
    });

    test('SmartRecruiters', async () => {
        const job = { name: 'Engineer', company: { name: 'Bosch Group' }, location: { city: 'Walldorf', country: 'de', remote: false, hybrid: false }, industry: { label: 'Electrical And Electronic Manufacturing' } };
        expect(await look('https://jobs.smartrecruiters.com/BoschGroup/744-x', job)).toMatchObject({ role: 'Engineer', company: 'Bosch Group', location: 'Walldorf', industry: 'Electrical And Electronic Manufacturing' });
    });

    test('Workable', async () => {
        const account = { name: 'Hugging Face', jobs: [{ shortcode: '81B46579FE', title: 'ML Engineer', telecommuting: true, city: 'Paris', industry: 'Computer Software' }] };
        expect(await look('https://apply.workable.com/huggingface/j/81B46579FE/', account)).toMatchObject({ role: 'ML Engineer', company: 'Hugging Face', location: 'Remote', industry: 'Computer Software' });
    });

    test('tells a missing job from a broken site', async () => {
        await expect(look('https://boards.greenhouse.io/figma/jobs/1', {}, 404)).rejects.toThrow(JobNotFoundError);
        await expect(look('https://boards.greenhouse.io/figma/jobs/1', {}, 500)).rejects.not.toThrow(JobNotFoundError);
    });
});
