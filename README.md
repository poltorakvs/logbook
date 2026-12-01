# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

## Quick Log

Open **Quick Log**, choose **Add shortcut**, and select a category and a field ID.
Choose comma-separated increments (for example, `1, 5`), an optional unit, and a card name.
Tap **Done** after setup. Each increment saves an independent observation with its
local date and exact timestamp. Use **Undo** to remove the most recent eligible
tap, or edit a value, note, date, or time from **Recent activity**.

Shortcuts are saved locally in IndexedDB. Multiple cards can share a category
and field ID. Use matching units on cards that track the same quantity. Cards
can be grouped and reordered within a group. Removing a shortcut preserves its
observations.

Quick Log uses the existing category list. Composite forms, optional follow-up
prompts, and active-session fields are deferred. Run `npm test` to verify
migration, persistence, counter bursts, and undo.

Manage categories from **Settings**. A category can be top-level or have any
existing category as its parent, and can use its own color or inherit its
parent's. Renaming or moving a category retains its existing observations.

Quick Log also supports **Measurement** with optional presets, **Intensity**
with configured scale buttons, **Completion**, and **Quick note**. Calendar
entry creation and editing expose an optional local observation time.

## Timer

Choose a category in **Timer** and start a session. Use **Edit** to change its
title and notes while running or paused. Use **Start timer** again to run another
session, even in the same category. Each session has its own controls and
recovers after reload. The timer banner shows elapsed time for one session or
running and paused counts for multiple sessions.

Use **Finish** to review the duration in seconds and fill in the category’s
tracking fields. **Save session** creates a calendar entry on the local date
the timer started, including for sessions that cross midnight. Paused time is
excluded from the measured duration.

Open **Settings → Timer History** to find finished sessions and edit their
titles and notes. **Settings → Recent Activity** also shows timers, Quick Log
actions, and calendar entries. Select any combination of activity types and use
**From** and **To** to filter by inclusive local calendar dates. Older entries
without a recorded type appear as **Unclassified**.

### Sleep

In Quick Log, add a **Sleep** shortcut for a category of your choice. Tap
**Going to bed now** and **Woke up now** to record time in bed. You can also
record a session manually, edit it from the calendar, and mark it as a nap.
Add a rating field to the category to record sleep quality.

Sleep entries use the local date at bedtime. The app saves the clock time and
UTC offset for each event and uses elapsed time for durations. When entering a
time from another time zone or a repeated hour during a clock change, enter the
event's UTC offset in minutes. Enter estimated onset and any awake periods, or
report actual minutes, to include a session in the sleep-duration statistics.

### Habit tracking and time analytics

Use category fields to define what you want to record, then add shortcuts from
**Quick Log → Edit**. The same configurations work with category names and
icons of your choice.

| What to track | Suggested configuration |
| --- | --- |
| Cigarettes, snus or cannabis | Counter for quantity, with an optional rating or numerical measurement for strength or portion. Each log stores its observation time. |
| Alcohol or junk food | Log an occurrence or use a quantity field for recorded units. Add separate ratings for portion and, if useful, perceived nutritional quality. |
| Private activities, social media and similar sessions | Timer shortcut for duration and frequency. |
| Reading | Timer plus an optional numerical field for pages read. |
| Gym | Timer plus integer fields for exercises and sets, and an effort rating. |
| Studying | Timer in a subject subcategory, with an optional effectiveness rating. |
| Sleep | Sleep shortcut with optional quality rating. |

For a quantity shortcut with an optional rating, enable **Offer optional
details after logging**. For a numerical field beyond the main quantity, use
**Multi-field entry** or edit the observation from the calendar. **Open Quick
Log on launch** is available in Quick Log edit mode. Use **Add details** on timer
shortcuts during a session or after finishing.

In Analytics, **Overview · time allocation** compares selected category
branches. The breakdown uses summed session duration. **Elapsed tracked time**
uses the union of recorded active intervals. **Time Projection** appears in
timer analytics. It defaults to the last 30 days and averages over days with
recordings.

### Backups

Open **Settings → Backups → Prepare backup**, then choose **Download JSON**.
On devices with file sharing, **Save or share…** opens the system share sheet
where you can choose **Save to Files** if available. The file contains readable
JSON, including entry titles and notes. Store it somewhere you control.

To restore, select a Logbook backup file and review its contents summary.

- **Merge** adds records with new IDs and keeps existing records and
  preferences. It skips conflicting records and reports how many it skipped.
- **Replace** clears the current stored records and restores the file's
  records and preferences after confirmation. Export the current data first
  if you want to keep a separate copy.

Backups include entries, saved category definitions, shortcuts, active timers,
unfinished sleep sessions and supported preferences. Timer timestamps are
preserved, so a timer that was running at export continues to measure elapsed
time when restored. Clearing browser data or changing the site address can make
the original database inaccessible. Keep a backup file outside the browser.

### Install and use offline

Build with `npm ci` and `npm run build`. To test the production build on this
computer, run `npm run preview` and open the localhost address it prints.
Logbook registers its service worker in production on secure origins. Use
HTTPS when opening it on an iPhone.

For GitHub Pages, choose **GitHub Actions** as the source in **Settings →
Pages**. The deployment workflow verifies, builds and publishes `dist` on
pushes to `master`. You can also run it from the Actions tab on that branch.
GitHub Pages uses the production HTML's content security policy. Use a host
that supports response headers if you need framing restrictions.
[GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

For Cloudflare Pages, use `npm run build` as the build command and `dist` as
the output directory, or upload the complete `dist` directory as a static
deployment. The build includes a `_headers` file for Cloudflare Pages. If
self-hosting, configure the equivalent response headers. Keep hashed files
under `assets/` available during releases. Serve HTML, the manifest and
`sw.js` with revalidation so clients can discover updates.
[Cloudflare build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/) ·
[Cloudflare response headers](https://developers.cloudflare.com/pages/configuration/headers/)

On iPhone, open the HTTPS address in Safari, choose **Share → Add to Home
Screen**, enable **Open as Web App** if shown, and tap **Add**. Open the Home
Screen app while online and wait for **Settings → Install & offline** to say
it is ready. Check the installation by reopening in Airplane Mode, logging
an entry, and reopening again. If existing Safari records are absent from the
Home Screen app, restore a backup there.
[Apple installation guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

When Logbook indicates that an update is ready, save open edits and close
every Logbook window before reopening. Updates replace cached application
files. The data stays in the browser database for that origin. Export a
backup before changing the site address, and keep a copy outside the app.
