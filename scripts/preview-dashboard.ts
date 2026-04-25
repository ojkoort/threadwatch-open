import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderDashboardPage, type DashboardModel } from "../src/views/dashboard.js";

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
  channelConfigs: [],
  setupAccess: true,
  onboardingEnabled: false,
  onboardingMessages: [],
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
      threadTs: "1713370000.000100"
    },
    {
      questionText:
        "Hi, does anyone know if there is any way to fully drop the Document DB? The connection-string command generates only read-only connections. I'm working on an app and I'm testing some things — I'd like to be able to clear the development database.",
      status: "open",
      detectedAt: ago(60 * 26),
      channelId: "C05GYP95Y9M",
      threadTs: "1713280000.000100"
    },
    {
      questionText:
        "thinking out loud: maybe submitting an app should be a two-step process? you first submit a proposal that gets 'semi approved' and only then do you start building, so folks don't waste hundreds of hours on something that then gets rejected :thinking_face:",
      status: "answered",
      detectedAt: ago(60 * 50),
      channelId: "C05GYP123AB",
      threadTs: "1713190000.000100"
    },
    {
      questionText:
        "What's the best way to paginate through boards when there are thousands — cursor-based or offset? The docs hint at cursor-based but complexity limits are biting.",
      status: "answered",
      detectedAt: ago(60 * 72),
      channelId: "C05GYP456CD",
      threadTs: "1713100000.000100"
    },
    {
      questionText:
        "Is there a sandbox account I can spin up for CI? Right now our tests hit a shared dev workspace and conflict with each other.",
      status: "open",
      detectedAt: ago(60 * 96),
      channelId: "C05GYP95Y9M",
      threadTs: "1713010000.000100"
    }
  ],
  openQuestions: [
    {
      questionText:
        "Hi, does anyone know if there is any way to fully drop the Document DB? The connection-string command generates only read-only connections.",
      detectedAt: ago(60 * 26),
      channelId: "C05GYP95Y9M",
      threadTs: "1713280000.000100"
    },
    {
      questionText:
        "Is there a sandbox account I can spin up for CI? Right now our tests hit a shared dev workspace and conflict.",
      detectedAt: ago(60 * 96),
      channelId: "C05GYP95Y9M",
      threadTs: "1713010000.000100"
    }
  ]
};

const html = renderDashboardPage(model);
const out = resolve(process.cwd(), "out/dashboard-preview.html");
writeFileSync(out, html, "utf8");
console.log(out);
