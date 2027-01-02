import { daysFromNow, dialog, expect, goTo, open, row, test } from './fixtures';

const attention = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Needs attention' });

test('handles quiet applications with one tap each, and undoes', async ({ page, account }) => {
    await account.insertJobs(['Acme', 'Beta', 'Gamma', 'Fresh'].map((company, i) => ({ company, date_applied: daysFromNow(company === 'Fresh' ? -2 : -20 - i) })));
    await open(page, account);
    const item = (company: string) => attention(page).getByRole('listitem').filter({ hasText: company });
    await expect(attention(page).getByRole('listitem')).toHaveCount(3);
    await expect(item('Acme')).toContainText('Nothing new for 20 days');

    await item('Acme').getByRole('button', { name: 'Got a callback' }).click();
    await item('Beta').getByRole('button', { name: 'Rejected' }).click();
    await item('Gamma').getByRole('button', { name: 'Snooze a week' }).click();
    await expect(attention(page)).toBeHidden();
    await expect.poll(() => account.rows('jobs?select=status,progression,close_reason,follow_up,next_follow_up&order=id&limit=3')).toEqual([
        { status: 'In Progress', progression: 'Recruiter Screen', close_reason: null, follow_up: null, next_follow_up: null },
        { status: 'Closed', progression: 'Application', close_reason: 'Rejected', follow_up: daysFromNow(0), next_follow_up: null },
        { status: 'Applied', progression: 'Application', close_reason: null, follow_up: null, next_follow_up: daysFromNow(7) },
    ]);

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(item('Gamma')).toBeVisible();
    await expect.poll(() => account.rows('jobs?select=next_follow_up&company=eq.Gamma')).toEqual([{ next_follow_up: null }]);

    await goTo(page, 'Applications');
    await row(page, 'Acme').getByRole('button', { name: 'View' }).click();
    await expect(dialog(page).getByRole('list', { name: 'History' }).getByRole('listitem')).toHaveText([/Applied$/, /In Progress · Recruiter Screen$/]);
});

test('drops an undo that would overwrite a later edit', async ({ page, account }) => {
    await account.insertJobs([{ role: 'Engineer', date_applied: daysFromNow(-20) }]);
    await open(page, account);
    await attention(page).getByRole('button', { name: 'Snooze a week' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
    await goTo(page, 'Applications');
    await row(page, 'Engineer').getByRole('button', { name: 'Edit' }).click();
    await dialog(page).getByLabel('Location').fill('Erie');
    await dialog(page).getByRole('button', { name: 'Save application' }).click();
    await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden({ timeout: 1000 });
});

test('asks how an interview went', async ({ page, account }) => {
    const interview = { id: 'a', type: 'Hiring Manager', format: 'Phone', date: `${daysFromNow(-1)}T10:00`, duration: 30, interviewers: [], notes: '', sentiment: '', connectionDetails: '', round: 1 };
    await account.insertJobs([{ status: 'In Progress', interviews: [interview] }]);
    await open(page, account);
    await attention(page).getByRole('button', { name: 'Great' }).click();
    await expect(attention(page)).toBeHidden();
    await expect.poll(async () => JSON.stringify(await account.rows('jobs?select=interviews'))).toContain('"sentiment":"Great"');
});

test('adds an interview from any page', async ({ page, account }) => {
    await account.insertJobs([{ company: 'Acme', role: 'Engineer' }, { company: 'Done', status: 'Closed' }]);
    await open(page, account, 'Companies');
    await page.getByRole('button', { name: 'Quick add' }).click();
    await page.getByRole('button', { name: 'Interview', exact: true }).click();
    // The only open application is already chosen.
    await expect(dialog(page).getByLabel('Application')).toHaveValue('1');
    await dialog(page).getByLabel('Interview date and time').fill(`${daysFromNow(2)}T09:00`);
    await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
    await expect.poll(async () => account.rows('jobs?select=status,progression&id=eq.1')).toEqual([{ status: 'In Progress', progression: 'Recruiter Screen' }]);
    await goTo(page, 'Interviews');
    await expect(page.getByRole('button', { name: 'Upcoming (1)' })).toBeVisible();
});

test('fills in what it already knows about a company', async ({ page, account }) => {
    await account.insertJobs([{ company: 'Acme', location: 'Pittsburgh', contact: 'Ann Lee' }]);
    await account.insert('companies', [{ name: 'Acme', url: 'https://a.com', categories: ['AI'], fit_level: 3 }, { name: 'Beta', url: 'https://b.com', categories: ['Big'], fit_level: null }]);
    await open(page, account);
    await page.getByRole('button', { name: 'Quick add' }).click();
    await page.getByRole('button', { name: 'Application', exact: true }).click();
    const form = dialog(page);
    const suggestions = (label: string) => form.getByLabel(label).evaluate((input: HTMLInputElement) => [...input.list!.options].map(o => o.value));
    expect(await suggestions('Company *')).toEqual(['Acme', 'Beta']);
    expect(await suggestions('Location')).toEqual(['Pittsburgh']);
    expect(await suggestions('Contact name')).toEqual(['Ann Lee']);

    await form.getByLabel('Company *').fill('Beta');
    await expect(form.getByRole('button', { name: 'Big' })).toHaveAttribute('aria-pressed', 'true');
    await form.getByLabel('Company *').fill('acme');
    await expect(form.getByRole('button', { name: 'AI' })).toHaveAttribute('aria-pressed', 'true');
    await expect(form.getByRole('button', { name: 'Big' })).toHaveAttribute('aria-pressed', 'false');
    await expect(form.getByLabel('Fit Level')).toHaveValue('Great');
    await form.getByLabel('Role title *').fill('Engineer');
    await form.getByLabel('Lowest salary').selectOption('$150k');
    await form.getByLabel('Highest salary').selectOption('$180k');
    await form.getByRole('button', { name: '1 week' }).click();
    await form.getByRole('button', { name: 'Save application' }).click();
    // Typed in lower case, but stored under the company's own name.
    await expect.poll(() => account.rows('jobs?select=company,salary,next_follow_up,categories,fit_level&role=eq.Engineer')).toEqual([
        { company: 'Acme', salary: '$150k-$180k', next_follow_up: daysFromNow(7), categories: ['AI'], fit_level: 3 },
    ]);
});

test('keeps exact salaries as typed', async ({ page, account }) => {
    await account.insertJobs([{ role: 'Engineer', salary: '$75/hr' }]);
    await open(page, account, 'Applications');
    await row(page, 'Engineer').getByRole('button', { name: 'Edit' }).click();
    await expect(dialog(page).getByLabel('Salary', { exact: true }).locator('input')).toHaveValue('$75/hr');
});
