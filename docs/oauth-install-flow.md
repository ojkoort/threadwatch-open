# OAuth Install Flow (THR-6)

## Endpoints

- `GET /slack/install`: creates short-lived OAuth state and redirects admin to Slack consent page
- `GET /slack/oauth/callback`: validates state, exchanges code for token, and upserts workspace

## Security handling

- OAuth `state` is generated per install and expires in 10 minutes
- State is one-time use (consumed on callback)
- Slack bot token is encrypted at rest with AES-256-GCM using `ENCRYPTION_KEY_BASE64`
- Callback failures return safe but debuggable error messages with a generated request ID

## Workspace persistence

On successful OAuth callback:

1. Upsert `workspaces` record by `team_id`
2. Store encrypted bot access token and installation metadata
3. Upsert `workspace_configs`:
   - initialize `onboarding_enabled=1`
   - set `admin_user_id` to installing user when available

This supports both first install and reinstall/update flows without creating duplicate workspace records.
