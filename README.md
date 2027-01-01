# Job Search Dashboard

A browser-based dashboard for tracking job applications, target companies, and interviews.

- **Live app:** https://mshaheen220.github.io/job-search-dashboard/
- **Using the app:** see the [User Guide](USER_GUIDE.md)

This README covers setup, customization, and architecture.

## Features

- **Accounts:** email and password login, with each person's data private to them and available on any device
- **Dashboard:** key metrics, upcoming interviews, activity and pipeline charts, closure reasons, and insights
- **Applications:** searchable, sortable, filterable table with selectable columns, age indicators, and CSV export
- **Companies:** target company list with categories, fit levels, bulk actions, and hiding
- **Interviews:** upcoming and past rounds with interviewers, meeting links, notes, and sentiment
- **Categories:** custom, color-coded, and shared by companies and applications
- **Backup and import:** JSON backup, with merge or replace on import
- **Day, night, and system themes**, and a responsive layout with a mobile menu
- **Update banner** when a newer version has been deployed

## Technology

| Piece | Used for |
|---|---|
| React 18 (UMD build) | UI |
| Babel Standalone | Compiles JSX in the browser |
| Chart.js 4.4.1 | Charts |
| Plain CSS with variables | Styling and themes |
| Supabase (Postgres and Auth) | Login and data storage |

Libraries load from CDNs. There is no build step and nothing to install; `package.json` only holds the version number.

## Running locally

```bash
git clone https://github.com/mshaheen220/job-search-dashboard.git
cd job-search-dashboard
python3 -m http.server 8000
```

Then visit http://localhost:8000. Any static file server works.

Opening `index.html` directly from disk is not supported: Babel has to fetch the component files, and browsers generally block that for `file://` pages. An internet connection is needed for the CDN libraries and the database.

**Local copies use the live database.** Changes you make at `localhost` are real. To experiment safely, sign in with a separate test account or point the app at another Supabase project (see below).

## Project structure

```
package.json            Version number, shown in the footer
supabase/schema.sql     Database tables and access rules
index.html              Loads libraries and scripts, in order
css/styles.css          All styles and theme variables
js/
  constants.js          Config, statuses, stages, and other fixed lists
  utils.js              Storage, validation, performance, and logging helpers
  analytics.js          Metric calculations
  db.js                 Supabase client, loading, and saving
  app.js                Root (session handling) and App (state, import/export)
  components/
    Common.js           Badges, tooltip, category and fit level controls
    Auth.js             Login screen and save status
    Charts.js           Chart.js wrappers
    Header.js           Navigation, theme toggle, performance panel
    Dashboard.js        Dashboard view
    Applications.js     Applications view
    Companies.js        Companies view
    Interviews.js       Interviews view
    Modals.js           Add, edit, details, category, and import dialogs
    Stats.js            Older stats view, not currently linked in the navigation
```

Files share code through `window` globals, so **script order in `index.html` matters**. Add a new component file before `app.js`.

## Database

Data is stored in Supabase, in three tables defined in `supabase/schema.sql`:

| Table | Contents |
|---|---|
| `jobs` | Applications, with their interviews as JSON |
| `companies` | Companies, keyed by name |
| `user_settings` | One row per user: categories, colors, hidden companies, last backup |

Every row belongs to a user, and row level security limits people to their own rows. The publishable key in `js/constants.js` is meant to be public. Never add a secret or `service_role` key to this repository.

**How saving works:** `App` keeps everything in React state. After a change, `createSync` in `js/db.js` compares the state with what was last stored and sends only the records that differ. The header shows the save status. Failed saves are retried, and a banner stays up until they succeed. If the same record is edited on two devices, the last save wins. An open page doesn't pick up changes from other devices until it is reloaded.

**Still in the browser:** the theme and update-banner settings, plus the login session. Data from versions before 3.0 is also left in `localStorage`; the app offers to import it when an account is empty.

### Setting up a Supabase project

1. Create a project with the Data API enabled.
2. Run `supabase/schema.sql` in the SQL Editor. It is safe to run again.
3. Under Authentication, keep the Email provider on and turn off new user signups.
4. Add people under Authentication > Users, with their email marked as confirmed.
5. Set `APP_CONFIG.SUPABASE` in `js/constants.js`, or in `js/locals.js` for a local override.

Free projects pause after a week without activity (resume them from the Supabase dashboard) and have no automatic backups.

### Adding a field

Add the column to `schema.sql` and to the live database, then map it in both directions in `js/db.js`.

Applications and companies are also validated on load, save, and import by `SecurityUtil` in `js/utils.js`. A new field must be added to `validateJobData` or `validateCompanyData`, or it will be dropped.

## Customization

Personal settings can live in two git-ignored files, separate from the source.

**`js/locals.js`** overrides values from `js/constants.js`:

```javascript
window.LOCAL_CONSTANTS = {
    APP_CONFIG: {
        AUTHOR_NAME: 'Your Name',
        URLS: {
            GITHUB: '',   // an empty string hides the link
            PAYPAL: '',
            PERSONAL: 'https://your-website.com'
        }
    },
    INTERVIEW_FORMATS: {
        VIDEO_SLACK: 'Slack Huddle'
    }
};
```

**`css/locals.css`** overrides styles:

```css
:root {
    --accent-primary: #8b5cf6;
}
```

To turn them on, uncomment the matching lines in `index.html`. Don't commit that change: the files aren't in the repository, so the live site would request files that don't exist.

Things to know:

- Statuses, priorities, stages, and close reasons are saved by their label. Renaming one after you have data resets existing records that use the old label to a default value.
- `ITEMS_PER_PAGE` and `BACKUP_INTERVAL_MS` exist in the config but currently have no effect.

## Deployment

The live site is hosted on GitHub Pages. The version number lives in `package.json`; update it with each code change. It is shown in the footer and recorded in backup files.

## License

Personal use only.

## Authors

- Jill Shaheen
- Michael Shaheen
