# Database Guide

This guide explains what different users need to do about the database.

## If User Is On Your Hosted Service

Database responsibility:

- None for the end user.

What user does:

- install the Slack app
- complete workspace onboarding
- use dashboard/config APIs

What you manage:

- Postgres hosting
- migrations
- backups and recovery
- monitoring and performance

## If User Is Self-Hosting

Database responsibility:

- They must provide and manage Postgres.

Minimum required steps:

1. Provision Postgres (Supabase recommended).
2. Set `DATABASE_URL` in `.env`.
3. Set `DATABASE_SSL=1` for hosted TLS Postgres (for example Supabase).
4. Run:
   - `npm run db:migrate`
5. Validate:
   - `npm run setup:check:db`

## Option A: Supabase (Recommended)

1. Create a Supabase project.
2. Copy the Postgres connection string.
3. Put that string in `DATABASE_URL`.
4. Keep `DATABASE_SSL=1`.
5. Run migrations.

## Option B: Local Postgres (Development)

If running local Postgres without TLS:

- use local `DATABASE_URL`
- set `DATABASE_SSL=0`

Then run migrations and startup:

- `npm run db:migrate`
- `npm run dev`

## Notes

- ThreadWatch will not create the database for users automatically.
- Schema is controlled through repo migrations in `migrations/`.
- Upgrade path for self-host users is: pull updates -> run `npm run db:migrate`.
