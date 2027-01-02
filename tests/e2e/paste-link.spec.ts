import type { Page } from '@playwright/test';
import { dialog, expect, open, test } from './fixtures';

const LINK = 'https://job-boards.greenhouse.io/figma/jobs/628';

/** Answers for the job site, so the tests don't depend on real jobs. */
const answer = (page: Page, id: number, job: object, status = 200) => page.route(`https://boards-api.greenhouse.io/v1/boards/figma/jobs/${id}?*`, route => route.fulfill({ status, json: job }));

test.beforeEach(async ({ page, account }) => {
    await account.insert('companies', [{ name: 'FIGMA', categories: ['Design'], fit_level: 2 }]);
    await open(page, account, 'Applications');
    await page.getByRole('button', { name: 'Add application' }).click();
});

test('fills in an application from a pasted link', async ({ page, account }) => {
    await answer(page, 628, { title: 'Account Executive', company_name: 'Figma', location: { name: 'New York, NY' }, pay_input_ranges: [{ min_cents: 12000000, max_cents: 15000000, currency_type: 'USD' }] });
    await answer(page, 629, { title: 'Designer', company_name: 'Figma', location: { name: 'Erie, PA' }, pay_input_ranges: [{ min_cents: 12550000, max_cents: 15000000, currency_type: 'USD' }] });
    const form = dialog(page);
    await form.getByLabel('Location').fill('My own note');
    await form.getByLabel('Job URL').fill(LINK);
    await expect(form.getByRole('status')).toContainText('Filled in from the link');
    await expect(form.getByLabel('Company *')).toHaveValue('FIGMA');
    await expect(form.getByLabel('Role title *')).toHaveValue('Account Executive');
    await expect(form.getByLabel('Lowest salary')).toHaveValue('120');
    await expect(form.getByLabel('Fit Level')).toHaveValue('Decent');
    await expect(form.getByRole('button', { name: 'Design', exact: true })).toHaveAttribute('aria-pressed', 'true');

    // Another link replaces what the first one filled in, but never what was typed.
    await form.getByLabel('Job URL').fill(LINK.replace('628', '629'));
    await expect(form.getByLabel('Role title *')).toHaveValue('Designer');
    // The lists only go up in steps of $10k, so this needs the text box.
    await expect(form.getByRole('textbox', { name: 'Salary' })).toHaveValue('$125.5k-$150k');
    await expect(form.getByLabel('Location')).toHaveValue('My own note');
    await form.getByRole('button', { name: 'Save application' }).click();
    await expect.poll(() => account.rows('jobs?select=company,role,url,location')).toEqual([{ company: 'FIGMA', role: 'Designer', url: LINK.replace('628', '629'), location: 'My own note' }]);

    // The same job, written another way.
    await page.getByRole('button', { name: 'Add application' }).click();
    await form.getByLabel('Job URL').fill('https://boards.greenhouse.io/figma/jobs/629?gh_src=x');
    await expect(form.getByRole('status')).toContainText("You've already added this job.");
    await form.getByRole('button', { name: 'View it' }).click();
    await expect(page.getByRole('dialog', { name: 'Application details' })).toContainText('Designer @ FIGMA');
});

test('explains when a link can not fill in the form', async ({ page }) => {
    await answer(page, 628, {}, 404);
    await page.route('https://api.lever.co/**', route => route.abort());
    const link = dialog(page).getByLabel('Job URL');
    const status = dialog(page).getByRole('status');
    await expect(status).toContainText('Works with Greenhouse');
    await link.fill(LINK);
    await expect(status).toContainText('It may have closed');
    await link.fill('https://jobs.lever.co/acme/123');
    await expect(status).toContainText("Couldn't look up that job right now");
    await link.fill('https://www.linkedin.com/jobs/view/42/');
    await expect(status).toContainText('Save job button');
    await expect(link).toHaveValue('https://www.linkedin.com/jobs/view/42/');
});
