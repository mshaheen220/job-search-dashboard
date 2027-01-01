/**
 * Supabase access: loading a user's data and saving changes back.
 * Table definitions live in supabase/schema.sql.
 */
(function () {
    const PAGE_SIZE = 1000;
    const UPSERT_BATCH = 200;
    const DELETE_BATCH = 10;
    const SAVE_DELAY_MS = 800;
    const RETRY_DELAY_MS = 15000;

    const { URL: url, KEY: key } = window.APP_CONFIG.SUPABASE;
    const client = window.supabase ? window.supabase.createClient(url, key) : null;

    const check = ({ data, error }) => {
        if (error) throw error;
        return data;
    };

    const jobToRow = (job) => ({
        id: String(job.id),
        company: job.company,
        role: job.role,
        status: job.status,
        priority: job.priority,
        progression: job.progression || null,
        close_reason: job.closeReason || null,
        date_applied: job.dateApplied || null,
        follow_up: job.followUp || null,
        url: job.url || null,
        resume_url: job.resumeUrl || null,
        cover_letter_url: job.coverLetterUrl || null,
        salary: job.salary || null,
        location: job.location || null,
        contact: job.contact || null,
        notes: job.notes || null,
        fit_level: job.fitLevel || null,
        categories: job.categories || [],
        interviews: job.interviews || []
    });

    const rowToJob = (row) => window.SecurityUtil.validateJobData({
        id: row.id,
        company: row.company,
        role: row.role,
        status: row.status,
        priority: row.priority,
        progression: row.progression,
        closeReason: row.close_reason,
        dateApplied: row.date_applied,
        followUp: row.follow_up,
        url: row.url,
        resumeUrl: row.resume_url,
        coverLetterUrl: row.cover_letter_url,
        salary: row.salary,
        location: row.location,
        contact: row.contact,
        notes: row.notes,
        fitLevel: row.fit_level,
        categories: row.categories,
        interviews: row.interviews
    });

    const companyToRow = ([name, company]) => ({
        name,
        url: company.url || null,
        categories: company.categories || (company.category ? [company.category] : ['None']),
        fit_level: company.fitLevel || null
    });

    const settingsToRow = (state) => ({
        custom_categories: state.customCategories,
        deleted_categories: state.deletedCategories,
        category_colors: state.categoryColors,
        blocked_companies: state.blockedCompanies,
        last_backup: state.lastBackupTime ? state.lastBackupTime.toISOString() : null
    });

    async function fetchAll(table, orderBy, userId) {
        const rows = [];
        for (;;) {
            const page = check(await client.from(table).select('*').eq('user_id', userId)
                .order(orderBy).range(rows.length, rows.length + PAGE_SIZE - 1));
            rows.push(...page);
            if (page.length < PAGE_SIZE) return rows;
        }
    }

    async function load(userId) {
        const [jobRows, companyRows, settings] = await Promise.all([
            fetchAll('jobs', 'id', userId),
            fetchAll('companies', 'name', userId),
            client.from('user_settings').select('*').eq('user_id', userId).maybeSingle().then(check)
        ]);

        // A row that fails validation is left out of the app and, because the sync
        // below only deletes rows it knows about, is left untouched in the database.
        const jobs = [];
        jobRows.forEach(row => {
            try { jobs.push(rowToJob(row)); } catch (err) { console.warn(`Skipping invalid job ${row.id}:`, err); }
        });
        const customCompanies = {};
        companyRows.forEach(row => {
            try {
                customCompanies[row.name] = window.SecurityUtil.validateCompanyData({
                    name: row.name, url: row.url, categories: row.categories, fitLevel: row.fit_level
                });
            } catch (err) { console.warn(`Skipping invalid company ${row.name}:`, err); }
        });

        return {
            jobs,
            customCompanies,
            customCategories: settings?.custom_categories || {},
            deletedCategories: settings?.deleted_categories || [],
            categoryColors: settings?.category_colors || {},
            blockedCompanies: settings?.blocked_companies || [],
            lastBackupTime: settings?.last_backup ? new Date(settings.last_backup) : null
        };
    }

    const toRows = (state) => ({
        jobs: new Map(state.jobs.map(jobToRow).map(row => [row.id, row])),
        companies: new Map(Object.entries(state.customCompanies).map(companyToRow).map(row => [row.name, row])),
        settings: settingsToRow(state)
    });

    const serialize = (rows) => new Map([...rows].map(([id, row]) => [id, JSON.stringify(row)]));

    /**
     * Keeps the database in step with the app's state. Each save compares the
     * state with what was last stored and sends only the records that differ.
     */
    function createSync(userId, initialState) {
        const initialRows = toRows(initialState);
        const saved = {
            jobs: serialize(initialRows.jobs),
            companies: serialize(initialRows.companies),
            settings: new Map(Object.entries(initialRows.settings).map(([col, value]) => [col, JSON.stringify(value)]))
        };
        const listeners = new Set();
        let latest = initialState;
        let dirty = false;
        let status = 'saved'; // saved | saving | error
        let timer = null;
        let running = null;
        let stopped = false;

        const setStatus = (next) => {
            status = next;
            listeners.forEach(fn => fn(status));
        };

        async function syncTable(table, keyColumn, rows) {
            const known = saved[table];
            const changed = [...rows.values()].filter(row => known.get(row[keyColumn]) !== JSON.stringify(row));
            for (let i = 0; i < changed.length; i += UPSERT_BATCH) {
                const batch = changed.slice(i, i + UPSERT_BATCH);
                check(await client.from(table).upsert(
                    batch.map(row => ({ ...row, user_id: userId })), { onConflict: `user_id,${keyColumn}` }));
                batch.forEach(row => known.set(row[keyColumn], JSON.stringify(row)));
            }

            // Deletes go last, so a failed save never removes data before its replacement is stored.
            const removed = [...known.keys()].filter(id => !rows.has(id));
            for (let i = 0; i < removed.length; i += DELETE_BATCH) {
                await Promise.all(removed.slice(i, i + DELETE_BATCH).map(async id => {
                    check(await client.from(table).delete().eq('user_id', userId).eq(keyColumn, id));
                    known.delete(id);
                }));
            }
        }

        async function syncSettings(row) {
            const changed = Object.entries(row).filter(([col, value]) => saved.settings.get(col) !== JSON.stringify(value));
            if (changed.length === 0) return;
            // Serialize first: this is exactly what gets sent and remembered.
            const serialized = changed.map(([col, value]) => [col, JSON.stringify(value)]);
            const payload = Object.fromEntries(serialized.map(([col, json]) => [col, JSON.parse(json)]));
            check(await client.from('user_settings').upsert({ ...payload, user_id: userId }, { onConflict: 'user_id' }));
            serialized.forEach(([col, json]) => saved.settings.set(col, json));
        }

        async function run() {
            setStatus('saving');
            try {
                while (dirty && !stopped) {
                    dirty = false;
                    const rows = toRows(latest);
                    await syncTable('companies', 'name', rows.companies);
                    await syncTable('jobs', 'id', rows.jobs);
                    await syncSettings(rows.settings);
                }
                setStatus('saved');
            } catch (error) {
                dirty = true;
                console.error('Saving failed:', error);
                setStatus('error');
                schedule(RETRY_DELAY_MS);
            }
        }

        function schedule(delay) {
            clearTimeout(timer);
            if (!stopped) timer = setTimeout(flush, delay);
        }

        /** Saves anything outstanding now. Resolves to true if everything is stored. */
        async function flush() {
            clearTimeout(timer);
            while (running) await running;
            if (dirty && !stopped) {
                running = run().finally(() => { running = null; });
                await running;
            }
            return !dirty;
        }

        const retryWhenOnline = () => { if (dirty) flush(); };
        window.addEventListener('online', retryWhenOnline);

        return {
            update(state) {
                latest = state;
                dirty = true;
                setStatus('saving');
                schedule(SAVE_DELAY_MS);
            },
            flush,
            hasPending: () => dirty || running !== null,
            getStatus: () => status,
            subscribe(fn) {
                listeners.add(fn);
                return () => listeners.delete(fn);
            },
            stop() {
                stopped = true;
                clearTimeout(timer);
                window.removeEventListener('online', retryWhenOnline);
            }
        };
    }

    /** Data saved by versions before 3.0, which kept everything in this browser. Never modified. */
    function readBrowserData() {
        const keys = window.APP_CONFIG.STORAGE_KEYS;
        const get = window.StorageUtil.get;
        const data = {
            jobs: get(keys.JOBS, []),
            customCompanies: get(keys.CUSTOM_COMPANIES, {}),
            customCategories: get(keys.CUSTOM_CATEGORIES, {}),
            deletedCategories: get(keys.DELETED_CATEGORIES, []),
            categoryColors: get(keys.CATEGORY_COLORS, {}),
            blockedCompanies: get(keys.BLOCKED_COMPANIES, [])
        };
        return data.jobs.length > 0 || Object.keys(data.customCompanies).length > 0 ? data : null;
    }

    window.Db = { client, load, createSync, readBrowserData };
})();
