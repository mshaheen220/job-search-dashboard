import { describe, expect, it } from 'vitest';
import { toCsv } from '../../src/lib/export';
import { checksum, cleanUrl, parseBackup, validateJob } from '../../src/lib/validation';
import { job } from './helpers';

describe('CSV export', () => {
    it('escapes quotes, commas and line breaks', () => {
        const [header, ...lines] = toCsv([job({ company: 'Yum! "Brands", Inc', notes: 'one\ntwo' })]).split('\r\n');
        expect(header.startsWith('"Company","Role","Status"')).toBe(true);
        expect(lines).toHaveLength(1);
        expect(lines[0]).toContain('"Yum! ""Brands"", Inc"');
        expect(lines[0]).toContain('"one\ntwo"');
    });

    it('stops spreadsheets from running text as a formula', () => {
        expect(toCsv([job({ notes: '=HYPERLINK("http://x")' })])).toContain(`"'=HYPERLINK(""http://x"")"`);
    });
});

describe('reading records', () => {
    it('drops links that could run code', () => {
        expect(cleanUrl('javascript:alert(1)')).toBe('');
        expect(cleanUrl('https://example.com/a')).toBe('https://example.com/a');
    });

    it('falls back to known values', () => {
        expect(validateJob({ company: 'A', role: 'B', status: 'Nonsense', dateApplied: '2027-01-01' })).toMatchObject({ status: 'Applied', priority: 'Tier 2', progression: 'Application', interviews: [] });
    });
});

describe('reading a backup', () => {
    const data = { jobs: [job(), { role: 'No company' }], categoryColors: { AI: '#ff0000', Bad: 'red;' }, blockedCompanies: ['X', 5] };

    it('keeps the valid records and reports the rest', () => {
        const backup = parseBackup(JSON.stringify({ version: '3.0.0', checksum: checksum(data), data }));
        expect(backup.isIntact).toBe(true);
        expect(backup.data.jobs).toHaveLength(1);
        expect(backup.skippedJobs).toEqual([expect.stringContaining('Job 2')]);
        expect(backup.data.categoryColors).toEqual({ AI: '#ff0000' });
    });

    it('notices changes made to the file', () => {
        expect(parseBackup(JSON.stringify({ checksum: 'wrong', data })).isIntact).toBe(false);
    });

    it('reads the earliest format, without a wrapper', () => {
        expect(parseBackup(JSON.stringify({ jobs: [job()] })).totalJobs).toBe(1);
    });

    it.each([['{', 'not a JSON file'], ['{}', 'missing jobs'], ['[]', 'must be an object']])('refuses %s', (text, message) => {
        expect(() => parseBackup(text)).toThrow(message);
    });
});
