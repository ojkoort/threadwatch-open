import React from "react";
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from "remotion";
import {TransitionSeries, linearTiming, springTiming} from "@remotion/transitions";
import {fade} from "@remotion/transitions/fade";
import {slide} from "@remotion/transitions/slide";

const ui = {
  bg: "#f3f7f4",
  panel: "#ffffff",
  panelMuted: "rgba(255,255,255,0.86)",
  ink: "#112f2d",
  muted: "#5d7471",
  border: "#d8e5df",
  accent: "#0a775f",
  accentInk: "#effcf8",
  warnBg: "#fff8eb",
  warnInk: "#7a5810",
  okBg: "#edf9f4",
  okInk: "#16543d",
};

const rootStyle: React.CSSProperties = {
  color: ui.ink,
  fontFamily: "\"Avenir Next\", \"Segoe UI\", sans-serif",
  overflow: "hidden",
};

const AppBackdrop: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "radial-gradient(circle at 10% 10%, rgba(187,228,215,0.9), transparent 34%), radial-gradient(circle at 95% 0%, rgba(211,229,239,0.85), transparent 26%), linear-gradient(180deg, #f7fbf9 0%, #f3f7f4 38%, #eef4f0 100%)",
    }}
  />
);

const Shell: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={rootStyle}>
    <AppBackdrop />
    <div style={{padding: "44px 56px", width: "100%", height: "100%"}}>{children}</div>
  </AbsoluteFill>
);

const Card: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div
    style={{
      background: ui.panel,
      border: `1px solid ${ui.border}`,
      borderRadius: 20,
      boxShadow: "0 18px 40px rgba(11,49,41,0.08)",
      ...style,
    }}
  >
    {children}
  </div>
);

const Eyebrow: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div
    style={{
      color: "#2a6d61",
      fontSize: 12,
      letterSpacing: "0.14em",
      fontWeight: 800,
      textTransform: "uppercase",
    }}
  >
    {children}
  </div>
);

const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const intro = spring({frame, fps, config: {damping: 220, stiffness: 170}, durationInFrames: 36});
  return (
    <Shell>
      <Card style={{padding: 34, height: 500}}>
        <Eyebrow>ThreadWatch Dashboard</Eyebrow>
        <div
          style={{
            fontSize: 66,
            lineHeight: 1.02,
            marginTop: 10,
            fontWeight: 800,
            transform: `translateY(${interpolate(intro, [0, 1], [20, 0])}px)`,
          }}
        >
          Product Walkthrough
        </div>
        <div style={{fontSize: 34, color: ui.muted, marginTop: 16}}>
          Alerts, dashboard context, and a clear response workflow.
        </div>
        <div style={{display: "flex", gap: 10, marginTop: 28}}>
          <div
            style={{
              background: ui.accent,
              color: ui.accentInk,
              borderRadius: 999,
              padding: "11px 16px",
              fontWeight: 700,
            }}
          >
            View Dashboard
          </div>
          <div
            style={{
              borderRadius: 999,
              border: `1px solid ${ui.border}`,
              padding: "11px 16px",
              fontWeight: 700,
              color: "#1a4e47",
              background: "#fff",
            }}
          >
            Open Settings
          </div>
        </div>
      </Card>
    </Shell>
  );
};

const AlertRow: React.FC<{title: string; level: string; tone: "warn" | "ok"; index: number}> = ({
  title,
  level,
  tone,
  index,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rise = spring({
    frame: Math.max(0, frame - index * 6),
    fps,
    config: {damping: 240, stiffness: 170},
    durationInFrames: 26,
  });
  const toneBg = tone === "warn" ? ui.warnBg : ui.okBg;
  const toneInk = tone === "warn" ? ui.warnInk : ui.okInk;
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 10,
        alignItems: "center",
        border: `1px solid ${ui.border}`,
        borderRadius: 14,
        padding: "12px 14px",
        background: "#fff",
        marginTop: 10,
        transform: `translateY(${interpolate(rise, [0, 1], [14, 0])}px)`,
        opacity: rise,
      }}
    >
      <div>
        <div style={{fontSize: 23, fontWeight: 700, color: "#0f3b34"}}>{title}</div>
        <div style={{fontSize: 15, color: ui.muted, marginTop: 2}}>Spike in unresolved replies and owner lag</div>
      </div>
      <div
        style={{
          background: toneBg,
          color: toneInk,
          borderRadius: 999,
          border: `1px solid ${ui.border}`,
          padding: "7px 11px",
          fontSize: 13,
          fontWeight: 700,
          textTransform: "uppercase",
        }}
      >
        {level}
      </div>
    </div>
  );
};

const AlertsScene: React.FC = () => (
  <Shell>
    <div style={{display: "grid", gridTemplateColumns: "1.25fr 0.75fr", gap: 14, height: "100%"}}>
      <Card style={{padding: 24}}>
        <Eyebrow>Alerts</Eyebrow>
        <div style={{marginTop: 8, fontSize: 50, lineHeight: 1.04, fontWeight: 800}}>Step 1: Catch high-risk threads fast</div>
        <div style={{marginTop: 16}}>
          <AlertRow title="#support-payments" level="critical" tone="warn" index={0} />
          <AlertRow title="#api-timeouts" level="high" tone="warn" index={1} />
          <AlertRow title="#feature-feedback" level="watch" tone="ok" index={2} />
        </div>
      </Card>
      <Card style={{padding: 20, background: "linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(245,250,248,0.98) 100%)"}}>
        <div style={{fontSize: 22, fontWeight: 700, color: "#214f49"}}>Risk Snapshot</div>
        <div style={{marginTop: 12, fontSize: 64, fontWeight: 800, color: "#0f3b34"}}>92</div>
        <div style={{fontSize: 16, color: ui.muted}}>active risk score</div>
        <div style={{marginTop: 18, display: "grid", gap: 8}}>
          <div style={{background: ui.warnBg, borderRadius: 12, padding: "10px 12px", color: ui.warnInk, fontWeight: 700}}>2 threads breach SLA soon</div>
          <div style={{background: ui.okBg, borderRadius: 12, padding: "10px 12px", color: ui.okInk, fontWeight: 700}}>Owner routing up to date</div>
        </div>
      </Card>
    </div>
  </Shell>
);

const MetricCard: React.FC<{label: string; value: string; index: number}> = ({label, value, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = spring({
    frame: Math.max(0, frame - index * 5),
    fps,
    config: {damping: 220, stiffness: 180},
    durationInFrames: 24,
  });
  return (
    <Card style={{padding: 16, transform: `scale(${interpolate(pop, [0, 1], [0.94, 1])})`, opacity: pop}}>
      <div style={{fontSize: 14, color: ui.muted}}>{label}</div>
      <div style={{fontSize: 44, fontWeight: 800, marginTop: 6, color: "#0f3b34"}}>{value}</div>
    </Card>
  );
};

const DashboardScene: React.FC = () => {
  const frame = useCurrentFrame();
  const bar = interpolate(frame, [0, 50], [0.08, 1], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return (
    <Shell>
      <div style={{display: "grid", gap: 12, height: "100%"}}>
        <Card style={{padding: 22}}>
          <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div>
              <Eyebrow>Dashboard</Eyebrow>
              <div style={{fontSize: 48, fontWeight: 800, marginTop: 8}}>Step 2: Prioritize what matters</div>
            </div>
            <div style={{display: "flex", gap: 8}}>
              <div style={{background: "rgba(255,255,255,0.8)", border: `1px solid ${ui.border}`, borderRadius: 999, padding: "9px 13px", color: "#1d5750", fontSize: 14}}>Window: last 7 days</div>
              <div style={{background: "rgba(255,255,255,0.8)", border: `1px solid ${ui.border}`, borderRadius: 999, padding: "9px 13px", color: "#1d5750", fontSize: 14}}>Selected view: all channels</div>
            </div>
          </div>
        </Card>
        <div style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10}}>
          <MetricCard label="Open questions" value="14" index={0} />
          <MetricCard label="Median response" value="5m" index={1} />
          <MetricCard label="SLA met" value="89%" index={2} />
        </div>
        <Card style={{padding: 16, flex: 1}}>
          <div style={{fontSize: 18, fontWeight: 700, color: "#214f49"}}>Top asked channels</div>
          <div style={{marginTop: 14, display: "grid", gap: 8}}>
            {[
              {name: "#support", value: 0.92},
              {name: "#billing", value: 0.73},
              {name: "#api-help", value: 0.58},
            ].map((row) => (
              <div key={row.name} style={{display: "grid", gridTemplateColumns: "170px 1fr 60px", alignItems: "center", gap: 10}}>
                <div style={{fontWeight: 700, color: "#244d48"}}>{row.name}</div>
                <div style={{height: 14, borderRadius: 999, background: "#e7f1ed", overflow: "hidden"}}>
                  <div
                    style={{
                      height: "100%",
                      width: `${row.value * bar * 100}%`,
                      borderRadius: 999,
                      background: "linear-gradient(90deg, #0a775f 0%, #4aa98f 100%)",
                    }}
                  />
                </div>
                <div style={{fontSize: 14, color: ui.muted, textAlign: "right"}}>{Math.round(row.value * 100)}%</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </Shell>
  );
};

const WorkflowNode: React.FC<{x: number; title: string; body: string; index: number}> = ({x, title, body, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const show = spring({
    frame: Math.max(0, frame - index * 8),
    fps,
    config: {damping: 240, stiffness: 170},
    durationInFrames: 28,
  });
  return (
    <Card
      style={{
        position: "absolute",
        left: x,
        top: 120 + (index % 2) * 110,
        width: 360,
        padding: 16,
        opacity: show,
        transform: `translateY(${interpolate(show, [0, 1], [16, 0])}px)`,
      }}
    >
      <div style={{fontSize: 27, fontWeight: 800, color: "#0f3b34"}}>{title}</div>
      <div style={{fontSize: 17, color: ui.muted, marginTop: 8, lineHeight: 1.35}}>{body}</div>
    </Card>
  );
};

const WorkflowScene: React.FC = () => {
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [0, 60], [0, 1], {extrapolateRight: "clamp"});
  return (
    <Shell>
      <Card style={{height: "100%", padding: 24, position: "relative"}}>
        <Eyebrow>Workflow</Eyebrow>
        <div style={{fontSize: 50, fontWeight: 800, marginTop: 8}}>Step 3: Keep ownership and action clear</div>
        <svg width={1700} height={520} style={{position: "absolute", left: 20, top: 170}}>
          <path d="M 210 150 C 420 150, 420 260, 640 260 C 860 260, 860 150, 1080 150 C 1280 150, 1280 260, 1520 260" fill="none" stroke="#d4e6df" strokeWidth={8} />
          <path
            d="M 210 150 C 420 150, 420 260, 640 260 C 860 260, 860 150, 1080 150 C 1280 150, 1280 260, 1520 260"
            fill="none"
            stroke="#0a775f"
            strokeWidth={8}
            strokeDasharray={1700}
            strokeDashoffset={1700 * (1 - draw)}
          />
        </svg>
        <WorkflowNode x={70} title="Detect" body="ThreadWatch identifies the risky conversation." index={0} />
        <WorkflowNode x={500} title="Prioritize" body="Score and context explain urgency." index={1} />
        <WorkflowNode x={930} title="Assign" body="Right owner is selected with confidence." index={2} />
        <WorkflowNode x={1360} title="Resolve" body="Clear handoff keeps SLA breaches low." index={3} />
      </Card>
    </Shell>
  );
};

const OutroScene: React.FC = () => (
  <Shell>
    <Card
      style={{
        height: "100%",
        padding: 28,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: "linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(245,250,248,0.98) 100%)",
      }}
    >
      <div style={{fontSize: 120, fontWeight: 900, letterSpacing: -3, color: "#0f3b34"}}>THREADWATCH</div>
      <div style={{fontSize: 36, color: "#2a4e49", marginTop: 10}}>Dashboard clarity for Slack response teams</div>
      <div style={{marginTop: 24, background: ui.accent, color: ui.accentInk, borderRadius: 999, padding: "11px 18px", fontWeight: 700}}>
        Start Slack Install
      </div>
    </Card>
  </Shell>
);

export const ThreadWatchWalkthrough: React.FC = () => {
  return (
    <TransitionSeries style={rootStyle}>
      <TransitionSeries.Sequence durationInFrames={62}>
        <IntroScene />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({durationInFrames: 14})} />

      <TransitionSeries.Sequence durationInFrames={88}>
        <AlertsScene />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={slide({direction: "from-right"})}
        timing={springTiming({durationInFrames: 16, config: {damping: 210, stiffness: 220}})}
      />

      <TransitionSeries.Sequence durationInFrames={92}>
        <DashboardScene />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition presentation={slide({direction: "from-bottom"})} timing={linearTiming({durationInFrames: 14})} />

      <TransitionSeries.Sequence durationInFrames={90}>
        <WorkflowScene />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({durationInFrames: 14})} />

      <TransitionSeries.Sequence durationInFrames={56}>
        <OutroScene />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
