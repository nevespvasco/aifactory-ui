import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface BranchAgent {
  /** Stable id, referenced by `leadId` and by lanes. */
  id: string;
  /** Display name. */
  name: string;
  /** Agent colour (any CSS colour): steps, wires, glyph and context bar. */
  color: string;
  /** Pixel-dot avatar: up to 3 rows of "1"/"0" (3 columns), top to bottom. Defaults to the two lower rows filled. */
  pattern?: string[];
  /**
   * Context usage over one run as `[second, tokens]` keyframes (linearly interpolated).
   * Before the first keyframe the agent has no context yet and its row is dimmed.
   */
  context?: [number, number][];
}

export interface BranchStep {
  /** Step label; truncated with an ellipsis when the step is short. */
  label: string;
  /** Start, in seconds from the start of the run. */
  start: number;
  /** End, in seconds from the start of the run. */
  end: number;
}

export interface BranchLane {
  /** Sub-agent working in this lane. */
  agentId: string;
  /** What the sub-agent does, in order. */
  steps: BranchStep[];
}

export interface BranchFork {
  /** Second at which the lead fans out to sub-agents. */
  at: number;
  /** Second at which every lane has reported back and the lead continues. */
  mergeAt: number;
  /** One lane per sub-agent, top to bottom. */
  lanes: BranchLane[];
}

/** State of an agent at the current second of the run. */
export type BranchAgentState = "idle" | "working" | "done";

/** Every UI text of the timeline, so it can be translated. Entries with values are functions. */
export interface AgentBranchesLabels {
  /** Accessible name of the elapsed-time readout. */
  elapsed: string;
  /** Accessible name of the pause / play button while playing. */
  pause: string;
  /** Accessible name of the pause / play button while paused. */
  play: string;
  /** Header status while sub-agents work, e.g. "3 sub-agents at work". */
  subAgentsAtWork: (count: number) => string;
  /** Header status while only the lead works. */
  leadAtWork: (name: string) => string;
  /** Name used for the lead when it is not among `agents`. */
  lead: string;
  /** Axis tick text, e.g. "−15s" for 15 seconds before now. */
  tick: (secondsBefore: number) => string;
  /** Accessible description of the timeline. */
  timeline: (time: string, duration: string, status: string) => string;
  /** Accessible name of an agent's label in the timeline, e.g. "Market research, done". */
  agentState: (name: string, state: BranchAgentState, isLead: boolean) => string;
  /** Accessible name of the context panel. */
  contextWindows: string;
  /** Note of the context panel when `contextNote` is not set, e.g. "200k window each". */
  windowEach: (thousandTokens: number) => string;
  /** Accessible name of an agent's context bar. */
  contextOf: (name: string) => string;
  /** Value text of a context bar before the agent has any context. */
  notStarted: string;
  /** Accessible value of a context bar, e.g. "84k of 200k tokens". */
  tokensOf: (used: string, thousandTokens: number) => string;
}

export interface AgentBranchesProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Run title shown in the header. */
  title: ReactNode;
  /** Every agent that takes part, in the order of the context panel. */
  agents: BranchAgent[];
  /** Id of the lead agent (top lane). */
  leadId: string;
  /** Steps of the lead agent. */
  steps: BranchStep[];
  /** Fan-outs to sub-agents. */
  forks: BranchFork[];
  /** Length of one run, in seconds. */
  duration: number;
  /** Second of the run shown when the component mounts (and when this value changes). */
  startAt?: number;
  /** Second of the run shown, controlled. Reported through `onTimeChange` on every animation frame while playing. */
  time?: number;
  /** Called with the new run clock (seconds, can exceed `duration` when looping) whenever it moves. */
  onTimeChange?: (time: number) => void;
  /** Play the run: the timeline scrolls under the "now" line. */
  autoPlay?: boolean;
  /** Controlled playing state (pause button). Uncontrolled it starts as `autoPlay`. */
  playing?: boolean;
  /** Called when the pause / play button is pressed. */
  onPlayingChange?: (playing: boolean) => void;
  /** Run seconds per real second. */
  speed?: number;
  /** Start over when the run ends; the previous run stays visible on the left. */
  loop?: boolean;
  /** Horizontal scale of the timeline, px per run second. */
  pxPerSecond?: number;
  /** Axis ticks, in seconds before now. */
  ticks?: number[];
  /** Label of the now marker. */
  nowLabel?: string;
  /** Show the context panel under the card. */
  showContext?: boolean;
  /** Heading of the context panel. */
  contextLabel?: string;
  /** Context window of each agent, in tokens (bar = tokens / window). */
  contextWindow?: number;
  /** Note on the right of the context panel. Defaults to "<window>k window each". */
  contextNote?: string;
  /** Header status text. Receives the number of sub-agents at work and the lead. */
  formatStatus?: (working: number, lead: BranchAgent | undefined) => string;
  /** Called when a step is clicked. */
  onStepSelect?: (step: BranchStep, agent: BranchAgent) => void;
  /** Called when an agent's label in the timeline is pressed. Hovering or focusing a label highlights that agent. */
  onAgentSelect?: (id: string, agent: BranchAgent) => void;
  /** Called once each time a run reaches its end. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentBranchesLabels>;
}

const W = 772;
/** Moving layer: inset 20px in the card, one 52px row for the lead and one per sub-agent lane. */
const LAYER_X = 20;
const LAYER_W = 732;
const NOW_X = 731.5;
const LANE_H = 52;
const TRACK_Y = 34;
const NODE_Y = 28;
const STEP_TOP = 23;
const STEP_GAP = 2;
const SPREAD = 6;
const R = 8;
const GREY = "#77777d";
const SURFACE = "var(--color-surface)";

const KEYFRAMES =
  "@keyframes ui-agent-branches-fade{from{opacity:0;transform:translateX(-4px)}}" +
  "@keyframes ui-agent-branches-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.3)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}" +
  "@keyframes ui-agent-branches-tray{from{clip-path:inset(0 -2px 100%)}}";

const defaultLabels: AgentBranchesLabels = {
  elapsed: "Elapsed",
  pause: "Pause",
  play: "Play",
  subAgentsAtWork: (n) => `${n} sub-agent${n === 1 ? "" : "s"} at work`,
  leadAtWork: (name) => `${name} at work`,
  lead: "Lead",
  tick: (s) => `−${s}s`,
  timeline: (time, duration, status) => `Timeline at ${time} of ${duration}: ${status}`,
  agentState: (name, state, isLead) =>
    state === "working" ? `${name}, working` : state === "done" && !isLead ? `${name}, done` : name,
  contextWindows: "Context windows",
  windowEach: (k) => `${k}k window each`,
  contextOf: (name) => `${name} context`,
  notStarted: "not started",
  tokensOf: (used, k) => `${used} of ${k}k tokens`,
};

const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const mix = (color: string, pct: number, base = "transparent") => `color-mix(in srgb, ${color} ${pct}%, ${base})`;

function tokensAt(frames: [number, number][] | undefined, t: number): number | null {
  if (!frames?.length || t < frames[0][0]) return null;
  for (let i = 1; i < frames.length; i++) {
    const [t0, v0] = frames[i - 1];
    const [t1, v1] = frames[i];
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / Math.max(t1 - t0, 1e-6);
  }
  return frames[frames.length - 1][1];
}

/** 12px pixel-dot avatar: a 3x3 grid; every cell lights up and twinkles while the agent works. */
function Glyph({ agent, working, paused }: { agent: BranchAgent | undefined; working: boolean; paused?: boolean }) {
  const rows = agent?.pattern ?? ["000", "111", "111"];
  return (
    <span aria-hidden className="relative block size-3 shrink-0">
      {[0, 1, 2].flatMap((r) =>
        [0, 1, 2].map((c) => (
          <i
            key={`${r}${c}`}
            className="absolute size-[3px] rounded-[1px] transition-opacity duration-300"
            style={{
              left: c * 4.5,
              top: r * 4.5,
              background: agent?.color ?? GREY,
              opacity: working || rows[r]?.[c] === "1" ? 1 : 0,
              animation: working ? `ui-pixel 1.2s ease-in-out ${(r + c) * 0.12}s infinite both` : undefined,
              animationPlayState: paused ? "paused" : undefined,
            }}
          />
        )),
      )}
    </span>
  );
}

/**
 * Timeline of an agent run that fans out to sub-agents and merges their results back.
 * The run plays under a fixed "now" line; a context panel shows how full each agent's window is.
 */
export function AgentBranches({
  title,
  agents,
  leadId,
  steps,
  forks,
  duration,
  startAt = 0,
  time: timeProp,
  onTimeChange,
  autoPlay = true,
  playing: playingProp,
  onPlayingChange,
  speed = 4,
  loop = true,
  pxPerSecond = 15.25,
  ticks = [15, 30, 45],
  nowLabel = "now",
  showContext = true,
  contextLabel = "Context",
  contextWindow = 200_000,
  contextNote,
  formatStatus,
  onStepSelect,
  onAgentSelect,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: AgentBranchesProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(W);
  const [playingRaw, setPlaying] = useControllableState({ value: playingProp, defaultValue: autoPlay, onChange: onPlayingChange });
  const playing = playingRaw && !reduced;
  const [clock, setClock] = useControllableState({ value: timeProp, defaultValue: startAt, onChange: onTimeChange });
  const [highlight, setHighlight] = useState<string | null>(null);
  const clockRef = useRef(clock);
  if (timeProp !== undefined) clockRef.current = timeProp;
  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;

  // Jump to `startAt` when it changes (not on mount, and not while the clock is controlled).
  const firstStart = useRef(true);
  useEffect(() => {
    if (firstStart.current) {
      firstStart.current = false;
      return;
    }
    if (timeProp !== undefined) return;
    clockRef.current = startAt;
    setClock(startAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAt]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      const prev = clockRef.current;
      let next = prev + ((now - last) / 1000) * speed;
      last = now;
      if (Math.floor(next / duration) > Math.floor(prev / duration)) completeRef.current?.();
      if (!loop && next >= duration) next = duration;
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
  }, [playing, speed, duration, loop]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const lead = agentById.get(leadId);
  const leadColor = lead?.color ?? GREY;
  const laneCount = Math.max(0, ...forks.map((f) => f.lanes.length));
  const layerH = (laneCount + 1) * LANE_H;
  const bodyH = 30 + layerH + 16;

  const run = loop ? Math.floor(clock / duration) : 0;
  const t = loop ? clock - run * duration : Math.min(clock, duration);
  const copies = loop ? [run - 1, run] : [0];
  const x = (sec: number, copy: number) => NOW_X - (clock - (copy * duration + sec)) * pxPerSecond;

  const laneWorking = (lane: BranchLane) => lane.steps.length > 0 && t >= lane.steps[0].start && t < lane.steps[lane.steps.length - 1].end;
  const working = forks.reduce((n, f) => n + f.lanes.filter(laneWorking).length, 0);
  const leadWorking =
    steps.some((s) => t >= s.start && t < s.end) || (working === 0 && !forks.some((f) => t >= f.at && t < f.mergeAt));
  const isWorking = (id: string) => (id === leadId ? leadWorking : forks.some((f) => f.lanes.some((ln) => ln.agentId === id && laneWorking(ln))));

  const hlLead = highlight !== null;
  const hover = (id: string) => ({
    onPointerEnter: () => setHighlight(id),
    onPointerLeave: () => setHighlight((h) => (h === id ? null : h)),
    onFocus: () => setHighlight(id),
    onBlur: () => setHighlight((h) => (h === id ? null : h)),
  });
  const strokeStyle = (color: string, pct: number, lit: boolean): CSSProperties => ({ stroke: lit ? color : mix(color, pct), transition: "stroke 0.2s ease" });

  const wires: ReactNode[] = [];
  const marks: ReactNode[] = [];
  const rows: ReactNode[] = [];

  const stepEl = (key: string, step: BranchStep, agent: BranchAgent | undefined, copy: number) => {
    const abs = copy * duration;
    if (abs + step.start > clock) return null;
    const x1 = x(step.start, copy);
    const active = clock < abs + step.end;
    const x2 = active ? NOW_X - 1.5 : x(step.end, copy) - STEP_GAP;
    if (x2 - x1 < 0.5) return null;
    const color = agent?.color ?? GREY;
    return (
      <span
        key={key}
        title={step.label}
        onClick={agent && onStepSelect ? () => onStepSelect(step, agent) : undefined}
        className={cn(
          "pointer-events-auto absolute flex h-[22px] items-center overflow-hidden rounded-[6px] px-[7px]",
          active
            ? "bg-[color-mix(in_srgb,var(--c)_16%,var(--color-surface))]"
            : "bg-[color-mix(in_srgb,var(--c)_18%,var(--color-surface))] light:bg-[color-mix(in_srgb,var(--c)_11%,var(--color-surface))]",
          onStepSelect && "cursor-pointer",
        )}
        style={{
          left: x1,
          top: STEP_TOP,
          width: x2 - x1,
          "--c": color,
          boxShadow: active
            ? `${mix(color, 45)} 0 0 0 0.5px inset, ${color} -2px 0 0 0 inset`
            : `${mix(color, 30)} 0 0 0 0.5px inset`,
        } as CSSProperties}
      >
        <span className="min-w-0 truncate text-[11.5px] font-medium leading-4 tabular-nums text-[color-mix(in_srgb,var(--c)_65%,#fff)] light:text-[color-mix(in_srgb,var(--c)_70%,#000)]">
          {step.label}
        </span>
      </span>
    );
  };

  for (const copy of copies) {
    const abs = copy * duration;
    if (abs > clock) continue;

    // Lead lane: the line that ties steps, fork nodes and merge badges together.
    type Item = { kind: "step" | "fork" | "merge"; from: number; to: number; n: number };
    const items: Item[] = [
      ...steps.map((s): Item => ({ kind: "step", from: s.start, to: s.end, n: 0 })),
      ...forks.flatMap((f): Item[] => [
        { kind: "fork", from: f.at, to: f.at, n: f.lanes.length },
        { kind: "merge", from: f.mergeAt, to: f.mergeAt, n: f.lanes.length },
      ]),
    ].sort((a, b) => a.from - b.from);
    if (loop && items.length) items.push({ ...items[0], from: items[0].from + duration, to: items[0].to + duration });
    const lead_: ReactNode[] = [];
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1];
      const b = items[i];
      if (abs + a.to > clock) break;
      const xa = x(a.to, copy) + (a.kind === "fork" ? SPREAD * (a.n - 1) : a.kind === "step" ? -STEP_GAP : 0);
      const xb = x(b.from, copy);
      if (xb <= xa) continue;
      const solid = (a.kind === "step" && b.kind === "fork") || (a.kind === "merge" && b.kind === "step");
      lead_.push(
        <path
          key={i}
          d={`M${xa} ${TRACK_Y}H${xb}`}
          strokeDasharray={solid ? undefined : "3 3"}
          style={strokeStyle(leadColor, 45, hlLead)}
        />,
      );
    }
    wires.push(<g key={`lead-${copy}`}>{lead_}</g>);

    const leadSteps = steps.map((s, i) => stepEl(`lead-${copy}-${i}`, s, lead, copy));
    rows.push(
      <div key={`lead-${copy}`} className="pointer-events-none absolute inset-x-0 top-0" style={{ height: LANE_H }}>
        {leadSteps}
      </div>,
    );

    forks.forEach((f, fi) => {
      if (abs + f.at > clock) return;
      const fx = x(f.at, copy);
      const mx = x(f.mergeAt, copy);
      const n = f.lanes.length;
      const done = f.lanes.filter((ln) => ln.steps.length > 0 && abs + ln.steps[ln.steps.length - 1].end <= clock).length;
      const merged = abs + f.mergeAt <= clock;
      marks.push(
        <i
          key={`f-${copy}-${fi}`}
          aria-hidden
          className="absolute size-[9px] rounded-[50%] animate-[ui-agent-branches-pop_0.26s_var(--ease-grow)_both]"
          style={{
            left: fx,
            top: NODE_Y,
            transform: "translate(-50%,-50%)",
            background: SURFACE,
            boxShadow: `${mix(leadColor, 70)} 0 0 0 1.5px inset`,
          }}
        />,
        <span
          key={`m-${copy}-${fi}`}
          aria-hidden
          className={cn(
            "absolute flex h-4 w-[27.5px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[5px] text-[10.5px] font-medium tabular-nums transition-[color,background-color,box-shadow] duration-300",
            merged ? "text-[color-mix(in_srgb,var(--c)_70%,#fff)] light:text-[color-mix(in_srgb,var(--c)_80%,#000)]" : "text-muted",
          )}
          style={{
            left: mx,
            top: NODE_Y,
            "--c": leadColor,
            background: merged ? mix(leadColor, 12, SURFACE) : SURFACE,
            boxShadow: merged ? "none" : "var(--color-line-strong) 0 0 0 1px inset",
          } as CSSProperties}
        >
          {done}/{n}
        </span>,
      );

      f.lanes.forEach((lane, li) => {
        if (!lane.steps.length) return;
        const agent = agentById.get(lane.agentId);
        if (!agent) return;
        const color = agent.color;
        const cy = (li + 1) * LANE_H + TRACK_Y;
        const first = lane.steps[0];
        const last = lane.steps[lane.steps.length - 1];
        const sx = x(first.start, copy);
        const laneDone = abs + last.end <= clock;
        const ex = laneDone ? x(last.end, copy) - STEP_GAP : NOW_X + R;
        const vx = fx + (n - 1 - li) * SPREAD;
        const wx = mx - (n - 1 - li) * SPREAD;
        const lit = highlight === leadId || highlight === lane.agentId;
        const dim = highlight !== null && !lit;
        wires.push(
          <g key={`ln-${copy}-${fi}-${li}`} className="transition-opacity duration-200" style={{ opacity: dim ? 0.25 : 1 }}>
            <path d={`M${vx} ${TRACK_Y}V${cy - R}Q${vx} ${cy} ${vx + R} ${cy}H${Math.max(sx, vx + R)}`} style={strokeStyle(color, 55, lit)} />
            {abs + first.start <= clock && <path d={`M${sx} ${cy}H${ex}`} style={strokeStyle(color, 45, lit)} />}
            {laneDone && wx - R > ex && <path d={`M${ex} ${cy}H${wx - R}`} strokeDasharray="3 3" style={strokeStyle(color, 45, lit)} />}
            {laneDone && <path d={`M${wx - R} ${cy}Q${wx} ${cy} ${wx} ${cy - R}V${TRACK_Y}`} style={strokeStyle(color, 55, lit)} />}
          </g>,
        );
        const state: BranchAgentState = laneDone ? "done" : "working";
        rows.push(
          <div
            key={`ln-${copy}-${fi}-${li}`}
            className="pointer-events-none absolute inset-x-0 transition-opacity duration-200"
            style={{ top: (li + 1) * LANE_H, height: LANE_H, opacity: dim ? 0.35 : 1 }}
          >
            <button
              type="button"
              aria-label={l.agentState(agent.name, state, false)}
              onClick={onAgentSelect ? () => onAgentSelect(agent.id, agent) : undefined}
              {...hover(agent.id)}
              className="pointer-events-auto absolute top-0.5 flex h-[18px] items-center gap-[7px] rounded-[5px] pl-[3px] pr-1 outline-none animate-[ui-agent-branches-fade_0.3s_ease_both] focus-visible:outline-1 focus-visible:outline-white/40"
              style={{ left: fx + SPREAD * n + 24 }}
            >
              <Glyph agent={agent} working={state === "working"} paused={!playing} />
              <span className="whitespace-nowrap text-xs font-medium leading-[18px] tabular-nums text-fg">{agent.name}</span>
            </button>
            {lane.steps.map((s, si) => stepEl(`s-${si}`, s, agent, copy))}
          </div>,
        );
      });
    });
  }

  const toggle = () => setPlaying(!playingRaw);
  const status = (formatStatus ?? ((nw: number, ld: BranchAgent | undefined) => (nw > 0 ? l.subAgentsAtWork(nw) : l.leadAtWork(ld?.name ?? l.lead))))(working, lead);
  const nowCardX = LAYER_X + NOW_X;

  return (
    <div {...props} ref={fit.ref} className={cn("relative", className)} style={{ width: W, ...props.style, ...fit.style }}>
      <style href="ui-agent-branches" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="relative z-10 rounded-xl bg-surface ring-card-soft">
        <header className="flex h-[51px] items-center border-b border-line pl-4 pr-3">
          <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <line x1="6" x2="6" y1="3" y2="15" />
            <circle cx="18" cy="6" r="3" />
            <circle cx="6" cy="18" r="3" />
            <path d="M18 9a9 9 0 0 1-9 9" />
          </svg>
          <h3 className="ml-2.5 text-[13px] font-medium leading-5 tabular-nums text-white">{title}</h3>
          <span
            role="status"
            className={cn(
              "ml-2.5 flex items-center gap-1.5 text-xs leading-4 tabular-nums text-muted",
              "before:block before:size-[9px] before:shrink-0 before:rounded-full before:border-[1.5px] before:border-[#0190fe]/30 before:border-t-[#0190fe] before:content-['']",
              playing && "before:animate-spin",
            )}
          >
            {status}
          </span>
          <span className="ml-auto rounded-[6px] bg-white/6 px-[7px] light:bg-black/4 text-xs font-medium leading-[18px] tabular-nums text-fg-soft">
            {clockText(t)} / {clockText(duration)}
          </span>
          <button
            type="button"
            aria-label={playing ? l.pause : l.play}
            onClick={toggle}
            className="ml-2.5 flex size-[26px] items-center justify-center rounded-[7px] text-muted outline-none transition-colors hover:bg-white/6 hover:text-fg focus-visible:outline-1 focus-visible:outline-white/40"
          >
            <svg aria-hidden viewBox="0 0 12 12" className="size-3" fill="currentColor">
              {playing ? (
                <>
                  <rect x="3" y="2.5" width="2" height="7" rx="0.5" />
                  <rect x="7" y="2.5" width="2" height="7" rx="0.5" />
                </>
              ) : (
                <path d="M4 3.1v5.8a.6.6 0 0 0 .9.5l4.6-2.9a.6.6 0 0 0 0-1L4.9 2.6a.6.6 0 0 0-.9.5Z" />
              )}
            </svg>
          </button>
        </header>

        <div
          className="relative before:absolute before:inset-x-0 before:top-[82px] before:h-(--lanes-h) before:bg-[repeating-linear-gradient(to_bottom,var(--color-line)_0_1px,transparent_1px_52px)]"
          style={{ height: bodyH, "--lanes-h": `${Math.max(0, (laneCount - 1) * LANE_H + 1)}px`, "--rule-h": `${layerH + 7.5}px` } as CSSProperties}
        >
          {ticks.map((s) => (
            <span
              key={s}
              aria-hidden
              className="absolute top-2 -translate-x-1/2 text-[11px] leading-[14px] tabular-nums text-subtle light:text-black/30 after:absolute after:left-1/2 after:top-[14.5px] after:w-px after:bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.09)_0_1px,transparent_1px_3px)] after:h-(--rule-h)"
              style={{ left: nowCardX - s * pxPerSecond }}
            >
              {l.tick(s)}
            </span>
          ))}
          <div
            className="absolute overflow-clip"
            style={{
              left: LAYER_X,
              top: 30,
              width: LAYER_W,
              height: layerH,
              maskImage: "linear-gradient(to right, transparent, #000 46px)",
              WebkitMaskImage: "linear-gradient(to right, transparent, #000 46px)",
            }}
          >
            <svg aria-hidden width={LAYER_W} height={layerH} fill="none" strokeWidth={1.5} className="absolute left-0 top-0 text-fg-soft">
              {wires}
            </svg>
            {marks}
            {rows}
          </div>

          <button
            type="button"
            aria-label={l.agentState(lead?.name ?? l.lead, leadWorking ? "working" : "idle", true)}
            onClick={lead && onAgentSelect ? () => onAgentSelect(lead.id, lead) : undefined}
            {...hover(leadId)}
            className="absolute flex h-[18px] items-center gap-[7px] rounded-[5px] bg-surface pl-[3px] pr-1.5 outline-none animate-[ui-agent-branches-fade_0.3s_ease_both] focus-visible:outline-1 focus-visible:outline-white/40"
            style={{ left: LAYER_X, top: 32 }}
          >
            <Glyph agent={lead} working={leadWorking} paused={!playing} />
            <span className="whitespace-nowrap text-xs font-medium leading-[18px] tabular-nums text-fg">{lead?.name ?? l.lead}</span>
          </button>

          <span
            aria-hidden
            className="absolute top-2 flex h-3.5 -translate-x-1/2 items-center rounded-[4px] bg-[#4fb0fe]/14 light:bg-[#0190fe]/10 px-[5px] text-[10px] font-medium leading-3 tabular-nums text-[#4fb0fe] light:text-[#005bb0] after:absolute after:left-[calc(50%-0.5px)] after:top-[14.5px] after:w-px after:bg-[#4fb0fe]/50 after:h-(--rule-h)"
            style={{ left: nowCardX + 0.5 }}
          >
            {nowLabel}
          </span>
        </div>
      </div>

      {showContext && (
        <div
          role="group"
          aria-label={l.contextWindows}
          className="relative -mt-3.5 h-[126px] rounded-xl border border-white/12 bg-[#242426] light:border-black/8 light:bg-[#f6f6f6] px-4 pt-6 animate-[ui-agent-branches-tray_0.52s_var(--ease-grow)_0.2s_backwards]"
        >
          <div className="flex h-4 items-center justify-between text-[11px] leading-4 tabular-nums">
            <span className="font-medium text-fg-soft">{contextLabel}</span>
            <span className="text-muted">{contextNote ?? l.windowEach(Math.round(contextWindow / 1000))}</span>
          </div>
          <ul className="mt-1.5 grid grid-cols-2 gap-x-6">
            {agents.map((a) => {
              const tokens = tokensAt(a.context, t);
              const idle = tokens === null;
              const text = idle ? "–" : `${Math.round(tokens / 1000)}k`;
              const k = Math.round(contextWindow / 1000);
              return (
                <li
                  key={a.id}
                  className="flex h-[22px] items-center pl-px transition-opacity duration-200"
                  style={{ opacity: idle || (highlight !== null && highlight !== a.id) ? 0.45 : 1 }}
                >
                  <Glyph agent={a} working={isWorking(a.id)} paused={!playing} />
                  <span className="ml-[9px] w-[104px] shrink-0 truncate text-[11.5px] leading-5 tabular-nums text-fg-soft">{a.name}</span>
                  <span aria-hidden className="ml-2 h-[5px] min-w-0 flex-1 overflow-hidden rounded-[3px] bg-white/6">
                    <i
                      className="block h-full rounded-[3px] transition-[width] duration-240 ease-linear"
                      style={{ width: `${idle ? 0 : Math.min(100, ((tokens ?? 0) / contextWindow) * 100)}%`, background: mix(a.color, 70) }}
                    />
                  </span>
                  <span
                    aria-label={l.tokensOf(idle ? "0" : text, k)}
                    className="ml-2 w-[30px] shrink-0 text-right text-[11px] font-medium leading-5 tabular-nums text-fg"
                  >
                    {text}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
