# Scheduler Worker (THR-12, THR-13, THR-14, THR-15)

Periodic worker loop runs every 5 minutes.

## Commands

- Run continuously: `npm run worker`
- Run one cycle: `npm run worker:once`
- One-off breach scan: `npm run sla:scan`

## Cycle behavior

1. Detect SLA breaches (`status=open`, `sla_deadline_at <= now`)
2. Send in-thread nudges for due unanswered questions (`nudged_at IS NULL`)
3. Send escalation DMs for due unanswered questions (`escalated_at IS NULL`) using channel-config `escalation_user_id`
4. Process due onboarding deliveries (`status=scheduled`, `scheduled_for <= now`)

## Idempotency and retry behavior

- Nudge and escalation actions are recorded with timestamps (`nudged_at`, `escalated_at`) to avoid duplicate sends
- Duplicate reply/question records are prevented by DB unique constraints
- Onboarding delivery failures are retried by rescheduling (5-minute delay, max 3 retries) and then marked `failed`

## Logging

Each cycle emits structured logs for:

- breach scan counts
- nudge/escalation success or failure
- onboarding delivery processing success/failure/retry
