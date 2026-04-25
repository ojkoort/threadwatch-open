# MVP Database Schema (THR-7)

Core entities:

- `workspaces`: installed Slack workspace metadata and encrypted bot token
- `workspace_configs`: workspace-level settings (onboarding toggle, admin user)
- `channel_configs`: per-channel SLA and escalation settings
- `questions`: tracked detected questions and SLA/nudge/escalation timestamps
- `replies`: thread replies linked to questions
- `onboarding_messages`: up to 3 ordered onboarding steps per workspace
- `onboarding_deliveries`: scheduled/sent onboarding message deliveries

## Duplicate prevention

- Questions duplicate guard: `UNIQUE(team_id, channel_id, message_ts)`
- Replies duplicate guard: `UNIQUE(team_id, channel_id, message_ts)`
- Onboarding delivery duplicate guard: `UNIQUE(team_id, user_id, onboarding_message_id)`

## Key indexes

- SLA scanning: `idx_questions_open_sla (status, sla_deadline_at)`
- Channel question lookups: `idx_questions_channel_detected (team_id, channel_id, detected_at)`
- Thread correlation: `idx_questions_thread (team_id, channel_id, thread_ts)`
- Reply lookup by question: `idx_replies_question_id (question_id)`
- Active onboarding templates: `idx_onboarding_messages_team_active (team_id, is_active, step_order)`
- Due delivery polling: `idx_onboarding_deliveries_due (status, scheduled_for)`
- Delivery history by user: `idx_onboarding_deliveries_team_user (team_id, user_id)`

## Migration files

- Up:
  - `migrations/0001_workspace_installations.up.sql`
  - `migrations/0002_mvp_core_schema.up.sql`
- Down:
  - `migrations/0001_workspace_installations.down.sql`
  - `migrations/0002_mvp_core_schema.down.sql`

Migration state is tracked in `schema_migrations`.
