# Architecture Overview

## Application Shape

GroupFlow is a monolithic Next.js application using the Pages Router.

The same codebase contains:

- authenticated application pages
- API routes for CRUD and workflow operations
- Prisma-backed persistence
- PDF export helpers
- branding and shell configuration

## Key Directories

- `src/pages`: route entrypoints and API handlers
- `src/components`: portal views and reusable UI primitives
- `src/lib`: auth, request helpers, branding logic, PDF export, and utility modules
- `prisma/schema.prisma`: relational schema and JSON-backed access structures
- `prisma/migrations`: checked-in database migrations

## Request Flow

1. A page or form calls a helper in `src/lib/IO.ts` or another client utility.
2. The helper talks to a Next.js API route under `src/pages/api`.
3. The API route validates permissions and reads or writes through Prisma.
4. The UI updates through local component state and Redux slices.

## Auth And Authorization

Authentication is built around JWT access and refresh tokens.

- access tokens are short-lived
- refresh tokens are used to renew sessions
- cookies are the primary transport
- `is_admin` grants broad control
- `access_level` stores finer-grained per-section permissions

Two important constraints remain:

- login throttling is stored in process memory
- token blacklisting is stored in process memory
- refresh-token invalidation is stored in process memory
- client-side permission checks decode the access-token payload in the browser

That means auth-state enforcement is instance-local today.

## Persistence Model

PostgreSQL is the only persistence layer.

Patterns used in the schema include:

- standard relational tables for core entities such as users, companies, contacts, invoices, payments, and payroll
- JSON fields for flexible structures such as access levels, account data, and project allocations
- byte columns for uploaded files and branding assets

Current upload guardrails:

- company and invoice attachments are limited to 5 MB PDF files
- branding assets are limited to 1 MB images

## Branding Model

Branding is first-class application data.

Defaults are defined in code, but admins can override them through the UI. The branding system controls:

- application name and description
- primary and secondary colors
- logo
- favicon

## Reporting And Export

Several workflows generate PDFs directly inside the app. Those helpers live under `src/lib/pdfExport`.

This keeps exports close to the application logic, but it also means formatting, branding, and business rules are coupled to the main app process.

## Current Architectural Boundaries

This repository is usable as a public baseline, but it is still intentionally compact.

Notable omissions:

- no dedicated background job layer
- no object storage abstraction
- no shared cache or rate-limit store
- no deployment orchestration or observability package in-repo
- no formal plugin or extension boundary for business modules
