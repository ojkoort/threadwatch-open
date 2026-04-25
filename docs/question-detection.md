# Rule-Based Question Detection (THR-9)

Detected as question when either condition is true:

- message contains `?`
- message starts with one of: `how`, `what`, `anyone`, `can someone` (case-insensitive)

## Event handling behavior

- only channel `message` events are evaluated
- events with unsupported subtype/non-user shape are ignored
- non-matching messages are ignored
- matching messages are persisted into `questions` with:
  - `status = open`
  - `detected_at` timestamp
  - `sla_deadline_at` (channel config SLA, fallback 60 minutes)

## Duplicate guard

Duplicate message ingestion is safely ignored by unique constraint:

- `UNIQUE(team_id, channel_id, message_ts)`

## Tests

Unit tests cover:

- positive detection by `?`
- positive detection by phrase starters
- negative detection for non-question messages
