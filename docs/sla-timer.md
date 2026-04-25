# SLA Timer and Scheduling Trigger (THR-11)

SLA tracking starts when a question is detected and persisted.

## On detection

When a qualifying channel message is detected as a question:

- `detected_at` is stored immediately
- `sla_deadline_at` is computed and stored using:
  - channel-configured `sla_minutes` when available
  - default `60` minutes when channel config is missing

This is persisted in the `questions` table, so timers survive process restarts.

## Recoverability

Pending timers are recoverable by querying open questions with deadlines:

- `status = 'open'`
- `sla_deadline_at <= now`

This is used by later scheduler/breach workflows without relying on in-memory timers.
