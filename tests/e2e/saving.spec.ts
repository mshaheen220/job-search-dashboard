import { dialog, expect, goTo, open, row, signIn, test } from './fixtures';

const oldJobs = (count: number) => Array.from({ length: count }, (_, i) => ({
    id: 1700000000000 + i, company: `Co ${i % 40}`, role: `Role ${i}`, status: 'Applied', priority: 'Tier 2', dateApplied: '2026-11-02', progression: 'Application', categories: [], interviews: [],
}));

test('never writes when loading fails, and retries when saving does', async ({ page, account }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await account.insertJobs([{}, {}]);
    let offline = true;
    let writes = 0;
    await page.route('**/rest/v1/**', route => {
        if (!['GET', 'OPTIONS'].includes(route.request().method())) writes++;
        return offline ? route.abort() : route.continue();
    });

    await page.goto('./');
    await signIn(page, account);
    await expect(page.getByText("Couldn't load your data")).toBeVisible({ timeout: 30_000 });
    offline = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.getByRole('button', { name: 'Toggle menu' }).click();
    await goTo(page, 'Applications');
    await expect(row(page, 'Role 1')).toBeVisible();
    expect(writes).toBe(0);

    offline = true;
    await row(page, 'Role 1').getByRole('button', { name: 'Delete' }).click();
    const warning = page.getByRole('alert');
    await expect(warning).toBeVisible({ timeout: 30_000 });
    expect(await account.rows('jobs')).toHaveLength(2);
    offline = false;
    await warning.getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => account.rows('jobs?select=id')).toEqual([{ id: '2' }]);
    await expect(warning).toBeHidden();
});

test('offers to import data saved by old versions, once', async ({ page, account }) => {
    const jobs = oldJobs(1203);
    jobs[1].id = jobs[0].id;
    await page.addInitScript(saved => { localStorage.jobTrackerJobs ??= saved; }, JSON.stringify(jobs));
    await open(page, account);
    expect(await account.rows('jobs')).toEqual([]);
    await page.getByRole('status').getByRole('button', { name: 'Import' }).click();
    // Two pages, since the database returns at most 1000 rows at a time.
    await expect.poll(async () => (await account.rows('jobs?select=id&limit=1000')).length + (await account.rows('jobs?select=id&offset=1000')).length).toBe(1203);

    await page.reload();
    await goTo(page, 'Applications');
    await expect(page.getByText('1203 applications')).toBeVisible();
    await expect(page.getByText('Bring over your saved data?')).toBeHidden();
    expect(await page.evaluate(() => (JSON.parse(localStorage.jobTrackerJobs) as unknown[]).length)).toBe(1203);
});

test('restores a backup it made', async ({ page, account, dialogs }) => {
    await account.insertJobs([{ role: 'Engineer', notes: 'line 1\nline 2', fit_level: 3 }]);
    await open(page, account);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up' }).click()]);
    await goTo(page, 'Applications');
    await row(page, 'Engineer').getByRole('button', { name: 'Delete' }).click();
    await expect.poll(() => account.rows('jobs')).toEqual([]);

    await page.getByRole('navigation').getByRole('button', { name: 'Import' }).click();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), dialog(page).getByText('Choose file').click()]);
    const path = test.info().outputPath('backup.json');
    await download.saveAs(path);
    await chooser.setFiles(path);
    await dialog(page).getByRole('button', { name: 'Replace all data' }).click();
    await expect.poll(() => account.rows('jobs?select=role,notes,fit_level')).toEqual([{ role: 'Engineer', notes: 'line 1\nline 2', fit_level: 3 }]);
    expect(dialogs.at(-1)).toContain('Imported 1 jobs');
    expect(dialogs.join()).not.toContain('integrity');
});
