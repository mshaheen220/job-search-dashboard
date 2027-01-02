# Job Search Dashboard

A browser-based dashboard for tracking job applications, target companies, and interviews.

- **Live app:** https://mshaheen220.github.io/job-search-dashboard/
- **Using the app:** see the [User Guide](USER_GUIDE.md)

This README covers setup, customization, and architecture.

## Features

- **Accounts:** email and password login, with each person's data private to them and available on any device
- **Quick add:** a button on every page, in the header or floating on small screens, for adding an application, interview, or company
- **Save job bookmark:** fills in an application from a job page on LinkedIn or a careers site
- **Paste a link:** looks up a job on Greenhouse, Lever, Ashby, SmartRecruiters, or Workable
- **Needs attention:** quiet applications, due reminders, and interviews to rate, with one-tap actions and undo
- **Dashboard:** key metrics, upcoming interviews, activity and pipeline charts, closure reasons, and insights
- **Applications:** searchable, sortable, filterable table, by status, category, and more, with selectable columns that are remembered, age indicators, reminders, status history, and CSV export
- **Companies:** target company list with categories, fit levels, bulk actions, and hiding
- **Interviews:** upcoming and past rounds with interviewers, meeting links, notes, and sentiment
- **Categories:** custom, color-coded, and shared by companies and applications
- **Backup and import:** JSON backup, with merge or replace on import
- **Day, night, and system themes**, and a phone layout made for quick checks, with lists in place of tables

## Technology

| Piece | Used for |
|---|---|
| React 19 and TypeScript | UI |
| Vite | Dev server and build |
| Tailwind CSS 4, plus `src/index.css` | Styling and themes |
| Chart.js | Charts |
| lucide-react | Icons |
| Supabase (Postgres and Auth) | Login and data storage |
| Vitest and Playwright | Unit and browser tests |

## Running locally

You need Docker, or Node 24 to run it directly.

| | Docker | Node |
|---|---|---|
| **Dev server**, http://localhost:5190 | `docker compose -f docker-compose.dev.yml up --build -V` | `npm install`, then `npm run dev` |
| **Production build** | `docker compose up --build`, http://localhost:8190 | `npm run build`, then `npm run preview`, http://localhost:5190 |

**These use the live database**, so changes you make are real. To experiment safely, use the local test database.

### Local test database

With Docker running:

```bash
npm run db:start      # Starts Supabase locally and creates the tables. The first run downloads about 1 GB.
npm run dev:localdb   # Dev server connected to it
npm run db:stop
```

It starts with no users. Create one with:

```bash
curl http://127.0.0.1:54321/auth/v1/signup \
  -H "apikey: $(grep KEY .env.localdb | cut -d= -f2)" -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"test-pass-123"}'
```

## Checks

```bash
npm run lint
npm run typecheck
npm test              # Unit tests
npm run test:e2e      # Browser tests. Needs Chrome and the local test database.
```

The browser tests build the app and run it the way GitHub Pages does. Each test signs up its own user in the local database, and none of them touch the live one.

## Project structure

```
index.html               Page that loads the app
src/
  main.tsx               Entry point
  Root.tsx               Login session, and loading a user's data
  App.tsx                The user's data, the current page, and the open window
  types.ts
  index.css              Tailwind, theme variables, and styles
  components/            One file per page or window, plus shared controls in
                         Common.tsx, Table.tsx and Modal.tsx
  hooks/                 Theme, screen size, and pop-up menus
  lib/
    appData.ts           Every change to a user's data, as functions without side effects
    db.ts                Loading and saving
    validation.ts        Cleaning up records, and reading backups
    analytics.ts         Dashboard numbers
    attention.ts         What the "Needs attention" list shows
    collectJob.ts        The "Save job" bookmark, which runs on other sites' job pages
    capture.ts           Works out the job's details from what the bookmark sent
    categories.ts        Ready-made categories, and choosing them from a job's title and industry
    lookup.ts            Looks up a job from its link, using the job sites' public APIs
    fillIn.ts            Adds what a person's own data says about a job found elsewhere
    suggestions.ts       Suggestions from what was entered before
    constants.ts         Config, statuses, stages, and other fixed lists
supabase/migrations/     Database tables and access rules
tests/unit, tests/e2e
```

## Database

Data is stored in Supabase, in three tables defined in `supabase/migrations`:

| Table | Contents |
|---|---|
| `jobs` | Applications, with their interviews and status history as JSON |
| `companies` | Companies, keyed by name |
| `user_settings` | One row per user: categories, colors, hidden companies, last backup |

Every row belongs to a user, and row level security limits people to their own rows. The publishable key in `src/lib/supabase.ts` is meant to be public. Never add a secret or `service_role` key to this repository.

**How saving works:** `App` keeps everything in React state. After a change, `Sync` in `src/lib/db.ts` compares the state with what was last stored and sends only the records that differ. The header shows the save status. Failed saves are retried, and a banner stays up until they succeed. If the same record is edited on two devices, the last save wins. An open page doesn't pick up changes from other devices until it is reloaded.

**Still in the browser:** the theme setting and the login session. Data from versions before 3.0 is also left in `localStorage`; the app offers to import it when an account is empty.

### The "Save job" bookmark

`collectJob` is turned into a `javascript:` link that people add to their bookmarks bar. On a job page it gathers text and any `JobPosting` structured data, then opens the app with that in the address after `#save-job=`. That part of an address isn't sent to the server. `parseCapture` works out the details, and nothing is stored until the person saves the form.

Installed bookmarks don't update, so put fixes in `capture.ts` where possible. After changing `collectJob.ts`, people need to install the bookmark again. LinkedIn changes its pages often, so the tests use made-up pages and can't tell you when the real ones change.

### Looking up links

`lookup.ts` calls each job site's public API straight from the browser, so it only works for sites that allow requests from any web page. LinkedIn and Workday don't. Nothing about the person is sent, only the job's ID. To add a site, extend `parseJobLink` and `readers`.

### Setting up a Supabase project

1. Create a project with the Data API enabled.
2. Run the files in `supabase/migrations`, in order, in the SQL Editor.
3. Under Authentication, keep the Email provider on and turn off new user signups.
4. Add people under Authentication > Users, with their email marked as confirmed.
5. Set its URL and publishable key in `src/lib/supabase.ts`, or as `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` in a git-ignored `.env.local` for your copy only.

Free projects pause after a week without activity (resume them from the Supabase dashboard) and have no automatic backups.

### Adding a field

1. Add a new file to `supabase/migrations` that adds the column, and run it on the live database **before** deploying code that uses it. `npx supabase@3.8.0 db reset` applies it to the local one.
2. Add the field to `src/types.ts`. The type checker then points out most of the other places.
3. Map it in both directions in `src/lib/db.ts`, and read it in `src/lib/validation.ts`, or it will be dropped on load, save, and import.

## Customization

Personal settings can live in two git-ignored files. They are picked up automatically if they exist, and only affect your own copy.

**`src/locals.ts`** overrides values from `src/lib/constants.ts`:

```typescript
export default {
    APP_CONFIG: {
        QUIET_AFTER_DAYS: 10,   // when an application needs attention (default 14)
        AUTHOR_NAME: 'Your Name',
        URLS: {
            GITHUB: '',   // an empty string hides the link
            PAYPAL: '',
            PERSONAL: 'https://your-website.com',
        },
    },
    INTERVIEW_FORMATS: {
        VIDEO_SLACK: 'Slack Huddle',
    },
};
```

**`src/locals.css`** overrides styles:

```css
:root {
    --accent-primary: #8b5cf6;
}
```

Statuses, priorities, stages, and close reasons are saved by their label. Renaming one after you have data resets existing records that use the old label to a default value.

Versions before 3.1 used `js/locals.js` and `css/locals.css`. Those are no longer read, so move anything you want to keep into the new files.

## Deployment

Every pull request runs the checks above. Merging to `main` runs them again and, only if they all pass, publishes the app to GitHub Pages (`.github/workflows/ci.yml`). In the repository's Settings > Pages, the source must be **GitHub Actions**.

The version number lives in `package.json`; update it with each code change. It is shown in the footer and recorded in backup files.

## License

Personal use only.

## Authors

- Jill Shaheen
- Michael Shaheen
