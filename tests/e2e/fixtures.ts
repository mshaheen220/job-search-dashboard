import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// The fixed defaults of every local Supabase install.
export const API = 'http://127.0.0.1:54321';
export const KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
export const PASSWORD = 'test-pass-123';

type Row = Record<string, unknown>;

/** A user of the local database, with direct access to their rows. */
export class Account {
    private constructor(readonly email: string, readonly id: string, private readonly token: string) {}

    static async create(): Promise<Account> {
        const email = `test-${crypto.randomUUID()}@example.com`;
        const response = await fetch(`${API}/auth/v1/signup`, {
            method: 'POST',
            headers: { apikey: KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: PASSWORD }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(`Couldn't create a test user: ${JSON.stringify(body)}`);
        return new Account(email, body.user.id, body.access_token);
    }

    request = (path: string, method = 'GET', body?: unknown) => fetch(`${API}/rest/v1/${path}`, {
        method,
        headers: { apikey: KEY, Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    async rows(path: string): Promise<Row[]> {
        const response = await this.request(path);
        expect(response.ok).toBe(true);
        return await response.json() as Row[];
    }

    async insert(table: string, rows: Row[]) {
        const response = await this.request(table, 'POST', rows.map(row => ({ user_id: this.id, ...row })));
        expect(response.status, await response.text()).toBe(201);
    }

    insertJobs = (jobs: Row[]) => this.insert('jobs', jobs.map((job, i) => (
        { id: String(i + 1), company: 'Acme', role: `Role ${i + 1}`, status: 'Applied', priority: 'Tier 2', progression: 'Application', date_applied: daysFromNow(0), categories: [], fit_level: null, next_follow_up: null, status_history: [], close_reason: null, interviews: [], ...job })));
}

/** YYYY-MM-DD in the browser's time zone. */
export const daysFromNow = (days: number) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(Date.now() + days * 24 * 60 * 60 * 1000);

export const test = base.extend<{ account: Account; dialogs: string[] }>({
    // oxlint-disable-next-line no-empty-pattern -- Playwright requires a destructured first argument.
    account: async ({}, provide) => provide(await Account.create()),
    // Accepts every prompt and records what it said. Also fails a test when the page has an error.
    dialogs: [async ({ page }, provide) => {
        const dialogs: string[] = [];
        const errors: string[] = [];
        page.on('dialog', dialog => { dialogs.push(dialog.message()); void dialog.accept(); });
        page.on('pageerror', error => errors.push(error.message));
        await provide(dialogs);
        expect(errors).toEqual([]);
    }, { auto: true }],
});

export async function signIn(page: Page, account: Account, password = PASSWORD) {
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function open(page: Page, account: Account, view?: string) {
    await page.goto('./');
    await signIn(page, account);
    await expect(page.getByRole('banner')).toBeVisible();
    if (view) await goTo(page, view);
}

export const goTo = (page: Page, view: string) => page.getByRole('navigation').getByRole('button', { name: view }).click();
/** Chooses something from the account menu. */
export async function chooseAccountItem(page: Page, name: string) {
    await page.getByRole('button', { name: 'Account and data' }).click();
    await page.getByRole('group', { name: 'Account and data' }).getByRole('button', { name }).click();
}
export const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text });
export const dialog = (page: Page) => page.getByRole('dialog');

export { expect };
