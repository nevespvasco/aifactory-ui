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
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** A 3x3 dot-matrix glyph, read row by row: "1" = dot, anything else = empty (e.g. "101010101"). */
export type SwimlaneGlyph = string;

export type SwimlaneAgentKind = "person" | "agent" | "tool";

export interface SwimlaneAgent {
  /** Unique id, referenced by `SwimlaneStep.lane`. */
  id: string;
  /** Lane name (e.g. "Planner"). */
  name: string;
  /** Muted role under the name; truncated to the label column. */
  role?: string;
  /** Agent colour (any CSS colour, alpha allowed): lane glyph, active step tint, incoming edges, done check. */
  color: string;
  /** 3x3 dot-matrix glyph shown while idle. Becomes a full twinkling grid while the agent works. */
  glyph?: SwimlaneGlyph;
  /** Custom lane mark (e.g. a brand logo, drawn in the text colour); replaces the glyph. */
  icon?: ReactNode;
  /** Colour in the light theme (any CSS colour); defaults to `color`. */
  lightColor?: string;
  /** What the lane is, shown in its detail panel. Defaults to `agent`. */
  kind?: SwimlaneAgentKind;
  /** One or two sentences shown in the detail panel. */
  description?: string;
}

export type SwimlaneStepKind = "start" | "task" | "gate" | "end";

export interface SwimlaneStep {
  /** Unique id, referenced by edges. */
  id: string;
  /** Agent id of the lane the step sits in. */
  lane: string;
  /** `start` / `end` render as rings, `gate` as a diamond with a label pill, `task` as a card. */
  kind?: SwimlaneStepKind;
  /** Task / gate copy; for `start` / `end` the name used in the accessible label (defaults to the title / "Shipped"). */
  label?: string;
  /** Left edge of the step inside the lanes area, in px (lane labels occupy the first ~118px). */
  x: number;
  /** Task only: one or two sentences shown in its detail panel. */
  description?: string;
  /** Seconds the step stays active once its inputs are done (tasks, and gates without approval). */
  duration?: number;
  /** Gate only: wait for the user to approve instead of passing after `duration`. */
  requiresApproval?: boolean;
  /** Task only: real time the step took (seconds), shown as a chip in its detail panel once done. */
  elapsed?: number;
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
  /** Unused since step buttons announce their status in their label; kept so existing overrides still type-check. */
  stepDone: string;
  /** Detail panel: kind chip of a task. */
  task: string;
  /** Name of the start step. */
  start: string;
  /** Name of the end step. */
  end: string;
  /** Default name of the end step. */
  shipped: string;
  /** Status of a step that has not started. */
  queued: string;
  /** Detail panel: lane kinds. */
  kindPerson: string;
  kindAgent: string;
  kindTool: string;
  /** Detail panel: an agent that works / does not. */
  working: string;
  idle: string;
  /** Detail panel: stats. */
  tasks: string;
  handedToIt: string;
  handedOn: string;
  /** Step panel: the steps a hand-off goes to / comes from. */
  to: string;
  from: string;
  /** Close button of a panel. */
  close: string;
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
  /** Lane button copy for its task count ("1 task"). */
  formatTaskCount?: (count: number) => string;
  /** Step panel copy for a done task's `elapsed` seconds ("14s"). */
  formatElapsed?: (seconds: number) => string;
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
  /** Lane whose detail panel is open (controlled); `null` closes it. */
  selectedAgent?: string | null;
  /** Lane whose detail panel starts open when uncontrolled. */
  defaultSelectedAgent?: string | null;
  /** Called when a lane panel opens or closes. */
  onSelectedAgentChange?: (agentId: string | null) => void;
  /** Start / end step whose panel is open (controlled); `null` closes it. */
  selectedStep?: string | null;
  /** Step whose panel starts open when uncontrolled. */
  defaultSelectedStep?: string | null;
  /** Called when a step panel opens or closes. */
  onSelectedStepChange?: (stepId: string | null) => void;
  /** Play the staggered entrance of the steps, ports and arrows on mount (off by default). */
  entrance?: boolean;
  /** Override any UI text. */
  labels?: Partial<HandoffSwimlanesLabels>;
}

const defaultLabels: HandoffSwimlanesLabels = {
  stepDone: " (done)",
  task: "Task",
  start: "Start",
  end: "End",
  shipped: "Shipped",
  queued: "Queued",
  kindPerson: "Person",
  kindAgent: "Agent",
  kindTool: "Tool",
  working: "Working",
  idle: "Idle",
  tasks: "Tasks",
  handedToIt: "Handed to it",
  handedOn: "Handed on",
  to: "To",
  from: "From",
  close: "Close",
};

/* Geometry (px). */
const LANE_H = 59.25;
const NODE_W = 94;
const NODE_H = 39.5;
const RING = 18;
const GATE = 25.5;
const ARROW_W = 7;
const ARROW_GAP = 1;
const PANEL_GAP = 8.5;
const HEADER_H = 48;
const PAD_B = 14;

type State = "pending" | "active" | "done";
interface Timing {
  start: number;
  done: number;
}

function schedule(
  steps: SwimlaneStep[],
  edges: SwimlaneEdge[],
  approvals: Record<string, number>,
): Record<string, Timing> {
  const out: Record<string, Timing> = {};
  const pending = [...steps];
  let guard = steps.length * steps.length + 1;
  while (pending.length && guard-- > 0) {
    const s = pending.shift()!;
    const deps = edges.filter((e) => e.to === s.id).map((e) => e.from);
    if (deps.some((d) => !out[d] && steps.some((x) => x.id === d))) {
      pending.push(s);
      continue;
    }
    const ready = Math.max(0, ...deps.map((d) => out[d]?.done ?? 0));
    const kind = s.kind ?? "task";
    let done: number;
    if (kind === "start" || kind === "end") done = ready;
    else if (kind === "gate" && s.requiresApproval)
      done = approvals[s.id] != null && Number.isFinite(ready) ? Math.max(ready, approvals[s.id]) : Infinity;
    else done = ready + (s.duration ?? 2);
    out[s.id] = { start: ready, done };
  }
  return out;
}

const stateAt = (t: Timing | undefined, time: number): State =>
  !t || time < t.start ? "pending" : time < t.done ? "active" : "done";

const mix = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

/** 3x3 dot matrix; `twinkle` lights the full grid with staggered pulsing dots. */
function Glyph({
  pattern,
  color,
  twinkle,
  dot = 3,
  gap = 1.5,
  round = "rounded-[0.5px]",
  className,
}: {
  pattern: SwimlaneGlyph;
  color: string;
  twinkle?: boolean;
  dot?: number;
  gap?: number;
  round?: string;
  className?: string;
}) {
  const cells = pattern.padEnd(9, "0").slice(0, 9);
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0", className)}
      style={{ gridTemplateColumns: `repeat(3, ${dot}px)`, gridAutoRows: `${dot}px`, gap }}
    >
      {cells.split("").map((c, i) => (
        <i
          key={i}
          className={cn("block", round, twinkle && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
          style={{
            gridColumn: (i % 3) + 1,
            gridRow: Math.floor(i / 3) + 1,
            backgroundColor: color,
            opacity: twinkle || c === "1" ? undefined : 0,
            animationDelay: twinkle ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
          }}
        />
      ))}
    </span>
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
  formatTaskCount = (n) => (n === 1 ? "1 task" : `${n} tasks`),
  formatElapsed = (sec) => `${Math.round(sec)}s`,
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
  selectedAgent: selectedAgentProp,
  defaultSelectedAgent = null,
  onSelectedAgentChange,
  selectedStep: selectedStepProp,
  defaultSelectedStep = null,
  onSelectedStepChange,
  entrance = false,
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
  const [selAgent, setSelAgent] = useControllableState<string | null>({
    value: selectedAgentProp,
    defaultValue: defaultSelectedAgent,
    onChange: onSelectedAgentChange,
  });
  const [selStep, setSelStep] = useControllableState<string | null>({
    value: selectedStepProp,
    defaultValue: defaultSelectedStep,
    onChange: onSelectedStepChange,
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
    return t && [t.start, t.done].some((v) => Number.isFinite(v) && v > time);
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
  const colorOfLane = (i: number) => `var(--hsc-${i})`;
  const agentOf = (s: SwimlaneStep) => {
    const i = laneIndex.get(s.lane) ?? 0;
    return { ...agents[i], color: colorOfLane(i) };
  };
  const cy = (s: SwimlaneStep) => (laneIndex.get(s.lane) ?? 0) * LANE_H + 29.5;
  const byId = useMemo(() => new Map(steps.map((s) => [s.id, s])), [steps]);
  const stateOf = (id: string) => stateAt(timing[id], time);
  const kindOf = (s: SwimlaneStep) => s.kind ?? "task";

  const counted = steps.filter((s) => s.kind !== "start" && s.kind !== "end");
  const doneCount = counted.filter((s) => stateOf(s.id) === "done").length;
  const busyLanes = new Set(
    steps.filter((s) => kindOf(s) === "task" && stateOf(s.id) === "active").map((s) => s.lane),
  );

  const width = (s: SwimlaneStep) => {
    const k = kindOf(s);
    return k === "start" || k === "end" ? RING : k === "gate" ? GATE : NODE_W;
  };
  const outX = (s: SwimlaneStep) => s.x + width(s);
  const inX = (s: SwimlaneStep) => s.x;

  const liveAtMount = useRef<Set<number> | null>(null);
  if (liveAtMount.current === null)
    liveAtMount.current = new Set(edges.flatMap((e, i) => (stateAt(timing[e.to], time) === "active" ? [i] : [])));

  const rank = useMemo(() => {
    const xs = [...new Set(steps.map((s) => s.x))].sort((a, b) => a - b);
    return (s: SwimlaneStep) => 0.08 + 0.07 * xs.indexOf(s.x);
  }, [steps]);

  const badge = finished ? doneLabel : waitingForUser && !activeTask ? waitingLabel : runningLabel;
  const lanesH = agents.length * LANE_H;
  const sectionH = HEADER_H + lanesH + PAD_B;

  const statusWord = (s: SwimlaneStep) => {
    const st = stateOf(s.id);
    return st === "done" ? doneLabel : st === "active" ? (s.requiresApproval ? waitingLabel : runningLabel) : text.queued;
  };
  const stepName = (s: SwimlaneStep) => {
    const k = kindOf(s);
    if (k === "start") return `${text.start} – ${s.label ?? title}`;
    if (k === "end") return `${text.end} – ${s.label ?? text.shipped}`;
    return s.label ?? "";
  };
  const stepAria = (s: SwimlaneStep) => `${stepName(s)} – ${agentOf(s).name}, ${statusWord(s)}`;

  const openAgent = (id: string) => {
    setSelStep(null);
    setSelAgent(selAgent === id ? null : id);
  };
  const openStep = (id: string) => {
    setSelAgent(null);
    setSelStep(selStep === id ? null : id);
  };
  const closePanel = () => {
    setSelAgent(null);
    setSelStep(null);
  };

  const panelRef = useRef<HTMLDivElement>(null);
  const open = selAgent != null || selStep != null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closePanel();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (panelRef.current?.contains(t) || t?.closest?.(`[data-swimlane-trigger="${uid}"]`)) return;
      closePanel();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, uid]);

  const stepsOf = (agentId: string) => steps.filter((s) => s.lane === agentId);
  const taskSteps = (agentId: string) => stepsOf(agentId).filter((s) => kindOf(s) !== "start" && kindOf(s) !== "end");
  const incoming = (agentId: string) => {
    const ids = new Set(stepsOf(agentId).map((s) => s.id));
    return edges.filter((e) => ids.has(e.to)).length;
  };
  const outgoing = (agentId: string) => {
    const ids = new Set(stepsOf(agentId).map((s) => s.id));
    return edges.filter((e) => ids.has(e.from)).length;
  };

  const panelAnchor = (laneIdx: number) => {
    const rowTop = HEADER_H + laneIdx * LANE_H;
    const up = agents.length > 2 && laneIdx >= agents.length - 2;
    const style: CSSProperties = up
      ? { bottom: sectionH - (rowTop - 7) }
      : { top: rowTop + 59 + PANEL_GAP };
    return { up, style };
  };

  const panelBase =
    "absolute left-0 z-20 flex w-64 flex-col rounded-[8px] bg-surface p-[0.625rem] pt-3 text-fg-soft [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)]";
  const chip = "rounded-[0.3125rem] bg-white/7 px-1.5 text-[0.6875rem] leading-[0.875rem] tracking-[-0.15px] text-fg-soft";
  const stat = (label: string, value: number) => (
    <div className="flex flex-col">
      <dt className="text-[0.6875rem] leading-[0.875rem] tracking-[-0.15px] text-muted">{label}</dt>
      <dd className="m-0 text-[0.75rem] font-medium leading-[0.9375rem] tracking-[-0.15px] tabular-nums text-fg">{value}</dd>
    </div>
  );
  const closeBtn = (
    <button
      type="button"
      aria-label={text.close}
      onClick={closePanel}
      className="absolute right-1.5 top-[0.5625rem] grid size-[1.375rem] place-items-center rounded-md border-0 bg-transparent p-0 text-muted outline-none focus-visible:outline-2 focus-visible:outline-white/40"
    >
      <X aria-hidden className="size-3" />
    </button>
  );

  const agentPanel = (() => {
    const idx = agents.findIndex((a) => a.id === selAgent);
    if (idx < 0) return null;
    const a = agents[idx];
    const kind = a.kind ?? "agent";
    const working = busyLanes.has(a.id);
    const mine = taskSteps(a.id);
    const { up, style } = panelAnchor(idx);
    return (
      <div
        ref={panelRef}
        role="dialog"
        aria-label={a.name}
        className={cn(panelBase, up ? "origin-bottom-left" : "origin-top-left", up ? "animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.98] [--pop-y:3px]" : "animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.98] [--pop-y:-3px]")}
        style={style}
      >
        <div className="flex h-4 items-center gap-2 pl-0.5">
          <span className="grid w-3 place-items-center">
            {a.icon ?? <Glyph pattern={a.glyph ?? "111111111"} color={colorOfLane(idx)} twinkle={working && !reduce} round="rounded-[1px]" />}
          </span>
          <p className="m-0 text-[0.8125rem] font-medium leading-4 tracking-[-0.15px] text-white">{a.name}</p>
        </div>
        {closeBtn}
        <div className="mt-3 flex flex-wrap gap-1">
          <span className={chip}>{kind === "person" ? text.kindPerson : kind === "tool" ? text.kindTool : text.kindAgent}</span>
          {a.role && <span className={chip}>{a.role}</span>}
          {kind !== "person" && (
            <span className={cn(chip, working && "bg-[#4d8dff]/14 text-[#7fb0ff] light:text-[#0a62ad]")}>{working ? text.working : text.idle}</span>
          )}
        </div>
        {a.description && (
          <p className="m-0 mt-2.5 text-[0.75rem] leading-[1.3] tracking-[-0.15px] text-fg-soft">{a.description}</p>
        )}
        <dl className="m-0 mt-2.5 grid grid-cols-2 gap-x-1.5 gap-y-[0.4375rem] border-t border-white/8 pt-2">
          {stat(text.tasks, mine.length)}
          {stat(doneLabel, mine.filter((s) => stateOf(s.id) === "done").length)}
          {stat(text.handedToIt, incoming(a.id))}
          {stat(text.handedOn, outgoing(a.id))}
        </dl>
      </div>
    );
  })();

  const stepPanel = (() => {
    const s = steps.find((x) => x.id === selStep);
    if (!s) return null;
    const idx = laneIndex.get(s.lane) ?? 0;
    const a = agentOf(s);
    const { up, style } = panelAnchor(idx);
    const k = kindOf(s);
    const neighbours = (dir: "from" | "to") =>
      edges
        .filter((e) => (dir === "from" ? e.to === s.id : e.from === s.id))
        .map((e) => byId.get(dir === "from" ? e.from : e.to))
        .filter((x): x is SwimlaneStep => !!x);
    const groups = [
      { label: text.from, items: neighbours("from") },
      { label: text.to, items: neighbours("to") },
    ].filter((g) => g.items.length > 0);
    const plain = (x: SwimlaneStep) => stepName(x).replace(/^[^–]+ – /, "");
    return (
      <div
        ref={panelRef}
        role="dialog"
        aria-label={plain(s)}
        className={cn(
          panelBase,
          up ? "origin-bottom-left" : "origin-top-left",
          up
            ? "animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.98] [--pop-y:3px]"
            : "animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.98] [--pop-y:-3px]",
        )}
        style={style}
      >
        <div className="flex h-4 items-center pl-2">
          <p className="m-0 text-[0.8125rem] font-medium leading-4 tracking-[-0.15px] text-white">{plain(s)}</p>
        </div>
        {closeBtn}
        <div className="mt-3 flex flex-wrap gap-1">
          <span className={chip}>{k === "end" ? text.end : k === "start" ? text.start : text.task}</span>
          <span className={chip}>{a.name}</span>
          <span className={cn(chip, stateOf(s.id) === "active" && !s.requiresApproval && "bg-[#4d8dff]/14 text-[#7fb0ff] light:text-[#0a62ad]")}>
            {statusWord(s)}
          </span>
          {k === "task" && s.elapsed != null && stateOf(s.id) === "done" && <span className={chip}>{formatElapsed(s.elapsed)}</span>}
        </div>
        {s.description && (
          <p className="m-0 mt-2.5 text-[0.75rem] leading-[1.3] tracking-[-0.15px] text-fg-soft">{s.description}</p>
        )}
        {groups.length > 0 && (
          <dl className="m-0 mt-2.5 border-t border-white/8 pt-2">
            {groups.map((g) => (
              <div key={g.label} className="mb-1.5 last:mb-0">
                <dt className="text-[0.6875rem] leading-[0.875rem] tracking-[-0.15px] text-muted">{g.label}</dt>
                {g.items.map((l) => (
                  <dd key={l.id} className="m-0 text-[0.75rem] font-medium leading-[0.9375rem] tracking-[-0.15px] text-fg">
                    {plain(l)}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        )}
      </div>
    );
  })();

  const ent = (delay: number, anim: string) =>
    entrance && !reduce ? { className: anim, style: { animationDelay: `${delay}s` } } : { className: "", style: undefined };

  return (
    <section
      {...props}
      data-hsc={uid}
      aria-label={title}
      className={cn(
        "@container relative w-[50.25rem] max-w-full rounded-[0.875rem] bg-surface px-[1.125rem] pb-3.5 ring-card-soft",
        className,
      )}
    >
      <style>{`[data-hsc="${uid}"]{${agents.map((a, i) => `--hsc-${i}:${a.color};`).join("")}}${
        agents.some((a) => a.lightColor)
          ? `[data-theme="light"] [data-hsc="${uid}"]{${agents.map((a, i) => (a.lightColor ? `--hsc-${i}:${a.lightColor};` : "")).join("")}}`
          : ""
      }`}</style>
      <style href="ui-handoff-swimlanes-in" precedence="default">
        {"@keyframes ui-handoff-swimlanes-in{from{opacity:0;transform:translateY(var(--hsc-ty,-50%)) scale(0.94)}}"}
      </style>
      <div className="overflow-x-auto">
        <header className="flex h-12 items-center justify-between pt-1 @max-[46rem]:min-w-[48rem]">
          <h3 className="m-0 truncate text-[0.8125rem] font-medium leading-4 tracking-[-0.15px] text-white">{title}</h3>
          <div className="flex items-center gap-[11px]">
            <span className="text-[0.75rem] leading-[0.9375rem] tracking-[-0.15px] tabular-nums text-muted" aria-live="polite">
              {formatProgress(doneCount, counted.length)}
            </span>
            <span
              role="status"
              className={cn(
                "inline-flex items-center gap-[0.3125rem] rounded-[0.3125rem] py-[0.125rem] pl-1.5 pr-[0.4375rem] text-[0.75rem] font-medium leading-[0.9375rem] tracking-[-0.15px]",
                finished ? "bg-success-bg text-success" : "bg-[#4d8dff]/14 text-[#7fb0ff] light:text-[#0a62ad]",
              )}
            >
              <span
                aria-hidden
                className={cn("size-1.5 rounded-[50px] bg-current", !finished && !reduce && "animate-[ui-pulse_1.6s_ease-in-out_infinite]")}
              />
              {badge}
            </span>
          </div>
        </header>

        <div className="relative @max-[46rem]:min-w-[48rem]" style={{ height: lanesH }}>
          {agents.map((a, i) => {
            const n = taskSteps(a.id).length;
            const selected = selAgent === a.id;
            return (
              <div key={a.id} className="relative border-t border-white/8" style={{ height: LANE_H }}>
                <button
                  type="button"
                  data-swimlane-trigger={uid}
                  aria-label={`${a.name}${a.role ? `, ${a.role}` : ""} – ${formatTaskCount(n)}`}
                  aria-expanded={selected}
                  onClick={() => openAgent(a.id)}
                  className="group flex h-[calc(100%-1px)] w-[6.90625rem] cursor-pointer items-start gap-[0.59375rem] rounded-md border-0 bg-[linear-gradient(to_right,var(--color-surface)_88%,transparent)] p-0 pl-1 pr-[5px] text-left outline-none focus-visible:outline-2 focus-visible:outline-white/40"
                >
                  <span className="mt-[22.5px] flex w-3 shrink-0 justify-center text-white [&>svg]:shrink-0">
                    {a.icon ?? (
                      <Glyph pattern={a.glyph ?? "111111111"} color={colorOfLane(i)} twinkle={busyLanes.has(a.id) && !reduce} />
                    )}
                  </span>
                  <span className="mt-[13.25px] flex min-w-0 flex-col gap-[3px]">
                    <span
                      className={cn(
                        "truncate text-[12.83px] font-medium leading-[0.9375rem] tracking-[-0.148px] group-hover:text-white",
                        selected ? "text-white" : "text-fg",
                      )}
                    >
                      {a.name}
                    </span>{" "}
                    {a.role && (
                      <span className="truncate text-[11.85px] leading-[0.875rem] tracking-[-0.148px] text-muted">{a.role}</span>
                    )}
                  </span>
                </button>
              </div>
            );
          })}

          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible text-white/62" width="100%" height={lanesH}>
            {steps.map((s) => {
              if (kindOf(s) !== "gate") return null;
              const waiting = stateOf(s.id) === "active" && s.requiresApproval;
              const done = stateOf(s.id) === "done";
              const c = s.x + GATE / 2;
              return (
                <rect
                  key={s.id}
                  x={c - 9}
                  y={cy(s) - 9}
                  width={18}
                  height={18}
                  rx={3}
                  transform={`rotate(45 ${c} ${cy(s)})`}
                  className={cn(done ? "fill-white/20" : "fill-hover light:fill-[#fff]", waiting && !reduce && "animate-[ui-pulse_1.6s_ease-in-out_infinite]")}
                  style={waiting ? { stroke: agentOf(s).color, strokeWidth: 1 } : undefined}
                />
              );
            })}
            {edges.map((e, ei) => {
              const s = byId.get(e.from);
              const t = byId.get(e.to);
              if (!s || !t) return null;
              const sx = outX(s) - (kindOf(s) === "start" ? 0.5 : 0);
              const sy = cy(s);
              const tx = inX(t) - ARROW_GAP - ARROW_W;
              const ty = cy(t);
              const bx = e.bendX ?? sx + 5;
              const d = edgePath(sx, sy, tx, ty, bx);
              const ts = stateOf(t.id);
              const tc = agentOf(t).color;
              const arrow = `M${tx} ${ty - 4}L${tx + ARROW_W} ${ty}L${tx} ${ty + 4}Z`;
              const arrowAnim = ent(rank(s) + 0.44, "animate-[ui-fade_0.24s_ease_both]");
              const draw = liveAtMount.current?.has(ei) ? ent(rank(s) + 0.04, "animate-[ui-draw_0.52s_var(--ease-grow)_backwards]") : null;
              return (
                <g key={`${e.from}-${e.to}`}>
                  <g
                    className={cn(
                      "transition-colors duration-300",
                      ts === "pending" ? "text-white/16" : ts === "done" ? "text-white/50 light:text-black/60" : "text-transparent",
                    )}
                  >
                    <path d={d} fill="none" stroke="currentColor" strokeWidth={1.25} strokeDasharray={ts === "pending" ? "4 3" : undefined} />
                    <path d={arrow} fill="currentColor" className={arrowAnim.className} style={arrowAnim.style} />
                  </g>
                  <g className="transition-colors duration-300" style={{ color: ts === "active" ? mix(tc, 70) : "transparent" }}>
                    <path
                      d={d}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.25}
                      pathLength={draw ? 1 : undefined}
                      strokeDasharray={draw ? "1 1" : undefined}
                      className={draw?.className}
                      style={draw?.style}
                    />
                    <path d={arrow} fill="currentColor" className={arrowAnim.className} style={arrowAnim.style} />
                  </g>
                </g>
              );
            })}
          </svg>

          {steps.map((s) => {
            const k = kindOf(s);
            const st = stateOf(s.id);
            const a = agentOf(s);
            const y = cy(s);
            const enter = ent(rank(s), "animate-[ui-handoff-swimlanes-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_backwards]");
            const focusRing = "outline-none focus-visible:outline-2 focus-visible:outline-white/40";
            if (k === "start" || k === "end") {
              const done = st === "done";
              return (
                <button
                  key={s.id}
                  type="button"
                  data-swimlane-trigger={uid}
                  aria-label={stepAria(s)}
                  onClick={() => openStep(s.id)}
                  className={cn("group absolute cursor-pointer rounded-[49.5px] border-0 bg-transparent p-0", focusRing, enter.className)}
                  style={{ left: s.x, top: y, transform: "translateY(-50%)", width: RING, height: RING, ...enter.style }}
                >
                  <span
                    className={cn(
                      "block size-full rounded-[49.5px] bg-hover light:bg-[#fff] transition-shadow duration-300",
                      k === "start"
                        ? "[box-shadow:inset_0_0_0_1.5px_rgb(255_255_255/0.32)] light:[box-shadow:inset_0_0_0_1.5px_rgb(0_0_0/0.3)] group-hover:[box-shadow:inset_0_0_0_1.5px_rgb(255_255_255/0.5)] light:group-hover:[box-shadow:inset_0_0_0_1.5px_rgb(0_0_0/0.45)]"
                        : done
                          ? "[box-shadow:inset_0_0_0_3px_var(--color-success)]"
                          : "[box-shadow:inset_0_0_0_3px_rgb(255_255_255/0.16)] light:[box-shadow:inset_0_0_0_3px_rgb(0_0_0/0.16)]",
                    )}
                  />
                </button>
              );
            }
            if (k === "gate") {
              const waiting = st === "active" && s.requiresApproval;
              const done = st === "done";
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={stepAria(s)}
                  disabled={!waiting}
                  onClick={waiting ? () => approve(s) : undefined}
                  className={cn(
                    "group absolute border-0 bg-transparent p-0 disabled:cursor-default",
                    waiting && "cursor-pointer",
                    focusRing,
                    enter.className,
                  )}
                  style={{ left: s.x, top: y + 0.25, transform: "translateY(-13px)", "--hsc-ty": "-13px", width: GATE, height: GATE, ...enter.style } as CSSProperties}
                >
                  {s.label && (
                    <span
                      className={cn(
                        "absolute left-1/2 top-[30.5px] -translate-x-1/2 whitespace-nowrap rounded-[0.3125rem] bg-hover light:bg-[#fff] px-[5px] text-[10.86px] font-medium leading-[0.875rem] tracking-[-0.148px] ring-card-soft transition-colors",
                        waiting ? "text-white" : done ? "text-white/62" : "text-white/50 light:text-black/60",
                      )}
                    >
                      {done && <Check aria-hidden className="mr-1 inline size-3 align-[-0.125rem] text-success" />}
                      {s.label}
                    </span>
                  )}
                </button>
              );
            }
            const active = st === "active";
            const done = st === "done";
            const style = { left: s.x, top: y + 0.25, transform: "translateY(-20px)", "--hsc-ty": "-20px", width: NODE_W, height: NODE_H, ...enter.style } as CSSProperties;
            if (active) {
              style.boxShadow = `0 0 0 1px ${mix(a.color, 55)}, 0 2px 8px -2px ${mix(a.color, 35)}`;
              style.backgroundImage = `radial-gradient(90% 130% at 0% 0%, ${mix(a.color, 16)}, transparent)`;
            } else if (done) {
              style.backgroundImage = `radial-gradient(90% 130% at 0% 0%, ${mix(a.color, 12)}, transparent)`;
            }
            return (
              <button
                key={s.id}
                type="button"
                aria-label={stepAria(s)}
                aria-current={active ? "step" : undefined}
                data-swimlane-trigger={uid}
                onClick={() => openStep(s.id)}
                className={cn(
                  "absolute cursor-pointer rounded-[8px] border-0 bg-hover light:bg-[#fff] py-[5px] pl-[9.5px] pr-[20px] text-left text-[11.85px] leading-[14.5px] tracking-[-0.148px] transition-[box-shadow] duration-200",
                  !active && "ring-card-soft hover:ring-card-strong",
                  active ? "text-white" : done ? "text-white/62" : "text-white/50 light:text-black/60",
                  focusRing,
                  enter.className,
                )}
                style={style}
              >
                <span className="line-clamp-2">
                  {active && (
                    <Glyph
                      pattern="111111111"
                      color={a.color}
                      twinkle={!reduce}
                      dot={2.5}
                      gap={1}
                      className="ml-[1.5px] mr-[5.5px] mt-[2px] inline-grid align-top"
                    />
                  )}
                  {done && (
                    <Check
                      aria-hidden
                      strokeWidth={2}
                      className="mr-[5px] inline-block size-3 align-[-2px]"
                      style={{ color: a.color }}
                    />
                  )}
                  {s.label}
                </span>
              </button>
            );
          })}

          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height={lanesH}>
            {steps.map((s) => {
              if (kindOf(s) !== "task") return null;
              const live = edges.find((e) => e.from === s.id && stateOf(e.to) === "active");
              const port = live ? mix(agentOf(byId.get(live.to)!).color, 70) : undefined;
              const anim = ent(rank(s), "animate-[ui-fade_0.24s_ease_both]");
              return (
                <circle
                  key={s.id}
                  cx={s.x + NODE_W}
                  cy={cy(s)}
                  r={3.25}
                  fill="var(--color-surface)"
                  strokeWidth={1.25}
                  className={cn("transition-[stroke] duration-300", !port && "stroke-white/30", anim.className)}
                  style={{ stroke: port, ...anim.style }}
                />
              );
            })}
          </svg>
        </div>
      </div>
      {agentPanel}
      {stepPanel}
    </section>
  );
}
