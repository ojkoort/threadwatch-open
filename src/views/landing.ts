import { BASE_STYLES, FONT_LINK } from "./theme.js";

export const renderLandingPage = (): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ThreadWatch — Response health for Slack</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      .nav {
        position: sticky; top: 0; z-index: 10;
        background: rgba(255,255,255,0.9);
        backdrop-filter: saturate(180%) blur(10px);
        border-bottom: 1px solid var(--border);
      }
      .nav-inner {
        max-width: 1100px;
        margin: 0 auto;
        padding: 14px 24px;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .logo { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; letter-spacing: -0.01em; }
      .logo-mark {
        width: 22px; height: 22px;
        background: #000; color: #fff;
        border-radius: 5px;
        display: grid; place-items: center;
        font-size: 11px; font-weight: 700;
        font-family: "Geist Mono", ui-monospace, monospace;
      }
      .nav-spacer { flex: 1; }
      .nav-actions { display: flex; gap: 8px; align-items: center; }

      main { max-width: 1100px; margin: 0 auto; padding: 80px 24px 64px; }

      .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        font-size: 12px;
        color: var(--fg-muted);
        border: 1px solid var(--border);
        border-radius: 999px;
        background: var(--surface);
        margin-bottom: 24px;
      }
      .eyebrow .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--success-fg); }

      h1 {
        margin: 0;
        font-size: clamp(40px, 6vw, 64px);
        line-height: 1.02;
        letter-spacing: -0.03em;
        font-weight: 600;
        max-width: 820px;
      }
      .sub {
        margin: 20px 0 0;
        max-width: 620px;
        color: var(--fg-muted);
        font-size: 17px;
        line-height: 1.5;
      }
      .cta-row { margin-top: 32px; display: flex; flex-wrap: wrap; gap: 8px; }

      .divider {
        margin: 72px 0 40px;
        height: 1px;
        background: var(--border);
      }

      .steps {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }
      .step {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        padding: 20px;
      }
      .step-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px; height: 24px;
        border-radius: 6px;
        background: var(--surface-muted);
        color: var(--fg-muted);
        font-family: "Geist Mono", ui-monospace, monospace;
        font-size: 12px;
        margin-bottom: 14px;
      }
      .step h3 { margin: 0 0 6px; font-size: 14px; font-weight: 600; letter-spacing: -0.005em; }
      .step p { margin: 0; color: var(--fg-muted); font-size: 13px; line-height: 1.55; }

      .features {
        margin-top: 40px;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 16px;
      }
      .feat { padding: 20px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface); }
      .feat .label { font-size: 12px; color: var(--fg-muted); font-family: "Geist Mono", ui-monospace, monospace; letter-spacing: 0.02em; }
      .feat .value { margin-top: 8px; font-size: 22px; font-weight: 600; letter-spacing: -0.015em; }
      .feat .desc { margin-top: 6px; font-size: 13px; color: var(--fg-muted); line-height: 1.5; }

      footer {
        margin-top: 80px;
        padding-top: 24px;
        border-top: 1px solid var(--border);
        display: flex;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        color: var(--fg-faint);
        font-size: 12px;
      }

      @media (max-width: 860px) {
        .steps, .features { grid-template-columns: 1fr; }
        main { padding-top: 48px; }
      }
    </style>
  </head>
  <body>
    <header class="nav">
      <div class="nav-inner">
        <a class="logo" href="/">
          <span class="logo-mark">T</span>
          <span>ThreadWatch</span>
        </a>
        <div class="nav-spacer"></div>
        <div class="nav-actions">
          <a class="btn btn-ghost" href="/dashboard">Dashboard</a>
          <a class="btn btn-primary" href="/slack/install">Install on Slack</a>
        </div>
      </div>
    </header>

    <main>
      <span class="eyebrow"><span class="dot"></span> Response health for Slack communities</span>
      <h1>See which questions go unanswered — before your community does.</h1>
      <p class="sub">
        Connect a workspace, pick the channels you care about, and watch open questions, SLA
        performance, and support load in a single clean view.
      </p>
      <div class="cta-row">
        <a class="btn btn-primary btn-lg" href="/slack/install">Install on Slack →</a>
        <a class="btn btn-lg" href="/dashboard">Open dashboard</a>
      </div>

      <div class="divider"></div>

      <section class="steps">
        <article class="step">
          <span class="step-num">01</span>
          <h3>Install</h3>
          <p>Add ThreadWatch to a Slack workspace and approve the required scopes.</p>
        </article>
        <article class="step">
          <span class="step-num">02</span>
          <h3>Configure</h3>
          <p>Pick monitored channels, set SLA minutes, and draft an onboarding sequence.</p>
        </article>
        <article class="step">
          <span class="step-num">03</span>
          <h3>Track</h3>
          <p>Monitor open questions, response times, and who is carrying the load.</p>
        </article>
      </section>

      <section class="features">
        <article class="feat">
          <div class="label">OPEN_QUESTIONS</div>
          <div class="value">Zero guesswork</div>
          <div class="desc">Every unanswered question surfaces with channel, author, and age.</div>
        </article>
        <article class="feat">
          <div class="label">SLA</div>
          <div class="value">Per-channel targets</div>
          <div class="desc">Set first-response minutes per channel and see the hit rate at a glance.</div>
        </article>
        <article class="feat">
          <div class="label">LOAD</div>
          <div class="value">Who's carrying it</div>
          <div class="desc">Top askers and top responders show support load in the current window.</div>
        </article>
      </section>

      <footer>
        <span>Built for Slack-first teams.</span>
        <span class="mono">v0.1 · MVP</span>
      </footer>
    </main>
  </body>
</html>`;
