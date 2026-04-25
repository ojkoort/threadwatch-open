export const FONT_LINK = `<link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap" />`;

export const BASE_STYLES = `
  :root {
    --bg: #fafafa;
    --surface: #ffffff;
    --surface-muted: #f5f5f5;
    --border: #eaeaea;
    --border-strong: #d4d4d4;
    --fg: #000000;
    --fg-muted: #666666;
    --fg-faint: #8f8f8f;
    --accent: #0070f3;
    --accent-ink: #ffffff;
    --success-bg: #effaf3;
    --success-fg: #0d7a3d;
    --success-border: #bde5cc;
    --warn-bg: #fff8e6;
    --warn-fg: #8a5a00;
    --warn-border: #f5dfa0;
    --danger-bg: #fef2f2;
    --danger-fg: #cb2b2b;
    --danger-border: #f5c4c4;
    --radius-sm: 6px;
    --radius-md: 8px;
    --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.04);
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    color: var(--fg);
    background: var(--bg);
    font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    font-size: 14px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  .mono { font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace; }
  a { color: inherit; text-decoration: none; }
  button, select, input, textarea { font: inherit; color: inherit; }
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
    text-decoration: none;
    color: var(--fg);
    transition: background 120ms ease, border-color 120ms ease;
  }
  .btn:hover { background: var(--surface-muted); }
  .btn-primary { background: var(--fg); color: #fff; border-color: var(--fg); }
  .btn-primary:hover { background: #222; }
  .btn-ghost { border-color: transparent; background: transparent; }
  .btn-ghost:hover { background: var(--surface-muted); }
  .btn-lg { height: 36px; padding: 0 14px; font-size: 14px; }
  .input, select.input, textarea.input {
    appearance: none;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 6px 10px;
    font-size: 13px;
    height: 32px;
    color: var(--fg);
  }
  textarea.input { height: auto; min-height: 88px; padding: 10px 12px; resize: vertical; line-height: 1.5; }
  .input:focus, select.input:focus, textarea.input:focus { outline: none; border-color: var(--fg); }
  .select-wrap { position: relative; display: inline-flex; align-items: center; }
  .select-wrap select.input { padding-right: 28px; cursor: pointer; }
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
    flex-shrink: 0;
  }
  .callout.notice { background: var(--success-bg); color: var(--success-fg); border-color: var(--success-border); }
  .callout.warning { background: var(--warn-bg); color: var(--warn-fg); border-color: var(--warn-border); }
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
  .card-title { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.005em; }
  .card-sub { margin-top: 2px; font-size: 12px; color: var(--fg-muted); }
  .card-body { padding: 16px; }
`;

export const NAV_STYLES = `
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
  .crumbs { display: flex; align-items: center; gap: 8px; color: var(--fg-muted); }
  .crumbs .slash { color: var(--border-strong); }
  .nav-spacer { flex: 1; }
  .nav-actions { display: flex; align-items: center; gap: 8px; }
  .tab-row {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 24px;
    display: flex;
    gap: 4px;
    border-bottom: 1px solid var(--border);
  }
  .tab-row a {
    padding: 10px 12px;
    font-size: 13px;
    color: var(--fg-muted);
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
  }
  .tab-row a:hover { color: var(--fg); }
  .tab-row a.active { color: var(--fg); border-bottom-color: var(--fg); }
  @media (max-width: 560px) {
    .nav-inner, .tab-row { padding-left: 16px; padding-right: 16px; }
  }
`;

export const esc = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export type NavTab = { label: string; href: string; active?: boolean };

export const renderNav = (opts: {
  workspaceLabel?: string;
  workspaceSwitcher?: string;
  tabs?: NavTab[];
  actions?: string;
}): string => {
  const crumbs = opts.workspaceSwitcher
    ? `<div class="crumbs"><span class="slash">/</span>${opts.workspaceSwitcher}</div>`
    : opts.workspaceLabel
      ? `<div class="crumbs"><span class="slash">/</span><span style="font-weight:500;color:var(--fg);">${esc(
          opts.workspaceLabel
        )}</span></div>`
      : "";

  const tabs = opts.tabs?.length
    ? `<div class="tab-row">${opts.tabs
        .map(
          (t) =>
            `<a class="${t.active ? "active" : ""}" href="${esc(t.href)}">${esc(t.label)}</a>`
        )
        .join("")}</div>`
    : "";

  return `<header class="nav">
    <div class="nav-inner">
      <a class="logo" href="/">
        <span class="logo-mark">T</span>
        <span>ThreadWatch</span>
      </a>
      ${crumbs}
      <div class="nav-spacer"></div>
      <div class="nav-actions">${opts.actions ?? ""}</div>
    </div>
    ${tabs}
  </header>`;
};

export const renderCallout = (value: string | null, tone: "notice" | "warning"): string => {
  if (!value) return "";
  return `<div class="callout ${tone}">${esc(value)}</div>`;
};
