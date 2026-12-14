import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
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
  /** Accessible name of an attempt's context row. */
  contextOf: (name: string) => string;
  /** Accessible name of the lane button of an attempt that is working. */
  laneRunning: (name: string) => string;
  /** Accessible name of the lane button of an attempt that has stopped or passed. */
  laneDone: (name: string) => string;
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
   * Width of the working attempt's context bar, in % of the track. When set, the bar stays at this width
   * while the attempt works and its real share of the window is revealed when it rewinds or finishes.
   * Unset (default): the bar always shows the real share of the window.
   */
  liveBarPercent?: number;
  /** Real seconds the bar takes to grow to its real share when a rewind starts. */
  revealDuration?: number;
  /** Header status text for a phase. */
  formatStatus?: (phase: RewindPhase, attempt: RewindAttempt, checkpoint: string | undefined) => string;
  /** Context panel note while rewinding. */
  formatDrop?: (droppedTokens: number) => string;
  /** Called when a lane button is pressed. */
  onAttemptSelect?: (attempt: RewindAttempt) => void;
  /** Called when an attempt starts rewinding. */
  onRewind?: (attempt: RewindAttempt, to: number) => void;
  /** Called when an attempt passes. */
  onComplete?: (attempt: RewindAttempt) => void;
  /** Override any UI text. */
  labels?: Partial<RewindBranchesLabels>;
}

const W = 772;
const X0 = 20;
const AXIS_H = 31;
const LANE_H = 52;
const PILL_Y = 34;
const LABEL_TOP = 2;
const PILL_H = 22;
const GAP = 2;
const R = 8;
const BG = "#1c1c1e";
const AMBER = "#e8b54a";
const NOW = "#2f6db5";

const KEYFRAMES =
  "@keyframes ui-rewind-branches-tray{from{clip-path:inset(0 -2px 100%)}to{clip-path:inset(0 -2px 0)}}@keyframes ui-rewind-branches-pop{from{opacity:0;transform:translate(-4.5px,-4.5px) scale(0.3)}to{opacity:1;transform:translate(-4.5px,-4.5px)}}@keyframes ui-rewind-branches-spin{from{transform:rotate(-180deg)}}";

const mix = (color: string, pct: number, base = BG) => `color-mix(in srgb, ${color} ${pct}%, ${base})`;
const clockText = (s: number) => {
  const r = Math.round(Math.max(0, s));
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
};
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
  contextValue: (kept, window) => `${kept} of ${window} tokens`,
  notStarted: "Not started",
  laneRunning: (name) => `${name}, running`,
  laneDone: (name) => name,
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

/** 12px pixel-dot glyph; the dots pulse in a diagonal wave while the attempt works. */
function Glyph({ color, working, full, className }: { color: string; working?: boolean; full?: boolean; className?: string }) {
  const rows = working || full ? ["111", "111", "111"] : ["101", "111", "101"];
  return (
    <span aria-hidden className={cn("relative inline-block size-3 shrink-0", className)}>
      {rows.flatMap((row, r) =>
        [...row].map((c, i) =>
          c === "1" ? (
            <i
              key={`${r}-${i}`}
              className={cn("absolute block size-[3px] rounded-[1px]", working && "animate-[ui-pixel_1.2s_ease-in-out_both_infinite]")}
              style={{
                left: i * 4.5,
                top: r * 4.5,
                background: color,
                animationDelay: working ? `${(r + i) * 0.12}s` : undefined,
              }}
            />
          ) : null,
        ),
      )}
    </span>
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
  liveBarPercent,
  revealDuration = 0.45,
  formatStatus: formatStatusProp,
  formatDrop: formatDropProp,
  onRewind,
  onComplete,
  onAttemptSelect,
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
  const height = AXIS_H + laneCount * LANE_H + 16;
  const gridBottom = AXIS_H + laneCount * LANE_H + 16;

  const wires: ReactNode[] = [];
  const pills: ReactNode[] = [];
  const marks: ReactNode[] = [];

  attempts.forEach((a, j) => {
    if (j > cur || !a.steps.length) return;
    const laneTop = AXIS_H + j * LANE_H;
    const cy = laneTop + PILL_Y;
    const e = lastEnd(a);
    const isCur = j === cur;
    const reached = isCur ? (phase === "run" || phase === "branch" ? sim : e) : e;
    const dimFrom = !isCur ? (a.rewindTo ?? Infinity) : rewinding ? sim : Infinity;
    const failed = a.outcome?.status === "failed" && (!isCur || phase !== "run" && phase !== "branch");
    const passed = a.outcome?.status === "passed" && reached >= e && (!isCur || phase === "done");
    const color = a.color;
    const s0 = j === 0 ? 0 : (attempts[j - 1].rewindTo ?? firstStart(a));
    const branchP = isCur && phase === "branch" ? p : 1;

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
    const lineEnd = failed || passed ? x(e) + 8 : x(Math.min(reached, e));
    if (lineEnd > x(firstStart(a)))
      wires.push(
        <line
          key={`t-${j}`}
          x1={x(firstStart(a)) - (j === 0 ? 4 : 0)}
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
      const x1 = x(st.start) + 0.5;
      const x2 = active ? x(reached) : x(st.end) - GAP;
      const wpx = x2 - x(st.start);
      if (wpx < 1) return;
      const bad = failed && si === a.steps.length - 1;
      const dimX = x(dimFrom);
      type Tone = { bg: string; ring: string; fg: string; bgLight?: string; fgLight?: string };
      const tone: Tone = bad
        ? { bg: "#3a2d31", ring: "#5c464c", fg: "#dcc5c9" }
        : {
            bg: mix(color, active ? 16 : 18, "var(--color-surface)"),
            bgLight: mix(color, active ? 16 : 11, "var(--color-surface)"),
            ring: mix(color, active ? 45 : 30, "transparent"),
            fg: mix(color, 65, "#ffffff"),
            fgLight: mix(color, 70, "#000000"),
          };
      const dimTone: Tone = bad
        ? { bg: "#2d292a", ring: "#4a4144", fg: "#9f9194" }
        : { bg: mix(color, 7, "#242427"), ring: mix(color, 16, "#343438"), fg: "#92989f" };
      const body = (t: Tone, clip?: string) => (
        <span
          className="absolute inset-0 overflow-hidden rounded-[6px] bg-(--pill-bg) px-[7px] text-(--pill-fg) transition-[background-color,box-shadow] duration-400 light:bg-(--pill-bg-light) light:text-(--pill-fg-light)"
          style={
            {
              "--pill-bg": t.bg,
              "--pill-bg-light": t.bgLight ?? t.bg,
              "--pill-fg": t.fg,
              "--pill-fg-light": t.fgLight ?? t.fg,
              boxShadow: `inset 0 0 0 0.5px ${t.ring}`,
              clipPath: clip,
            } as CSSProperties
          }
        >
          <span className="block whitespace-nowrap text-[11.5px] font-medium leading-[22px] tabular-nums">{st.label}</span>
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
        </div>,
      );
      if (st.checkpoint && si > 0) {
        const target =
          a.rewindTo != null && Math.abs(a.rewindTo - st.start) < 0.01 && (!isCur || rewinding);
        marks.push(
          <i
            key={`c-${j}-${si}`}
            aria-hidden
            className={cn(
              "absolute block size-[9px] rounded-[2px] transition-colors duration-300",
              !reduced && "animate-[ui-rewind-branches-pop_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both]",
            )}
            style={{
              left: x(st.start),
              top: cy,
              boxShadow: `inset 0 0 0 1.5px ${target ? mix(color, 85, "#ffffff") : mix(color, 70, "transparent")}`,
              background: target ? `linear-gradient(135deg, ${mix(color, 70, "#ffffff")}, ${color})` : "var(--color-surface)",
            }}
          />,
        );
        if (target && isCur)
          marks.push(
            <span
              key={`cl-${j}-${si}`}
              className="absolute flex h-[0.9375rem] -translate-x-1/2 animate-[ui-fade_0.25s_ease-out_both] items-center whitespace-nowrap rounded-[0.25rem] px-[0.3125rem] text-[0.6875rem] font-medium"
              style={{
                left: x(st.start),
                top: cy + PILL_H / 2 + 1,
                background: mix(AMBER, 24),
                color: AMBER,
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
          className="absolute flex h-[1.125rem] animate-[ui-fade_0.2s_ease-out_both] items-center gap-[0.3125rem] whitespace-nowrap rounded-[0.3125rem] px-[0.4375rem] text-[0.71875rem] font-medium transition-opacity duration-300"
          style={{
            left: x(e) + 7,
            top: cy - 9,
            background: ok ? "#1f3329" : "#3a2a28",
            color: ok ? "#7fcf9b" : "#ea7a70",
            opacity: dimmed ? 0.55 : 1,
          }}
        >
          <Icon aria-hidden className="size-2.5" strokeWidth={2.5} />
          {a.outcome.label}
        </span>,
      );
    }

    const working = playing && isCur && (phase === "run" || phase === "branch");
    const running = isCur && (phase === "run" || phase === "branch");
    pills.push(
      <button
        key={`l-${j}`}
        type="button"
        aria-label={running ? text.laneRunning(a.name) : text.laneDone(a.name)}
        onClick={() => onAttemptSelect?.(a)}
        className={cn(
          "absolute flex h-[18px] items-center gap-[7px] whitespace-nowrap rounded-[3px] pl-[3px] pr-[4px] text-[12px] font-medium tabular-nums text-fg",
          !reduced && "animate-[ui-in_0.3s_ease_both] [--in-x:-4px] [--in-y:0px]",
        )}
        style={{
          left: x(j === 0 ? 0 : s0) + (j === 0 ? 0 : R + 3),
          top: laneTop + LABEL_TOP,
        }}
      >
        <Glyph color={color} working={working} full={running} />
        <span>{a.name}</span>
      </button>,
    );
  });

  const headX = x(sim) + 2.5;
  const headColor = rewinding ? mix(AMBER, 55) : phase === "done" ? mix("#7fcf9b", 45) : NOW;

  const live = liveBarPercent;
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
    if (phase === "run" || phase === "branch") return { kept: live == null ? kept : null, showPeak: false };
    if (!rewinding) return { kept, showPeak: true };
    const finalKept = tokensOf(attempt, bases[cur], attempt.rewindTo ?? sim);
    return { kept: peak - (peak - finalKept) * shrink, showPeak: true, reveal: live == null ? undefined : reveal };
  };
  const note =
    rewinding && curRow ? formatDrop(Math.max(0, curRow.peak - tokensOf(attempt, bases[cur], attempt.rewindTo ?? sim))) : text.window(k(contextWindow));

  const status = attempt ? formatStatus(phase, attempt, cpLabel) : "";
  const statusName = attempt && status.startsWith(attempt.name) ? attempt.name : null;
  const toggle = () => setPlaying(!playingValue);

  return (
    <div {...props} ref={fit.ref} className={cn("relative", className)} style={{ width: W, ...props.style, ...fit.style }}>
      <style href="ui-rewind-branches" precedence="default">{KEYFRAMES}</style>
      <section
        className={cn(
          "relative z-10 overflow-hidden rounded-xl bg-surface ring-card-soft",
        )}
      >
        <header className="flex h-[3.125rem] items-center border-b border-line px-4 pr-3">
          <History aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={1.75} />
          <h3 className="ml-2.5 text-[13px] font-medium tabular-nums text-white">{title}</h3>
          <span
            className={cn(
              "ml-2.5 inline-flex items-center gap-[5px]",
              !reduced && "animate-[ui-fade_0.26s_ease_both]",
              !rewinding &&
                phase !== "done" &&
                "before:size-2.5 before:rounded-full before:bg-[conic-gradient(#4a94e8_0_25%,#2a3f5c_0)] before:[mask:radial-gradient(farthest-side,transparent_calc(100%-1.5px),#000_calc(100%-1.5px))] before:content-['']",
              !rewinding && phase !== "done" && !reduced && "before:animate-[ui-rewind-branches-spin_0.26s_ease_both]",
            )}
          >
            {rewinding ? (
              <History aria-hidden className="size-[0.6875rem]" style={{ color: AMBER }} strokeWidth={2.25} />
            ) : phase === "done" ? (
              <Check aria-hidden className="size-[0.6875rem] text-success" strokeWidth={2.5} />
            ) : null}
            <span
              role="status"
              className={cn("text-[12px] tabular-nums", rewinding ? "" : phase === "done" ? "text-success" : "text-muted")}
              style={rewinding ? { color: AMBER } : undefined}
            >
              {statusName ? (
                <>
                  <bdi>{statusName}</bdi>
                  {status.slice(statusName.length)}
                </>
              ) : (
                status
              )}
            </span>
          </span>
          <span
            role="timer"
            aria-label={text.playhead}
            aria-description={text.timelineName(clockText(sim), clockText(duration), status)}
            className="ml-auto rounded-[6px] bg-white/6 px-[7px] text-[12px] font-medium leading-[18px] tabular-nums text-fg-soft"
          >
            {clockText(sim)} / {clockText(duration)}
          </span>
          <button
            type="button"
            aria-label={playing ? text.pause : text.play}
            aria-pressed={!playing}
            disabled={!!reduced}
            onClick={toggle}
            className="ml-2.5 flex size-[26px] items-center justify-center rounded-[7px] text-muted transition-colors hover:bg-white/6 hover:text-fg disabled:opacity-45"
          >
            {playing ? (
              <Pause aria-hidden className="size-3" fill="currentColor" strokeWidth={0} />
            ) : (
              <Play aria-hidden className="size-3" fill="currentColor" strokeWidth={0} />
            )}
          </button>
        </header>

        <div className="relative" style={{ height }}>
          {ticks.map((s) => (
            <span
              key={s}
              aria-hidden
              className={cn("absolute top-[9px] text-[11px] leading-[14px] tabular-nums text-white/50 light:text-black/60", s > 0 && "-translate-x-1/2")}
              style={{ left: x(s) }}
            >
              {clockText(s)}
            </span>
          ))}

          <svg
            aria-hidden
            width={W - 2 * X0}
            height={laneCount * LANE_H}
            className="pointer-events-none absolute overflow-visible"
            style={{ left: X0, top: AXIS_H }}
          >
            <g transform={`translate(${-X0} ${-AXIS_H})`}>
              {ticks.map((s) => (
                <line
                  key={s}
                  x1={x(s) + 0.5}
                  x2={x(s) + 0.5}
                  y1={24}
                  y2={gridBottom - 15}
                  stroke="currentColor"
                  strokeDasharray="2 2"
                  className="text-white/8"
                />
              ))}
              {Array.from({ length: laneCount - 1 }, (_, i) => (
                <line
                  key={i}
                  x1={0}
                  x2={W}
                  y1={AXIS_H + (i + 1) * LANE_H + 0.5}
                  y2={AXIS_H + (i + 1) * LANE_H + 0.5}
                  stroke="currentColor"
                  className="text-white/[0.045]"
                />
              ))}
              {wires}
              <line x1={headX + 0.5} x2={headX + 0.5} y1={22} y2={gridBottom - 15} stroke={headColor} />
            </g>
          </svg>
          {pills}
          {marks}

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
              className="absolute top-[0.5625rem] flex h-[0.8125rem] -translate-x-1/2 items-center rounded-[0.25rem] bg-[color-mix(in_srgb,#4fb0fe_14%,transparent)] px-[0.3125rem] text-[10px] font-medium text-[#4fb0fe] tabular-nums light:bg-[#0190fe]/10 light:text-[#005bb0]"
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
          className={cn(
            "relative -mt-3.5 overflow-hidden rounded-xl border border-white/12 bg-[#252527] px-4 pb-3 light:border-black/8 light:bg-[#f5f5f5]",
            !reduced && "animate-[ui-rewind-branches-tray_0.52s_cubic-bezier(0.32,0.72,0.24,1)_0.2s_backwards]",
          )}
          role="group"
        >
          <div
            className={cn(
              "mt-[18px] flex h-7 items-center justify-between text-[11px] tabular-nums",
              !reduced && "[&>span]:animate-[ui-fade_0.22s_ease_both]",
            )}
          >
            <span className="font-medium text-fg-soft">{contextLabel}</span>
            <span className={cn("transition-colors duration-200", !rewinding && "text-muted")} style={rewinding ? { color: AMBER } : undefined}>
              {note}
            </span>
          </div>
          <ul>
            {rows.map(({ a, started, peak, kept, abandoned }, j) => {
              const peakText = started ? k(peak) : "–";
              const pct = (n: number) => Math.min(100, (n / contextWindow) * 100);
              const bar = barOf(j, peak, kept);
              const target = bar.kept == null ? (live ?? 0) : pct(bar.kept);
              const grow = (t: number) =>
                "reveal" in bar && bar.reveal != null && live != null ? live + (t - live) * bar.reveal : t;
              const keptPct = grow(target);
              const peakPct = grow(pct(peak));
              const dim = cn("transition-opacity duration-300", abandoned && "opacity-60");
              const valueText = started ? text.contextValue(k(kept), k(contextWindow)) : text.notStarted;
              return (
                <li
                  key={a.id}
                  aria-label={text.contextOf(a.name)}
                  className={cn("flex h-[22px] items-center", !started && "opacity-45")}
                >
                  <Glyph color={a.color} working={playing && j === cur && started && (phase === "run" || phase === "branch")} full={j === cur && started} className={cn("ml-px", dim)} />
                  <span className={cn("ml-[9px] w-28 shrink-0 truncate text-[11.5px] tabular-nums text-fg-soft", abandoned && "opacity-60")}>{a.name}</span>
                  <span aria-hidden className={cn("relative h-[5px] min-w-0 flex-1 overflow-hidden rounded-[3px] bg-white/7", dim)}>
                    {started && (
                      <>
                        {bar.showPeak && (
                          <span className="absolute inset-y-0 left-0 bg-white/30" style={{ width: `${peakPct}%` }} />
                        )}
                        <span
                          className={cn(
                            "absolute inset-y-0 left-0",
                            phase === "run" && j === cur && "transition-[width] duration-240 ease-linear",
                          )}
                          style={{ width: `${keptPct}%`, background: mix(a.color, 70, "transparent") }}
                        />
                      </>
                    )}
                  </span>
                  <span
                    role="meter"
                    aria-label={valueText}
                    aria-valuemin={0}
                    aria-valuemax={contextWindow}
                    aria-valuenow={Math.round(started ? kept : 0)}
                    className={cn("w-[38px] shrink-0 text-right text-[11px] font-medium tabular-nums text-fg", abandoned && "opacity-60")}
                  >
                    {peakText}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
