import type { BackupData, Job } from '../types';
import { APP_CONFIG } from './constants';
import { formatDate, todayString } from './dates';
import { getFitLevelLabel } from './labels';
import { checksum } from './validation';

function download(content: string, type: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

const CSV_COLUMNS: [string, (job: Job) => string][] = [
    ['Company', j => j.company],
    ['Role', j => j.role],
    ['Status', j => j.status],
    ['Priority', j => j.priority],
    ['Progression', j => j.progression],
    ['Fit level', j => (j.fitLevel ? getFitLevelLabel(j.fitLevel) : '')],
    ['Categories', j => j.categories.join('; ')],
    ['Date applied', j => formatDate(j.dateApplied)],
    ['Close reason', j => j.closeReason],
    ['Close date', j => formatDate(j.followUp)],
    ['Next follow-up', j => formatDate(j.nextFollowUp)],
    ['URL', j => j.url],
    ['Resume URL', j => j.resumeUrl],
    ['Cover letter URL', j => j.coverLetterUrl],
    ['Salary', j => j.salary],
    ['Location', j => j.location],
    ['Contact name', j => j.contact],
    ['Interviews', j => j.interviews.map(i => `${i.type} (${i.date ? new Date(i.date).toLocaleString() : 'no date'})`).join('; ')],
    ['Notes', j => j.notes],
];

function csvCell(value: string): string {
    // Spreadsheets run text that starts like a formula; a leading apostrophe keeps it as text.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
}

export const toCsv = (jobs: Job[]) => [
    CSV_COLUMNS.map(([header]) => csvCell(header)),
    ...jobs.map(job => CSV_COLUMNS.map(([, value]) => csvCell(value(job)))),
].map(row => row.join(',')).join('\r\n');

// The byte order mark tells Excel the file is UTF-8.
export const downloadCsv = (jobs: Job[]) => download(`\uFEFF${toCsv(jobs)}`, 'text/csv', `job-search-${todayString()}.csv`);

export function downloadBackup(data: BackupData) {
    const backup = { version: APP_CONFIG.VERSION, exportDate: new Date().toISOString(), checksum: checksum(data), data };
    download(JSON.stringify(backup, null, 2), 'application/json', `job-tracker-backup-${todayString()}.json`);
}
