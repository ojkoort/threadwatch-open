# ThreadWatch Public Landing + Slack Onboarding Design

Date: 2026-04-01
Status: Approved (design)
Owner: ThreadWatch MVP

## Summary

Replace the current technical placeholder at `GET /` with a user-facing public landing page optimized for first-time demos and onboarding. The page will include a strong "Connect Slack Workspace" CTA, a concise value proposition, and a 3-step "How it works" section. The existing Slack OAuth callback success page remains unchanged.

## Goals

- Make the first page at `http://localhost:3000` feel product-ready for demos.
- Guide first-time users directly into Slack installation.
- Keep implementation lightweight and server-rendered for MVP speed.

## Non-Goals

- No auth/login system for web users.
- No full post-install dashboard in this iteration.
- No changes to Slack event ingestion, worker logic, or API contract.

## Chosen Approach

Chosen approach: **Extract landing renderer to `src/views/landing.ts`**.

Why:

- Keeps routing logic in `src/app.ts` clean and easy to maintain.
- Avoids over-engineering with a frontend build system for a single onboarding page.
- Makes future copy/design updates straightforward via one view module.

## User Experience Design

### Entry Point (`GET /`)

The main page is a public landing page with:

1. Hero section
- Product headline (clear value proposition).
- Short supporting subheadline.
- Primary CTA button: **Connect Slack Workspace**.

2. How it works section (3 steps)
- Step 1: Connect Slack workspace.
- Step 2: ThreadWatch detects unanswered questions.
- Step 3: ThreadWatch nudges/escalates and runs onboarding automation.

3. Simple footer
- Light trust/product text suitable for MVP demos.
- Optional minimal links (e.g., health/docs) without clutter.

### Install Flow Behavior

- CTA targets `GET /slack/install`.
- OAuth callback behavior remains unchanged.
- Existing install success page in `src/routes/slack.ts` remains the post-install destination.

## Technical Design

### Files

- `src/views/landing.ts` (new)
  - Exports `renderLandingPage(): string`.
  - Contains full HTML template and scoped CSS for landing screen.

- `src/app.ts` (update)
  - Replace inline root-page HTML with call to `renderLandingPage()`.
  - Keep all other routes/middleware behavior unchanged.

### Data Flow

1. Browser requests `/`.
2. Express route returns HTML from `renderLandingPage()`.
3. User clicks CTA.
4. Browser navigates to `/slack/install`.
5. Existing Slack OAuth flow continues unchanged.

## Error Handling

- Landing page itself is static server-rendered content; no dynamic fetch dependencies.
- Existing global 404/500 middleware behavior remains unchanged.
- If Slack install fails, existing OAuth callback error page remains the source of truth.

## Accessibility and Responsiveness

- Semantic headings and readable copy hierarchy.
- Accessible color contrast on CTA and text.
- Mobile-friendly layout (single-column responsive behavior).
- Keyboard focus visibility on interactive CTA.

## Testing and Validation

### Automated

- `npm run typecheck`
- `npm test`

### Manual

- Visit `/` and verify product landing content renders.
- Verify CTA navigates to `/slack/install`.
- Verify existing install success/failure pages still render from callback route.

## Risks and Mitigations

- Risk: Overly technical copy weakens first impression.
  - Mitigation: Keep landing copy user-value focused and concise.

- Risk: Future growth makes inline template unwieldy.
  - Mitigation: Isolate view in `src/views/landing.ts` now to keep refactoring cheap.

## Rollout

- Safe, low-risk UI-only update for root route.
- No DB migrations.
- No API behavior changes.
