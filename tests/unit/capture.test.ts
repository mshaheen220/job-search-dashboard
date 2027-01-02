import { describe, expect, test } from 'vitest';
import { cleanJobUrl, findPay, matchCategories, parseCapture, readCapturedJob } from '../../src/lib/capture';

describe('cleanJobUrl', () => {
    test.each([
        ['https://www.linkedin.com/jobs/search/?currentJobId=123&keywords=x', 'https://www.linkedin.com/jobs/view/123/'],
        ['https://www.linkedin.com/jobs/view/designer-at-acme-456?trk=abc', 'https://www.linkedin.com/jobs/view/456/'],
        ['https://acme.com/jobs?gh_jid=7&utm_source=x&gh_src=y#apply', 'https://acme.com/jobs?gh_jid=7'],
        ['javascript:alert(1)', ''],
        ['nonsense', ''],
    ])('%s', (url, expected) => expect(cleanJobUrl(url)).toBe(expected));
});

describe('findPay', () => {
    test.each([
        ['Acme\n$120K/yr - $150K/yr\nRemote', '$120k-$150k'],
        ['$132,500/yr - $180,000/yr · Full-time', '$132.5k-$180k'],
        ['$45.50/hr - $60/hr', '$45.5-$60/hr'],
        ['$150K/yr', '$150k'],
        ['Raised $5 from friends', ''],
        ['No pay listed', ''],
    ])('%s', (text, expected) => expect(findPay(text)).toBe(expected));
});

describe('parseCapture', () => {
    const url = 'https://jobs.example.com/1';
    const posting = (extra: object) => parseCapture({ url, title: '', posting: { title: 'R&amp;D Lead', hiringOrganization: { name: 'Ramp' }, ...extra } });

    test('reads structured data', () => {
        expect(posting({
            jobLocation: [{ address: { addressLocality: 'London', addressRegion: 'England' } }, { address: { addressLocality: 'Paris', addressRegion: null, addressCountry: 'France' } }],
            baseSalary: { currency: 'GBP', value: { minValue: 92000, maxValue: 126000, unitText: 'YEAR' } },
        })).toEqual({ url, role: 'R&D Lead', company: 'Ramp', location: 'London, England / Paris', salary: 'GBP 92k-GBP 126k', contact: '', industry: '' });
        expect(posting({ jobLocationType: 'TELECOMMUTE', baseSalary: { currency: 'USD', value: { value: 50, unitText: 'HOUR' } } })).toMatchObject({ location: 'Remote', salary: '$50/hr' });
    });

    test.each([
        ['https://www.linkedin.com/jobs/view/1/', '(3) Designer | Acme | LinkedIn', 'Designer', 'Acme'],
        ['https://www.linkedin.com/jobs/view/1/', 'Acme hiring Designer in Erie, PA | LinkedIn', 'Designer', 'Acme'],
        ['https://www.linkedin.com/jobs/search/?currentJobId=1', '(3) Designer Jobs | LinkedIn', '', ''],
        [url, 'Job Application for Account Executive at Figma', 'Account Executive', 'Figma'],
        [url, 'Growth Lead @ Ramp', 'Growth Lead', 'Ramp'],
    ])('reads the title: %s %s', (pageUrl, title, role, company) => expect(parseCapture({ url: pageUrl, title })).toMatchObject({ role, company }));

    test('survives unexpected input', () => {
        expect(readCapturedJob('#save-job=%7Bbroken')).toBeNull();
        expect(readCapturedJob('#save-job=null')).toBeNull();
        expect(readCapturedJob('#other')).toBeNull();
        const odd = { url: 5, title: [], posting: 'x', card: { role: {}, text: 4 } };
        expect(readCapturedJob(`#save-job=${encodeURIComponent(JSON.stringify(odd))}`)).toMatchObject({ role: '', company: '', url: '' });
    });
});

describe('categories', () => {
    const industry = (about: string) => parseCapture({ url: 'https://www.linkedin.com/jobs/view/1/', title: '', about }).industry;

    test('reads the industry from LinkedIn', () => {
        expect(industry('About the company\nAcme\n1,234,567 followers\nFollow\nSoftware Development\n1,001-5,000 employees\n3,210 on LinkedIn')).toBe('Software Development');
        expect(industry('About the company\nAcme\n12 followers\nTechnology, Information and Internet 10,001+ employees 9 on LinkedIn')).toBe('Technology, Information and Internet');
        expect(industry('About the company\nAcme\n1,234 followers\n11-50 employees')).toBe('');
        expect(industry('')).toBe('');
    });

    test('matches whole words only', () => {
        const categories = ['AI', 'Design', 'Health Care', 'None', '!'];
        expect(matchCategories({ role: 'AI Design Lead', industry: '' }, categories)).toEqual(['AI', 'Design']);
        expect(matchCategories({ role: 'Retail Designer, None', industry: 'Hospitals and Health Care' }, categories)).toEqual(['Health Care']);
    });
});
