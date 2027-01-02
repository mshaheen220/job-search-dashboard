import { describe, expect, test } from 'vitest';
import { CATEGORY_POOL, inferCategories } from '../../src/lib/categories';

const infer = (role: string, industry: string, own: string[] = [], deleted: string[] = []) => inferCategories({ role, industry }, own, deleted);

describe('inferCategories', () => {
    test.each([
        ['Software Development', ['Software']],
        ['Technology, Information and Internet', ['Software']],
        ['IT Services and IT Consulting', ['Software']],
        ['Computer and Network Security', ['Cybersecurity']],
        ['Computer Games', ['Games']],
        ['Hospitals and Health Care', ['Healthcare']],
        ['Medical Equipment Manufacturing', ['Healthcare']],
        ['Pharmaceutical Manufacturing', ['Biotech & Pharma']],
        ['Motor Vehicle Manufacturing', ['Manufacturing & Hardware']],
        ['Financial Services', ['Finance']],
        ['E-Learning Providers', ['Education']],
        ['Non-profit Organizations', ['Nonprofit']],
        ['Business Consulting & Services', ['Consulting & Services']],
        ['Ranching', []],
        ['', []],
    ])('sorts the industry "%s"', (industry, expected) => expect(infer('Manager', industry)).toEqual(expected));

    test('uses the title only for fields that are about the job', () => {
        expect(infer('Senior AI Engineer', 'Financial Services')).toEqual(['AI & Data', 'Finance']);
        expect(infer('Marketing and Finance Manager', 'Software Development')).toEqual(['Software']);
        expect(infer('Retail Maintainer', '')).toEqual([]);
    });

    test("prefers the person's own categories", () => {
        expect(infer('Lead', 'Software Development', ['Software Development', 'None'])).toEqual(['Software Development']);
        expect(infer('Design Lead', 'Software Development', ['Design', 'Startup'])).toEqual(['Design', 'Software']);
        expect(infer('Designer, None', '', ['Design', 'None', '!'])).toEqual([]);
    });

    test('leaves out deleted ones', () => expect(infer('Lead', 'Computer Games', [], ['Games'])).toEqual([]));

    test('has distinct names', () => expect(new Set(CATEGORY_POOL.map(c => c.name)).size).toBe(CATEGORY_POOL.length));
});
