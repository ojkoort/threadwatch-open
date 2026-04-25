# ThreadWatch

ThreadWatch is an open-source backend for monitoring Slack threads, tracking first-response SLAs, and running onboarding follow-ups.

## Choose Your Path

- Use your hosted service (SaaS users): users do not manage a database.
- Self-host ThreadWatch: users bring Postgres and run migrations.

Documentation:

- Service/repo operating model: `docs/open-source-ops.md`
- Database expectations by user type: `docs/database-guide.md`
- Self-hosting setup: `docs/self-hosting.md`

## What It Does

- Slack OAuth install flow for workspace onboarding
- Slack events ingestion with signature verification and deduplication
- Per-channel SLA and escalation configuration
- Worker-driven SLA scanning and onboarding message delivery
- Simple dashboard and configuration APIs

## Tech Stack

- Node.js + TypeScript + Express
- Postgres (Supabase recommended, any Postgres works)
- Slack App OAuth + Events API
- Optional Vercel deployment + cron trigger

## Quick Start (Local)

1. Install dependencies:
   - `npm install`
2. Copy env template:
   - `cp .env.example .env`
3. Fill required variables in `.env`.
4. Validate configuration:
   - `npm run setup:check`
5. Apply DB migrations:
   - `npm run db:migrate`
6. Start the app:
   - `npm run dev`
7. Open:
   - `http://localhost:3000/slack/install`
   - `http://localhost:3000/dashboard`

If you want to verify DB connectivity too:

- `npm run setup:check:db`

## Self-Hosting

- Local + production setup guide: `docs/self-hosting.md`
- Database setup details: `docs/database-guide.md`
- Slack app configuration: `docs/slack-setup.md`
- OAuth flow details: `docs/oauth-install-flow.md`

## API Surface

- `GET /health`
- `GET /`
- `GET /dashboard`
- `GET /slack/install`
- `GET /slack/oauth/callback`
- `POST /slack/events`
- `GET/PUT /api/config/channel/:teamId/:channelId`
- `GET/PUT /api/config/workspace/:teamId`
- `GET/POST /api/onboarding/:teamId/messages`
- `PUT/DELETE /api/onboarding/:teamId/messages/:id`
- `GET /api/onboarding/:teamId/deliveries/failed`
- `POST /api/onboarding/:teamId/deliveries/:id/requeue`
- `GET /api/worker/metrics`
- `GET /api/worker/ready`
- `GET /api/cron/worker`

## Auth Notes

Admin endpoints require:

- `x-admin-api-key` (matches `ADMIN_API_KEY`)
- `x-admin-user-id` (must be workspace admin user)

Worker cron endpoint accepts `CRON_SECRET` via:

- `Authorization: Bearer <CRON_SECRET>`
- `x-cron-secret: <CRON_SECRET>`
- `?key=<CRON_SECRET>`

Worker metrics endpoints accept:

- `x-internal-api-key: <INTERNAL_API_KEY>` (preferred)
- or `Authorization: Bearer <key>`
- or `x-admin-api-key` / `x-cron-secret` fallback when `INTERNAL_API_KEY` is unset

## Development Commands

- `npm run dev` starts local server
- `npm run typecheck` runs TS checks
- `npm test` runs test suite
- `npm run db:migrate` applies migrations
- `npm run db:rollback -- 1` rolls back latest migration
- `npm run worker:once` runs one worker cycle

## Open Source

- License: MIT (`LICENSE`)
- Contributing guide: `CONTRIBUTING.md`
- Security policy: `SECURITY.md`
- Code of conduct: `CODE_OF_CONDUCT.md`
