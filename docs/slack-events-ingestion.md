# Slack Events Ingestion (THR-8)

Endpoint: `POST /slack/events`

## Security

- Verifies Slack request signature using:
  - `x-slack-request-timestamp`
  - `x-slack-signature`
  - raw request body
- Uses `SLACK_SIGNING_SECRET` and rejects invalid or stale signatures

## Supported payloads

- `url_verification`: returns `challenge` so Slack can validate endpoint
- `event_callback`: normalizes and routes these event families:
  - channel messages (`message` events in public channels)
  - thread replies (`message` with `thread_ts != ts`)
  - member joins (`member_joined_channel`, `team_join`)

## Logging

Structured logs are emitted for:

- inbound event metadata
- routed internal event kind
- invalid signature / invalid JSON
- unsupported or ignored events

This provides enough context to debug failures while keeping handlers modular for downstream tickets.
