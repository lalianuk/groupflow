# Development Guide

## Local Environment

GroupFlow currently expects a single Next.js application backed by PostgreSQL.

Required environment variables:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/groupflow"
JWT_SECRET="replace-with-a-long-random-secret"
JWT_REFRESH_SECRET="replace-with-a-second-long-random-secret"
```

Recommended local setup:

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Create an empty PostgreSQL database.
4. Run `npm run prisma:generate`.
5. Run `npx prisma migrate deploy`.
6. Create an admin user with `npm run bootstrap:admin -- --email owner@example.com --password replace-with-a-long-random-password --name "Admin"`.
7. Start the app with `npm run dev`.

## Database Workflow

- The Prisma schema lives in `prisma/schema.prisma`.
- Checked-in migrations live in `prisma/migrations`.
- Use `npm run prisma:migrate -- --name your_change` during local schema development.
- Commit schema changes and migration files together.

## Auth Model

- Login issues an access token and a refresh token.
- Tokens are stored in cookies.
- Access control combines `is_admin` with per-section `access_level` data.
- Login throttling and token blacklisting are implemented in process memory.
- Refresh-token rotation and invalidation are implemented in process memory.
- The UI reads the access-token payload client-side for permission-aware rendering.

This is acceptable for local development and a single-instance deployment, but it is not sufficient for horizontally scaled production use without additional shared infrastructure.

## Branding

Branding is configurable through the admin UI at `/site-config/branding`.

The public branding model includes:

- app name
- app description
- primary color
- secondary color
- logo
- favicon

Defaults are defined in `src/lib/site-branding.ts`. Customized branding is stored in the `site_configurations` table.

## Files And Assets

Uploaded files and branding assets are stored directly in PostgreSQL byte columns. That keeps setup simple, but it means:

- database size grows with stored documents and images
- backup and restore times include uploaded files
- there is no external object storage layer yet
- company and invoice attachments are limited to 5 MB PDF files
- branding assets are limited to 1 MB images

## Default Data

This repository does not ship with a sample dataset.

The current bootstrap path is intentionally minimal:

- create the first admin with `npm run bootstrap:admin`
- initialize the chart of accounts through the application flow that hits `/api/chart?init=true`

## Working On UI And Routes

- Page routes live in `src/pages`.
- API routes also live in `src/pages/api`.
- Shared UI lives in `src/components`.
- Data-fetching helpers and utilities live in `src/lib`.

Keep changes narrow. This codebase mixes UI, data access helpers, and route handlers closely, so broad refactors should be intentional and justified.
