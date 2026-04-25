# Contributing

Thanks for helping improve ThreadWatch.

## Development Setup

1. Fork and clone the repository.
2. Install dependencies:
   - `npm install`
3. Copy env template:
   - `cp .env.example .env`
4. Fill required env values.
5. Run setup checks:
   - `npm run setup:check`
6. Run migrations:
   - `npm run db:migrate`
7. Start dev server:
   - `npm run dev`

## Before Opening a PR

- Run `npm run typecheck`
- Run `npm test`
- Keep changes focused and include docs updates if behavior changes
- Do not commit secrets or production credentials

## Pull Request Guidelines

- Explain what changed and why
- Include testing notes
- Link related issues when relevant

## Scope

Good first contribution areas:

- Docs improvements
- Setup and DX fixes
- API reliability and error handling
- Tests for existing behavior
