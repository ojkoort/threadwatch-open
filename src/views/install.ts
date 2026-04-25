import { BASE_STYLES, FONT_LINK, esc } from "./theme.js";

type InstallPageModel = {
  title: string;
  eyebrow: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  bullets?: string[];
  tone?: "default" | "warning" | "success";
};

export const renderInstallPage = (model: InstallPageModel): string => {
  const tone = model.tone ?? "default";
  const dot =
    tone === "warning"
      ? "var(--warn-fg)"
      : tone === "success"
        ? "var(--success-fg)"
        : "var(--fg-muted)";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(model.title)}</title>
    ${FONT_LINK}
    <style>
      ${BASE_STYLES}
      main { max-width: 560px; margin: 0 auto; padding: 100px 24px 64px; }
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
      .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 3px 10px;
        font-size: 12px;
        color: var(--fg-muted);
        border: 1px solid var(--border);
        border-radius: 999px;
        background: var(--surface);
        margin-bottom: 18px;
      }
      .eyebrow .dot { width: 6px; height: 6px; border-radius: 50%; background: ${dot}; }
      h1 {
        margin: 0 0 10px;
        font-size: 28px;
        font-weight: 600;
        letter-spacing: -0.02em;
        line-height: 1.15;
      }
      .body { color: var(--fg-muted); margin: 0 0 24px; font-size: 15px; line-height: 1.55; }
      .bullets {
        margin: 0 0 28px;
        padding: 4px 0;
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        background: var(--surface);
      }
      .bullets li {
        list-style: none;
        display: flex;
        gap: 10px;
        padding: 10px 16px;
        font-size: 13px;
        color: var(--fg);
        border-top: 1px solid var(--border);
      }
      .bullets li:first-child { border-top: 0; }
      .bullets li::before {
        content: "";
        width: 5px; height: 5px;
        border-radius: 50%;
        background: var(--fg-faint);
        margin-top: 9px;
        flex-shrink: 0;
      }
      .bullets ul { margin: 0; padding: 0; }
      .row { display: flex; gap: 8px; flex-wrap: wrap; }
    </style>
  </head>
  <body>
    <main>
      <div class="logo">
        <span class="logo-mark">T</span>
        <span>ThreadWatch</span>
      </div>
      <span class="eyebrow"><span class="dot"></span>${esc(model.eyebrow)}</span>
      <h1>${esc(model.title)}</h1>
      <p class="body">${esc(model.body)}</p>
      ${
        model.bullets && model.bullets.length > 0
          ? `<ul class="bullets">${model.bullets
              .map((b) => `<li>${esc(b)}</li>`)
              .join("")}</ul>`
          : ""
      }
      <div class="row">
        <a class="btn btn-primary btn-lg" href="${esc(model.primaryHref)}">${esc(
          model.primaryLabel
        )}</a>
        <a class="btn btn-lg" href="${esc(model.secondaryHref)}">${esc(model.secondaryLabel)}</a>
      </div>
    </main>
  </body>
</html>`;
};
