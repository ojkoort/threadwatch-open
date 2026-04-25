# Self-Hosting Guide

This guide helps you run ThreadWatch locally or deploy it to your own cloud account.

If you are a user of the hosted ThreadWatch service, you do not need this guide and you do not manage a database.

## Prerequisites

- Node.js 22+
- npm 10+
- Postgres 15+ (Supabase recommended)
- A Slack workspace where you can install apps

For database ownership details by user type, see `docs/database-guide.md`.

## 1. Create Your Environment File

```bash
cp .env.example .env
```

Set these values in `.env`:

- `BASE_URL`
- `SLACK_CLIENT_ID`
- `SLACK_CLIENT_SECRET`
- `SLACK_SIGNING_SECRET`
- `SLACK_REDIRECT_URI`
- `ENCRYPTION_KEY_BASE64`
- `DATABASE_URL`
- `ADMIN_API_KEY`
- `CRON_SECRET`

Optional but recommended:

- `INTERNAL_API_KEY`

Validation commands:

```bash
npm run setup:check
npm run setup:check:db
```

## 2. Configure Slack App

1. Create app from `slack/app-manifest.yaml`.
2. Add redirect URL:
   - `http://localhost:3000/slack/oauth/callback` for local dev
3. Add events request URL:
   - `https://<public-url>/slack/events` (local tunneling URL or production URL)

See `docs/slack-setup.md` for full details.

## 3. Install Dependencies and Migrate

```bash
npm install
npm run db:migrate
```

## 4. Run Locally

```bash
npm run dev
```

Then open:

- `http://localhost:3000/slack/install`
- `http://localhost:3000/dashboard`

## 5. Run Worker

Local one-off worker cycle:

```bash
npm run worker:once
```

Production cron endpoint:

- `GET /api/cron/worker`
- Requires `CRON_SECRET`

## 6. Production Deployment (Vercel Example)

1. Create a Vercel project linked to this repo.
2. Set the same environment variables in Vercel project settings.
3. Set `BASE_URL` and `SLACK_REDIRECT_URI` to your production domain.
4. Deploy.
5. Update Slack app:
   - Events URL: `https://<your-domain>/slack/events`
   - OAuth redirect: `https://<your-domain>/slack/oauth/callback`
6. Reinstall the Slack app for workspace updates to apply.

## 7. Ops Basics

- Monitor `/health`.
- Monitor `/api/worker/ready` with `INTERNAL_API_KEY`.
- Keep `ENCRYPTION_KEY_BASE64`, `SLACK_CLIENT_SECRET`, `CRON_SECRET`, and `ADMIN_API_KEY` in a secret manager.
