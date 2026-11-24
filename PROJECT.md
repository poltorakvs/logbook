# LOGBOOK — Project Specification

## 1. Vision

Build a universal, customizable, local-first personal tracking application inspired by Hevy's calendar interface. Combine activity logging, journaling, habit tracking, consumption management, study timers and advanced statistical analysis into one application.

Immediate goal: functional personal MVP as quickly as possible.

Long-term goal: polished, cross-platform, privacy-focused, open-source application with optional freemium monetization.

Core philosophy: **Track anything. Visualize everything. Own your data.**

## 2. Technology

Existing project: Vite + React + TypeScript, ESLint, developed on Windows using VS Code and Codex.

Stack:
- React + TypeScript: frontend
- Vite: build tooling
- Tailwind CSS: styling
- Dexie + dexie-react-hooks: IndexedDB database
- date-fns: date manipulation
- Recharts: analytics visualization
- Zustand: shared state where necessary
- Zod: validation
- Lucide React: icons
- vite-plugin-pwa: offline operation and installation
- Git/GitHub: version control
- Cloudflare Pages or private domain: eventual static hosting
- Capacitor: potential future native application

Initially no backend, accounts, cloud database or paid infrastructure.

## 3. Interface and design

Mobile-first, iPhone-optimized, responsive desktop support.

Visual inspiration: Hevy workout calendar, native iOS applications. Minimalist, premium-looking, compact dark interface. Avoid generic oversized dashboard cards, excessive padding, unnecessary gradients and clutter.

Support light/dark themes eventually.

Main navigation:
- Calendar
- Quick Log
- Timer
- Analytics
- Settings

### Calendar
- Hevy-inspired monthly calendar.
- Actual entry names visible inside day cells, not just dots.
- Multiple entries per day.
- Colour-coded categories and subcategories.
- Month/week/day navigation.
- Tap dates to expand entries.
- Tap entries to view/edit complete details.
- Weekly overview displaying expanded notes and measurements.
- Independent category tabs with filtering.
- All-categories overview.
- Log past activities without scheduling them beforehand.
- Fast entry creation from selected date.
- Handle crowded calendar cells gracefully.

### Categories
- Completely user-customizable.
- Unlimited categories and recursive subcategories.
- Custom names, colours and icons.
- Parent colour inheritance or independent colours.
- Reordering.
- Top-level categories can become calendar tabs.
- Filter by any category or combination of categories.

Example hierarchy:
- University
  - Analysis
  - Linear Algebra
  - Physics
  - Programming
- Sports
  - Gym
    - Push
    - Pull
    - Legs
  - Cardio
- Consumption
  - Cigarettes
  - Caffeine
- Personal
  - Reading
  - Languages
  - Journal
- Projects

These are examples, not hardcoded application categories.

## 4. Universal tracking engine

Do not build separate hardcoded systems for each activity. Categories define customizable tracking fields.

Supported field types:
- Text
- Long text
- Number
- Integer
- Decimal
- Boolean
- Duration
- Selection
- Rating

Fields may define units, default values, validation rules, aggregation methods and whether they are required.

Provide optional tracker templates:
- Journal
- Counter
- Timer
- Measurement
- Completion/habit
- Expenses
- Combined tracker

Examples:

Cigarettes:
- Quantity (integer, cigs)
- Cost (decimal, CHF)
- Craving intensity (optional rating)
- Notes
- Timestamp

Studying:
- Duration
- Subject/category
- Topic
- Exercises completed
- Difficulty
- Notes

Gym:
- Duration
- Sets
- Reps
- Weight (kg)
- Notes

Entries support multiple fields simultaneously.

Users must be able to create new tracking systems without changing application code.

## 5. Entry management

Every entry supports:
- Stable UUID
- Category reference
- Title
- Extensive optional notes
- Local calendar date
- Timestamp
- Optional start/end timestamps
- Custom field values
- Creation/modification timestamps

Operations:
- Create
- Read
- Edit
- Delete
- Duplicate
- Backdate
- Search and filter
- Undo accidental quick-log actions where practical

## 6. Quick logging

Logging frequent activities must take as few interactions as possible.

Customizable quick actions:
- One-tap counter increments.
- Configurable increment amounts.
- Start timer for selected category.
- Create entry from template.
- Show current daily totals.
- Pin, reorder and remove shortcuts.

Example:
Cigarettes: +1 creates an individual timestamped consumption record immediately.

Do not merely overwrite the day's cumulative total, because individual timestamps enable time-of-day analytics.

Provide undo/correction functionality.

## 7. Timer

Implement a persistent stopwatch:
- Start
- Pause
- Resume
- Finish
- Discard
- Edit recorded duration
- Select category and optional title
- Add notes during session

Finishing creates a calendar entry automatically.

Timer implementation:
- Timestamp-based, NOT incrementing a counter every second.
- Store active timer state persistently.
- Track accumulated elapsed time and pause intervals.
- Recover correctly after refresh, app closure, backgrounding and screen locking.
- Support sessions crossing midnight.
- Display active session when navigating elsewhere in app.

Optional later:
- Countdown
- Pomodoro
- Configurable work/break intervals
- Notifications
- Lock-screen widgets/Live Activities through native implementation

Do not promise reliable background alarms on iOS PWAs.

## 8. Analytics — core MVP functionality

Analytics is essential from the beginning, not a future optional feature.

Each compatible numerical field and category should support:

Time ranges:
- Daily
- Weekly
- Monthly
- Quarterly
- Yearly
- All-time
- Custom date ranges

Statistics:
- Total/sum
- Daily/weekly/monthly averages
- Minimum
- Maximum
- Median
- Entry count
- Frequency
- Cumulative totals
- Rolling 7-day and 30-day averages
- Previous-period comparisons
- Percentage changes
- Time-of-day and weekday distributions
- Category/subcategory breakdowns

Visualizations:
- Bar charts
- Line charts
- Cumulative charts
- Rolling average lines
- Calendar heatmaps
- Category breakdown charts

Examples:
- Total cigarettes today/week/month/year.
- Average cigarettes per day.
- Consumption reduction trends.
- Estimated consumption expenditure.
- Hours studied per subject.
- Total study time per week.
- Gym session frequency and training duration.
- Compatible training volume metrics.

Support optional goals:
- Minimum targets, e.g. study hours.
- Maximum limits, e.g. consumption.
- Reduction targets.
- Progress visualization.

Avoid gamifying or rewarding harmful consumption.

Important calculation rules:
- Distinguish missing data from explicitly recorded zero.
- Clearly label whether averages include all calendar days or only observed days.
- Aggregate only compatible measurements and units.
- Never sum unrelated numeric fields.
- Parent categories aggregate compatible descendant fields.
- Handle calendar boundaries, leap years, time zones, daylight saving and sessions crossing midnight.
- Perform all calculations locally.
- Keep analytics logic independent of chart components.
- Unit-test aggregation functions.

## 9. Data model

Indicative TypeScript model; refine without sacrificing flexibility.

Field:
- id: UUID
- name: string
- type: field type
- unit?: string
- metricId?: stable identifier for compatible metrics
- aggregation?: sum/average/min/max/count/none
- defaultValue?: value
- required?: boolean
- validation?: configuration

Category:
- id: UUID
- parentId: UUID | null
- name: string
- color: string
- icon?: string
- fields: Field[]
- order: number
- createdAt: timestamp
- updatedAt: timestamp

Entry:
- id: UUID
- categoryId: UUID
- date: local YYYY-MM-DD
- title: string
- notes: string
- timestamp: epoch milliseconds
- startedAt?: timestamp
- endedAt?: timestamp
- values: Record of stable field IDs to typed values
- createdAt: timestamp
- updatedAt: timestamp

ActiveTimer:
- id: UUID
- categoryId: UUID
- title: string
- notes: string
- startedAt: timestamp
- accumulatedDuration: number
- lastResumedAt?: timestamp
- status: running/paused

Additional models:
- Settings
- QuickAction
- Goal
- TrackerTemplate
- Database/backup schema version

Use stable field IDs rather than field names. Renaming fields/categories must not break historical data. Prevent category tree cycles. Handle category deletion without silently losing historical entries.

## 10. Architecture

Separate UI, domain logic, analytics and persistence.

Suggested structure:

src/
  components/
    calendar/
    entries/
    categories/
    navigation/
    charts/
    timer/
    ui/
  pages/
    Calendar.tsx
    QuickLog.tsx
    Timer.tsx
    Analytics.tsx
    Settings.tsx
  core/
    types.ts
    entries.ts
    categories.ts
    trackers.ts
    analytics.ts
    timer.ts
  storage/
    database.ts
    repository.ts
    migrations.ts
  stores/
  hooks/
  utils/
    dates.ts
    validation.ts
    backup.ts
  App.tsx
public/
tests/
AGENTS.md
ROADMAP.md
README.md

Keep storage behind a simple repository abstraction so IndexedDB could later be replaced by native SQLite or extended with optional synchronization without rewriting UI components.

Avoid premature enterprise architecture and unnecessary abstractions.

## 11. Local storage and backups

- IndexedDB via Dexie.
- Automatically persist every modification.
- No internet connection required for ordinary use after installation.
- Versioned database schema and migrations.
- Export complete database as readable JSON.
- Import JSON with Zod validation.
- Validate before modifying existing data.
- Clearly distinguish merge and replace operations.
- Prevent silent data loss.
- Include categories, entries, settings, quick actions, goals and templates in backups.
- Support saving backup files to iPhone Files.
- CSV export for numerical data is desirable later.

Browser filesystem restrictions prevent unrestricted automatic writing to ordinary iPhone Files. IndexedDB is primary storage; JSON files provide portable backups.

Warn users about browser storage deletion and origin changes.

## 12. Privacy and security

Non-negotiable:
- No account required.
- No remote personal data storage by default.
- No telemetry.
- No advertising.
- No external analytics.
- No third-party tracking scripts.
- No transmission of personal entries.
- No external font/CDN dependencies at runtime.
- Bundle assets locally.
- Render user content safely as text.
- Validate imported files.
- Minimize dependencies.
- Maintain dependency lockfile.
- Strict Content Security Policy for production.
- Never commit actual personal tracking data.

Hosting static application code does not mean hosting user data.

Local storage is not inherently encrypted or immune to malicious same-origin code. Do not claim otherwise.

Future:
- Password-protected encrypted backups.
- Optional app locking.
- Optional end-to-end encrypted synchronization.
- Established cryptographic libraries, never homemade cryptography.
- Security review before public release.

## 13. PWA and deployment

- Installable from Safari onto iPhone home screen.
- Standalone display mode.
- Manifest and appropriate icons.
- Service worker caches application assets.
- Offline functionality.
- Safe update handling.
- Respect iPhone safe areas and mobile keyboard behavior.
- Touch-friendly interactions.
- Static hosting over HTTPS.
- No purchased domain required.
- Self-hosting supported.

Development:
npm run dev

LAN testing:
npm run dev -- --host 0.0.0.0

Production:
npm run build

Output: dist/

Potential hosting: Cloudflare Pages.

Changing hosting origin changes access to IndexedDB; preserve portability through backups.

## 14. Long-term product direction

Open-source, privacy-focused alternative to fragmented tracking applications.

Potential features:
- Shared/importable tracker templates.
- Community template ecosystem.
- More advanced analytics.
- Native iOS/Android via Capacitor.
- Native SQLite.
- Widgets and notifications.
- Cross-device synchronization.
- Encrypted cloud backups.
- Accessibility improvements.
- Localization.

Potential business model:
Free core with unlimited entries, categories, local functionality, statistics, import/export and self-hosting.

Optional paid conveniences such as managed encrypted synchronization, cloud backups and additional customization. Never hold user data hostage behind subscriptions.

Licensing undecided. AGPL-3.0 is a candidate if preserving openness is prioritized; MIT is an alternative. Decide before accepting external contributions.

## 15. Implementation roadmap

Stage 1:
Application shell, navigation, responsive dark theme, Hevy-style monthly calendar, sample data.

Stage 2:
Database, typed models, entry CRUD, persistent saving.

Stage 3:
Recursive categories, category tabs, customizable tracker fields, weekly overview.

Stage 4:
Quick logging, configurable shortcuts, counters.

Stage 5:
Persistent stopwatch and automatic session logging.

Stage 6:
Analytics engine, time ranges, charts, comparisons, rolling averages and goals.

Stage 7:
Validated JSON import/export, migrations and recovery safeguards.

Stage 8:
PWA, offline functionality, deployment and iPhone testing.

Stage 9:
UI polish, accessibility, edge cases, performance, documentation and security review.

Target: functional personal prototype within approximately 5–8 hours of AI-assisted development if implementation goes smoothly. Prioritize usability over perfection.

## 16. Instructions for Codex

1. Inspect the existing repository and installed dependencies.
2. Save this specification in PROJECT.md.
3. Create AGENTS.md containing persistent architectural requirements, privacy rules and development conventions.
4. Create ROADMAP.md with implementation stages, tasks and measurable acceptance criteria.
5. Keep ROADMAP.md updated as features are completed.
6. Work incrementally. Do not attempt the entire application in one enormous implementation.
7. Preserve existing working functionality between stages.
8. Run type checks, linting, relevant tests and production builds after each stage.
9. Fix errors before declaring a stage complete.
10. Never delete/reset user data as a debugging shortcut.
11. Avoid unnecessary dependencies and infrastructure.
12. Explain significant architectural decisions and unresolved limitations.
13. Use Git checkpoints after working stages.
14. Prioritize a functional, visually appealing personal MVP while preserving future extensibility.

Start now with Stage 1. Implement the actual application shell and a functional, polished calendar with realistic temporary sample data. Do not stop at planning or merely describe code. Modify the repository directly, verify the build and summarize the result.