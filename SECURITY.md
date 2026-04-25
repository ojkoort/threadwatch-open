# Security Policy

## Supported Versions

Security fixes are applied to the latest main branch state.

## Reporting a Vulnerability

Please do not open public GitHub issues for security reports.

Send details to the maintainers privately and include:

- vulnerability type
- affected endpoint or file
- reproduction steps
- impact assessment
- suggested fix (optional)

We aim to acknowledge reports within 72 hours and provide a remediation plan after triage.

## Secret Handling

Never share real values for:

- `SLACK_CLIENT_SECRET`
- `SLACK_SIGNING_SECRET`
- `ENCRYPTION_KEY_BASE64`
- `DATABASE_URL`
- `ADMIN_API_KEY`
- `CRON_SECRET`
- `INTERNAL_API_KEY`
