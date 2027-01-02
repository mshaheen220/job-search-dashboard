import type { Page } from '@playwright/test';
import { daysFromNow, dialog, expect, goTo, open, row, test } from './fixtures';

const PHONE = { width: 390, height: 844 };

async function openOnPhone(page: Page, view?: string) {
    await page.setViewportSize(PHONE);
    if (!view) return;
    await page.getByRole('button', { name: 'Toggle menu' }).click();
    await goTo(page, view);
}

test('asks before dropping what was typed into a form', async ({ page, account }) => {
    // Answered here instead of by the fixture, which accepts everything.
    page.removeAllListeners('dialog');
    const asked: string[] = [];
    let accept = false;
    page.on('dialog', prompt => { asked.push(prompt.message()); void (accept ? prompt.accept() : prompt.dismiss()); });
    await open(page, account, 'Applications');
    const outside = { x: 5, y: 300 };

    // Nothing to lose, so nothing to ask.
    await page.getByRole('button', { name: 'Add application' }).click();
    await page.mouse.click(outside.x, outside.y);
    await expect(dialog(page)).toBeHidden();
    expect(asked).toHaveLength(0);

    await page.getByRole('button', { name: 'Add application' }).click();
    await dialog(page).getByLabel('Role title *').fill('Half typed');
    await page.mouse.click(outside.x, outside.y);
    await page.keyboard.press('Escape');
    await expect(dialog(page).getByLabel('Role title *')).toHaveValue('Half typed');
    expect(asked).toHaveLength(2);
    expect(asked[0]).toContain('Close without saving?');

    accept = true;
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
});

test('filters applications by category', async ({ page, account }) => {
    await account.insertJobs([{ categories: ['Finance'] }, { categories: ['Software', 'Finance'] }, { categories: ['Software'] }, {}]);
    await open(page, account, 'Applications');
    const choose = (name: string) => page.getByRole('checkbox', { name, exact: true }).click();
    await page.getByRole('button', { name: 'All categories' }).click();
    await choose('Finance');
    await expect(row(page, 'Role 1')).toBeVisible();
    await expect(row(page, 'Role 2')).toBeVisible();
    await expect(row(page, 'Role 3')).toBeHidden();
    await choose('Finance');
    await choose('None');
    await expect(row(page, 'Role 4')).toBeVisible();
    await expect(row(page, 'Role 1')).toBeHidden();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(row(page, 'Role 1')).toBeVisible();
});

test('remembers the chosen columns', async ({ page, account }) => {
    await account.insertJobs([{ salary: '$95/hour' }]);
    await open(page, account, 'Applications');
    await expect(page.getByText('$95/hour')).toBeHidden();
    await page.getByRole('button', { name: 'Columns' }).click();
    await page.getByRole('checkbox', { name: 'Salary' }).click();
    await expect(page.getByText('$95/hour')).toBeVisible();
    await page.reload();
    await goTo(page, 'Applications');
    await expect(page.getByText('$95/hour')).toBeVisible();
});

test('shows where things stand on a phone', async ({ page, account }) => {
    await account.insertJobs([
        { company: 'Globex', status: 'In Progress', progression: 'Recruiter Screen', interviews: [{ id: 'i1', type: 'Hiring Manager', format: 'Zoom', date: `${daysFromNow(2)}T10:00`, interviewers: [], notes: '', connectionDetails: 'https://example.com/meet' }], location: '' },
        { company: 'Initech', status: 'Applied', progression: 'Application', interviews: [], location: 'Remote' },
    ]);
    await open(page, account);
    await openOnPhone(page);
    await expect(page.getByRole('region', { name: 'Upcoming interviews' })).toContainText('Globex: Role 1');
    await expect(page.getByRole('link', { name: 'Join meeting' })).toBeVisible();
    await expect(page.getByText('Total applications')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Applications and responses over time' })).toBeHidden();
    await page.getByRole('button', { name: 'Show charts' }).click();
    await expect(page.getByRole('img', { name: 'Applications and responses over time' })).toBeVisible();

    await openOnPhone(page, 'Applications');
    const list = page.getByRole('list', { name: 'Applications' });
    await expect(list.getByRole('button', { name: /Globex.*Recruiter Screen/ })).toBeVisible();
    await page.getByRole('button', { name: 'Filters' }).click();
    await page.getByRole('button', { name: 'All statuses' }).click();
    await page.getByRole('checkbox', { name: 'Applied', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible();
    await expect(list.getByRole('button')).toHaveCount(1);

    // Only what's filled in is shown, so the details are quick to read.
    await list.getByRole('button', { name: /Initech/ }).click();
    await expect(dialog(page).getByLabel('Location')).toHaveValue('Remote');
    await expect(dialog(page).getByText('Salary')).toBeHidden();
});
