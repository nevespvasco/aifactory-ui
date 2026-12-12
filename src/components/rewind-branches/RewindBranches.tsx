import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check, History, Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface RewindStep {
  /** Step label; truncated with an ellipsis while the step is still short. */
  label: string;
  /** Start, in seconds on the shared timeline. */
  start: number;
  /** End, in seconds on the shared timeline. */
  end: number;
  /** Context tokens this step adds (spread evenly over the step). */
  tokens?: number;
  /** Name of the checkpoint saved when this step starts. Checkpoints are rewind targets. */
  checkpoint?: string;
}

export interface RewindOutcome {
  /** How the attempt ends. A failed attempt is rewound and the next attempt branches off. */
  status: "failed" | "passed";
  /** Short result shown after the last step, e.g. "12 tests fail". */
  label: string;
}

export interface RewindAttempt {
  /** Stable id. */
  id: string;
  /** Display name, e.g. "Attempt 1". */
  name: string;
  /** Attempt colour (any CSS colour): steps, branch line, glyph and context bar. */
  color: string;
  /** Steps in order. The first attempt starts at 0; later attempts start where the previous one rewound to. */
  steps: RewindStep[];
  /** Result shown after the last step. */
  outcome?: RewindOutcome;
  /** Second the attempt rewinds to after failing (a checkpoint time). The next attempt branches from here. */
  rewindTo?: number;
  /** Context tokens at the start. Defaults to what the previous attempt kept at the branch point. */
  baseTokens?: number;
}

export type RewindPhase = "branch" | "run" | "fail" | "rewind" | "hold" | "done";

/** Every UI text, so the timeline can be translated. `formatStatus` and `formatDrop` still override the status line and the rewind note. */
export interface RewindBranchesLabels {
  /** Accessible name of the clock in the header. */
  playhead: string;
  /** Accessible name of the pause button. */
  pause: string;
  /** Accessible name of the play button. */
  play: string;
  /** Accessible name of the timeline graphic. */
  timelineName: (now: string, total: string, status: string) => string;
  /** Status while an attempt works. */
  atWork: (name: string) => string;
  /** Status once an attempt has passed. */
  passed: (name: string) => string;
  /** Status once an attempt has stopped. */
  stopped: (name: string) => string;
  /** Status while rewinding; `checkpoint` is the checkpoint name. */
  rewindingTo: (checkpoint: string) => string;
  /** Checkpoint name used when the attempt has none. */
  checkpoint: string;
  /** Context panel note while rewinding; `size` is the dropped size, e.g. "12k". */
  rewindDrops: (size: string) => string;
  /** Context panel note otherwise; `size` is the context window, e.g. "200k". */
  window: (size: string) => string;
  /** Accessible name of an attempt's context meter. */
  contextOf: (name: string) => string;
  /** Text value of a context meter. */
  contextValue: (kept: string, window: string) => string;
  /** Text value of the meter of an attempt that has not started. */
  notStarted: string;
}

export interface RewindBranchesProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Task title shown in the header. */
  title: ReactNode;
  /** Attempts in order; each one gets its own lane and context row. */
  attempts: RewindAttempt[];
  /** Real seconds of playback shown on mount. */
  startAt?: number;
  /** Play the run on mount. Ignored while `playing` is set. */
  autoPlay?: boolean;
  /** Controlled playing state (pause button). */
  playing?: boolean;
  /** Initial playing state when uncontrolled. Defaults to `autoPlay`. */
  defaultPlaying?: boolean;
  /** Called when the pause / play button is pressed. */
  onPlayingChange?: (playing: boolean) => void;
  /** Timeline seconds per real second while an attempt works. */
  speed?: number;
  /** Real seconds a rewind takes. */
  rewindDuration?: number;
  /** Start over after the last attempt. */
  loop?: boolean;
  /** Horizontal scale, px per timeline second. */
  pxPerSecond?: number;
  /** Axis ticks, in seconds. */
  ticks?: number[];
  /** Label of the playhead while an attempt works. */
  nowLabel?: string;
  /** Show the context panel under the card. */
  showContext?: boolean;
  /** Heading of the context panel. */
  contextLabel?: string;
  /** Context window, in tokens (bar = tokens / window). */
  contextWindow?: number;
  /**
   * Width of the working attempt's context bar, in % of the track. While an attempt works its bar
   * stays at this width; its real share of the window is revealed when it rewinds or finishes.
   */
  liveBarPercent?: number;
  /** Real seconds the bar takes to grow to its real share when a rewind starts. */
  revealDuration?: number;
  /** Header status text for a phase. */
  formatStatus?: (phase: RewindPhase, attempt: RewindAttempt, checkpoint: string | undefined) => string;
  /** Context panel note while rewinding. */
  formatDrop?: (droppedTokens: number) => string;
  /** Called when an attempt starts rewinding. */
  onRewind?: (attempt: RewindAttempt, to: number) => void;
  /** Called when an attempt passes. */
  onComplete?: (attempt: RewindAttempt) => void;
  /** Override any UI text. */
  labels?: Partial<RewindBranchesLabels>;
}

const W = 772;
const X0 = 20;
const AXIS_H = 31.5;
const LANE_H = 51.5;
const PILL_Y = 33;
const LABEL_Y = 10.5;
const PILL_H = 22;
const GAP = 2;
const R = 8;
const BG = "#1c1c1e";
const AMBER = "#e8b54a";
const NOW = "#2f6db5";

const KEYFRAMES = `
@keyframes rewind-branches-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
@keyframes rewind-branches-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes rewind-branches-tray { from { height: 0; } }
@keyframes rewind-branches-shimmer { from { background-position: 150% 0; } to { background-position: -50% 0; } }
`;

const mix = (color: string, pct: number, base = BG) => `color-mix(in srgb, ${color} ${pct}%, ${base})`;
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
const k = (n: number) => `${Math.round(n / 1000)}k`;
const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;

const defaultLabels: RewindBranchesLabels = {
  playhead: "Playhead",
  pause: "Pause",
  play: "Play",
  timelineName: (now, total, status) => `Timeline at ${now} of ${total}: ${status}`,
  atWork: (name) => `${name} at work`,
  passed: (name) => `${name} passed`,
  stopped: (name) => `${name} stopped`,
  rewindingTo: (cp) => `Rewinding to ${cp}`,
  checkpoint: "checkpoint",
  rewindDrops: (size) => `Rewind drops ${size}`,
  window: (size) => `${size} window`,
  contextOf: (name) => `${name} context`,
  contextValue: (kept, window) => `${kept} of ${window}`,
  notStarted: "not started",
};

interface Seg {
  attempt: number;
  phase: RewindPhase;
  dur: number;
  from: number;
  to: number;
  at: number;
}

const firstStart = (a: RewindAttempt) => a.steps[0]?.start ?? 0;
const lastEnd = (a: RewindAttempt) => a.steps[a.steps.length - 1]?.end ?? 0;

function tokensOf(a: RewindAttempt, base: number, s: number) {
  let n = base;
  for (const st of a.steps) {
    if (s <= st.start) continue;
    n += (st.tokens ?? 0) * Math.min(1, (s - st.start) / Math.max(st.end - st.start, 1e-6));
  }
  return n;
}

/** 12px pixel-dot glyph; twinkles while the attempt works. */
function Glyph({ color, working, className }: { color: string; working?: boolean; className?: string }) {
  const rows = working ? ["111", "111", "111"] : ["101", "111", "101"];
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={cn("size-3 shrink-0", className)}>
      {rows.flatMap((row, r) =>
        [...row].map((c, i) =>
          c === "1" ? (
            <rect
              key={`${r}-${i}`}
              x={i * 4.5}
              y={r * 4.5}
              width={3}
              height={3}
              rx={0.6}
              fill={color}
              style={
                working
                  ? { animation: `rewind-branches-twinkle 1.2s ease-in-out ${((r * 3 + i) * 0.37) % 1.2}s infinite` }
                  : undefined
              }
            />
          ) : null,
        ),
      )}
    </svg>
  );
}

/**
 * Timeline of an agent task with checkpoints. When an attempt fails, the playhead rewinds to a
 * checkpoint, the steps after it are greyed out, and the next attempt branches off from there.
 * A context panel shows each attempt's context use and how much a rewind drops.
 */
export function RewindBranches({
  title,
  attempts,
  startAt = 0,
  autoPlay = true,
  playing: playingProp,
  defaultPlaying,
  onPlayingChange,
  speed = 5,
  rewindDuration = 1.4,
  loop = true,
  pxPerSecond = 18.8,
  ticks = [0, 10, 20, 30],
  nowLabel = "now",
  showContext = true,
  contextLabel = "Context",
  contextWindow = 200_000,
  liveBarPercent = 6,
  revealDuration = 0.45,
  formatStatus: formatStatusProp,
  formatDrop: formatDropProp,
  onRewind,
  onComplete,
  labels,
  className,
  ...props
}: RewindBranchesProps) {
  const text = { ...defaultLabels, ...labels };
  const fit = useFitScale<HTMLDivElement>(W);
  const formatStatus =
    formatStatusProp ??
    ((phase: RewindPhase, a: RewindAttempt, cp: string | undefined) =>
      phase === "fail" || phase === "rewind" || phase === "hold"
        ? text.rewindingTo(cp ?? text.checkpoint)
        : phase === "done"
          ? a.outcome?.status === "passed"
            ? text.passed(a.name)
            : text.stopped(a.name)
          : text.atWork(a.name));
  const formatDrop = formatDropProp ?? ((n: number) => text.rewindDrops(k(n)));
  const reduced = useReducedMotion();
  const [playingValue, setPlaying] = useControllableState({
    value: playingProp,
    defaultValue: defaultPlaying ?? autoPlay,
    onChange: onPlayingChange,
  });
  const playing = playingValue && !reduced;

  // Script of phases, in real seconds.
  const { segs, total, bases } = useMemo(() => {
    const segs: Seg[] = [];
    const bases: number[] = [];
    let at = 0;
    attempts.forEach((a, i) => {
      const prev = attempts[i - 1];
      const s0 = i === 0 ? 0 : (prev?.rewindTo ?? firstStart(a));
      bases.push(a.baseTokens ?? (i === 0 ? 0 : tokensOf(prev, bases[i - 1], s0)));
      const e = lastEnd(a);
      const push = (phase: RewindPhase, dur: number, from: number, to: number) => {
        segs.push({ attempt: i, phase, dur, from, to, at });
        at += dur;
      };
      if (i > 0) push("branch", 0.45, s0, s0);
      push("run", Math.max(0, e - s0) / speed, s0, e);
      if (i < attempts.length - 1 && a.rewindTo != null) {
        push("fail", 0.2, e, e);
        push("rewind", rewindDuration, e, a.rewindTo);
        push("hold", 0.4, a.rewindTo, a.rewindTo);
      } else push("done", 3, e, e);
    });
    return { segs, total: at, bases };
  }, [attempts, speed, rewindDuration]);

  // api-audit-ignore mirror-state `clock` is the playback clock (an animation phase); `startAt` only sets its first position and resyncs it when it changes.
  const [clock, setClock] = useState(startAt);
  const clockRef = useRef(startAt);
  const cbRef = useRef({ onRewind, onComplete });
  cbRef.current = { onRewind, onComplete };

  useEffect(() => {
    clockRef.current = startAt;
    setClock(startAt);
  }, [startAt]);

  useEffect(() => {
    if (!playing || total <= 0) return;
    let last = performance.now();
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      const prev = clockRef.current;
      let next = prev + (now - last) / 1000;
      last = now;
      if (!loop) next = Math.min(next, total);
      const pw = prev % total;
      const nw = loop ? next % total : next;
      for (const s of segs) {
        const crossed = nw >= pw ? pw < s.at && nw >= s.at : pw < s.at || nw >= s.at;
        if (!crossed) continue;
        const a = attempts[s.attempt];
        if (s.phase === "rewind") cbRef.current.onRewind?.(a, s.to);
        if (s.phase === "done" && a.outcome?.status === "passed") cbRef.current.onComplete?.(a);
      }
      clockRef.current = next;
      setClock(next);
    };
    const frame = () => {
      tick();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // Keeps the clock moving when frames are throttled (background tab).
    const iv = setInterval(tick, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(iv);
    };
  }, [playing, total, loop, segs, attempts]);

  // Current phase.
  const w = reduced ? total - 1e-6 : loop ? ((clock % total) + total) % total : Math.min(clock, total - 1e-6);
  const seg = segs.find((s) => w >= s.at && w < s.at + s.dur) ?? segs[segs.length - 1];
  const cur = seg?.attempt ?? 0;
  const p = seg && seg.dur > 0 ? Math.min(1, (w - seg.at) / seg.dur) : 1;
  const phase: RewindPhase = seg?.phase ?? "run";
  const sim = seg ? seg.from + (seg.to - seg.from) * (phase === "rewind" ? easeOutCubic(p) : p) : 0;
  const rewinding = phase === "fail" || phase === "rewind" || phase === "hold";
  const attempt = attempts[cur];
  const duration = Math.max(0, ...attempts.map(lastEnd));
  const x = (s: number) => X0 + s * pxPerSecond;
  const checkpointName = (a: RewindAttempt | undefined, at: number | undefined) =>
    at == null ? undefined : a?.steps.find((s) => s.checkpoint && Math.abs(s.start - at) < 0.01)?.checkpoint;
  const cpLabel = checkpointName(attempt, attempt?.rewindTo);
  const laneCount = Math.max(1, attempts.length);
  const height = AXIS_H + laneCount * LANE_H + 15;
  const bottom = height - 15;

  const wires: ReactNode[] = [];
  const pills: ReactNode[] = [];
  const marks: ReactNode[] = [];

  attempts.forEach((a, j) => {
    if (j > cur || !a.steps.length) return;
    const cy = AXIS_H + j * LANE_H + PILL_Y;
    const e = lastEnd(a);
    const isCur = j === cur;
    const reached = isCur ? (phase === "run" || phase === "branch" ? sim : e) : e;
    const dimFrom = !isCur ? (a.rewindTo ?? Infinity) : rewinding ? sim : Infinity;
    const failed = a.outcome?.status === "failed" && (!isCur || phase !== "run" && phase !== "branch");
    const passed = a.outcome?.status === "passed" && reached >= e && (!isCur || phase === "done");
    const color = a.color;
    const s0 = j === 0 ? 0 : (attempts[j - 1].rewindTo ?? firstStart(a));
    const branchP = isCur && phase === "branch" ? p : 1;

    // Branch line from the previous lane's checkpoint.
    if (j > 0) {
      const bx = x(s0);
      const py = cy - LANE_H + PILL_H / 2 - 1;
      const sx = x(firstStart(a));
      const d = `M${bx} ${py} V${cy - R} Q${bx} ${cy} ${bx + R} ${cy} H${sx}`;
      wires.push(
        <path
          key={`b-${j}`}
          d={d}
          pathLength={1}
          fill="none"
          stroke={mix(color, 70)}
          strokeWidth={1.25}
          strokeDasharray="1 1"
          strokeDashoffset={1 - easeOutCubic(branchP)}
        />,
      );
    }
    // Thread behind the pills.
    const lineEnd = failed || passed ? x(e) + 8 : x(Math.min(reached, e));
    if (lineEnd > x(firstStart(a)))
      wires.push(
        <line
          key={`t-${j}`}
          x1={x(firstStart(a)) - (j === 0 ? 3 : 0)}
          x2={lineEnd}
          y1={cy}
          y2={cy}
          stroke={mix(color, 55)}
          strokeWidth={1.25}
        />,
      );

    a.steps.forEach((st, si) => {
      if (reached <= st.start) return;
      const active = reached < st.end;
      const x1 = x(st.start);
      const x2 = active ? x(reached) : x(st.end) - GAP;
      const wpx = x2 - x1;
      if (wpx < 1) return;
      const bad = failed && si === a.steps.length - 1;
      const dimX = x(dimFrom);
      const tone = bad
        ? { bg: "#3a2d31", border: "#5c464c", fg: "#dcc5c9" }
        : { bg: mix(color, 24), border: mix(color, 44), fg: mix(color, 72, "#ffffff") };
      const dimTone = bad
        ? { bg: "#2d292a", border: "#4a4144", fg: "#9f9194" }
        : { bg: mix(color, 7, "#242427"), border: mix(color, 16, "#343438"), fg: "#92989f" };
      const narrow = wpx < 18;
      const body = (t: typeof tone, clip?: string) => (
        <span
          className="absolute inset-0 box-border overflow-hidden text-ellipsis whitespace-nowrap rounded-[0.375rem] border px-[0.375rem] text-xs font-medium leading-5"
          style={{
            background: t.bg,
            borderColor: t.border,
            color: narrow ? "transparent" : t.fg,
            paddingInline: narrow ? 0 : undefined,
            clipPath: clip,
          }}
        >
          {st.label}
        </span>
      );
      pills.push(
        <div
          key={`p-${j}-${si}`}
          title={st.label}
          className="absolute"
          style={{ left: x1, top: cy - PILL_H / 2, width: wpx, height: PILL_H }}
        >
          {dimX < x2 && body(dimTone)}
          {dimX > x1 && body(tone, dimX < x2 ? `inset(0 ${x2 - dimX}px 0 0)` : undefined)}
          {active && playing && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-[0.375rem]"
              style={{
                backgroundImage: `linear-gradient(90deg, transparent 30%, ${mix(color, 30, "transparent")} 50%, transparent 70%)`,
                backgroundSize: "200% 100%",
                animation: "rewind-branches-shimmer 1.4s linear infinite",
              }}
            />
          )}
        </div>,
      );
      if (st.checkpoint && si > 0) {
        const target =
          a.rewindTo != null && Math.abs(a.rewindTo - st.start) < 0.01 && (!isCur || rewinding);
        marks.push(
          <span
            key={`c-${j}-${si}`}
            aria-hidden
            className="absolute size-2 rounded-[0.125rem] border-[1.5px] transition-colors duration-300"
            style={{
              left: x1 - 4,
              top: cy - 4,
              borderColor: mix(color, 85, "#ffffff"),
              background: target ? `linear-gradient(135deg, ${mix(color, 70, "#ffffff")}, ${color})` : BG,
            }}
          />,
        );
        if (target && isCur)
          marks.push(
            <span
              key={`cl-${j}-${si}`}
              className="absolute flex h-[0.9375rem] -translate-x-1/2 items-center whitespace-nowrap rounded-[0.25rem] px-[0.3125rem] text-[0.6875rem] font-medium"
              style={{
                left: x1,
                top: cy + PILL_H / 2 + 1,
                background: mix(AMBER, 24),
                color: AMBER,
                animation: "rewind-branches-fade 0.25s ease-out both",
              }}
            >
              {st.checkpoint}
            </span>,
          );
      }
    });

    if ((failed || passed) && a.outcome) {
      const dimmed = dimFrom < e;
      const ok = a.outcome.status === "passed";
      const Icon = ok ? Check : X;
      pills.push(
        <span
          key={`o-${j}`}
          className="absolute flex h-[1.125rem] items-center gap-[0.3125rem] whitespace-nowrap rounded-[0.3125rem] px-[0.4375rem] text-[0.71875rem] font-medium transition-opacity duration-300"
          style={{
            left: x(e) + 7,
            top: cy - 9,
            background: ok ? "#1f3329" : "#3a2a28",
            color: ok ? "#7fcf9b" : "#ea7a70",
            opacity: dimmed ? 0.55 : 1,
            animation: "rewind-branches-fade 0.2s ease-out both",
          }}
        >
          <Icon aria-hidden className="size-2.5" strokeWidth={2.5} />
          {a.outcome.label}
        </span>,
      );
    }

    // Lane label.
    const working = playing && isCur && (phase === "run" || phase === "branch");
    pills.push(
      <div
        key={`l-${j}`}
        className="absolute flex h-4 items-center gap-2 whitespace-nowrap text-[0.78125rem] font-medium text-fg"
        style={{
          left: x(j === 0 ? 0 : s0) + 2 + (j === 0 ? 0 : R + 4),
          top: AXIS_H + j * LANE_H + LABEL_Y - 8,
          animation: "rewind-branches-fade 0.4s ease-out both",
        }}
      >
        <Glyph color={color} working={working} />
        {a.name}
      </div>,
    );
  });

  // Playhead.
  const headX = x(sim);
  const headColor = rewinding ? mix(AMBER, 55) : phase === "done" ? mix("#7fcf9b", 45) : NOW;

  // Context.
  const rows = attempts.map((a, j) => {
    const started = j < cur || (j === cur && (phase !== "branch" || j === 0));
    const e = lastEnd(a);
    const isCur = j === cur;
    const reached = isCur ? (phase === "run" || phase === "branch" ? sim : e) : e;
    const peak = tokensOf(a, bases[j], reached);
    const keptAt = !isCur ? (a.rewindTo ?? e) : rewinding ? sim : reached;
    const kept = tokensOf(a, bases[j], keptAt);
    return { a, started, peak, kept, abandoned: j < cur };
  });
  const curRow = rows[cur];
  // Working bar: fixed width while running; on a rewind it grows to the peak, then shrinks to what is kept.
  const failSeg = segs.find((s) => s.attempt === cur && s.phase === "fail");
  const sinceFail = failSeg && rewinding ? w - failSeg.at : 0;
  const reveal = rewinding ? easeOutCubic(Math.min(1, sinceFail / Math.max(revealDuration, 1e-6))) : 1;
  const rewindSpan = segs
    .filter((s) => s.attempt === cur && (s.phase === "fail" || s.phase === "rewind"))
    .reduce((n, s) => n + s.dur, 0);
  const shrink = rewinding
    ? easeOutCubic(Math.min(1, Math.max(0, (sinceFail - revealDuration) / Math.max(rewindSpan - revealDuration, 1e-6))))
    : 1;
  const barOf = (j: number, peak: number, kept: number) => {
    if (j !== cur) return { kept, showPeak: true };
    if (phase === "run" || phase === "branch") return { kept: null, showPeak: false };
    if (!rewinding) return { kept, showPeak: true };
    const finalKept = tokensOf(attempt, bases[cur], attempt.rewindTo ?? sim);
    return { kept: peak - (peak - finalKept) * shrink, showPeak: true, reveal };
  };
  const note =
    rewinding && curRow ? formatDrop(Math.max(0, curRow.peak - tokensOf(attempt, bases[cur], attempt.rewindTo ?? sim))) : text.window(k(contextWindow));

  const status = attempt ? formatStatus(phase, attempt, cpLabel) : "";
  const toggle = () => setPlaying(!playingValue);

  return (
    <div {...props} ref={fit.ref} className={cn("relative", className)} style={{ width: W, ...props.style, ...fit.style }}>
      <style>{KEYFRAMES}</style>
      <section
        aria-label={typeof title === "string" ? title : undefined}
        className="relative z-10 overflow-hidden rounded-xl border border-white/[0.05] bg-[#1c1c1e] shadow-[0_8px_18px_-6px_rgb(0_0_0/0.55)]"
        style={{ animation: reduced ? undefined : "rewind-branches-fade 0.3s ease-out both" }}
      >
        <header className="flex h-[3.125rem] items-center border-b border-line bg-[#1d1d1f] pl-[1.0625rem] pr-[0.8125rem]">
          <History aria-hidden className="size-3.5 text-muted" strokeWidth={1.75} />
          <h3 className="ml-2.5 text-[0.84375rem] font-medium text-fg">{title}</h3>
          {rewinding ? (
            <History aria-hidden className="ml-2.5 size-[0.6875rem]" style={{ color: AMBER }} strokeWidth={2.25} />
          ) : phase === "done" ? (
            <Check aria-hidden className="ml-2.5 size-[0.6875rem] text-success" strokeWidth={2.5} />
          ) : (
            <span
              aria-hidden
              className={cn(
                "ml-2.5 size-[0.5625rem] rounded-full border-[1.5px] border-[#2a3f5c] border-t-[#4a94e8]",
                playing && "animate-spin",
              )}
            />
          )}
          <span
            role="status"
            className={cn("ml-[0.4375rem] text-[0.78125rem]", rewinding ? "" : phase === "done" ? "text-success" : "text-muted")}
            style={rewinding ? { color: AMBER } : undefined}
          >
            {status}
          </span>
          <span
            role="timer"
            aria-label={text.playhead}
            className="ml-auto rounded-md bg-[#2a2a2d] px-[0.4375rem] text-xs leading-[1.0625rem] tabular-nums text-fg-soft"
          >
            {clockText(sim)} / {clockText(duration)}
          </span>
          <button
            type="button"
            aria-label={playing ? text.pause : text.play}
            aria-pressed={!playing}
            disabled={!!reduced}
            onClick={toggle}
            className="ml-2.5 flex size-6 items-center justify-center rounded-md text-muted transition-colors duration-150 ease-out-quint hover:bg-hover hover:text-fg disabled:opacity-45"
          >
            {playing ? (
              <Pause aria-hidden className="size-2.5" fill="currentColor" strokeWidth={0} />
            ) : (
              <Play aria-hidden className="size-2.5" fill="currentColor" strokeWidth={0} />
            )}
          </button>
        </header>

        <div
          role="img"
          aria-label={text.timelineName(clockText(sim), clockText(duration), status)}
          className="relative"
          style={{ height }}
        >
          {ticks.map((s) => (
            <div key={s} aria-hidden>
              <span
                className={cn("absolute top-2 text-[0.6875rem] leading-4 tabular-nums text-subtle", s > 0 && "-translate-x-1/2")}
                style={{ left: x(s) }}
              >
                {clockText(s)}
              </span>
              <span
                className="absolute w-px bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.08)_0_2px,transparent_2px_4px)]"
                style={{ left: x(s), top: 24, height: bottom - 24 }}
              />
            </div>
          ))}
          {Array.from({ length: laneCount - 1 }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute inset-x-0 h-px bg-white/[0.045]"
              style={{ top: AXIS_H + (i + 1) * LANE_H }}
            />
          ))}

          <svg aria-hidden width={W} height={height} className="pointer-events-none absolute left-0 top-0">
            {wires}
          </svg>
          {pills}
          {marks}

          {/* Playhead */}
          <span
            aria-hidden
            className="absolute w-px"
            style={{ left: headX, top: 22, height: bottom - 22, background: headColor }}
          />
          {rewinding ? (
            <span
              aria-hidden
              className="absolute top-[0.5625rem] flex size-[0.875rem] -translate-x-1/2 items-center justify-center rounded-[0.25rem]"
              style={{ left: headX + 0.5, background: mix(AMBER, 26), color: AMBER }}
            >
              <History className="size-[0.5625rem]" strokeWidth={2.5} />
            </span>
          ) : phase === "done" ? (
            <span
              aria-hidden
              className="absolute top-[0.5625rem] flex size-[0.875rem] -translate-x-1/2 items-center justify-center rounded-[0.25rem] bg-success-bg text-success"
              style={{ left: headX + 0.5 }}
            >
              <Check className="size-[0.5625rem]" strokeWidth={2.5} />
            </span>
          ) : (
            <span
              aria-hidden
              className="absolute top-[0.5625rem] flex h-[0.8125rem] -translate-x-1/2 items-center rounded-[0.25rem] bg-[#1c3350] px-[0.3125rem] text-[0.65625rem] font-medium text-[#6ab0f7]"
              style={{ left: headX + 0.5 }}
            >
              {nowLabel}
            </span>
          )}
        </div>
      </section>

      {showContext && (
        <section
          aria-label={contextLabel}
          className="relative -mt-3.5 overflow-hidden rounded-b-xl border border-white/[0.07] bg-[#252527]"
          style={{
            height: 35 + attempts.length * 22 + 10 + 14,
            animation: reduced ? undefined : "rewind-branches-tray 0.5s cubic-bezier(0.22, 1, 0.36, 1) 0.25s both",
          }}
        >
          <div className="absolute inset-x-0 bottom-0 px-4 pt-[0.375rem]" style={{ height: 35 + attempts.length * 22 + 10 }}>
            <div className="flex h-[1.8125rem] items-center justify-between text-[0.71875rem]">
              <span className="font-medium text-fg-soft">{contextLabel}</span>
              <span className={cn("transition-colors duration-200", !rewinding && "text-subtle")} style={rewinding ? { color: AMBER } : undefined}>
                {note}
              </span>
            </div>
            <ul>
              {rows.map(({ a, started, peak, kept, abandoned }, j) => {
                const peakText = started ? k(peak) : "–";
                const pct = (n: number) => Math.min(100, (n / contextWindow) * 100);
                const bar = barOf(j, peak, kept);
                const target = bar.kept == null ? liveBarPercent : pct(bar.kept);
                const grow = (t: number) =>
                  "reveal" in bar && bar.reveal != null ? liveBarPercent + (t - liveBarPercent) * bar.reveal : t;
                const keptPct = grow(target);
                const peakPct = grow(pct(peak));
                // Dimming is applied to the marks only: dimming the row would push its text below 4.5:1.
                const dim = cn("transition-opacity duration-300", !started && "opacity-40", abandoned && "opacity-60");
                return (
                  <li key={a.id} className="flex h-[1.375rem] items-center text-xs">
                    <Glyph
                      color={a.color}
                      working={playing && j === cur && (phase === "run" || phase === "branch") && started}
                      className={dim}
                    />
                    <span className={cn("ml-2.5 w-[6.25rem] shrink-0 truncate", started && !abandoned ? "text-muted" : "text-subtle")}>{a.name}</span>
                    <span
                      role="meter"
                      aria-label={text.contextOf(a.name)}
                      aria-valuemin={0}
                      aria-valuemax={contextWindow}
                      aria-valuenow={Math.round(started ? kept : 0)}
                      aria-valuetext={started ? text.contextValue(k(kept), k(contextWindow)) : text.notStarted}
                      className={cn("relative h-[0.3125rem] min-w-0 flex-1 overflow-hidden rounded-full", dim, started ? "bg-[#343436]" : "bg-[#2b2b2d]")}
                    >
                      {started && (
                        <>
                          {bar.showPeak && (
                            <span className="absolute inset-y-0 left-0 rounded-full bg-[#636366]" style={{ width: `${peakPct}%` }} />
                          )}
                          <span
                            className={cn(
                              "absolute inset-y-0 left-0 rounded-full",
                              j === cur && phase === "done" && "transition-[width] duration-500 ease-out-quint",
                            )}
                            style={{ width: `max(4px, ${keptPct}%)`, background: mix(a.color, 92) }}
                          />
                        </>
                      )}
                    </span>
                    <span className={cn("w-[2.375rem] shrink-0 text-right tabular-nums", started ? "font-medium text-fg" : "text-subtle", abandoned && "opacity-60")}>
                      {peakText}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
