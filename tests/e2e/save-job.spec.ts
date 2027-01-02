import type { Page } from '@playwright/test';
import { chooseAccountItem, dialog, expect, open, signIn, test } from './fixtures';

/** Gets the bookmark from the app, as a person would. */
async function getBookmark(page: Page) {
    await chooseAccountItem(page, 'Save job button');
    const href = await dialog(page).getByRole('link', { name: 'Save job' }).getAttribute('href');
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    return decodeURIComponent(href!.replace('javascript:', ''));
}

/** Clicks the bookmark on a made-up page, and returns the tab it opens. Nothing is sent to the real site. */
async function saveFrom(page: Page, bookmark: string, url: string, html: string) {
    await page.context().route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    const jobPage = await page.context().newPage();
    await jobPage.goto(url);
    const [app] = await Promise.all([jobPage.waitForEvent('popup'), jobPage.evaluate(bookmark)]);
    return app;
}

const about = '<h2>About the company</h2><div><a href="/company/acme/">Acme</a> 5 months ago</div>';
const layouts = {
    'search results': ['https://www.linkedin.com/jobs/search/?currentJobId=42&keywords=designer', `<title>(2) designer Jobs | LinkedIn</title><h1>designer in Erie</h1><div>
        <ul><li><a href="/jobs/view/41/">Other job</a><div>Wrong Inc</div></li><li><a href="/jobs/view/42/">Senior Designer</a><div>Acme</div><div>3 days ago</div></li></ul>
        <main><div class="top"><div><a href="/company/acme/life"><img alt=""></a><a href="/company/acme/">Acme</a></div>
        <div><h1><a href="/jobs/view/42/?x=1">Senior Designer</a></h1></div><div><span>Erie, PA</span> <span>·</span> <span>Reposted 2 weeks ago</span> · <span>Over 100 applicants</span></div>
        <div style="display: flex"><button>$120K/yr - $150K/yr</button><button>Hybrid</button><button>Full-time</button></div></div>
        <section><h2>Meet the hiring team</h2><div><a href="/in/ann"><img alt=""></a><a href="/in/ann">Ann Lee</a></div></section>${about}</main></div>`],
    'scrambled class names': ['https://www.linkedin.com/jobs/view/42/', `<title>Senior Designer | Acme | LinkedIn</title><div class="_a1"><div class="_b2"><a href="https://www.linkedin.com/company/acme/">Acme</a></div>
        <div><p class="_c3">Senior Designer</p></div><p><span>Erie, PA</span> · <span>1 week ago</span></p><div style="display: flex"><a>$120K/yr - $150K/yr</a><a>Hybrid</a></div></div>
        <div><p>Meet the hiring team</p><a href="/in/ann"><p>Ann Lee</p><p>Recruiter</p></a></div><div>${about}</div>`],
    'signed-out page': ['https://www.linkedin.com/jobs/view/senior-designer-at-acme-42?trk=x', `<title>Acme hiring Senior Designer in Erie, PA | LinkedIn</title><section><h1 class="top-card-layout__title topcard__title">Senior Designer</h1>
        <h4><div><span><a href="https://www.linkedin.com/company/acme?trk=y">Acme</a></span> <span>Erie, PA</span></div><div><span>2 weeks ago</span> <span>Over 200 applicants</span></div></h4></section>
        <p>$120,000.00/yr - $150,000.00/yr</p><p>Hybrid</p><p>Meet the hiring team</p><a href="https://www.linkedin.com/in/ann">Ann Lee</a>${about}`],
} as const;

for (const [name, [url, html]] of Object.entries(layouts)) {
    test(`fills in an application from LinkedIn: ${name}`, async ({ page, account }) => {
        await account.insert('companies', [{ name: 'ACME', categories: ['AI'], fit_level: 3 }]);
        await open(page, account);
        const app = await saveFrom(page, await getBookmark(page), url, html);
        const form = dialog(app);
        await expect(form.getByRole('status')).toContainText('Filled in from the job page');
        await expect(form.getByLabel('Company *')).toHaveValue('ACME');
        await expect(form.getByLabel('Role title *')).toHaveValue('Senior Designer');
        await expect(form.getByLabel('Job URL')).toHaveValue('https://www.linkedin.com/jobs/view/42/');
        await expect(form.getByLabel('Location')).toHaveValue('Erie, PA (Hybrid)');
        await expect(form.getByLabel('Lowest salary')).toHaveValue('120');
        await expect(form.getByLabel('Highest salary')).toHaveValue('150');
        await expect(form.getByLabel('Contact name')).toHaveValue('Ann Lee');
        await expect(form.getByLabel('Fit Level')).toHaveValue('Great');
        await form.getByRole('button', { name: 'Save application' }).click();
        await expect.poll(() => account.rows('jobs?select=company,role,categories,status,date_applied')).toEqual([{ company: 'ACME', role: 'Senior Designer', categories: ['AI'], status: 'Saved', date_applied: null }]);

        // Reloading doesn't bring the form back, and saving the same job again shows the first one.
        await app.reload();
        await expect(app.getByRole('banner')).toBeVisible();
        await expect(dialog(app)).toBeHidden();
        const again = await saveFrom(app, await getBookmark(app), url, html);
        await expect(dialog(again).getByRole('status')).toHaveText("You've already added this job.");
    });
}

test('saves from a careers site, signing in first', async ({ page, account, browser }) => {
    await account.insert('user_settings', [{ custom_categories: { Growth: [], Design: [] } }]);
    await open(page, account);
    const bookmark = await getBookmark(page);
    const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
    const posting = { '@type': 'JobPosting', title: 'Growth Lead', hiringOrganization: { name: 'Ramp' }, jobLocationType: 'TELECOMMUTE', industry: 'Financial Services', baseSalary: { currency: 'USD', value: { minValue: 150000, maxValue: 180000, unitText: 'YEAR' } } };
    const app = await saveFrom(await context.newPage(), bookmark, 'https://jobs.example.com/ramp/1?utm_source=x', `<title>Jobs</title><script type="application/ld+json">${JSON.stringify(posting)}</script>`);
    await signIn(app, account);
    await expect(dialog(app).getByLabel('Company *')).toHaveValue('Ramp');
    await expect(dialog(app).getByLabel('Location')).toHaveValue('Remote');
    await expect(dialog(app).getByLabel('Lowest salary')).toHaveValue('150');
    await expect(dialog(app).getByLabel('Job URL')).toHaveValue('https://jobs.example.com/ramp/1');
    // It picks the person's categories that match the title, and a ready-made one for the industry.
    const finance = dialog(app).getByRole('button', { name: 'Finance' });
    await expect(finance).toHaveAttribute('aria-pressed', 'true');
    // Turned off, it stays there in case they change their mind.
    await finance.click();
    await expect(finance).toHaveAttribute('aria-pressed', 'false');
    await finance.click();
    await expect(dialog(app).getByRole('button', { name: 'Growth' })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog(app).getByRole('button', { name: 'Design', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await dialog(app).getByRole('button', { name: 'Save application' }).click();
    await expect.poll(async () => Object.keys((await account.rows('user_settings?select=custom_categories'))[0].custom_categories as object).sort()).toEqual(['Design', 'Finance', 'Growth']);
    await context.close();
});

test('says what it could not find', async ({ page, account }) => {
    await open(page, account);
    const app = await saveFrom(page, await getBookmark(page), 'https://example.com/about', '<h1>Designer</h1>');
    await expect(dialog(app).getByRole('status')).toContainText("Couldn't find the company");
    await expect(dialog(app).getByLabel('Role title *')).toHaveValue('Designer');
});
