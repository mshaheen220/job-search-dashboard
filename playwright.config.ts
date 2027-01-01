import { defineConfig } from '@playwright/test';

// Tests the production build, in the subfolder GitHub Pages uses, against the local database.
// Start that first with: npm run db:start
const PORT = 5192;
const OUT_DIR = 'node_modules/.tmp/e2e';
const BASE = '/job-search-dashboard/';

export default defineConfig({
    testDir: 'tests/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
    use: {
        baseURL: `http://localhost:${PORT}${BASE}`,
        // Chrome is already installed on the GitHub runners, so there is nothing to download.
        channel: 'chrome',
        viewport: { width: 1400, height: 900 },
        timezoneId: 'America/New_York',
        trace: 'retain-on-failure',
    },
    webServer: {
        command: `npx vite build --mode localdb --base=${BASE} --outDir ${OUT_DIR} && npx vite preview --base=${BASE} --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
        url: `http://localhost:${PORT}${BASE}`,
    },
});
