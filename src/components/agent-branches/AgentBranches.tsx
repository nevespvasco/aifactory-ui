import { useEffect, useMemo, useRef, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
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
  /** Pixel-dot avatar: rows of "1"/"0", up to 3x3. Defaults to a 3x2 block. */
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
  /** Note of the context panel when `contextNote` is not set, e.g. "200k window each". */
  windowEach: (thousandTokens: number) => string;
  /** Accessible name of an agent's context bar. */
  contextOf: (name: string) => string;
  /** Value text of a context bar before the agent has any context. */
  notStarted: string;
  /** Value text of a context bar, e.g. "84k of 200k". */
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
  /** Called once each time a run reaches its end. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentBranchesLabels>;
}

const W = 772;
const NOW_X = 751.5;
const LANE_H = 52;
const TRACK_Y = 64;
const SEG_H = 22;
const SEG_GAP = 2.5;
const SPREAD = 6;
const R = 8;
const BG = "#1c1c1e";

const KEYFRAMES = `
@keyframes agent-branches-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
`;

const defaultLabels: AgentBranchesLabels = {
  elapsed: "Elapsed",
  pause: "Pause",
  play: "Play",
  subAgentsAtWork: (n) => `${n} sub-agent${n === 1 ? "" : "s"} at work`,
  leadAtWork: (name) => `${name} at work`,
  lead: "Lead",
  tick: (s) => `−${s}s`,
  timeline: (time, duration, status) => `Timeline at ${time} of ${duration}: ${status}`,
  windowEach: (k) => `${k}k window each`,
  contextOf: (name) => `${name} context`,
  notStarted: "not started",
  tokensOf: (used, k) => `${used} of ${k}k`,
};

const clockText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function tokensAt(frames: [number, number][] | undefined, t: number): number | null {
  if (!frames?.length || t < frames[0][0]) return null;
  for (let i = 1; i < frames.length; i++) {
    const [t0, v0] = frames[i - 1];
    const [t1, v1] = frames[i];
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / Math.max(t1 - t0, 1e-6);
  }
  return frames[frames.length - 1][1];
}

/** 12px pixel-dot avatar. */
function Glyph({ agent, working, dim }: { agent: BranchAgent | undefined; working?: boolean; dim?: boolean }) {
  const rows = agent?.pattern ?? ["111", "111"];
  const top = (12 - (rows.length * 3 + (rows.length - 1) * 1.5)) / 2;
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0" style={{ opacity: dim ? 0.45 : 1 }}>
      {rows.flatMap((row, r) =>
        [...row].map((c, i) =>
          c === "1" ? (
            <rect
              key={`${r}-${i}`}
              x={i * 4.5}
              y={top + r * 4.5}
              width={3}
              height={3}
              rx={1.1}
              fill={agent?.color ?? "#77777d"}
              style={
                working
                  ? { animation: `agent-branches-twinkle 1.2s ease-in-out ${((r * 3 + i) * 0.17) % 1.2}s infinite` }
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
  const mountedAt = useRef(0);
  if (mountedAt.current === 0) mountedAt.current = performance.now();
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
  const laneCount = Math.max(0, ...forks.map((f) => f.lanes.length));
  const height = TRACK_Y + laneCount * LANE_H + 34;

  const run = loop ? Math.floor(clock / duration) : 0;
  const t = loop ? clock - run * duration : Math.min(clock, duration);
  const copies = loop ? [run - 1, run] : [0];
  const x = (sec: number, copy: number) => NOW_X - (clock - (copy * duration + sec)) * pxPerSecond;
  const minX = -80;

  const working = forks.reduce(
    (n, f) =>
      n + f.lanes.filter((l) => l.steps.length && t >= l.steps[0].start && t < l.steps[l.steps.length - 1].end).length,
    0,
  );
  const leadWorking =
    steps.some((s) => t >= s.start && t < s.end) || (working === 0 && !forks.some((f) => t >= f.at && t < f.mergeAt));
  const isWorking = (id: string) =>
    playing &&
    (id === leadId
      ? leadWorking
      : forks.some((f) =>
          f.lanes.some((l) => l.agentId === id && l.steps.length > 0 && t >= l.steps[0].start && t < l.steps[l.steps.length - 1].end),
        ));

  // Fade driven by the clock so it also runs where the document timeline is paused.
  const fadeIn = (clockSec: number, sec: number) => (playing ? Math.min(1, Math.max(0, clockSec / (sec * speed))) : 1);
  const mix = (color: string, pct: number, base = BG) => `color-mix(in srgb, ${color} ${pct}%, ${base})`;

  const segments: ReactNode[] = [];
  const wires: ReactNode[] = [];
  const marks: ReactNode[] = [];
  const labels: ReactNode[] = [];

  const pushStep = (key: string, step: BranchStep, agent: BranchAgent | undefined, cy: number, copy: number) => {
    const abs = copy * duration;
    if (abs + step.start >= clock) return;
    const x1 = x(step.start, copy);
    const active = clock < abs + step.end;
    const x2 = active ? NOW_X - 1.5 : x(step.end, copy) - SEG_GAP;
    if (x2 < minX || x2 - x1 < 1) return;
    const color = agent?.color ?? "#77777d";
    segments.push(
      <div
        key={key}
        title={step.label}
        onClick={agent && onStepSelect ? () => onStepSelect(step, agent) : undefined}
        className={cn(
          "absolute box-border overflow-hidden text-ellipsis whitespace-nowrap rounded-[0.3125rem] border px-[0.375rem] text-xs font-medium leading-5 transition-[filter] duration-150 hover:brightness-125",
          onStepSelect && "cursor-pointer",
        )}
        style={{
          left: x1,
          top: cy - SEG_H / 2,
          width: x2 - x1,
          height: SEG_H,
          paddingInline: x2 - x1 < 18 ? 0 : undefined,
          color: x2 - x1 < 18 ? "transparent" : mix(color, 78, "#ffffff"),
          background: mix(color, 24),
          borderColor: mix(color, 46),
          boxShadow: active ? `inset -2px 0 0 ${mix(color, 85, "#ffffff")}` : undefined,
        }}
      >
        {step.label}
      </div>,
    );
  };

  for (const copy of copies) {
    const abs = copy * duration;
    if (abs > clock) continue;
    const leadColor = lead?.color ?? "#77777d";

    // Lead lane: steps, fork nodes, merge badges and the line that ties them together.
    type Item = { kind: "step" | "fork" | "merge"; from: number; to: number };
    const items: Item[] = [
      ...steps.map((s): Item => ({ kind: "step", from: s.start, to: s.end })),
      ...forks.flatMap((f): Item[] => [
        { kind: "fork", from: f.at, to: f.at },
        { kind: "merge", from: f.mergeAt, to: f.mergeAt },
      ]),
    ].sort((a, b) => a.from - b.from);
    if (loop && items.length) items.push({ ...items[0], from: items[0].from + duration, to: items[0].to + duration });
    for (let i = 1; i < items.length; i++) {
      const a = items[i - 1];
      const b = items[i];
      const xa = x(a.to, copy) + (a.kind === "fork" ? 4 : a.kind === "merge" ? 13 : -SEG_GAP);
      const xb = x(b.from, copy) - (b.kind === "merge" ? 13 : 0);
      if (xb < minX || xb <= xa) continue;
      const solid = (a.kind === "step" && b.kind === "fork") || (a.kind === "merge" && b.kind === "step");
      wires.push(
        <line
          key={`lead-${copy}-${i}`}
          x1={Math.max(xa, minX)}
          x2={xb}
          y1={TRACK_Y}
          y2={TRACK_Y}
          stroke={mix(leadColor, 62)}
          strokeWidth={1.25}
          strokeDasharray={solid ? undefined : "3 3"}
        />,
      );
    }
    steps.forEach((s, i) => pushStep(`lead-${copy}-${i}`, s, lead, TRACK_Y, copy));

    forks.forEach((f, fi) => {
      const fx = x(f.at, copy);
      const mx = x(f.mergeAt, copy);
      const n = f.lanes.length;
      f.lanes.forEach((lane, li) => {
        if (!lane.steps.length) return;
        const agent = agentById.get(lane.agentId);
        const color = agent?.color ?? "#77777d";
        const cy = TRACK_Y + (li + 1) * LANE_H;
        const sx = x(lane.steps[0].start, copy);
        const ex = x(lane.steps[lane.steps.length - 1].end, copy) - SEG_GAP;
        const vx = fx + (n - 1 - li) * SPREAD;
        const wx = mx - (n - 1 - li) * SPREAD;
        const stroke = mix(color, 70);
        if (sx > minX)
          wires.push(
            <path
              key={`out-${copy}-${fi}-${li}`}
              d={`M${vx} ${TRACK_Y} V${cy - R} Q${vx} ${cy} ${vx + R} ${cy} H${sx}`}
              fill="none"
              stroke={stroke}
              strokeWidth={1.25}
            />,
          );
        if (wx > minX) {
          const turn = Math.max(ex, wx - R);
          wires.push(
            <g key={`in-${copy}-${fi}-${li}`} fill="none" stroke={stroke} strokeWidth={1.25}>
              {turn > ex && <line x1={Math.max(ex, minX)} x2={turn} y1={cy} y2={cy} strokeDasharray="3 3" />}
              <path d={`M${turn} ${cy} Q${wx} ${cy} ${wx} ${cy - R} V${TRACK_Y}`} />
            </g>,
          );
        }
        lane.steps.forEach((s, si) => pushStep(`s-${copy}-${fi}-${li}-${si}`, s, agent, cy, copy));
        if (sx > minX && abs + lane.steps[0].start - 1.5 < clock)
          labels.push(
            <div
              key={`l-${copy}-${fi}-${li}`}
              className="absolute flex h-4 items-center gap-[0.4375rem] whitespace-nowrap text-xs font-medium text-fg"
              style={{ left: sx + 21, top: cy - 23.5 - 8, opacity: fadeIn(clock - (abs + lane.steps[0].start - 1.5), 0.5) }}
            >
              <Glyph agent={agent} working={playing && clock < abs + lane.steps[lane.steps.length - 1].end} />
              {agent?.name}
            </div>,
          );
      });
      if (fx > minX)
        marks.push(
          <circle key={`f-${copy}-${fi}`} cx={fx} cy={TRACK_Y - 6} r={3.5} fill={BG} stroke={mix(leadColor, 85)} strokeWidth={1.5} />,
        );
      if (mx > minX && abs + f.mergeAt <= clock)
        labels.push(
          <div
            key={`m-${copy}-${fi}`}
            className="absolute flex h-3.5 w-[1.6875rem] items-center justify-center rounded-[0.25rem] text-[0.6875rem] font-medium tabular-nums"
            style={{
              left: mx - 13.5,
              top: TRACK_Y - 13.5,
              background: mix(leadColor, 19),
              color: mix(leadColor, 78, "#ffffff"),
              opacity: fadeIn(clock - (abs + f.mergeAt), 0.25),
            }}
          >
            {n}/{n}
          </div>,
        );
    });
  }

  const rows = Math.ceil(agents.length / 2);
  const trayH = 45 + rows * 22;
  // Opens with the clock (not a CSS animation) so it also runs where the document timeline is paused.
  const trayP = playing ? Math.min(1, Math.max(0, (performance.now() - mountedAt.current - 300) / 450)) : 1;
  const trayOpen = 1 - Math.pow(1 - trayP, 3);
  const toggle = () => setPlaying(!playingRaw);
  const status = (formatStatus ?? ((n: number, ld: BranchAgent | undefined) => (n > 0 ? l.subAgentsAtWork(n) : l.leadAtWork(ld?.name ?? l.lead))))(working, lead);

  return (
    <div {...props} ref={fit.ref} className={cn("relative", className)} style={{ width: W, ...props.style, ...fit.style }}>
      <style>{KEYFRAMES}</style>
      <section
        aria-label={typeof title === "string" ? title : undefined}
        className="relative z-10 overflow-hidden rounded-[0.875rem] border border-white/[0.05] bg-[#1c1c1e] shadow-card"
      >
        <header className="flex h-[3.125rem] items-center border-b border-line pl-[1.0625rem] pr-[0.8125rem]">
          <svg aria-hidden viewBox="0 0 24 24" className="size-3.5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <line x1="6" x2="6" y1="3" y2="15" />
            <circle cx="18" cy="6" r="3" />
            <circle cx="6" cy="18" r="3" />
            <path d="M18 9a9 9 0 0 1-9 9" />
          </svg>
          <h3 className="ml-2.5 text-[0.8125rem] font-medium text-fg">{title}</h3>
          <span
            aria-hidden
            className={cn("ml-2.5 size-[0.5625rem] rounded-full border-[1.5px] border-[#2a3f5c] border-t-[#4a94e8]", playing && "animate-spin")}
          />
          <span role="status" className="ml-[0.4375rem] text-[0.78125rem] text-muted">
            {status}
          </span>
          <span
            role="timer"
            aria-label={l.elapsed}
            className="ml-auto rounded-md bg-[#2a2a2d] px-[0.4375rem] text-xs leading-[1.125rem] tabular-nums text-fg-soft"
          >
            {clockText(t)} / {clockText(duration)}
          </span>
          <button
            type="button"
            aria-label={playing ? l.pause : l.play}
            aria-pressed={!playing}
            onClick={toggle}
            className="ml-2.5 flex size-6 items-center justify-center rounded-md text-muted transition-colors duration-150 ease-out-quint hover:bg-hover hover:text-fg"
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
          aria-label={l.timeline(clockText(t), clockText(duration), status)}
          className="relative"
          style={{ height }}
        >
          {/* Axis */}
          {ticks.map((s) => {
            const tx = NOW_X - s * pxPerSecond;
            return (
              <div key={s} aria-hidden>
                <span className="absolute top-[0.4375rem] -translate-x-1/2 text-[0.6875rem] leading-4 tabular-nums text-subtle" style={{ left: tx }}>
                  {l.tick(s)}
                </span>
                <span
                  className="absolute w-px bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.09)_0_1px,transparent_1px_3px)]"
                  style={{ left: tx, top: 30, bottom: 16 }}
                />
              </div>
            );
          })}
          {Array.from({ length: laneCount }, (_, i) => (
            <span key={i} aria-hidden className="absolute inset-x-0 h-px bg-line" style={{ top: TRACK_Y + 17.5 + i * LANE_H }} />
          ))}

          {/* Moving layer: clipped at the now line, fading out on the left */}
          <div
            aria-hidden={false}
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{
              width: NOW_X + 0.5,
              maskImage: "linear-gradient(to right, transparent 18px, #000 66px)",
              WebkitMaskImage: "linear-gradient(to right, transparent 18px, #000 66px)",
            }}
          >
            <svg aria-hidden width={NOW_X + 1} height={height} className="absolute left-0 top-0">
              {wires}
            </svg>
            {segments}
            <svg aria-hidden width={NOW_X + 1} height={height} className="pointer-events-none absolute left-0 top-0">
              {marks}
            </svg>
            {labels}
          </div>

          {/* Lead label stays put */}
          <div
            className="absolute left-[1.375rem] flex h-4 items-center gap-[0.4375rem] text-xs font-medium text-fg"
            style={{ top: TRACK_Y - 23.5 - 8, opacity: playing ? Math.min(1, (performance.now() - mountedAt.current) / 500) : 1 }}
          >
            <Glyph agent={lead} working={isWorking(leadId)} />
            {lead?.name}
          </div>

          {/* Now marker */}
          <span aria-hidden className="absolute w-px bg-[#2f6db5]" style={{ left: NOW_X, top: 22, bottom: 16 }} />
          <span
            aria-hidden
            className="absolute top-2 flex h-[0.8125rem] -translate-x-1/2 items-center rounded-[0.25rem] bg-[#1c3350] px-[0.3125rem] text-[0.6875rem] font-medium text-[#6ab0f7]"
            style={{ left: NOW_X }}
          >
            {nowLabel}
          </span>
        </div>
      </section>

      {showContext && (
        <section
          aria-label={contextLabel}
          className="relative -mt-3.5 overflow-hidden rounded-b-[0.875rem] border border-white/[0.12] bg-[#242426]"
          style={{ height: (trayH + 14) * trayOpen + 2 * (1 - trayOpen) }}
        >
          <div className="absolute inset-x-0 bottom-0 px-4 pt-0.5" style={{ height: trayH }}>
            <div className="flex h-[1.9375rem] items-center justify-between pt-1 text-[0.6875rem]">
              <span className="text-muted">{contextLabel}</span>
              <span className="text-subtle">{contextNote ?? l.windowEach(Math.round(contextWindow / 1000))}</span>
            </div>
            <ul className="grid grid-cols-2 gap-x-6">
              {agents.map((a) => {
                const tokens = tokensAt(a.context, t);
                const idle = tokens === null;
                const text = idle ? "–" : `${Math.round(tokens / 1000)}k`;
                return (
                  <li key={a.id} className="flex h-[1.375rem] items-center text-[0.71875rem]">
                    <Glyph agent={a} working={isWorking(a.id)} dim={idle} />
                    <span className={cn("ml-2.5 w-[6.875rem] shrink-0 truncate transition-colors duration-300", idle ? "text-subtle" : "text-muted")}>{a.name}</span>
                    <span
                      role="meter"
                      aria-label={l.contextOf(a.name)}
                      aria-valuemin={0}
                      aria-valuemax={contextWindow}
                      aria-valuenow={Math.round(tokens ?? 0)}
                      aria-valuetext={idle ? l.notStarted : l.tokensOf(text, Math.round(contextWindow / 1000))}
                      className={cn("h-[0.3125rem] min-w-0 flex-1 overflow-hidden rounded-full bg-[#2e2e31] transition-opacity duration-300", idle && "opacity-45")}
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: idle ? 0 : `max(4px, ${Math.min(100, ((tokens ?? 0) / contextWindow) * 100)}%)`,
                          background: mix(a.color, 82),
                        }}
                      />
                    </span>
                    <span className={cn("w-[2.375rem] shrink-0 text-right font-medium tabular-nums transition-colors duration-300", idle ? "text-subtle" : "text-fg")}>{text}</span>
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
