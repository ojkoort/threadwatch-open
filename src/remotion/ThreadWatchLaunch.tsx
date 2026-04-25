import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  TransitionSeries,
  linearTiming,
  springTiming,
} from "@remotion/transitions";
import {fade} from "@remotion/transitions/fade";
import {slide} from "@remotion/transitions/slide";
import {wipe} from "@remotion/transitions/wipe";

const brand = {
  bgA: "#040814",
  bgB: "#0A1533",
  cyan: "#42F2FF",
  blue: "#5B8CFF",
  violet: "#9A6CFF",
  text: "#F5F7FF",
  danger: "#FF4D76",
};

const rootStyle: React.CSSProperties = {
  backgroundColor: brand.bgA,
  color: brand.text,
  fontFamily:
    "Sora, Poppins, Avenir Next, Avenir, Montserrat, system-ui, sans-serif",
  overflow: "hidden",
};

const BackgroundPulse: React.FC<{intensity?: number}> = ({intensity = 1}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();

  const drift = interpolate(frame, [0, 200], [0, 1], {
    extrapolateRight: "clamp",
  });

  const glowAStyle: React.CSSProperties = {
    position: "absolute",
    width: width * 0.85,
    height: width * 0.85,
    left: -220 + Math.sin(drift * Math.PI * 2) * 60,
    top: -320 + Math.cos(drift * Math.PI) * 80,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(66,242,255,0.28), transparent 70%)",
    filter: "blur(10px)",
    transform: `scale(${1 + Math.sin(drift * Math.PI * 2) * 0.06 * intensity})`,
  };

  const glowBStyle: React.CSSProperties = {
    position: "absolute",
    width: width * 0.7,
    height: width * 0.7,
    right: -220 + Math.cos(drift * Math.PI * 2) * 80,
    bottom: -260 + Math.sin(drift * Math.PI) * 70,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(154,108,255,0.24), transparent 70%)",
    filter: "blur(10px)",
    transform: `scale(${1 + Math.cos(drift * Math.PI * 1.4) * 0.07 * intensity})`,
  };

  const scanlineOpacity = interpolate(frame % 60, [0, 20, 60], [0, 0.12, 0], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{background: `linear-gradient(125deg, ${brand.bgA} 10%, ${brand.bgB} 88%)`}}>
      <div style={glowAStyle} />
      <div style={glowBStyle} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "repeating-linear-gradient(180deg, rgba(255,255,255,0.04) 0 1px, rgba(255,255,255,0) 1px 5px)",
          opacity: scanlineOpacity,
        }}
      />
    </AbsoluteFill>
  );
};

const GrainOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const offset = frame % 5;
  return (
    <div
      style={{
        position: "absolute",
        inset: -40,
        opacity: 0.08,
        backgroundSize: `${140 + offset * 4}px ${140 + offset * 3}px`,
        backgroundImage:
          "radial-gradient(circle at 10% 20%, rgba(255,255,255,0.35) 0 1px, transparent 1px), radial-gradient(circle at 70% 80%, rgba(255,255,255,0.3) 0 1px, transparent 1px)",
      }}
    />
  );
};

const SceneTitle: React.FC<{headline: string; subline: string}> = ({
  headline,
  subline,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({
    frame,
    fps,
    config: {damping: 200, stiffness: 200},
    durationInFrames: 35,
  });
  const glow = interpolate(frame, [0, 20, 45], [0.5, 1, 0.75], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{...rootStyle, justifyContent: "center", alignItems: "center"}}>
      <BackgroundPulse intensity={1.2} />
      <GrainOverlay />
      <div
        style={{
          textTransform: "uppercase",
          letterSpacing: 8,
          fontWeight: 700,
          color: "rgba(245,247,255,0.7)",
          fontSize: 26,
          transform: `translateY(${interpolate(enter, [0, 1], [20, 0])}px)`,
        }}
      >
        New Era of Thread Intelligence
      </div>
      <div
        style={{
          fontWeight: 800,
          fontSize: 132,
          lineHeight: 0.94,
          textAlign: "center",
          marginTop: 18,
          letterSpacing: -3,
          transform: `scale(${interpolate(enter, [0, 1], [0.93, 1])})`,
          textShadow: `0 0 40px rgba(66,242,255,${0.35 * glow})`,
        }}
      >
        {headline}
      </div>
      <div
        style={{
          marginTop: 30,
          fontSize: 42,
          fontWeight: 600,
          opacity: interpolate(frame, [8, 25], [0, 1], {
            extrapolateRight: "clamp",
          }),
          color: "rgba(245,247,255,0.88)",
        }}
      >
        {subline}
      </div>
    </AbsoluteFill>
  );
};

const AlertRow: React.FC<{label: string; severity: "critical" | "high" | "watch"; index: number}> = ({
  label,
  severity,
  index,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const start = index * 5;
  const reveal = spring({
    frame: Math.max(0, frame - start),
    fps,
    config: {damping: 220, stiffness: 170},
    durationInFrames: 22,
  });
  const color =
    severity === "critical" ? brand.danger : severity === "high" ? "#FFA353" : brand.cyan;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "20px 26px",
        borderRadius: 20,
        border: `1px solid ${color}55`,
        background: "rgba(255,255,255,0.03)",
        marginBottom: 14,
        transform: `translateX(${interpolate(reveal, [0, 1], [120, 0])}px)`,
        opacity: reveal,
      }}
    >
      <div style={{fontSize: 28, fontWeight: 600, letterSpacing: 0.5}}>{label}</div>
      <div
        style={{
          fontSize: 22,
          fontWeight: 800,
          textTransform: "uppercase",
          color,
          letterSpacing: 1.8,
        }}
      >
        {severity}
      </div>
    </div>
  );
};

const SceneAlerts: React.FC = () => {
  const frame = useCurrentFrame();
  const pulse = interpolate(frame % 30, [0, 15, 30], [0.4, 1, 0.4], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{...rootStyle, padding: 96}}>
      <BackgroundPulse intensity={1.3} />
      <GrainOverlay />
      <div
        style={{
          fontSize: 26,
          fontWeight: 700,
          letterSpacing: 6,
          textTransform: "uppercase",
          color: "rgba(245,247,255,0.72)",
        }}
      >
        Live escalation engine
      </div>
      <div style={{fontSize: 78, fontWeight: 800, marginTop: 8, letterSpacing: -1.8}}>
        Catch the thread before it explodes.
      </div>
      <div
        style={{
          position: "absolute",
          right: 112,
          top: 120,
          width: 16,
          height: 16,
          borderRadius: "50%",
          backgroundColor: brand.danger,
          boxShadow: `0 0 24px rgba(255,77,118,${0.75 * pulse})`,
          transform: `scale(${0.9 + pulse * 0.3})`,
        }}
      />
      <div style={{marginTop: 50, width: "64%"}}>
        <AlertRow label="Thread: #support-payments" severity="critical" index={0} />
        <AlertRow label="Thread: #bug-api-timeouts" severity="high" index={1} />
        <AlertRow label="Thread: #product-feedback" severity="watch" index={2} />
      </div>
      <div
        style={{
          position: "absolute",
          right: 96,
          bottom: 108,
          width: 530,
          height: 290,
          borderRadius: 28,
          border: `1px solid ${brand.blue}55`,
          background:
            "linear-gradient(160deg, rgba(91,140,255,0.14), rgba(66,242,255,0.06) 48%, rgba(154,108,255,0.18))",
          transform: `translateY(${interpolate(frame, [0, 30], [26, 0], {
            extrapolateRight: "clamp",
          })}px)`,
        }}
      >
        <div style={{padding: "24px 28px", fontSize: 22, fontWeight: 700}}>
          Escalation velocity
        </div>
        <div style={{display: "flex", gap: 10, alignItems: "flex-end", padding: "0 28px 26px"}}>
          {new Array(12).fill(true).map((_, index) => {
            const localHeight = 28 + Math.abs(Math.sin((frame + index * 4) / 9)) * 130;
            return (
              <div
                key={index}
                style={{
                  width: 26,
                  borderRadius: 8,
                  height: localHeight,
                  background:
                    index > 8
                      ? `linear-gradient(180deg, ${brand.danger}, #FF9F63)`
                      : `linear-gradient(180deg, ${brand.cyan}, ${brand.blue})`,
                }}
              />
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SceneControl: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ringProgress = interpolate(frame, [0, 66], [0.04, 0.92], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const angle = ringProgress * Math.PI * 2;
  const strokeDash = 2 * Math.PI * 190;
  const dashOffset = strokeDash * (1 - ringProgress);
  const enter = spring({
    frame,
    fps,
    config: {damping: 210, stiffness: 170},
    durationInFrames: 28,
  });
  const sweepX = 360 + Math.cos(angle) * 190;
  const sweepY = 360 + Math.sin(angle) * 190;

  return (
    <AbsoluteFill style={{...rootStyle, justifyContent: "center", alignItems: "center"}}>
      <BackgroundPulse intensity={0.9} />
      <GrainOverlay />
      <div
        style={{
          position: "absolute",
          top: 110,
          letterSpacing: 5,
          textTransform: "uppercase",
          fontSize: 24,
          fontWeight: 700,
          color: "rgba(245,247,255,0.7)",
        }}
      >
        AI powered command center
      </div>
      <svg width={720} height={720} style={{transform: `scale(${0.9 + enter * 0.1})`}}>
        <defs>
          <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={brand.cyan} />
            <stop offset="55%" stopColor={brand.blue} />
            <stop offset="100%" stopColor={brand.violet} />
          </linearGradient>
        </defs>
        <circle cx={360} cy={360} r={190} stroke="rgba(255,255,255,0.08)" strokeWidth={28} fill="none" />
        <circle
          cx={360}
          cy={360}
          r={190}
          stroke="url(#ring-gradient)"
          strokeWidth={28}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={strokeDash}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 360 360)"
        />
        <circle cx={sweepX} cy={sweepY} r={11} fill={brand.cyan} />
      </svg>
      <div
        style={{
          position: "absolute",
          fontSize: 126,
          fontWeight: 800,
          letterSpacing: -4,
          textShadow: "0 0 40px rgba(66,242,255,0.24)",
        }}
      >
        98.7%
      </div>
      <div
        style={{
          position: "absolute",
          marginTop: 182,
          fontSize: 34,
          fontWeight: 600,
          color: "rgba(245,247,255,0.82)",
        }}
      >
        precision in noisy threads
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 114,
          display: "flex",
          gap: 18,
          fontSize: 24,
          fontWeight: 700,
          color: "rgba(245,247,255,0.75)",
        }}
      >
        <span>Signal</span>
        <span style={{opacity: 0.55}}>|</span>
        <span>Priority</span>
        <span style={{opacity: 0.55}}>|</span>
        <span>Response Path</span>
      </div>
    </AbsoluteFill>
  );
};

const SceneOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const reveal = spring({
    frame,
    fps,
    config: {damping: 200, stiffness: 180},
    durationInFrames: 36,
  });
  const flash = interpolate(frame, [0, 10, 25], [0.55, 0.08, 0], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{...rootStyle, justifyContent: "center", alignItems: "center"}}>
      <BackgroundPulse intensity={1.1} />
      <GrainOverlay />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 50%, rgba(66,242,255,${flash}), transparent 35%)`,
        }}
      />
      <div
        style={{
          fontSize: 178,
          fontWeight: 900,
          letterSpacing: -6,
          transform: `scale(${interpolate(reveal, [0, 1], [0.86, 1])})`,
          textShadow: "0 0 44px rgba(66,242,255,0.35)",
        }}
      >
        THREADWATCH
      </div>
      <div
        style={{
          marginTop: 18,
          fontSize: 38,
          fontWeight: 600,
          letterSpacing: 3,
          textTransform: "uppercase",
          opacity: interpolate(frame, [8, 26], [0, 1], {
            extrapolateRight: "clamp",
          }),
        }}
      >
        See heat. move first.
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 100,
          fontSize: 24,
          letterSpacing: 1,
          color: "rgba(245,247,255,0.62)",
        }}
      >
        threadwatch.ai
      </div>
    </AbsoluteFill>
  );
};

export const ThreadWatchLaunch: React.FC = () => {
  return (
    <TransitionSeries style={rootStyle}>
      <TransitionSeries.Sequence durationInFrames={72}>
        <SceneTitle headline="THREADWATCH" subline="See heat before it spreads." />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({durationInFrames: 16})}
      />

      <TransitionSeries.Sequence durationInFrames={72}>
        <SceneAlerts />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={slide({direction: "from-right"})}
        timing={springTiming({
          durationInFrames: 16,
          config: {damping: 200, stiffness: 220},
        })}
      />

      <TransitionSeries.Sequence durationInFrames={72}>
        <SceneControl />
      </TransitionSeries.Sequence>

      <TransitionSeries.Transition
        presentation={wipe({direction: "from-top-left"})}
        timing={linearTiming({durationInFrames: 16})}
      />

      <TransitionSeries.Sequence durationInFrames={70}>
        <SceneOutro />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
