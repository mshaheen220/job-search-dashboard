import { Account, API, expect, KEY, test } from './fixtures';

const JOB = { id: '1', company: 'X', role: 'Y', status: 'Applied', priority: 'Tier 1' };

test('users can only reach their own rows', async ({ account: owner }) => {
    const other = await Account.create();
    await owner.insertJobs([JOB]);

    expect(await other.rows('jobs?select=*')).toEqual([]);
    expect((await other.request('jobs', 'POST', { ...JOB, user_id: owner.id })).status).toBe(403);
    expect(await (await other.request('jobs?id=eq.1', 'PATCH', { company: 'changed' })).json()).toEqual([]);
    expect(await (await other.request('jobs?id=eq.1', 'DELETE')).json()).toEqual([]);
    expect((await owner.request('jobs?id=eq.1', 'PATCH', { user_id: other.id })).status).toBe(403);
    expect(await owner.rows('jobs?select=company')).toEqual([{ company: 'X' }]);
});

test('signed-out visitors can\'t read anything', async () => {
    for (const table of ['jobs', 'companies', 'user_settings']) {
        const response = await fetch(`${API}/rest/v1/${table}?select=*`, { headers: { apikey: KEY } });
        expect(response.status, table).toBe(401);
    }
});
