# Job Search Dashboard

A browser-based dashboard for tracking job applications, target companies, and interviews.

- **Live app:** https://mshaheen220.github.io/job-search-dashboard/
- **Using the app:** see the [User Guide](USER_GUIDE.md)

This README covers setup, customization, and architecture.

## Features

- **Dashboard:** key metrics, upcoming interviews, activity and pipeline charts, closure reasons, and insights
- **Applications:** searchable, sortable, filterable table with selectable columns, age indicators, and CSV export
- **Companies:** target company list with categories, fit levels, bulk actions, and hiding
- **Interviews:** upcoming and past rounds with interviewers, meeting links, notes, and sentiment
- **Categories:** custom, color-coded, and shared by companies and applications
- **Backup and import:** JSON backup, with merge or replace on import
- **Light and dark themes**, and a responsive layout with a mobile menu
- **Update banner** when a newer version has been deployed

## Technology

| Piece | Used for |
|---|---|
| React 18 (UMD build) | UI |
| Babel Standalone | Compiles JSX in the browser |
| Chart.js 4.4.1 | Charts |
| Plain CSS with variables | Styling and themes |
| `localStorage` | Data storage |

Libraries load from CDNs. There is no build step, package manager, or back end.

## Running locally

```bash
git clone https://github.com/mshaheen220/job-search-dashboard.git
cd job-search-dashboard
python3 -m http.server 8000
```

Then visit http://localhost:8000. Any static file server works.

Opening `index.html` directly from disk is not supported: Babel has to fetch the component files, and browsers generally block that for `file://` pages. An internet connection is needed to load the CDN libraries.

## Project structure

```
index.html              Loads libraries and scripts, in order
css/styles.css          All styles and theme variables
js/
  constants.js          Config, statuses, stages, and other fixed lists
  utils.js              Storage, validation, performance, and logging helpers
  analytics.js          Metric calculations
  app.js                Root component: state, persistence, import/export
  components/
    Common.js           Badges, tooltip, category and fit level controls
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

## Data storage

All data lives in the browser's `localStorage`, so it is tied to one browser on one device and to the site's address. Data entered at `localhost` is separate from data on the live site.

| Key | Contents |
|---|---|
| `jobTrackerJobs` | Applications, with their interviews nested inside |
| `jobTrackerCustomCompanies` | Companies, keyed by name |
| `jobTrackerCustomCategories` | Added categories |
| `jobTrackerDeletedCategories` | Removed categories |
| `jobTrackerCategoryColors` | Category colors |
| `jobTrackerBlockedCompanies` | Hidden companies |
| `jobTrackerLastBackup` | Time of the last backup |
| `jobTrackerTheme` | `light` or `dark` |
| `jobTrackerLastModified` | Used by the update banner |

Applications and companies are validated on load, save, and import by `SecurityUtil` in `js/utils.js`. A new field must be added to `validateJobData` or `validateCompanyData`, or it will be dropped.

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

The live site is hosted on GitHub Pages. The app's version number is `APP_CONFIG.VERSION` in `js/constants.js`; it is recorded in backup files.

## License

Personal use only.

## Authors

- Jill Shaheen
- Michael Shaheen
