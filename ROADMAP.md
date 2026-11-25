# Logbook roadmap

- [x] Stage 1 — Shell and calendar. Five navigable destinations with active state. Responsive dark shell. Month controls, Today, date selection, named sample entries, overflow count, expandable activity details, and a hierarchical category picker that switches the overview to a circle-and-banner calendar on filtering. Lint, type checking, and production build pass.
- [x] Stage 2 — Persistence and entries. Store typed entries in versioned IndexedDB behind a repository. Create from the selected date, edit, confirm deletion, duplicate, and backdate entries from the calendar. Repository tests cover reopening, live updates, stable IDs, and one-time sample seeding.
- [x] Stage 3 — Categories and calendar views.
  - [x] Create, edit and move nested categories with persistent names, icons, descriptions and color inheritance.
  - [x] Reorder categories within their parent. Saved order carries through to the category pickers.
  - [x] Define typed category fields with stable IDs, units, choices and required values. Use them in the entry editor and Quick Log.
  - [x] Select multiple calendar categories, including descendants of selected parents.
  - [x] Switch between month, week and day while retaining the selected date and category filters. Navigate one period at a time. The Monday–Sunday agenda groups entries by local date with notes and measurements open by default, and new entries use the selected date.
- [ ] Stage 4 — Quick logging.
  - [x] Dashboard and counters. Persist named, grouped shortcuts, reorder cards, and save independent timestamped observations with specific-entry undo. Show recent activity, daily totals, and correction controls.
  - [x] Measurement presets and input, numeric intensity buttons, completion, and quick note actions.
  - [ ] Composite forms, optional follow-up prompts, and active-session fields.
- [ ] Stage 5 — Timer. Recover running and paused sessions after reload. A finished session creates a calendar entry with the correct duration.
- [ ] Stage 6 — Analytics. Show local charts and statistics over configurable periods. Test aggregation for missing values, explicit zero, incompatible units, and calendar boundaries.
- [ ] Stage 7 — Backups. Export and import versioned JSON. A full export round-trips, invalid imports leave stored data intact, and merge and replace are explicit.
- [ ] Stage 8 — PWA. Install on iPhone, load and log offline after installation, and verify updates preserve data.
- [ ] Stage 9 — Release polish. Verify keyboard and touch flows, review performance and security, and document setup and backups.
