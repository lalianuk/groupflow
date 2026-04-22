# Deployment And Security Notes

## Current Production Posture

GroupFlow is publishable as an open-source baseline, but it is not a horizontally scaled production package out of the box.

The main current constraints are:

- login throttling is stored in process memory
- access-token blacklisting is stored in process memory
- refresh-token invalidation is stored in process memory
- uploaded files and branding assets are stored in PostgreSQL
- the UI reads access-token claims client-side for permission-aware rendering

## HTTPS And Cookies

Local development allows non-secure cookies so the documented `http://localhost:3000` flow works without extra proxying.

For any shared deployment:

- terminate HTTPS before requests reach the app
- keep secure cookies enabled
- do not expose the app over plain HTTP

## Scaling Guidance

If you plan to run more than one app instance, replace the in-memory auth controls with shared infrastructure before treating the deployment as durable.

Examples:

- a shared rate-limit store such as Redis
- a shared revocation or session store for access and refresh tokens
- central observability around auth failures and token refresh behavior

## Files And Storage

Current file constraints:

- company and invoice attachments: PDF only, up to 5 MB
- branding assets: PNG, JPEG, WebP, SVG, or ICO, up to 1 MB

Because files live in PostgreSQL byte columns:

- database growth tracks user-uploaded assets directly
- backups include uploaded documents and branding images
- restore time scales with operational file volume

If you expect higher document volume or larger assets, add an object-storage abstraction before broad production use.

## Secrets

Before any real deployment:

- set strong random values for `JWT_SECRET` and `JWT_REFRESH_SECRET`
- keep `.env` out of the published tree
- rotate secrets intentionally if they are ever exposed

## Hardening Priorities

The highest-value next steps after the public release are:

1. move auth revocation and rate limiting to shared infrastructure
2. move uploaded files and branding assets to object storage
3. reduce client-side dependence on a JavaScript-readable access token
4. add deployment-specific observability and backup guidance
