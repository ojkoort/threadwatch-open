# Slack Setup (THR-5)

This document defines the required Slack app configuration and environment setup for ThreadWatch MVP.

## 1. Create app from manifest

1. Go to [https://api.slack.com/apps](https://api.slack.com/apps)
2. Click **Create New App** -> **From manifest**
3. Choose your target workspace
4. Paste the contents of `slack/app-manifest.yaml`
5. Review and create

## 2. Required bot scopes

The MVP requires these bot scopes:

- `channels:history`
- `channels:read` (required for connected channel names)
- `chat:write`
- `groups:read` (required for connected private channels)
- `im:write`
- `reactions:read` (required for `reaction_added`)
- `users:read`
- `users:read.email` (required if you want email shown in dashboard)

## 3. Required event subscriptions

Configure Event Subscriptions with:

- Request URL: `https://<your-domain>/slack/events`
- Bot events:
  - `message.channels`
  - `message.im`
  - `reaction_added`
  - `member_joined_channel`
  - `team_join`

## 4. OAuth redirect URLs

Add redirect URLs in app config:

- Local: `http://localhost:3000/slack/oauth/callback`
- Production: `https://<your-domain>/slack/oauth/callback`

## 5. Environment variables

Required in both local and production environments:

- `SLACK_CLIENT_ID`
- `SLACK_CLIENT_SECRET`
- `SLACK_SIGNING_SECRET`
- `SLACK_REDIRECT_URI`
- `SLACK_BOT_SCOPES`
- `SLACK_USER_SCOPES` (optional)
- `ENCRYPTION_KEY_BASE64` (must decode to 32 bytes)
- `DATABASE_URL`

Helpful preflight checks:

- `npm run setup:check`
- `npm run setup:check:db`

## 6. Install flow

- Open `GET /slack/install`
- Complete Slack OAuth consent
- Slack redirects to `GET /slack/oauth/callback`
- ThreadWatch exchanges auth code for tokens and upserts workspace installation

## 7. Production checklist

- Update manifest Request URL and redirect URL to production domain
- Ensure TLS is enabled
- Set strong random `ENCRYPTION_KEY_BASE64` and store in secret manager
- Restrict access to production database backup files
