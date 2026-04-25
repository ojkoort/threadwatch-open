import { SummaryMetrics, UserCount } from "../db/analyticsRepository.js";
import type { ChannelConfig } from "../db/configRepository.js";
import type { OnboardingMessage } from "../db/onboardingRepository.js";
import { WorkspaceSummary } from "../db/workspaceRepository.js";
import type {
  SlackConnectedChannel,
  SlackResolvedUserIdentity
} from "../services/slackApiService.js";
import type { WorkspaceScopeStatus } from "../services/slackScopeService.js";
import {
  BASE_STYLES as THEME_BASE,
  FONT_LINK as THEME_FONT,
  NAV_STYLES,
  renderNav
} from "./theme.js";

export type DashboardModel = {
  requestId: string;
  availableWorkspaces: WorkspaceSummary[];
  selectedWorkspace: WorkspaceSummary | null;
  invalidWorkspaceId: string | null;
  days: number;
  selectedChannelId: string;
  selectedChannelName: string;
  messagesInViewCount: number;
  workspaceMessageCount: number;
  summary: SummaryMetrics | null;
  topAskers: UserCount[];
  topResponders: UserCount[];
  userIdentities: Record<string, SlackResolvedUserIdentity>;
  selectableChannels: SlackConnectedChannel[];
  channelConfigs: ChannelConfig[];
  setupAccess: boolean;
  onboardingEnabled: boolean;
  onboardingMessages: OnboardingMessage[];
  scopeStatus: WorkspaceScopeStatus | null;
  installRequestedScopes: string[];
  notice: string | null;
  warning: string | null;
  lastWorkerSuccessAt: string | null;
  recentQuestions: Array<{
    questionText: string;
    status: string;
    detectedAt: string;
    channelId: string;
    threadTs: string;
  }>;
  openQuestions: Array<{
    questionText: string;
    detectedAt: string;
    channelId: string;
    threadTs: string;
  }>;
};

const BASE_STYLES = THEME_BASE;
const FONT_LINK = THEME_FONT;

export const renderDashboardPage = (model: DashboardModel): string => {
  if (model.availableWorkspaces.length === 0) {
    return renderEmptyState(model);
  }

  if (!model.selectedWorkspace) {
    return renderInvalidWorkspaceState(model);
  }

  const missingScopes = model.scopeStatus?.missingScopes.length ?? 0;
  const openCount = model.summary?.openQuestions ?? 0;
  const answeredCount = model.summary?.answeredQuestions ?? 0;
  const totalQuestions = model.summary?.totalQuestions ?? 0;
  const closedCount = Math.max(0, totalQuestions - openCount);
  const answeredRate = model.summary ? `${fmtPct(model.summary.answeredRatePct)}%` : "—";
  const slaRate = model.summary ? `${fmtPct(model.summary.slaMetRatePct)}%` : "—";
  const medianResp = model.summary
    ? formatAdaptiveDuration(model.summary.medianFirstResponseMinutes)
    : "—";

  const channelLookup = buildChannelLookup(model.selectableChannels);
  const workspace = model.selectedWorkspace;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ThreadWatch · ${esc(workspace.teamName)}</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      ${NAV_STYLES}
      .nav {
        position: sticky;
        top: 0;
        z-index: 10;
        background: rgba(255, 255, 255, 0.9);
        backdrop-filter: saturate(180%) blur(10px);
        border-bottom: 1px solid var(--border);
      }
      .nav-inner {
        max-width: 1200px;
        margin: 0 auto;
        padding: 14px 24px;
        display: flex;
        align-items: center;
        gap: 16px;
      }
      .logo {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        letter-spacing: -0.01em;
      }
      .logo-mark {
        width: 22px; height: 22px;
        background: #000;
        color: #fff;
        border-radius: 5px;
        display: grid;
        place-items: center;
        font-size: 11px;
        font-weight: 700;
        font-family: "Geist Mono", ui-monospace, monospace;
      }
      .crumbs {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--fg-muted);
      }
      .crumbs .slash { color: var(--border-strong); }
      .nav-spacer { flex: 1; }
      .nav-actions { display: flex; align-items: center; gap: 8px; }
      .workspace-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 8px;
        border: 1px solid var(--border);
        border-radius: 999px;
        background: var(--surface);
        font-size: 13px;
      }
      .workspace-dot {
        width: 6px; height: 6px;
        border-radius: 50%;
        background: #0d7a3d;
      }

      main {
        max-width: 1200px;
        margin: 0 auto;
        padding: 28px 24px 64px;
      }

      .page-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 20px;
      }
      .page-title { margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
      .page-meta { color: var(--fg-muted); font-size: 13px; margin-top: 4px; }
      .page-meta .mono { color: var(--fg-faint); }

      .toolbar {
        display: flex;
        gap: 8px;
        align-items: center;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .segmented {
        display: inline-flex;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        padding: 2px;
      }
      .segmented a {
        padding: 5px 10px;
        font-size: 13px;
        border-radius: 4px;
        color: var(--fg-muted);
      }
      .segmented a.active { background: var(--fg); color: #fff; }
      .select-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
      }
      .select-wrap::after {
        content: "";
        position: absolute;
        right: 10px;
        width: 8px; height: 8px;
        border-right: 1.5px solid var(--fg-muted);
        border-bottom: 1.5px solid var(--fg-muted);
        transform: rotate(45deg) translateY(-2px);
        pointer-events: none;
      }
      select.input, .input {
        appearance: none;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        padding: 6px 28px 6px 10px;
        font-size: 13px;
        height: 32px;
        cursor: pointer;
      }
      select.input:focus, .input:focus { outline: none; border-color: var(--fg); }
      .btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 32px;
        padding: 0 12px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border);
        background: var(--surface);
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease;
      }
      .btn:hover { background: var(--surface-muted); }
      .btn-primary {
        background: var(--fg);
        color: #fff;
        border-color: var(--fg);
      }
      .btn-primary:hover { background: #222; }
      .btn-ghost { border-color: transparent; background: transparent; }
      .btn-ghost:hover { background: var(--surface-muted); }

      .kpis {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 12px;
        margin-bottom: 20px;
      }
      .kpi {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        padding: 16px;
      }
      .kpi-label {
        font-size: 12px;
        color: var(--fg-muted);
        letter-spacing: 0;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .kpi-value {
        margin-top: 6px;
        font-size: 28px;
        font-weight: 600;
        letter-spacing: -0.02em;
      }
      .kpi-sub {
        margin-top: 4px;
        font-size: 12px;
        color: var(--fg-faint);
      }
      .kpi.accent .kpi-value { color: var(--fg); }
      .kpi-dot {
        width: 6px; height: 6px; border-radius: 50%; background: var(--fg-faint);
      }
      .kpi-dot.open { background: #e5a400; }
      .kpi-dot.ok { background: #0d7a3d; }

      .grid-2 {
        display: grid;
        grid-template-columns: 1.35fr 1fr;
        gap: 16px;
      }

      .card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        overflow: hidden;
      }
      .card-head {
        padding: 14px 16px;
        border-bottom: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .card-title {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
        letter-spacing: -0.005em;
      }
      .card-sub {
        margin-top: 2px;
        font-size: 12px;
        color: var(--fg-muted);
      }
      .card-body { padding: 8px 0; }
      .card-body.pad { padding: 16px; }

      .tabs {
        display: inline-flex;
        gap: 2px;
        background: var(--surface-muted);
        border-radius: var(--radius-sm);
        padding: 2px;
      }
      .tabs button {
        border: 0;
        background: transparent;
        padding: 4px 10px;
        font-size: 12px;
        font-weight: 500;
        color: var(--fg-muted);
        border-radius: 4px;
        cursor: pointer;
      }
      .tabs button.active { background: var(--surface); color: var(--fg); box-shadow: var(--shadow-sm); }

      .q-row {
        display: grid;
        grid-template-columns: auto 1fr auto;
        gap: 12px;
        align-items: start;
        padding: 12px 16px;
        border-top: 1px solid var(--border);
      }
      .q-row:first-child { border-top: 0; }
      .q-row:hover { background: #fafafa; }
      .q-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px;
        font-size: 11px;
        font-weight: 500;
        border-radius: 999px;
        border: 1px solid transparent;
        white-space: nowrap;
      }
      .q-pill.open { background: var(--warn-bg); color: var(--warn-fg); border-color: var(--warn-border); }
      .q-pill.answered { background: var(--success-bg); color: var(--success-fg); border-color: var(--success-border); }
      .q-pill .dot { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
      .q-body {
        font-size: 13px;
        color: var(--fg);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        line-height: 1.5;
      }
      .q-meta {
        margin-top: 4px;
        display: flex;
        gap: 8px;
        align-items: center;
        font-size: 12px;
        color: var(--fg-muted);
      }
      .channel-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 1px 6px;
        background: var(--surface-muted);
        border-radius: 4px;
        color: var(--fg);
        font-size: 11.5px;
      }
      .q-time { color: var(--fg-faint); white-space: nowrap; font-size: 12px; }

      .list-empty {
        padding: 28px 16px;
        text-align: center;
        color: var(--fg-muted);
        font-size: 13px;
      }

      table { width: 100%; border-collapse: collapse; }
      th, td {
        text-align: left;
        padding: 10px 16px;
        border-top: 1px solid var(--border);
        font-size: 13px;
      }
      thead th {
        border-top: 0;
        font-size: 11px;
        font-weight: 500;
        color: var(--fg-muted);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        padding-top: 12px;
        padding-bottom: 8px;
      }
      td .secondary { color: var(--fg-faint); font-size: 12px; margin-top: 2px; }
      td.num { text-align: right; font-variant-numeric: tabular-nums; }
      th.num { text-align: right; }

      .callout {
        padding: 10px 14px;
        border-radius: var(--radius-md);
        font-size: 13px;
        border: 1px solid transparent;
        margin-bottom: 16px;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .callout::before {
        content: "";
        width: 6px; height: 6px; border-radius: 50%;
        background: currentColor;
      }
      .callout.notice { background: var(--success-bg); color: var(--success-fg); border-color: var(--success-border); }
      .callout.warning { background: var(--warn-bg); color: var(--warn-fg); border-color: var(--warn-border); }

      .scope-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 14px 16px 16px;
      }
      .scope {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border);
        background: var(--surface);
        font-size: 12px;
        font-family: "Geist Mono", ui-monospace, monospace;
        color: var(--fg-muted);
      }
      .scope.missing {
        background: var(--warn-bg);
        color: var(--warn-fg);
        border-color: var(--warn-border);
      }
      .scope .dot { width: 5px; height: 5px; border-radius: 50%; background: var(--success-fg); }
      .scope.missing .dot { background: var(--warn-fg); }

      .foot {
        margin-top: 28px;
        color: var(--fg-faint);
        font-size: 12px;
        display: flex;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      @media (max-width: 960px) {
        .kpis { grid-template-columns: repeat(2, 1fr); }
        .grid-2 { grid-template-columns: 1fr; }
      }
      @media (max-width: 560px) {
        .kpis { grid-template-columns: 1fr; }
        .nav-inner, main { padding-left: 16px; padding-right: 16px; }
      }
    </style>
  </head>
  <body>
    ${renderNav({
      workspaceSwitcher: renderWorkspaceSwitcher(model),
      actions: `<a class="btn btn-ghost" href="/dashboard/settings?teamId=${esc(
        workspace.teamId
      )}">Settings</a><a class="btn" href="/dashboard/logout">Sign out</a>`,
      tabs: [
        { label: "Overview", href: `/dashboard?teamId=${esc(workspace.teamId)}`, active: true },
        { label: "Settings", href: `/dashboard/settings?teamId=${esc(workspace.teamId)}` }
      ]
    })}

    <main>
      ${renderCallout(model.notice, "notice")}
      ${renderCallout(model.warning, "warning")}

      <div class="page-head">
        <div>
          <h1 class="page-title">Overview</h1>
          <div class="page-meta">
            <span class="workspace-badge"><span class="workspace-dot"></span>${esc(workspace.teamName)}</span>
            <span> · </span>
            <span>${esc(model.selectedChannelName)}</span>
            <span> · </span>
            <span class="mono">${model.selectableChannels.length} channels</span>
          </div>
        </div>
        <div class="toolbar" style="margin: 0;">
          ${renderRangeSegmented(model)}
          <form method="get" action="/dashboard" style="display:inline-flex; gap:8px;">
            <input type="hidden" name="teamId" value="${esc(workspace.teamId)}" />
            <input type="hidden" name="days" value="${model.days}" />
            <span class="select-wrap">
              <select class="input" name="channelId" onchange="this.form.submit()">
                ${renderChannelOptions(model.selectableChannels, model.selectedChannelId)}
              </select>
            </span>
          </form>
        </div>
      </div>

      <section class="kpis">
        <article class="kpi">
          <div class="kpi-label"><span class="kpi-dot open"></span> Open questions</div>
          <div class="kpi-value">${openCount}</div>
          <div class="kpi-sub">${answeredCount} answered · ${closedCount} closed</div>
        </article>
        <article class="kpi">
          <div class="kpi-label"><span class="kpi-dot ok"></span> Answered rate</div>
          <div class="kpi-value">${esc(answeredRate)}</div>
          <div class="kpi-sub">in the last ${model.days} days</div>
        </article>
        <article class="kpi">
          <div class="kpi-label"><span class="kpi-dot ok"></span> SLA met</div>
          <div class="kpi-value">${esc(slaRate)}</div>
          <div class="kpi-sub">of first responses on time</div>
        </article>
        <article class="kpi">
          <div class="kpi-label">Median first response</div>
          <div class="kpi-value" style="font-size:24px;">${esc(medianResp)}</div>
          <div class="kpi-sub">${model.messagesInViewCount} messages in view</div>
        </article>
      </section>

      <section class="card" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2 class="card-title">Recent questions</h2>
            <div class="card-sub">Latest activity across monitored channels.</div>
          </div>
          <div class="tabs">
            <button class="active" type="button">All · ${model.recentQuestions.length}</button>
            <button type="button">Open · ${openCount}</button>
            <button type="button">Answered · ${answeredCount}</button>
          </div>
        </div>
        <div class="card-body">
          ${renderQuestionRows(model.recentQuestions, channelLookup)}
        </div>
      </section>

      <section class="grid-2">
        <article class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Open questions</h2>
              <div class="card-sub">Still waiting for a reply.</div>
            </div>
            <span class="mono" style="color:var(--fg-faint); font-size:12px;">${model.openQuestions.length} shown</span>
          </div>
          <div class="card-body">
            ${renderOpenQuestionRows(model.openQuestions, channelLookup)}
          </div>
        </article>
        <article class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Workspace status</h2>
              <div class="card-sub">${
                missingScopes === 0
                  ? "Slack permissions look healthy."
                  : `${missingScopes} scope${missingScopes === 1 ? "" : "s"} missing.`
              }</div>
            </div>
            <span class="mono" style="color:var(--fg-faint); font-size:12px;">${
              model.lastWorkerSuccessAt
                ? `synced ${esc(formatRelativeTime(model.lastWorkerSuccessAt))}`
                : "never synced"
            }</span>
          </div>
          ${
            model.scopeStatus
              ? `<div class="scope-grid">${renderScopePills(model)}</div>`
              : `<div class="list-empty">Scope visibility appears after a workspace install.</div>`
          }
        </article>
      </section>

      <section class="grid-2" style="margin-top:16px;">
        <article class="card">
          <div class="card-head">
            <h2 class="card-title">Top askers</h2>
            <span class="mono" style="color:var(--fg-faint); font-size:12px;">questions</span>
          </div>
          ${renderUsersTable(model.topAskers, model.userIdentities, "questions")}
        </article>
        <article class="card">
          <div class="card-head">
            <h2 class="card-title">Top responders</h2>
            <span class="mono" style="color:var(--fg-faint); font-size:12px;">answers</span>
          </div>
          ${renderUsersTable(model.topResponders, model.userIdentities, "answers")}
        </article>
      </section>

      <footer class="foot">
        <span>Setup &amp; onboarding moved to <a href="/dashboard/settings?teamId=${esc(workspace.teamId)}" style="color:var(--fg-muted); border-bottom: 1px dotted var(--border-strong);">Settings</a>.</span>
        <span class="mono">req ${esc(model.requestId)}</span>
      </footer>
    </main>
  </body>
</html>`;
};

const buildChannelLookup = (channels: SlackConnectedChannel[]): Record<string, string> => {
  const map: Record<string, string> = {};
  for (const channel of channels) {
    map[channel.channelId] = channel.channelName;
  }
  return map;
};

const renderRangeSegmented = (model: DashboardModel): string => {
  const ranges = [7, 30, 90];
  const teamId = model.selectedWorkspace?.teamId ?? "";
  const channelParam = model.selectedChannelId
    ? `&channelId=${encodeURIComponent(model.selectedChannelId)}`
    : "";
  return `<div class="segmented">${ranges
    .map((days) => {
      const active = days === model.days ? " active" : "";
      return `<a class="${active.trim()}" href="/dashboard?teamId=${esc(
        teamId
      )}&days=${days}${channelParam}">${days}d</a>`;
    })
    .join("")}</div>`;
};

const renderWorkspaceSwitcher = (model: DashboardModel): string => {
  const selected = model.selectedWorkspace;
  if (!selected) return "";

  if (model.availableWorkspaces.length <= 1) {
    return `<span style="font-weight:500;">${esc(selected.teamName)}</span>`;
  }

  return `<form method="get" action="/dashboard" style="display:inline-flex;">
    <span class="select-wrap">
      <select class="input" name="teamId" onchange="this.form.submit()" style="font-weight:500;">
        ${model.availableWorkspaces
          .map((w) => {
            const sel = w.teamId === selected.teamId ? " selected" : "";
            return `<option value="${esc(w.teamId)}"${sel}>${esc(w.teamName)}</option>`;
          })
          .join("")}
      </select>
    </span>
  </form>`;
};

const renderEmptyState = (model: DashboardModel): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ThreadWatch</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      main {
        max-width: 520px;
        margin: 0 auto;
        padding: 120px 24px 64px;
      }
      .logo {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        margin-bottom: 40px;
      }
      .logo-mark {
        width: 28px; height: 28px;
        background: #000; color: #fff;
        border-radius: 6px;
        display: grid; place-items: center;
        font-family: "Geist Mono", ui-monospace, monospace;
        font-size: 13px;
      }
      h1 { margin: 0 0 10px; font-size: 28px; font-weight: 600; letter-spacing: -0.02em; }
      p { color: var(--fg-muted); margin: 0 0 24px; }
      .actions { display: flex; gap: 8px; margin-bottom: 32px; }
      .btn {
        display: inline-flex; align-items: center; gap: 6px;
        height: 36px; padding: 0 14px;
        border-radius: 6px; border: 1px solid var(--border);
        background: var(--surface); font-size: 14px; font-weight: 500;
      }
      .btn-primary { background: #000; color: #fff; border-color: #000; }
      .steps {
        border: 1px solid var(--border);
        border-radius: 8px;
        background: var(--surface);
      }
      .step {
        display: flex; gap: 12px;
        padding: 14px 16px;
        border-top: 1px solid var(--border);
        font-size: 13px;
      }
      .step:first-child { border-top: 0; }
      .step-num {
        width: 22px; height: 22px; flex-shrink: 0;
        border-radius: 50%; background: var(--surface-muted);
        display: grid; place-items: center;
        font-family: "Geist Mono", ui-monospace, monospace;
        font-size: 11px; color: var(--fg-muted);
      }
      .req-id { margin-top: 24px; font-size: 12px; color: var(--fg-faint); font-family: "Geist Mono", ui-monospace, monospace; }
    </style>
  </head>
  <body>
    <main>
      <div class="logo">
        <span class="logo-mark">T</span>
        <span>ThreadWatch</span>
      </div>
      <h1>Connect a Slack workspace to get started.</h1>
      <p>Response-health analytics run separately from install setup, so the dashboard stays clean while configuration lives under Settings.</p>
      <div class="actions">
        <a class="btn btn-primary" href="/slack/install">Install on Slack</a>
        <a class="btn" href="/">Back to landing</a>
      </div>
      <div class="steps">
        <div class="step"><span class="step-num">1</span><span>Install ThreadWatch into a Slack workspace.</span></div>
        <div class="step"><span class="step-num">2</span><span>Review response-health metrics on the dashboard.</span></div>
        <div class="step"><span class="step-num">3</span><span>Configure onboarding and channel monitoring in Settings.</span></div>
      </div>
      <div class="req-id">req ${esc(model.requestId)}</div>
    </main>
  </body>
</html>`;

const renderInvalidWorkspaceState = (model: DashboardModel): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ThreadWatch</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      main { max-width: 520px; margin: 0 auto; padding: 120px 24px 64px; }
      h1 { margin: 0 0 10px; font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
      p { color: var(--fg-muted); }
      .warning {
        background: var(--warn-bg); color: var(--warn-fg);
        border: 1px solid var(--warn-border);
        border-radius: 8px; padding: 12px 14px;
        font-size: 13px;
        margin: 20px 0;
      }
      .select-wrap { position: relative; display: inline-flex; }
      .select-wrap::after {
        content: ""; position: absolute; right: 10px; top: 11px;
        width: 8px; height: 8px;
        border-right: 1.5px solid var(--fg-muted);
        border-bottom: 1.5px solid var(--fg-muted);
        transform: rotate(45deg);
        pointer-events: none;
      }
      select.input, button.btn {
        appearance: none;
        height: 36px; padding: 0 28px 0 12px;
        border: 1px solid var(--border);
        border-radius: 6px;
        background: var(--surface);
        font-size: 14px;
      }
      button.btn { background: #000; color: #fff; border-color: #000; padding: 0 14px; cursor: pointer; }
      form { display: flex; gap: 8px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Workspace not found.</h1>
      <p>That workspace selection is no longer valid. Pick another one below.</p>
      <div class="warning">Workspace <strong class="mono">${esc(
        model.invalidWorkspaceId ?? "unknown"
      )}</strong> could not be resolved.</div>
      ${
        model.availableWorkspaces.length > 0
          ? `<form method="get" action="/dashboard">
            <span class="select-wrap">
              <select class="input" name="teamId">
                ${model.availableWorkspaces
                  .map(
                    (w) =>
                      `<option value="${esc(w.teamId)}">${esc(w.teamName)}</option>`
                  )
                  .join("")}
              </select>
            </span>
            <button class="btn" type="submit">Open</button>
          </form>`
          : `<a class="btn" href="/slack/install" style="background:#000;color:#fff;border-color:#000;text-decoration:none;display:inline-flex;align-items:center;height:36px;padding:0 14px;border-radius:6px;">Install on Slack</a>`
      }
    </main>
  </body>
</html>`;

const renderScopePills = (model: DashboardModel): string => {
  if (!model.scopeStatus) return "";
  const missingScopes = new Set(model.scopeStatus.missingScopes);
  return model.installRequestedScopes
    .map((scope) => {
      const isMissing = missingScopes.has(scope);
      return `<span class="scope${isMissing ? " missing" : ""}"><span class="dot"></span>${esc(
        scope
      )}</span>`;
    })
    .join("");
};

const renderUsersTable = (
  rows: UserCount[],
  identities: Record<string, SlackResolvedUserIdentity>,
  metricLabel: string
): string => {
  if (rows.length === 0) {
    return `<div class="list-empty">No tracked data yet for this period.</div>`;
  }

  return `<table>
    <thead>
      <tr>
        <th>User</th>
        <th class="num">${esc(metricLabel)}</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map((row) => {
          const identity = identities[row.userId];
          const primary = identity?.displayName ?? row.userId;
          const secondary = identity?.secondaryLabel;
          return `<tr>
            <td>
              <div>${esc(primary)}</div>
              ${
                secondary && secondary !== primary
                  ? `<div class="secondary mono">${esc(secondary)}</div>`
                  : identity
                    ? ""
                    : `<div class="secondary">Metadata pending refresh</div>`
              }
            </td>
            <td class="num">${row.count}</td>
          </tr>`;
        })
        .join("")}
    </tbody>
  </table>`;
};

const renderQuestionRows = (
  questions: DashboardModel["recentQuestions"],
  channelLookup: Record<string, string>
): string => {
  if (questions.length === 0) {
    return `<div class="list-empty">No recent questions have been detected yet.</div>`;
  }

  return questions
    .map((q) => {
      const status = q.status.toLowerCase();
      const pillClass = status === "answered" ? "answered" : "open";
      const pillLabel = status.charAt(0).toUpperCase() + status.slice(1);
      const channelName = channelLookup[q.channelId];
      const channelLabel = channelName ? `#${channelName}` : `#${shortChannel(q.channelId)}`;
      return `<div class="q-row">
        <span class="q-pill ${pillClass}"><span class="dot"></span>${esc(pillLabel)}</span>
        <div>
          <div class="q-body">${esc(q.questionText)}</div>
          <div class="q-meta">
            <span class="channel-chip mono">${esc(channelLabel)}</span>
          </div>
        </div>
        <span class="q-time">${esc(formatRelativeTime(q.detectedAt))}</span>
      </div>`;
    })
    .join("");
};

const renderOpenQuestionRows = (
  questions: DashboardModel["openQuestions"],
  channelLookup: Record<string, string>
): string => {
  if (questions.length === 0) {
    return `<div class="list-empty">No open questions in the selected timeframe.</div>`;
  }

  return questions
    .map((q) => {
      const channelName = channelLookup[q.channelId];
      const channelLabel = channelName ? `#${channelName}` : `#${shortChannel(q.channelId)}`;
      return `<div class="q-row">
        <span class="q-pill open"><span class="dot"></span>Open</span>
        <div>
          <div class="q-body">${esc(q.questionText)}</div>
          <div class="q-meta">
            <span class="channel-chip mono">${esc(channelLabel)}</span>
          </div>
        </div>
        <span class="q-time">${esc(formatRelativeTime(q.detectedAt))}</span>
      </div>`;
    })
    .join("");
};

const shortChannel = (channelId: string): string => {
  if (channelId.length <= 8) return channelId.toLowerCase();
  return `${channelId.slice(0, 4)}…${channelId.slice(-3)}`.toLowerCase();
};

const formatRelativeTime = (value: string): string => {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value;
  const diffMs = Date.now() - parsed;
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(parsed).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const renderCallout = (value: string | null, tone: "notice" | "warning"): string => {
  if (!value) return "";
  return `<div class="callout ${tone}">${esc(value)}</div>`;
};

const renderChannelOptions = (
  channels: SlackConnectedChannel[],
  selectedChannelId: string
): string => {
  return [
    `<option value=""${selectedChannelId === "" ? " selected" : ""}>All monitored channels</option>`,
    ...channels.map((channel) => {
      const isSelected = channel.channelId === selectedChannelId ? " selected" : "";
      return `<option value="${esc(channel.channelId)}"${isSelected}>#${esc(
        channel.channelName
      )}</option>`;
    })
  ].join("");
};

const esc = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const fmtPct = (value: number): string => value.toFixed(1);
const fmtNum = (value: number): string => value.toFixed(1);

const formatAdaptiveDuration = (minutes: number | null): string => {
  if (minutes === null) return "No data";

  const MINUTES_IN_HOUR = 60;
  const MINUTES_IN_DAY = 24 * MINUTES_IN_HOUR;
  const MINUTES_IN_WEEK = 7 * MINUTES_IN_DAY;
  const MINUTES_IN_MONTH = 30 * MINUTES_IN_DAY;

  if (minutes < MINUTES_IN_HOUR) return formatValueWithUnit(minutes, "min");
  const hours = minutes / MINUTES_IN_HOUR;
  if (hours < 25) return formatValueWithUnit(hours, "hour");
  const days = minutes / MINUTES_IN_DAY;
  if (days <= 7) return formatValueWithUnit(days, "day");
  const weeks = minutes / MINUTES_IN_WEEK;
  if (weeks <= 4.5) return formatValueWithUnit(weeks, "week");
  const months = minutes / MINUTES_IN_MONTH;
  return formatValueWithUnit(months, "month");
};

const formatValueWithUnit = (value: number, unit: string): string => {
  const rounded = Number(fmtNum(value));
  const withUnit = rounded === 1 ? unit : `${unit}s`;
  return `${fmtNum(rounded)} ${withUnit}`;
};
