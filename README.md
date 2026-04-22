# GroupFlow

GroupFlow is an open-source ERP application for small teams that need shared operational and finance workflows in one place.

It combines multi-company administration, invoicing, payments, projects, inventory and tank operations, payroll, reporting, and UI-level branding on top of a Next.js and PostgreSQL stack.

## What It Covers

- Company and contact management
- Sales and purchase invoices
- Payment tracking and invoice assignment
- Bank statement and ledger account workflows
- Chart of accounts with balance sheet and profit/loss reporting
- Project tracking and operational records
- Tank and inventory workflows
- Staff, payroll, and user access management
- Admin-managed branding for app name, colors, logo, and favicon
- PDF export flows across core records

## Stack

- Next.js 15 with the Pages Router
- React 18
- Prisma ORM
- PostgreSQL
- Mantine UI and Redux Toolkit
- Cookie and JWT-based authentication

## Architecture

- `src/pages`: route entrypoints and API handlers
- `src/components`: UI modules for portal screens and shared components
- `src/lib`: auth, I/O helpers, branding logic, PDF export helpers, and shared utilities
- `prisma/schema.prisma`: database schema
- `prisma/migrations`: checked-in schema migrations

Operationally:

- server-rendered pages and API routes live in the same Next.js app
- Prisma is the only database access layer
- auth uses short-lived access tokens and refresh tokens stored in cookies
- login throttling and token blacklisting are currently in-process only
- uploaded files and branding assets are stored in PostgreSQL byte columns

## Requirements

- Node.js 20 LTS recommended
- PostgreSQL 14+
- npm 10+

## Quick Start

1. Clone the repository and install dependencies.

```bash
npm install
```

2. Copy the example environment file.

```bash
cp .env.example .env
```

3. Create an empty PostgreSQL database and point `DATABASE_URL` at it.

Example local connection string:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/groupflow"
JWT_SECRET="replace-with-a-long-random-secret"
JWT_REFRESH_SECRET="replace-with-a-second-long-random-secret"
```

4. Generate the Prisma client.

```bash
npm run prisma:generate
```

5. Apply the checked-in migrations.

```bash
npx prisma migrate deploy
```

6. Create the first admin user.

```bash
npm run bootstrap:admin -- --email owner@example.com --password replace-with-a-long-random-password --name "Admin"
```

7. Start the development server.

```bash
npm run dev
```

8. Open [http://localhost:3000](http://localhost:3000) and sign in with the admin account you created.

## Development Workflow

Useful commands:

```bash
npm run dev
npm run build
npm run start
npm run prisma:generate
npm run prisma:migrate -- --name your_change
npm run prisma:studio
npm run bootstrap:admin -- --email owner@example.com --password replace-with-a-long-random-password --name "Admin"
```

Notes:

- `prisma:migrate` maps to `prisma migrate dev` for local schema work.
- `prisma migrate deploy` is the safer command for bootstrapping from checked-in migrations.
- The chart of accounts can initialize from the bundled defaults when the chart API is first called with `init=true`.

## Branding And Configuration

Branding is part of the public app surface rather than a code customization step.

Further project docs:

- [Development guide](docs/development.md)
- [Architecture overview](docs/architecture.md)
- [Deployment and security notes](docs/deployment.md)


Admin users can update branding at `/site-config/branding`:

- application name
- application description
- primary and secondary brand colors
- logo asset
- favicon asset

Branding defaults live in `src/lib/site-branding.ts`, while customized values are persisted in the `site_configurations` table.

## Known Limitations

- The application currently assumes a single-instance deployment for auth-adjacent state. Login rate limiting and token blacklisting are stored in process memory.
- Refresh-token rotation and invalidation are also instance-local today.
- File uploads and branding assets are stored directly in PostgreSQL rather than external object storage.
- Company and invoice file uploads currently accept PDF documents up to 5 MB.
- Branding uploads currently accept PNG, JPEG, WebP, SVG, or ICO assets up to 1 MB.
- There is no seed dataset beyond the default chart bootstrap and admin bootstrap utility.
- Operational workflows are present, but this is still an early public release candidate rather than a hardened production ERP distribution.
- The repository does not yet include a full deployment guide, observability setup, or background job architecture.

## Security And Deployment Notes

- Set strong random values for `JWT_SECRET` and `JWT_REFRESH_SECRET` before any shared deployment.
- Local development uses non-secure auth cookies so `http://localhost:3000` works as documented. Production deployments must terminate HTTPS and keep secure cookies enabled.
- If you plan to run multiple app instances, replace the in-memory auth protections with shared infrastructure.
- The UI currently reads the access-token payload client-side for permission-aware rendering. If you need stricter XSS hardening, move those permission checks to server-sourced session state before broad deployment.
- Review database backup, retention, and file-size expectations before storing real operational documents in PostgreSQL.

## Contributing

External contributions are welcome.

- Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.
- Use issues for bugs, regressions, and feature proposals.
- Keep pull requests focused. Avoid mixing unrelated refactors with functional changes.
- Include schema and migration changes together when database behavior changes.
- Update public docs when setup, behavior, or contributor expectations change.

## License

This repository is released under the MIT License. See [LICENSE](LICENSE).
