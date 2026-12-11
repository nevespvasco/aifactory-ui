import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** A 3x3 dot-matrix glyph, read row by row: "1" = dot, anything else = empty (e.g. "101010101"). */
export type SwimlaneGlyph = string;

export interface SwimlaneAgent {
  /** Unique id, referenced by `SwimlaneStep.lane`. */
  id: string;
  /** Lane name (e.g. "Planner"). */
  name: string;
  /** Muted role under the name; truncated to the label column. */
  role?: string;
  /** Agent colour: lane glyph, active step tint, incoming edges, done check. */
  color: string;
  /** 3x3 dot-matrix glyph shown while idle. Becomes a full twinkling grid while the agent works. */
  glyph?: SwimlaneGlyph;
  /** Custom lane mark (e.g. a brand logo); replaces the glyph. */
  icon?: ReactNode;
}

export type SwimlaneStepKind = "start" | "task" | "gate" | "end";

export interface SwimlaneStep {
  /** Unique id, referenced by edges. */
  id: string;
  /** Agent id of the lane the step sits in. */
  lane: string;
  /** `start` / `end` render as rings, `gate` as a diamond with a label pill, `task` as a card. */
  kind?: SwimlaneStepKind;
  /** Task / gate copy. Tasks clamp to two lines. */
  label?: string;
  /** Left edge of the step inside the lanes area, in px (lane labels occupy the first ~118px). */
  x: number;
  /** Seconds the step stays active once its inputs are done (tasks, and gates without approval). */
  duration?: number;
  /** Gate only: wait for the user to approve instead of passing after `duration`. */
  requiresApproval?: boolean;
}

export interface SwimlaneEdge {
  /** Source step id. */
  from: string;
  /** Target step id. The target starts once every incoming edge's source is done. */
  to: string;
  /** X (inside the lanes area) of the vertical segment. Defaults to 5px after the source. */
  bendX?: number;
}

/** Every UI text of the run view that is not a prop of its own (`formatProgress`, `runningLabel`, `waitingLabel`, `doneLabel`). */
export interface HandoffSwimlanesLabels {
  /** Screen-reader suffix after the label of a finished task (keep the leading space). */
  stepDone: string;
}

export interface HandoffSwimlanesProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title: string;
  /** One lane per agent, top to bottom. */
  agents: SwimlaneAgent[];
  /** Steps placed on the lanes. */
  steps: SwimlaneStep[];
  /** Hand-offs between steps (drawn as orthogonal connectors). */
  edges: SwimlaneEdge[];
  /** Start the clock on mount (initial value of `playing` when uncontrolled; a later change of `autoPlay` resyncs it). */
  autoPlay?: boolean;
  /** Controlled playing state. */
  playing?: boolean;
  /** Called when the clock starts or stops (an approval resumes it). */
  onPlayingChange?: (playing: boolean) => void;
  /** Controlled clock position in seconds. The clock still ticks: feed `onTimeChange` back into it. */
  time?: number;
  /** Called with the new clock position (seconds) on every tick. */
  onTimeChange?: (time: number) => void;
  /** Clock position (seconds) to start from when `time` is not controlled. */
  initialTime?: number;
  /** Playback speed multiplier. */
  speed?: number;
  /** Progress copy; receives completed and total step counts. */
  formatProgress?: (done: number, total: number) => string;
  /** Badge copy while steps are running. */
  runningLabel?: string;
  /** Badge copy while a gate waits for approval and nothing else runs. */
  waitingLabel?: string;
  /** Badge copy once every step is done. */
  doneLabel?: string;
  /** Gate ids that start out approved (they pass as soon as they are reached). */
  approvedGates?: string[];
  /** Time each approved gate was approved at, by step id (controlled). Pair with `onApprovalsChange`. */
  approvals?: Record<string, number>;
  /** Approvals when uncontrolled; defaults to `approvedGates` at time 0. */
  defaultApprovals?: Record<string, number>;
  /** Called with the full record when a gate is approved. */
  onApprovalsChange?: (approvals: Record<string, number>) => void;
  /** Called when a step completes. */
  onStepComplete?: (stepId: string, step: SwimlaneStep) => void;
  /** Called when a gate is approved by the user (never by the demo clock). */
  onApprove?: (stepId: string, step: SwimlaneStep) => void;
  /** Called when the end step is reached. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<HandoffSwimlanesLabels>;
}

const defaultLabels: HandoffSwimlanesLabels = {
  stepDone: " (done)",
};

/* Geometry (px). */
const LANE_H = 59.25;
const NODE_W = 94;
const NODE_H = 40;
const RING_R = 8;
const DIAMOND = 23; // diagonal
const ARROW = 6;
const EDGE_DRAW = 0.3;
const REVEAL_DELAY = 0.13;
const REVEAL_PER_PX = 0.0007;

const DASH = "#47474a";
const DONE_EDGE = "#58585b";
const PORT_IDLE = "#5c5c60";

type State = "hidden" | "pending" | "active" | "done";
interface Timing {
  reveal: number;
  start: number;
  done: number;
}

function schedule(
  steps: SwimlaneStep[],
  edges: SwimlaneEdge[],
  approvals: Record<string, number>,
): Record<string, Timing> {
  const out: Record<string, Timing> = {};
  const minX = Math.min(...steps.map((s) => s.x));
  const pending = [...steps];
  let guard = steps.length * steps.length + 1;
  while (pending.length && guard-- > 0) {
    const s = pending.shift()!;
    const deps = edges.filter((e) => e.to === s.id).map((e) => e.from);
    if (deps.some((d) => !out[d] && steps.some((x) => x.id === d))) {
      pending.push(s);
      continue;
    }
    const reveal = REVEAL_DELAY + (s.x - minX) * REVEAL_PER_PX;
    const ready = Math.max(reveal, ...deps.map((d) => out[d]?.done ?? 0));
    const kind = s.kind ?? "task";
    let done: number;
    if (kind === "start" || kind === "end") done = ready;
    else if (kind === "gate" && s.requiresApproval)
      done = approvals[s.id] != null && Number.isFinite(ready) ? Math.max(ready, approvals[s.id]) : Infinity;
    else done = ready + (s.duration ?? 2);
    out[s.id] = { reveal, start: ready, done };
  }
  return out;
}

const stateAt = (t: Timing | undefined, time: number): State =>
  !t || time < t.reveal ? "hidden" : time < t.start ? "pending" : time < t.done ? "active" : "done";

/** 3x3 dot matrix; `twinkle` lights the full grid with staggered pulsing dots. */
function Glyph({
  pattern,
  color,
  twinkle,
  dot = 3,
  gap = 1.5,
}: {
  pattern: SwimlaneGlyph;
  color: string;
  twinkle?: boolean;
  dot?: number;
  gap?: number;
}) {
  const pitch = dot + gap;
  const box = pitch * 3 - gap;
  const cells = twinkle ? "111111111" : pattern;
  return (
    <svg aria-hidden width={box} height={box} viewBox={`0 0 ${box} ${box}`} className="shrink-0">
      {cells.split("").map((c, i) =>
        c === "1" ? (
          <rect
            key={i}
            x={(i % 3) * pitch}
            y={Math.floor(i / 3) * pitch}
            width={dot}
            height={dot}
            rx={dot / 2}
            fill={color}
            className={twinkle ? "animate-pulse-soft" : undefined}
            style={
              twinkle
                ? { animationDuration: `${0.9 + ((i * 5) % 7) * 0.12}s`, animationDelay: `${((i * 7) % 9) * -0.17}s` }
                : undefined
            }
          />
        ) : null,
      )}
    </svg>
  );
}

function edgePath(sx: number, sy: number, tx: number, ty: number, bx: number) {
  if (Math.abs(ty - sy) < 0.5) return `M${sx} ${sy}H${tx}`;
  const d = ty > sy ? 1 : -1;
  const r = Math.min(4, Math.abs(ty - sy) / 2, Math.max(0, bx - sx), Math.max(0, tx - bx));
  return `M${sx} ${sy}H${bx - r}Q${bx} ${sy} ${bx} ${sy + d * r}V${ty - d * r}Q${bx} ${ty} ${bx + r} ${ty}H${tx}`;
}

/** Swimlane run view: agents as lanes, steps hand off work along orthogonal connectors as the run plays. */
export function HandoffSwimlanes({
  title,
  agents,
  steps,
  edges,
  autoPlay = true,
  playing: playingProp,
  onPlayingChange,
  time: timeProp,
  onTimeChange,
  initialTime = 0,
  speed = 1,
  formatProgress = (d, n) => `${d} of ${n}`,
  runningLabel = "Running",
  waitingLabel = "Waiting",
  doneLabel = "Done",
  approvedGates,
  approvals: approvalsProp,
  defaultApprovals,
  onApprovalsChange,
  onStepComplete,
  onApprove,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: HandoffSwimlanesProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const uid = useId().replace(/:/g, "");
  const [time, setTime] = useControllableState<number>({ value: timeProp, defaultValue: initialTime, onChange: onTimeChange });
  const [approvals, setApprovals] = useControllableState<Record<string, number>>({
    value: approvalsProp,
    defaultValue: defaultApprovals ?? Object.fromEntries((approvedGates ?? []).map((id) => [id, 0])),
    onChange: onApprovalsChange,
  });
  const timing = useMemo(() => schedule(steps, edges, approvals), [steps, edges, approvals]);
  const endAt = Math.max(...steps.map((s) => timing[s.id]?.done ?? Infinity));
  const finished = time >= endAt;
  const waitingForUser = steps.some(
    (s) => s.kind === "gate" && s.requiresApproval && stateAt(timing[s.id], time) === "active",
  );
  const activeTask = steps.some(
    (s) => !(s.kind === "gate" && s.requiresApproval) && stateAt(timing[s.id], time) === "active",
  );
  // The clock only runs while something is still scheduled (it idles on a gate awaiting approval).
  const hasFuture = steps.some((s) => {
    const t = timing[s.id];
    return t && [t.reveal, t.start + EDGE_DRAW, t.done].some((v) => Number.isFinite(v) && v > time);
  });
  const [playing, setPlaying] = useControllableState<boolean>({ value: playingProp, defaultValue: autoPlay, onChange: onPlayingChange });
  const running = playing && hasFuture;

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = ((now - last) / 1000) * speed;
      last = now;
      setTime((t) => t + dt);
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [running, speed]);

  useEffect(() => {
    if (playingProp === undefined) setPlaying(autoPlay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay]);

  // Fire completion callbacks for steps that crossed their done time since the last tick.
  const prevTime = useRef(time);
  const cbs = useRef({ onStepComplete, onComplete });
  cbs.current = { onStepComplete, onComplete };
  useEffect(() => {
    const from = prevTime.current;
    prevTime.current = time;
    for (const s of steps) {
      const d = timing[s.id]?.done;
      if (d == null || !(d > from && d <= time)) continue;
      if (s.kind === "end") cbs.current.onComplete?.();
      else if (s.kind !== "start") cbs.current.onStepComplete?.(s.id, s);
    }
  }, [time, steps, timing]);

  const approve = useCallback(
    (step: SwimlaneStep) => {
      setApprovals((a) => ({ ...a, [step.id]: time }));
      setPlaying(true);
      onApprove?.(step.id, step);
    },
    [time, onApprove, setPlaying],
  );

  const laneIndex = useMemo(() => new Map(agents.map((a, i) => [a.id, i])), [agents]);
  const agentOf = (s: SwimlaneStep) => agents[laneIndex.get(s.lane) ?? 0];
  const cy = (s: SwimlaneStep) => (laneIndex.get(s.lane) ?? 0) * LANE_H + LANE_H / 2;
  const byId = useMemo(() => new Map(steps.map((s) => [s.id, s])), [steps]);
  const stateOf = (id: string) => stateAt(timing[id], time);

  const counted = steps.filter((s) => s.kind !== "start" && s.kind !== "end");
  const doneCount = counted.filter((s) => stateOf(s.id) === "done").length;
  const busyLanes = new Set(
    steps.filter((s) => (s.kind ?? "task") === "task" && stateOf(s.id) === "active").map((s) => s.lane),
  );

  const outX = (s: SwimlaneStep) =>
    s.kind === "start" || s.kind === "end" ? s.x + RING_R * 2 : s.kind === "gate" ? s.x + DIAMOND : s.x + NODE_W;
  const inX = (s: SwimlaneStep) => (s.kind === "gate" ? s.x - 1.5 : s.x);

  const badge = finished ? doneLabel : waitingForUser && !activeTask ? waitingLabel : runningLabel;
  const lanesH = agents.length * LANE_H;

  return (
    <section
      {...props}
      aria-label={title}
      className={cn(
        "@container w-[50.3125rem] max-w-full overflow-x-auto rounded-2xl border border-line bg-surface px-[1.125rem] pb-[0.8125rem] shadow-card",
        className,
      )}
    >
      <header className="flex h-12 items-center justify-between border-b border-line pt-[0.125rem] @max-[46rem]:min-w-[47.9375rem]">
        <h3 className="m-0 truncate text-[0.8125rem] font-medium leading-5 text-white">{title}</h3>
        <div className="flex items-center gap-2.5">
          <span className="text-[0.75rem] leading-5 tabular-nums text-[#8c8c8e]" aria-live="polite">
            {formatProgress(doneCount, counted.length)}
          </span>
          <span
            className={cn(
              "inline-flex h-5 items-center gap-[0.3125rem] rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem] leading-5",
              finished ? "bg-success-bg text-success" : "bg-[#232b3e] text-[#8fadf5]",
            )}
          >
            <span
              aria-hidden
              className={cn("size-[0.3125rem] rounded-full bg-current", !finished && !reduce && "animate-pulse-soft")}
            />
            {badge}
          </span>
        </div>
      </header>

      <div className="relative @max-[46rem]:min-w-[47.9375rem]" style={{ height: lanesH }}>
        {agents.map((a, i) => (
          <div
            key={a.id}
            className={cn("flex items-center gap-[0.59375rem] pl-[0.21875rem]", i > 0 && "border-t border-line")}
            style={{ height: LANE_H }}
          >
            <span className="grid w-3 shrink-0 place-items-center">
              {a.icon ?? (
                <Glyph
                  pattern={a.glyph ?? "111111111"}
                  color={a.color}
                  twinkle={busyLanes.has(a.id) && !reduce}
                />
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="max-w-[4.875rem] truncate text-[0.75rem] font-medium leading-[1.0625rem] text-fg">{a.name}</span>
              {a.role && (
                <span className="max-w-[4.875rem] truncate text-[0.75rem] leading-[1.0625rem] text-[#87878c]">{a.role}</span>
              )}
            </span>
          </div>
        ))}

        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible"
          width="100%"
          height={lanesH}
          style={{ opacity: time > 0 || !autoPlay ? 1 : 0, transition: "opacity .2s" }}
        >
          <defs>
            <linearGradient id={`${uid}-hl`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" stopOpacity="1" />
            </linearGradient>
          </defs>
          {edges.map((e) => {
            const s = byId.get(e.from);
            const t = byId.get(e.to);
            if (!s || !t) return null;
            const sx = outX(s);
            const sy = cy(s);
            const tx = inX(t) - ARROW;
            const ty = cy(t);
            const bx = e.bendX ?? sx + 5;
            const d = edgePath(sx, sy, tx, ty, bx);
            const ts = stateOf(t.id);
            const tColor = agentOf(t).color;
            const tTiming = timing[t.id];
            const draw = ts === "active" ? Math.min(1, Math.max(0, (time - tTiming.start) / EDGE_DRAW)) : 1;
            const arrow = `M${tx} ${ty - 3}L${tx + ARROW} ${ty}L${tx} ${ty + 3}Z`;
            const arrowShown = stateOf(t.id) !== "hidden";
            return (
              <g key={`${e.from}-${e.to}`}>
                {ts === "active" ? (
                  <>
                    <path d={d} fill="none" stroke={DASH} strokeWidth={1} strokeDasharray="4 3" />
                    <path
                      d={d}
                      pathLength={1}
                      fill="none"
                      stroke={tColor}
                      strokeOpacity={0.62}
                      strokeWidth={1.5}
                      strokeDasharray={`${draw} 1`}
                      strokeLinecap="round"
                    />
                    {draw >= 1 && !reduce && (
                      <path
                        d={d}
                        pathLength={100}
                        fill="none"
                        stroke={tColor}
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeDasharray="18 82"
                        style={{ animation: "hs-travel 0.72s linear infinite" }}
                      />
                    )}
                    <path d={arrow} fill={tColor} opacity={draw >= 1 ? 1 : 0.4} />
                  </>
                ) : ts === "done" ? (
                  <>
                    <path d={d} fill="none" stroke={DONE_EDGE} strokeWidth={1.25} />
                    <path d={arrow} fill={DONE_EDGE} />
                  </>
                ) : (
                  <>
                    <path d={d} fill="none" stroke={DASH} strokeWidth={1} strokeDasharray="4 3" />
                    <path
                      d={arrow}
                      fill={DASH}
                      style={{ opacity: arrowShown ? 1 : 0, transition: "opacity .15s" }}
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {steps.map((s) => {
          const kind = s.kind ?? "task";
          if (kind === "start" || kind === "end") return null;
          const st = stateOf(s.id);
          const a = agentOf(s);
          const y = cy(s);
          if (kind === "gate") {
            const cx = s.x + DIAMOND / 2;
            const waiting = st === "active" && s.requiresApproval;
            const side = DIAMOND / Math.SQRT2;
            const Tag = waiting ? "button" : "div";
            return (
              <Tag
                key={s.id}
                type={waiting ? "button" : undefined}
                onClick={waiting ? () => approve(s) : undefined}
                aria-label={waiting ? s.label : undefined}
                className={cn(
                  "group absolute flex flex-col items-center border-0 bg-transparent p-0 transition-opacity duration-150",
                  waiting && "cursor-pointer",
                  st === "hidden" ? "opacity-0" : "opacity-100",
                )}
                style={{ left: cx - 50, top: y - side / 2 - 2.5, width: 100 }}
              >
                <span
                  className={cn(
                    "mt-[0.15625rem] block rotate-45 rounded-[0.1875rem] transition-colors duration-200",
                    st === "done" ? "bg-[#4a4a4d]" : "bg-[#2c2c2e]",
                    waiting && "animate-pulse-soft",
                  )}
                  style={{
                    width: side,
                    height: side,
                    boxShadow: waiting ? `0 0 0 1px ${a.color}` : undefined,
                  }}
                />
                {s.label && (
                  <span
                    className={cn(
                      "mt-[0.1875rem] whitespace-nowrap rounded-[0.3125rem] px-[0.3125rem] text-[0.6875rem] leading-[1.125rem] transition-colors",
                      waiting
                        ? "bg-raised text-fg group-hover:bg-hover"
                        : st === "done"
                          ? "bg-[#2f2f31] text-fg-soft"
                          : "bg-[#2f2f31] text-[#969698]",
                    )}
                  >
                    {st === "done" && <Check aria-hidden className="mr-1 inline size-3 align-[-0.125rem] text-success" />}
                    {s.label}
                  </span>
                )}
              </Tag>
            );
          }
          const active = st === "active";
          const done = st === "done";
          const style: CSSProperties = {
            left: s.x,
            top: y - NODE_H / 2,
            width: NODE_W,
            height: NODE_H,
          };
          if (active) {
            style.borderColor = `color-mix(in srgb, ${a.color} 62%, transparent)`;
            style.backgroundImage = `linear-gradient(115deg, #2a2a2d 0%, color-mix(in srgb, ${a.color} 13%, #29292c) 55%, color-mix(in srgb, ${a.color} 7%, #29292c) 100%)`;
            style.boxShadow = `0 0 14px -4px color-mix(in srgb, ${a.color} 45%, transparent)`;
          }
          return (
            <div
              key={s.id}
              aria-current={active ? "step" : undefined}
              className={cn(
                "absolute overflow-hidden rounded-lg border px-2.5 py-[0.3125rem] text-[0.71875rem] leading-[0.875rem] transition-[opacity,border-color,background-color,color,transform] duration-200 ease-out-quint",
                st === "hidden" && "scale-[0.97] opacity-0",
                !active && "border-transparent",
                st === "pending" && "bg-[#2c2c2e] text-[#949497]",
                active && "text-white",
                done && "bg-[linear-gradient(115deg,#2b2b2e,#2e2f34)] text-[#b9b9c2]",
              )}
              style={style}
            >
              {active && !reduce && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage: `radial-gradient(60px 40px at var(--hs-x, 30%) 100%, color-mix(in srgb, ${a.color} 22%, transparent), transparent)`,
                    animation: "hs-glow 1.8s ease-in-out infinite",
                  }}
                />
              )}
              <span className="relative line-clamp-2 break-words">
                {active && (
                  <span className="mr-[0.3125rem] inline-block align-[-0.5px]">
                    <Glyph pattern="111111111" color={a.color} twinkle={!reduce} dot={2.4} gap={1.2} />
                  </span>
                )}
                {done && (
                  <Check
                    aria-hidden
                    strokeWidth={2}
                    className="mr-[0.3125rem] inline-block size-3 align-[-1.5px]"
                    style={{ color: a.color }}
                  />
                )}
                {s.label}
                {done && <span className="sr-only">{text.stepDone}</span>}
              </span>
            </div>
          );
        })}
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height={lanesH}>
          {/* Start / end rings and task out-ports. */}
          {steps.map((s) => {
            const st = stateOf(s.id);
            const vis: CSSProperties = { opacity: st === "hidden" ? 0 : 1, transition: "opacity .12s" };
            if (s.kind === "start" || s.kind === "end") {
              const end = s.kind === "end";
              return (
                <circle
                  key={s.id}
                  cx={s.x + RING_R}
                  cy={cy(s)}
                  r={end ? RING_R - 0.75 : RING_R - 0.25}
                  fill={end ? "#2c2c2e" : "#262628"}
                  stroke={end && st === "done" ? "var(--color-success)" : end ? "#4f4f52" : "#717174"}
                  strokeWidth={end ? 2.75 : 1.5}
                  style={vis}
                />
              );
            }
            if ((s.kind ?? "task") !== "task") return null;
            const live = edges.find((e) => e.from === s.id && stateOf(e.to) === "active");
            const port = live ? agentOf(byId.get(live.to)!).color : PORT_IDLE;
            return (
              <circle
                key={s.id}
                cx={s.x + NODE_W}
                cy={cy(s)}
                r={3}
                fill="var(--color-surface)"
                stroke={port}
                strokeWidth={1.25}
                style={vis}
              />
            );
          })}
        </svg>
      </div>
      <style>{`
@keyframes hs-travel { from { stroke-dashoffset: 18; } to { stroke-dashoffset: -82; } }
@property --hs-x { syntax: "<percentage>"; inherits: false; initial-value: 30%; }
@keyframes hs-glow { 0%, 100% { --hs-x: 10%; opacity: .55; } 50% { --hs-x: 90%; opacity: 1; } }
`}</style>
    </section>
  );
}
