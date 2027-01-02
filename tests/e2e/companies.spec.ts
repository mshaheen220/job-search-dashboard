import { Account, dialog, expect, goTo, open, row, test } from './fixtures';

const colorOf = (locator: import('@playwright/test').Locator) => locator.evaluate(e => getComputedStyle(e).borderTopColor);

test.beforeEach(async ({ account }) => {
    await account.insertJobs([{ company: 'Acme', role: 'Engineer', categories: ['AI'] }, { company: 'Beta', role: 'Designer' }]);
    await account.insert('companies', [{ name: 'Acme', url: 'https://a.com', categories: ['AI', 'Big'] }]);
    await account.insert('user_settings', [{ custom_categories: { AI: [], Big: [] }, category_colors: { AI: '#10b981' } }]);
});

test('renaming a company updates its applications', async ({ page, account }) => {
    await open(page, account, 'Companies');
    await row(page, 'Acme').getByRole('button', { name: 'Edit company' }).click();
    await dialog(page).getByLabel('Company name *').fill('Acme 2');
    await dialog(page).getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => account.rows('companies?select=name')).toEqual([{ name: 'Acme 2' }]);
    await expect.poll(() => account.rows('jobs?select=company&order=id')).toEqual([{ company: 'Acme 2' }, { company: 'Beta' }]);
    await expect(page.locator('tbody tr')).toHaveCount(2);
});

test('renaming a category updates everything that uses it', async ({ page, account }) => {
    await open(page, account, 'Companies');
    await page.getByRole('button', { name: 'Manage categories' }).click();
    await dialog(page).locator('.category-list-item', { hasText: 'AI' }).getByRole('button', { name: 'Edit' }).click();
    await dialog(page).getByLabel('New name for AI').fill('ML');
    await dialog(page).getByRole('button', { name: 'Save' }).click();
    await expect.poll(() => account.rows('companies?select=categories')).toEqual([{ categories: ['ML', 'Big'] }]);
    await expect.poll(() => account.rows('jobs?select=categories&id=eq.1')).toEqual([{ categories: ['ML'] }]);
    await expect.poll(() => account.rows('user_settings?select=category_colors')).toEqual([{ category_colors: { ML: '#10b981' } }]);

    await page.reload();
    await goTo(page, 'Companies');
    await page.getByRole('button', { name: 'Manage categories' }).click();
    await expect(dialog(page).locator('.category-list')).toContainText('ML');
    await expect(dialog(page).locator('.category-list')).not.toContainText('AI');
});

test('changes the category of several companies at once', async ({ page, account }) => {
    await open(page, account, 'Companies');
    await page.getByLabel('Select all').check();
    await page.getByRole('button', { name: 'Change category' }).click();
    await page.getByLabel('Category', { exact: true }).selectOption('Create new category');
    await page.getByLabel('New category name').fill('Remote');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect.poll(() => account.rows('companies?select=name,categories&order=name')).toEqual([{ name: 'Acme', categories: ['Remote'] }, { name: 'Beta', categories: ['Remote'] }]);
});

test('shows unselected categories in grey, with a dot in their color', async ({ page, account }) => {
    await open(page, account, 'Applications');
    await page.getByRole('button', { name: 'Add application' }).click();
    const button = dialog(page).getByRole('button', { name: 'AI' });
    await expect(button).not.toHaveCSS('border-top-color', 'rgb(16, 185, 129)');
    await expect(button.locator('span')).toHaveCSS('color', 'rgb(16, 185, 129)');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toHaveCSS('border-top-color', 'rgb(16, 185, 129)');

    await dialog(page).getByLabel('New category name').fill('Fresh');
    const swatch = dialog(page).getByLabel('Choose category color');
    expect(await swatch.boundingBox()).toMatchObject({ width: 40, height: 40 });
    await swatch.fill('#ff0000');
    await dialog(page).getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog(page).getByRole('button', { name: 'Fresh' })).toHaveAttribute('aria-pressed', 'true');
    expect(await colorOf(dialog(page).getByRole('button', { name: 'Fresh' }))).toBe('rgb(255, 0, 0)');
});

test('offers ready-made categories', async ({ page }) => {
    const newcomer = await Account.create();
    await open(page, newcomer, 'Companies');
    await page.getByRole('button', { name: 'Add company' }).click();
    const form = dialog(page);
    // With no categories yet, the ready-made ones are already showing.
    const pills = form.locator('.category-selector-btn');
    const pill = form.getByRole('button', { name: 'Healthcare' });
    const places = () => pills.evaluateAll(all => all.map(e => [e.textContent.slice(1), e.getBoundingClientRect().x, e.getBoundingClientRect().y]));
    // The window slides in first.
    await page.waitForFunction(() => document.getAnimations().length === 0);
    const before = await places();
    expect(before.length).toBeGreaterThan(20);
    // Choosing one, or changing your mind, doesn't move anything.
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'true');
    expect(await places()).toEqual(before);
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'false');
    expect(await places()).toEqual(before);
    await pill.click();
    await form.getByLabel('Company name *').fill('Acme');
    await form.getByLabel('Careers page URL *').fill('https://a.com');
    await form.getByRole('button', { name: 'Add company' }).click();
    await expect.poll(() => newcomer.rows('companies?select=name,categories')).toEqual([{ name: 'Acme', categories: ['Healthcare'] }]);
    expect(await newcomer.rows('user_settings?select=custom_categories,category_colors')).toEqual([{ custom_categories: { Healthcare: [] }, category_colors: { Healthcare: '#ec4899' } }]);

    // Afterwards they stay out of the way.
    await page.getByRole('button', { name: 'Add company' }).click();
    await expect(form.getByRole('button', { name: 'Healthcare' })).toBeVisible();
    await expect(form.getByRole('button', { name: 'Games' })).toBeHidden();
    await form.getByRole('button', { name: 'More categories' }).click();
    await expect(form.getByRole('button', { name: 'Games' })).toBeVisible();
});

test('hides and unhides a company', async ({ page, account }) => {
    await open(page, account, 'Companies');
    await row(page, 'Beta').getByRole('button', { name: 'Hide company' }).click();
    await expect(row(page, 'Beta')).toHaveCount(0);
    await expect.poll(() => account.rows('user_settings?select=blocked_companies')).toEqual([{ blocked_companies: ['Beta'] }]);
    await page.getByLabel('Show hidden (1)').check();
    await row(page, 'Beta').getByRole('button', { name: 'Unhide company' }).click();
    await expect.poll(() => account.rows('user_settings?select=blocked_companies')).toEqual([{ blocked_companies: [] }]);
});
