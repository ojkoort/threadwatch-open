import type { DashboardModel } from "./dashboard.js";
import {
  BASE_STYLES,
  FONT_LINK,
  NAV_STYLES,
  esc,
  renderCallout,
  renderNav
} from "./theme.js";

export const renderSettingsPage = (model: DashboardModel): string => {
  if (model.availableWorkspaces.length === 0) {
    return renderEmptyState(model);
  }

  if (!model.selectedWorkspace) {
    return renderInvalidWorkspaceState(model);
  }

  const workspace = model.selectedWorkspace;
  const missingScopes = model.scopeStatus?.missingScopes.length ?? 0;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ThreadWatch · Settings</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      ${NAV_STYLES}
      main { max-width: 1200px; margin: 0 auto; padding: 28px 24px 64px; }
      .page-head {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 20px;
        flex-wrap: wrap;
      }
      .page-title { margin: 0; font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
      .page-meta { color: var(--fg-muted); font-size: 13px; margin-top: 4px; }

      .grid-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin-bottom: 16px;
      }
      .grid-side {
        display: grid;
        grid-template-columns: 1.4fr 1fr;
        gap: 16px;
        margin-bottom: 16px;
      }

      .checklist { display: grid; gap: 0; }
      .check {
        display: grid;
        grid-template-columns: auto 1fr auto;
        gap: 12px;
        align-items: start;
        padding: 14px 16px;
        border-top: 1px solid var(--border);
      }
      .check:first-child { border-top: 0; }
      .check-icon {
        width: 20px; height: 20px;
        border-radius: 50%;
        display: grid; place-items: center;
        font-family: "Geist Mono", ui-monospace, monospace;
        font-size: 11px;
        font-weight: 600;
        flex-shrink: 0;
      }
      .check-icon.ok { background: var(--success-bg); color: var(--success-fg); }
      .check-icon.warn { background: var(--warn-bg); color: var(--warn-fg); }
      .check strong { display: block; font-size: 13px; font-weight: 600; margin-bottom: 2px; }
      .check span { color: var(--fg-muted); font-size: 13px; line-height: 1.5; }

      .scope-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 14px 16px 16px;
        border-top: 1px solid var(--border);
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
      .scope.missing { background: var(--warn-bg); color: var(--warn-fg); border-color: var(--warn-border); }
      .scope .dot { width: 5px; height: 5px; border-radius: 50%; background: var(--success-fg); }
      .scope.missing .dot { background: var(--warn-fg); }

      .field-grid {
        display: grid;
        gap: 14px;
        grid-template-columns: 1fr 1fr;
      }
      .field { display: grid; gap: 6px; }
      .field-full { grid-column: 1 / -1; }
      .field label {
        font-size: 12px;
        font-weight: 500;
        color: var(--fg-muted);
      }
      .field .hint { font-size: 12px; color: var(--fg-faint); }
      .field .input, .field-full .input { width: 100%; }

      .toggle {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        background: var(--surface);
        font-size: 13px;
        cursor: pointer;
        user-select: none;
      }
      .toggle input[type="checkbox"] {
        appearance: none;
        width: 32px; height: 18px;
        background: var(--border-strong);
        border-radius: 999px;
        position: relative;
        cursor: pointer;
        transition: background 150ms ease;
        flex-shrink: 0;
      }
      .toggle input[type="checkbox"]::after {
        content: "";
        position: absolute;
        top: 2px; left: 2px;
        width: 14px; height: 14px;
        background: #fff;
        border-radius: 50%;
        transition: transform 150ms ease;
      }
      .toggle input[type="checkbox"]:checked { background: var(--fg); }
      .toggle input[type="checkbox"]:checked::after { transform: translateX(14px); }
      .toggle input[type="checkbox"]:disabled { opacity: 0.5; cursor: not-allowed; }

      .slot {
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        padding: 16px;
        background: var(--surface);
      }
      .slot + .slot { margin-top: 12px; }
      .slot-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }
      .slot-head h3 {
        margin: 0;
        font-size: 13px;
        font-weight: 600;
        font-family: "Geist Mono", ui-monospace, monospace;
        color: var(--fg-muted);
      }

      .channel-card {
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        padding: 16px;
        background: var(--surface);
      }
      .channel-card + .channel-card { margin-top: 12px; }
      .channel-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;
      }
      .channel-head h3 {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
      }
      .channel-id { color: var(--fg-faint); font-size: 12px; font-family: "Geist Mono", ui-monospace, monospace; }

      .form-foot {
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px solid var(--border);
        display: flex;
        justify-content: flex-end;
      }

      .locked {
        display: flex;
        gap: 12px;
        padding: 14px 16px;
        border: 1px dashed var(--border-strong);
        border-radius: var(--radius-md);
        background: var(--surface-muted);
        color: var(--fg-muted);
        font-size: 13px;
      }

      .empty {
        padding: 28px 16px;
        text-align: center;
        color: var(--fg-muted);
        font-size: 13px;
      }

      .foot {
        margin-top: 32px;
        color: var(--fg-faint);
        font-size: 12px;
        display: flex;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      @media (max-width: 960px) {
        .grid-2, .grid-side, .field-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 560px) {
        main { padding-left: 16px; padding-right: 16px; }
      }
    </style>
  </head>
  <body>
    ${renderNav({
      workspaceSwitcher: renderWorkspaceSwitcher(model),
      actions: `<a class="btn btn-ghost" href="/dashboard?teamId=${esc(
        workspace.teamId
      )}">Dashboard</a><a class="btn" href="/dashboard/logout">Sign out</a>`,
      tabs: [
        { label: "Overview", href: `/dashboard?teamId=${esc(workspace.teamId)}` },
        { label: "Settings", href: `/dashboard/settings?teamId=${esc(workspace.teamId)}`, active: true }
      ]
    })}

    <main>
      ${renderCallout(model.notice, "notice")}
      ${renderCallout(model.warning, "warning")}

      <div class="page-head">
        <div>
          <h1 class="page-title">Settings</h1>
          <div class="page-meta">Workspace setup, onboarding, and channel monitoring.</div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a class="btn" href="/slack/install">Reconnect Slack</a>
          ${
            model.setupAccess
              ? `<span class="btn" style="cursor:default; color:var(--success-fg); border-color:var(--success-border); background:var(--success-bg);">Setup access active</span>`
              : `<span class="btn" style="cursor:default; color:var(--fg-muted);">Read-only</span>`
          }
        </div>
      </div>

      <section class="card" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2 class="card-title">Setup health</h2>
            <div class="card-sub">${
              missingScopes === 0
                ? "Install hygiene looks healthy."
                : `${missingScopes} scope${missingScopes === 1 ? "" : "s"} missing.`
            }</div>
          </div>
          <span class="mono" style="color:var(--fg-faint); font-size:12px;">${
            model.lastWorkerSuccessAt ? "worker online" : "worker idle"
          }</span>
        </div>
        <div class="checklist">${renderChecklist(model)}</div>
        ${
          model.scopeStatus
            ? `<div class="scope-grid">${renderScopePills(model)}</div>`
            : ""
        }
      </section>

      <section class="grid-side">
        <article class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Workspace</h2>
              <div class="card-sub">Onboarding automation and install state.</div>
            </div>
          </div>
          <div class="card-body">${renderWorkspaceSettingsForm(model)}</div>
        </article>
        <article class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Operational context</h2>
              <div class="card-sub">Background signals for this workspace.</div>
            </div>
          </div>
          <div class="card-body">
            <div style="display:grid; gap:12px; font-size:13px;">
              <div>
                <div style="color:var(--fg-muted); font-size:12px;">Workspace ID</div>
                <div class="mono" style="margin-top:2px;">${esc(workspace.teamId)}</div>
              </div>
              <div>
                <div style="color:var(--fg-muted); font-size:12px;">Worker last success</div>
                <div class="mono" style="margin-top:2px;">${
                  model.lastWorkerSuccessAt ? esc(model.lastWorkerSuccessAt) : "—"
                }</div>
              </div>
              <div>
                <div style="color:var(--fg-muted); font-size:12px;">Known channels</div>
                <div style="margin-top:2px;">${model.selectableChannels.length}</div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section class="card" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2 class="card-title">Onboarding sequence</h2>
            <div class="card-sub">Up to three messages delivered to new members.</div>
          </div>
        </div>
        <div class="card-body">${renderOnboardingForm(model)}</div>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Channel monitoring</h2>
            <div class="card-sub">Enable monitoring and set SLA targets per channel.</div>
          </div>
          <span class="mono" style="color:var(--fg-faint); font-size:12px;">${
            model.selectableChannels.length
          } channel${model.selectableChannels.length === 1 ? "" : "s"}</span>
        </div>
        <div class="card-body">${renderChannelForms(model)}</div>
      </section>

      <footer class="foot">
        <span>Analytics moved to the <a href="/dashboard?teamId=${esc(
          workspace.teamId
        )}" style="color:var(--fg-muted); border-bottom: 1px dotted var(--border-strong);">Overview</a>.</span>
        <span class="mono">req ${esc(model.requestId)}</span>
      </footer>
    </main>
  </body>
</html>`;
};

const renderWorkspaceSwitcher = (model: DashboardModel): string => {
  const selected = model.selectedWorkspace;
  if (!selected) return "";

  if (model.availableWorkspaces.length <= 1) {
    return `<span style="font-weight:500; color:var(--fg);">${esc(selected.teamName)}</span>`;
  }

  return `<form method="get" action="/dashboard/settings" style="display:inline-flex;">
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
    <title>ThreadWatch · Settings</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      main { max-width: 520px; margin: 0 auto; padding: 120px 24px 64px; }
      .logo { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; margin-bottom: 40px; }
      .logo-mark {
        width: 28px; height: 28px; background: #000; color: #fff;
        border-radius: 6px; display: grid; place-items: center;
        font-family: "Geist Mono", ui-monospace, monospace; font-size: 13px;
      }
      h1 { margin: 0 0 10px; font-size: 28px; font-weight: 600; letter-spacing: -0.02em; }
      p { color: var(--fg-muted); margin: 0 0 24px; }
      .row { display: flex; gap: 8px; }
      .req-id { margin-top: 32px; font-size: 12px; color: var(--fg-faint); font-family: "Geist Mono", ui-monospace, monospace; }
    </style>
  </head>
  <body>
    <main>
      <div class="logo"><span class="logo-mark">T</span><span>ThreadWatch</span></div>
      <h1>Install a workspace first.</h1>
      <p>Settings hold workspace setup, onboarding, and monitoring controls. Install ThreadWatch into Slack before configuring.</p>
      <div class="row">
        <a class="btn btn-primary btn-lg" href="/slack/install">Install on Slack</a>
        <a class="btn btn-lg" href="/dashboard">Open dashboard</a>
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
    <title>ThreadWatch · Settings</title>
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
        font-size: 13px; margin: 20px 0;
      }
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
          ? `<form method="get" action="/dashboard/settings" style="display:flex; gap:8px;">
            <span class="select-wrap">
              <select class="input btn-lg" name="teamId">
                ${model.availableWorkspaces
                  .map(
                    (w) => `<option value="${esc(w.teamId)}">${esc(w.teamName)}</option>`
                  )
                  .join("")}
              </select>
            </span>
            <button class="btn btn-primary btn-lg" type="submit">Open</button>
          </form>`
          : `<a class="btn btn-primary btn-lg" href="/slack/install">Install on Slack</a>`
      }
    </main>
  </body>
</html>`;

const renderChecklist = (model: DashboardModel): string => {
  const hasKnownChannels = model.selectableChannels.length > 0;
  const hasOnboardingMessages = model.onboardingMessages.some(
    (message) => message.isActive && message.content.trim().length > 0
  );
  const hasHealthyScopes = model.scopeStatus
    ? model.scopeStatus.missingScopes.length === 0
    : false;

  return [
    renderCheck(
      hasHealthyScopes,
      "Install scopes are ready",
      hasHealthyScopes
        ? "Slack permissions look healthy for setup, metadata, and monitoring."
        : "Reconnect the workspace to request the recommended scopes."
    ),
    renderCheck(
      hasKnownChannels,
      "Channels are visible",
      hasKnownChannels
        ? `${model.selectableChannels.length} channel${
            model.selectableChannels.length === 1 ? "" : "s"
          } currently visible.`
        : "Invite the bot to a channel, reconnect with recommended scopes, or wait for activity."
    ),
    renderCheck(
      model.onboardingEnabled && hasOnboardingMessages,
      "Onboarding is configured",
      model.onboardingEnabled && hasOnboardingMessages
        ? "New members will receive the onboarding sequence below."
        : "Onboarding is disabled or missing active message copy."
    )
  ].join("");
};

const renderCheck = (ok: boolean, title: string, body: string): string => `<div class="check">
  <span class="check-icon ${ok ? "ok" : "warn"}">${ok ? "✓" : "!"}</span>
  <div>
    <strong>${esc(title)}</strong>
    <span>${esc(body)}</span>
  </div>
  <span style="font-size:12px; color:var(--fg-faint);">${ok ? "Ready" : "Action"}</span>
</div>`;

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

const renderWorkspaceSettingsForm = (model: DashboardModel): string => {
  if (!model.setupAccess) {
    return `<div class="locked">
      <span style="color:var(--warn-fg);">●</span>
      <div>Editing is locked. <a href="/slack/install" style="border-bottom:1px dotted var(--border-strong);">Reconnect</a> to reopen setup controls.</div>
    </div>`;
  }

  const missing = model.scopeStatus?.missingScopes.length ?? 0;

  return `<form method="post" action="/dashboard/setup/workspace/${esc(
    model.selectedWorkspace!.teamId
  )}" style="display:grid; gap:14px;">
    <label class="toggle">
      <input type="checkbox" name="onboardingEnabled"${model.onboardingEnabled ? " checked" : ""} />
      <span>
        <strong style="font-weight:500;">Onboarding automation</strong>
        <div style="color:var(--fg-muted); font-size:12px;">Send new members the sequence below.</div>
      </span>
    </label>
    <div class="field-full" style="font-size:12px; color:var(--fg-muted);">
      ${
        missing > 0
          ? "Scope gaps remain. Setup can proceed but some dashboard context may be partial until reinstall."
          : "Install hygiene looks healthy — tune onboarding and monitoring freely."
      }
    </div>
    <div class="form-foot">
      <button class="btn btn-primary" type="submit">Save workspace</button>
    </div>
  </form>`;
};

const renderOnboardingForm = (model: DashboardModel): string => {
  if (!model.setupAccess) {
    return `<div class="locked">
      <span style="color:var(--warn-fg);">●</span>
      <div>Reconnect the workspace to edit onboarding copy.</div>
    </div>`;
  }

  const slots = [1, 2, 3].map((stepOrder, index) => {
    const existing =
      model.onboardingMessages.find((m) => m.stepOrder === stepOrder) ?? null;
    return {
      stepOrder,
      id: existing?.id ?? "",
      delayMinutes: existing?.delayMinutes ?? [0, 60, 1_440][index],
      isActive: existing?.isActive ?? stepOrder === 1,
      content: existing?.content ?? ""
    };
  });

  return `<form method="post" action="/dashboard/setup/onboarding/${esc(
    model.selectedWorkspace!.teamId
  )}">
    ${slots
      .map(
        (slot) => `<section class="slot">
          <input type="hidden" name="id${slot.stepOrder}" value="${esc(String(slot.id))}" />
          <div class="slot-head">
            <h3>STEP_${slot.stepOrder}</h3>
            <label class="toggle" style="padding:6px 10px;">
              <input type="checkbox" name="isActive${slot.stepOrder}"${
                slot.isActive ? " checked" : ""
              } />
              <span>Active</span>
            </label>
          </div>
          <div class="field-grid">
            <div class="field">
              <label for="delayMinutes${slot.stepOrder}">Delay (minutes)</label>
              <input class="input" id="delayMinutes${slot.stepOrder}" type="number" min="0"
                name="delayMinutes${slot.stepOrder}" value="${slot.delayMinutes}" />
            </div>
            <div class="field">
              <label>Dispatch</label>
              <span class="hint">${formatDelayHint(slot.delayMinutes)}</span>
            </div>
            <div class="field field-full">
              <label for="content${slot.stepOrder}">Message</label>
              <textarea class="input" id="content${slot.stepOrder}" name="content${
                slot.stepOrder
              }" placeholder="Write the message new members will see…">${esc(
                slot.content
              )}</textarea>
            </div>
          </div>
        </section>`
      )
      .join("")}
    <div class="form-foot">
      <button class="btn btn-primary" type="submit">Save onboarding</button>
    </div>
  </form>`;
};

const formatDelayHint = (minutes: number): string => {
  if (minutes <= 0) return "immediately on join";
  if (minutes < 60) return `${minutes} min after join`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} after join`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} after join`;
};

const renderChannelForms = (model: DashboardModel): string => {
  if (model.selectableChannels.length === 0) {
    return `<div class="empty">
      No channels known yet. Invite ThreadWatch into a Slack channel and create activity so
      settings can discover what to monitor.
    </div>`;
  }

  return `<div>${model.selectableChannels
    .map((channel) => {
      const config =
        model.channelConfigs.find((c) => c.channelId === channel.channelId) ?? null;
      if (!config) return "";
      const disabled = model.setupAccess ? "" : " disabled";

      return `<form class="channel-card" method="post" action="/dashboard/setup/channel/${esc(
        model.selectedWorkspace!.teamId
      )}/${esc(channel.channelId)}">
        <div class="channel-head">
          <h3>#${esc(channel.channelName)}</h3>
          <span class="channel-id">${esc(channel.channelId)}</span>
        </div>
        <div class="field-grid">
          <div class="field field-full">
            <label class="toggle">
              <input type="checkbox" name="monitoringEnabled"${
                config.monitoringEnabled ? " checked" : ""
              }${disabled} />
              <span>
                <strong style="font-weight:500;">Monitor this channel</strong>
                <div style="color:var(--fg-muted); font-size:12px;">Track questions and response times.</div>
              </span>
            </label>
          </div>
          <div class="field">
            <label for="sla-${esc(channel.channelId)}">SLA (minutes)</label>
            <input class="input" id="sla-${esc(channel.channelId)}" type="number" min="1"
              name="slaMinutes" value="${config.slaMinutes}"${disabled} />
          </div>
          <div class="field">
            <label for="escalation-${esc(channel.channelId)}">Escalation (minutes)</label>
            <input class="input" id="escalation-${esc(channel.channelId)}" type="number" min="1"
              name="escalationMinutes" value="${config.escalationMinutes}"${disabled} />
          </div>
          <div class="field field-full">
            <label for="owner-${esc(channel.channelId)}">Escalation user ID</label>
            <input class="input mono" id="owner-${esc(channel.channelId)}" type="text"
              name="escalationUserId" value="${esc(config.escalationUserId ?? "")}"
              placeholder="U01ABC…"${disabled} />
          </div>
        </div>
        ${
          model.setupAccess
            ? `<div class="form-foot"><button class="btn btn-primary" type="submit">Save channel</button></div>`
            : ""
        }
      </form>`;
    })
    .join("")}</div>`;
};
