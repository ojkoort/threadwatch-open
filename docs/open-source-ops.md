# Open-Source Operating Model

This document defines how to run ThreadWatch with:

- one private repo for your hosted service operations
- one public repo for community usage and self-hosting

## Recommended Repo Split

### Private Repo (Internal)

Keep these private:

- production environment values and secrets
- infrastructure state and ops scripts
- internal runbooks and incident notes
- customer-specific configurations

### Public Repo (Open Source)

Publish these:

- app source code
- SQL migrations
- docs and setup guides
- tests and CI workflows

## What Must Never Be Public

- `.env` files with real values
- cloud provider credentials
- Slack secrets and tokens
- production database connection strings

## First Public Release Checklist

1. Copy only safe files into a clean public repo.
2. Verify `.gitignore` blocks env/secret files.
3. Ensure `.env.example` has placeholders only.
4. Confirm `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, and `CODE_OF_CONDUCT.md` exist.
5. Run quality checks:
   - `npm run typecheck`
   - `npm test`
6. Tag and publish first release.

## GitHub Bootstrap (Public Repo)

1. Create a new GitHub repository, for example `threadwatch-open`.
2. Keep it public and initialize without secrets or deployment values.
3. Push sanitized codebase and docs.
4. Configure branch protections on `main`.
5. Enable Issues and Discussions for community support.
6. Create first release notes that clarify hosted vs self-host responsibilities.

## Ongoing Workflow

Use this direction by default:

- private/internal work -> sanitize -> open-source PR

Recommended process:

1. Build and validate in private repo.
2. Remove internal-only content and secret references.
3. Open PR in public repo with docs and migration updates.
4. Cut a versioned release in public repo.
5. Pull released changes back into private repo.

## Support Boundaries

To reduce confusion for users, keep messaging explicit:

- Hosted users: no database setup required by them.
- Self-host users: must provide Postgres and run migrations.
