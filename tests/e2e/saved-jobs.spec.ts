import { daysFromNow, dialog, expect, goTo, open, row, test } from './fixtures';

const savedDaysAgo = (days: number) => ({ status: 'Saved', date_applied: null, status_history: [{ date: daysFromNow(-days), status: 'Saved', progression: 'Application' }] });

test('keeps saved jobs separate until they are applied to', async ({ page, account }) => {
    await account.insertJobs([{ company: 'Acme', ...savedDaysAgo(1) }, { company: 'Beta' }, { company: 'Gamma', ...savedDaysAgo(2) }]);
    await open(page, account);
    await expect(page.locator('.stat-card', { hasText: 'Total applications' }).locator('.stat-value')).toHaveText('1');
    await expect(page.locator('.stat-card', { hasText: 'Active pipeline' }).first().locator('.stat-value')).toHaveText('1');

    await goTo(page, 'Applications');
    await expect(row(page, 'Acme')).toContainText(/Saved \d/);
    await row(page, 'Acme').getByRole('button', { name: 'Mark as applied today' }).click();
    await row(page, 'Gamma').getByRole('button', { name: 'Not interested' }).click();
    await expect.poll(() => account.rows('jobs?select=status,date_applied,close_reason&order=id')).toEqual([
        { status: 'Applied', date_applied: daysFromNow(0), close_reason: null },
        { status: 'Applied', date_applied: daysFromNow(0), close_reason: null },
        { status: 'Closed', date_applied: null, close_reason: 'Not Pursued' },
    ]);
    await row(page, 'Acme').getByRole('button', { name: 'View' }).click();
    await expect(dialog(page).getByRole('list', { name: 'History' }).getByRole('listitem')).toHaveText([/Saved$/, /Applied$/]);
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await goTo(page, 'Dashboard');
    await expect(page.locator('.stat-card', { hasText: 'Total applications' }).locator('.stat-value')).toHaveText('2');
});

test('asks about jobs saved a week ago', async ({ page, account }) => {
    await account.insertJobs([{ company: 'Acme', ...savedDaysAgo(7) }, { company: 'Beta', ...savedDaysAgo(6) }]);
    await open(page, account);
    const attention = page.getByRole('region', { name: 'Needs attention' });
    await expect(attention.getByRole('listitem')).toHaveCount(1);
    await expect(attention).toContainText('Saved 7 days ago. Still interested?');
    await attention.getByRole('button', { name: 'I applied' }).click();
    await expect.poll(() => account.rows('jobs?select=status,date_applied&id=eq.1')).toEqual([{ status: 'Applied', date_applied: daysFromNow(0) }]);
});

test('hides what does not apply to a saved job in the form', async ({ page, account }) => {
    await open(page, account, 'Applications');
    await page.getByRole('button', { name: 'Add application' }).click();
    const form = dialog(page);
    await form.getByLabel('Status *').selectOption('Saved');
    await expect(form.getByLabel('Date applied')).toBeHidden();
    await form.getByLabel('Status *').selectOption('Applied');
    await expect(form.getByLabel('Date applied')).toHaveValue(daysFromNow(0));
    // Clear is only there when it would do something.
    await expect(form.getByRole('button', { name: 'Clear', exact: true })).toBeHidden();
    await form.getByLabel('New category name').fill('Nearby');
    await form.getByRole('button', { name: 'Add', exact: true }).click();
    await form.getByRole('button', { name: 'Clear', exact: true }).first().click();
    await expect(form.getByRole('button', { name: 'Nearby' })).toHaveAttribute('aria-pressed', 'false');
    // The arrow has room beside it, in every list.
    for (const list of await form.locator('select').all()) {
        await expect(list).toHaveCSS('background-position', /12px/);
        await expect(list).toHaveCSS('background-image', /svg/);
    }
});
