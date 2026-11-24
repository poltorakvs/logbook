# Logbook contributor instructions

Read PROJECT.md for product requirements and ROADMAP.md for current scope. Work in small stages and update the roadmap after verification.

- Keep UI, domain logic, analytics and persistence separate. Use a small repository boundary for IndexedDB. Add dependencies only when needed.
- Keep tracking generic. Use stable IDs for entries, categories and fields. Store local calendar dates separately from epoch timestamps. Prevent category cycles and preserve historical entries when schemas or categories change.
- Keep data and calculations on-device by default. No accounts, telemetry, ads, third-party trackers, external runtime assets or transmission of entries. Never commit personal data.
- Render user content as text. Validate imports before writes, version storage and backups, and never reset user data to debug a problem.
- Design for iPhone touch and safe areas alongside responsive desktop layouts. Preserve keyboard accessibility and visible focus.
- Run lint, type checks, relevant tests and the production build after each stage. Preserve unrelated changes when making Git checkpoints.
