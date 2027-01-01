import { readFile } from 'node:fs/promises';
import pkg from '../../package.json' with { type: 'json' };
import { Account, daysFromNow, dialog, expect, goTo, open, row, signIn, test } from './fixtures';

test('refuses a wrong password', async ({ page, account }) => {
    await page.goto('./');
    await signIn(page, account, 'wrong');
    await expect(page.getByRole('alert')).toContainText("don't match");
});

test('adds, edits and deletes applications', async ({ page, account }) => {
    await open(page, account, 'Applications');
    await expect(page.getByText(`v${pkg.version}`)).toBeVisible();

    await page.getByRole('button', { name: 'Add application' }).click();
    await dialog(page).getByLabel('Company *').fill('Acme');
    await dialog(page).getByLabel('Role title *').fill('Engineer');
    await dialog(page).getByRole('button', { name: 'Save application' }).click();
    await expect.poll(() => account.rows('jobs?select=company,role,date_applied')).toEqual([{ company: 'Acme', role: 'Engineer', date_applied: daysFromNow(0) }]);

    await row(page, 'Engineer').getByRole('button', { name: 'Edit' }).click();
    await dialog(page).getByLabel('Notes', { exact: true }).fill('hello');
    await dialog(page).getByRole('button', { name: 'Save application' }).click();
    await expect.poll(() => account.rows('jobs?select=notes')).toEqual([{ notes: 'hello' }]);

    // Deleting the last one matters: an empty list must be stored, not mistaken for missing data.
    await row(page, 'Engineer').getByRole('button', { name: 'Delete' }).click();
    await expect.poll(() => account.rows('jobs')).toEqual([]);
});

test('edits from the details window and shows the result', async ({ page, account }) => {
    await account.insertJobs([{ role: 'Engineer', notes: 'See https://example.com/x <b>soon</b>' }]);
    await open(page, account, 'Applications');
    await row(page, 'Engineer').getByRole('button', { name: 'View' }).click();
    const details = dialog(page);
    await expect(details.getByRole('link', { name: 'https://example.com/x' })).toBeVisible();
    await expect(details).toContainText('<b>soon</b>');

    await details.getByRole('button', { name: 'Edit' }).click();
    await details.getByLabel('Status').selectOption('Closed');
    await details.getByLabel('Close reason').selectOption('Withdrew');
    await details.getByLabel('Priority').selectOption('Tier 1');
    await details.getByRole('button', { name: 'Save' }).first().click();
    await expect(details.getByLabel('Status')).toHaveValue('Closed');
    await expect.poll(() => account.rows('jobs?select=status,close_reason,priority')).toEqual([{ status: 'Closed', close_reason: 'Withdrew', priority: 'Tier 1' }]);
});

test('adds an interview and lists it', async ({ page, account }) => {
    await account.insertJobs([{ role: 'Engineer' }]);
    await open(page, account, 'Applications');
    await row(page, 'Engineer').getByRole('button', { name: 'Edit' }).click();
    const form = dialog(page);
    await form.getByRole('button', { name: '+ Add Round' }).click();
    await form.getByLabel('Interview type').selectOption('Hiring Manager');
    await form.getByLabel('Interview date and time').fill(`${daysFromNow(3)}T10:00`);
    await form.getByLabel('Interviewer Name').fill('Ann Lee');
    await form.getByRole('button', { name: 'Add', exact: true }).last().click();
    await form.getByRole('button', { name: 'Save application' }).click();

    await goTo(page, 'Interviews');
    await expect(page.getByText('Ann Lee')).toBeVisible();
    await goTo(page, 'Dashboard');
    await expect(row(page, 'Hiring Manager')).toContainText('10:00 AM');
    await expect.poll(async () => JSON.stringify(await account.rows('jobs?select=interviews'))).toContain('Ann Lee');
});

test('filters, sorts and pages', async ({ page, account }) => {
    await account.insertJobs([
        { company: 'Zed', role: 'Writer', status: 'Closed', fit_level: 3 },
        ...Array.from({ length: 24 }, (_, i) => ({ company: 'Acme', role: `Role ${String(i).padStart(2, '0')}`, date_applied: daysFromNow(-i - 1) })),
    ]);
    await open(page, account, 'Applications');
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText('Writer');

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(5);
    await page.getByPlaceholder('Search applications').fill('role 0');
    await expect(page.getByText('10 of 25')).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(10);
    await page.getByRole('button', { name: 'Clear all' }).click();

    await page.getByRole('button', { name: 'All statuses' }).click();
    await page.getByLabel('Closed').check();
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.getByLabel('Closed').uncheck();
    await page.getByRole('columnheader', { name: 'Role' }).click();
    await expect(firstRow).toContainText('Role 00');
});

test('closes an application as rejected in two clicks', async ({ page, account, dialogs }) => {
    await account.insertJobs([{ role: 'Engineer' }]);
    await open(page, account, 'Applications');
    await row(page, 'Engineer').getByRole('button', { name: 'Close as rejected today' }).click();
    await expect.poll(() => account.rows('jobs?select=status,close_reason,follow_up')).toEqual([{ status: 'Closed', close_reason: 'Rejected', follow_up: daysFromNow(0) }]);
    expect(dialogs).toEqual(['Close "Engineer" at Acme as Rejected today?']);
});

test('exports a spreadsheet', async ({ page, account }) => {
    await account.insertJobs([{ company: 'Yum! "Brands", Inc' }]);
    await open(page, account, 'Applications');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
    expect(await readFile(await download.path(), 'utf8')).toContain('"Yum! ""Brands"", Inc"');
});

test('keeps accounts apart when switching', async ({ page, account }) => {
    const second = await Account.create();
    await account.insertJobs([{}]);
    await open(page, account, 'Applications');
    await expect(page.getByText('1 application', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await signIn(page, second);
    await goTo(page, 'Applications');
    await expect(page.getByText('0 applications', { exact: true })).toBeVisible();
    expect(await account.rows('jobs')).toHaveLength(1);
    expect(await second.rows('jobs')).toHaveLength(0);
});
