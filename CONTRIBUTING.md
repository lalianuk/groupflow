# Contributing

## Before You Start

- Check existing issues before opening a new one.
- For non-trivial changes, open an issue or discussion first so scope and direction are clear before implementation starts.
- Keep changes scoped to a single concern.

## Local Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and point `DATABASE_URL` at a local PostgreSQL database.
3. Run `npm run prisma:generate`.
4. Apply migrations with `npx prisma migrate deploy`.
5. Create an admin user with `npm run bootstrap:admin -- --email owner@example.com --password replace-with-a-long-random-password --name "Admin"`.
6. Start the app with `npm run dev`.

## Pull Request Expectations

- Describe the change, why it is needed, and any tradeoffs.
- Link the relevant issue when one exists.
- Keep PRs reviewable. Split large unrelated work into separate pull requests.
- Include screenshots for UI changes when they materially affect layout or workflow.
- Include migration files with schema changes.
- Update `README.md` or related docs when setup or behavior changes.

## Code Quality

- Follow the existing project structure and naming conventions.
- Avoid opportunistic rewrites while fixing unrelated bugs.
- Prefer targeted fixes over broad refactors unless the refactor is the change.
- Test the path you changed before opening the PR.

## Reporting Bugs

When opening a bug report, include:

- what you expected
- what happened instead
- reproduction steps
- environment details
- relevant screenshots or logs

## Security

Do not file public issues for suspected security vulnerabilities that could expose production systems or data. Coordinate privately with the maintainers instead.
