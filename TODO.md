# TODO

This file tracks non-blocking maintenance work that would improve long-term readability and contributor experience for the OSS release.

## Maintenance Backlog

- Consolidate routing utilities around a single Next.js router approach within the current Pages Router setup. This would simplify navigation code, reduce mixed `next/router` and `next/navigation` usage, and make any future router migration more predictable.

- Move chart/bootstrap initialization out of the client app mount path and into an explicit server-side or setup flow. This keeps application startup responsibilities clearer and avoids hidden initialization behavior in the global app shell.

- Break up oversized service and screen modules into smaller domain-focused units. Priority candidates include `src/lib/IO.ts` and the largest form/view components, which would benefit from clearer boundaries for data access, state management, and presentation.

- Normalize a few legacy names and file paths to match the repo's current conventions. This is mostly polish, but cleaning up names like `dashbaord`, `paymentFrom`, and `sheetMine` would make the codebase easier for outside contributors to scan.
