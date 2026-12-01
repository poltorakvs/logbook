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
