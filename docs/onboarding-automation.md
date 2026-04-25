# Onboarding Automation (THR-19, THR-20)

## Scheduling on member join

When Slack emits `team_join` or `member_joined_channel`:

1. Workspace config is checked (`onboardingEnabled`)
2. Active onboarding messages are loaded for the workspace
3. Deliveries are scheduled with delay offsets from join time
4. Duplicate scheduling is prevented by unique constraint:
   - `UNIQUE(team_id, user_id, onboarding_message_id)`

## Sending scheduled DMs

Worker cycle processes deliveries where:

- `status = scheduled`
- `scheduled_for <= now`

For each due delivery:

- send DM to user via Slack API
- on success: mark `status=sent`, set `sent_at`
- on failure: retry with backoff (5 minutes), up to 3 retries
- after max retries: mark `status=failed`, store `last_error`
