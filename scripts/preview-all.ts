import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderDashboardPage, type DashboardModel } from "../src/views/dashboard.js";
import { renderSettingsPage } from "../src/views/settings.js";
import { renderLandingPage } from "../src/views/landing.js";
import { renderInstallPage } from "../src/views/install.js";

const now = Date.now();
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

const model: DashboardModel = {
  requestId: "req_preview_a1b2c3",
  availableWorkspaces: [
    { teamId: "T05GYL991PZ", teamName: "monday developers community" },
    { teamId: "T09AAA123", teamName: "acme engineering" }
  ] as DashboardModel["availableWorkspaces"],
  selectedWorkspace: {
    teamId: "T05GYL991PZ",
    teamName: "monday developers community"
  } as DashboardModel["selectedWorkspace"],
  invalidWorkspaceId: null,
  days: 30,
  selectedChannelId: "",
  selectedChannelName: "All monitored channels",
  messagesInViewCount: 83,
  workspaceMessageCount: 83,
  summary: {
    openQuestions: 2,
    answeredQuestions: 5,
    totalQuestions: 7,
    answeredRatePct: 71.4,
    slaMetRatePct: 85.7,
    medianFirstResponseMinutes: 42
  } as DashboardModel["summary"],
  topAskers: [
    { userId: "U01ABC", count: 4 },
    { userId: "U02DEF", count: 3 },
    { userId: "U03GHI", count: 2 }
  ],
  topResponders: [
    { userId: "U99XYZ", count: 6 },
    { userId: "U88QRS", count: 4 }
  ],
  userIdentities: {
    U01ABC: { displayName: "Maya Chen", secondaryLabel: "@mchen" },
    U02DEF: { displayName: "Jordan Park", secondaryLabel: "@jpark" },
    U03GHI: { displayName: "Sam Rivera", secondaryLabel: "@srivera" },
    U99XYZ: { displayName: "Priya Natarajan", secondaryLabel: "@priya" },
    U88QRS: { displayName: "Alex Kim", secondaryLabel: "@akim" }
  } as DashboardModel["userIdentities"],
  selectableChannels: [
    { channelId: "C05GYP95Y9M", channelName: "dev-help" },
    { channelId: "C05GYP123AB", channelName: "apps-showcase" },
    { channelId: "C05GYP456CD", channelName: "general" }
  ] as DashboardModel["selectableChannels"],
  channelConfigs: [
    {
      channelId: "C05GYP95Y9M",
      channelName: "dev-help",
      monitoringEnabled: true,
      slaMinutes: 60,
      escalationMinutes: 240,
      escalationUserId: "U99XYZ"
    },
    {
      channelId: "C05GYP123AB",
      channelName: "apps-showcase",
      monitoringEnabled: false,
      slaMinutes: 120,
      escalationMinutes: 480,
      escalationUserId: null
    },
    {
      channelId: "C05GYP456CD",
      channelName: "general",
      monitoringEnabled: false,
      slaMinutes: 120,
      escalationMinutes: 480,
      escalationUserId: null
    }
  ] as DashboardModel["channelConfigs"],
  setupAccess: true,
  onboardingEnabled: true,
  onboardingMessages: [
    {
      id: "om-1",
      stepOrder: 1,
      delayMinutes: 0,
      isActive: true,
      content: "Welcome! Please introduce yourself and share what you're building."
    },
    {
      id: "om-2",
      stepOrder: 2,
      delayMinutes: 60,
      isActive: true,
      content: "A reminder: tag #dev-help for technical questions so maintainers see them."
    },
    {
      id: "om-3",
      stepOrder: 3,
      delayMinutes: 1440,
      isActive: false,
      content: ""
    }
  ] as DashboardModel["onboardingMessages"],
  scopeStatus: {
    missingScopes: ["users:read.email"]
  } as DashboardModel["scopeStatus"],
  installRequestedScopes: [
    "channels:history",
    "channels:read",
    "chat:write",
    "users:read",
    "users:read.email",
    "team:read"
  ],
  notice: "Workspace connected. Setup is complete.",
  warning: null,
  lastWorkerSuccessAt: ago(7),
  recentQuestions: [
    {
      questionText:
        "Hello developers! Quick question for those building integrations: when it comes to usage-based pricing tiers (e.g., 50 automations/month), how do you count usage? Does each execution of a custom trigger/action count as one automation, or only the number of automation templates created by the user?",
      status: "answered",
      detectedAt: ago(90),
      channelId: "C05GYP95Y9M",
      threadTs: "1"
    },
    {
      questionText:
        "Hi, does anyone know if there is any way to fully drop the Document DB? The connection-string command generates only read-only connections.",
      status: "open",
      detectedAt: ago(60 * 26),
      channelId: "C05GYP95Y9M",
      threadTs: "2"
    },
    {
      questionText:
        "thinking out loud: maybe submitting an app should be a two-step process? you first submit a proposal that gets 'semi approved' and only then do you start building.",
      status: "answered",
      detectedAt: ago(60 * 50),
      channelId: "C05GYP123AB",
      threadTs: "3"
    },
    {
      questionText:
        "What's the best way to paginate through boards when there are thousands — cursor-based or offset?",
      status: "answered",
      detectedAt: ago(60 * 72),
      channelId: "C05GYP456CD",
      threadTs: "4"
    },
    {
      questionText: "Is there a sandbox account I can spin up for CI?",
      status: "open",
      detectedAt: ago(60 * 96),
      channelId: "C05GYP95Y9M",
      threadTs: "5"
    }
  ],
  openQuestions: [
    {
      questionText:
        "Hi, does anyone know if there is any way to fully drop the Document DB? The connection-string command generates only read-only connections.",
      detectedAt: ago(60 * 26),
      channelId: "C05GYP95Y9M",
      threadTs: "2"
    },
    {
      questionText: "Is there a sandbox account I can spin up for CI?",
      detectedAt: ago(60 * 96),
      channelId: "C05GYP95Y9M",
      threadTs: "5"
    }
  ]
};

const outDir = resolve(process.cwd(), "out");

const pages = {
  "dashboard": renderDashboardPage(model),
  "settings": renderSettingsPage(model),
  "landing": renderLandingPage(),
  "install-default": renderInstallPage({
    title: "Install ThreadWatch on Slack",
    eyebrow: "Install",
    body: "ThreadWatch needs access to your workspace to monitor question threads and response times.",
    bullets: [
      "Read public channel messages",
      "View workspace member profiles",
      "Post onboarding messages on your behalf"
    ],
    primaryLabel: "Continue to Slack",
    primaryHref: "/slack/install/start",
    secondaryLabel: "Cancel",
    secondaryHref: "/"
  }),
  "install-success": renderInstallPage({
    title: "Workspace installed.",
    eyebrow: "Success",
    body: "Head to Settings to pick monitored channels and draft an onboarding sequence.",
    tone: "success",
    primaryLabel: "Open Settings",
    primaryHref: "/dashboard/settings",
    secondaryLabel: "Open Dashboard",
    secondaryHref: "/dashboard"
  })
};

for (const [name, html] of Object.entries(pages)) {
  const out = resolve(outDir, `${name}-preview.html`);
  writeFileSync(out, html, "utf8");
  console.log(out);
}

const index = `<!doctype html><meta charset="utf-8"><title>ThreadWatch Previews</title>
<style>body{font-family:-apple-system,sans-serif;max-width:600px;margin:60px auto;padding:0 24px;}
h1{font-size:20px;letter-spacing:-0.02em;} a{display:block;padding:12px 14px;border:1px solid #eaeaea;border-radius:8px;margin:6px 0;text-decoration:none;color:#000;}
a:hover{background:#fafafa;} small{color:#888;font-size:12px;}</style>
<h1>ThreadWatch · Design previews</h1>
${Object.keys(pages)
  .map((n) => `<a href="./${n}-preview.html">${n}<br/><small>${n}-preview.html</small></a>`)
  .join("")}
`;
writeFileSync(resolve(outDir, "index.html"), index, "utf8");
console.log(resolve(outDir, "index.html"));
