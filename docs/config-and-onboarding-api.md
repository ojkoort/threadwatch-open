# Config and Onboarding APIs (THR-16, THR-17, THR-18)

## Channel configuration

- `GET /api/config/channel/:teamId/:channelId`
- `PUT /api/config/channel/:teamId/:channelId`

Fields:

- `monitoringEnabled` (boolean)
- `slaMinutes` (positive integer)
- `escalationMinutes` (positive integer)
- `escalationUserId` (string or null)

Behavior:

- Defaults are returned when config is missing
- Updates are upserted and used by detection/SLA/nudge/escalation flows

## Workspace configuration

- `GET /api/config/workspace/:teamId`
- `PUT /api/config/workspace/:teamId`

Fields:

- `onboardingEnabled` (boolean)
- `adminUserId` (string or null)

## Onboarding message sequence (1–3 steps)

- `GET /api/onboarding/:teamId/messages`
- `POST /api/onboarding/:teamId/messages`
- `PUT /api/onboarding/:teamId/messages/:id`
- `DELETE /api/onboarding/:teamId/messages/:id`

Validation:

- max 3 active messages
- non-empty `content`
- `delayMinutes >= 0`
- `stepOrder` must be 1..3
