import { daysFromNow, expect, goTo, open, test } from './fixtures';

test('follows the system theme until one is chosen', async ({ page, account }) => {
    const html = page.locator('html');
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, account);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.getByRole('button', { name: 'Theme: System' }).click();
    await page.getByRole('button', { name: 'Theme: Day' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Theme: Night' })).toBeVisible();
    await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('draws the past 30 days', async ({ page, account }) => {
    await account.insertJobs([0, 1, 1, 1, 1, 9].map(days => ({ date_applied: daysFromNow(-days) })));
    await open(page, account);
    await page.getByRole('button', { name: 'Past 30 days' }).click();
    const chart = page.getByRole('img', { name: 'Applications and responses over time' });
    // Colored pixels near the top of the plot, where only the peak of 4 reaches.
    const peak = () => chart.evaluate((canvas: HTMLCanvasElement) => {
        const { data } = canvas.getContext('2d')!.getImageData(0, canvas.height * 0.2, canvas.width, canvas.height * 0.3);
        let blue = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200 && data[i + 2] > 200 && data[i] < 140) blue++;
        return blue;
    });
    await expect.poll(peak).toBeGreaterThan(20);
});

test('works on a phone', async ({ page, account }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await account.insertJobs([{}]);
    await open(page, account);
    for (const view of ['Companies', 'Applications', 'Interviews', 'Dashboard']) {
        await page.getByRole('button', { name: 'Toggle menu' }).click();
        await goTo(page, view);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${view} is wider than the screen`).toBeLessThanOrEqual(0);
    }
});
