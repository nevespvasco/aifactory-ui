import { useCallback, useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, LoaderCircle, Play, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

export type FlowStepStatus = "idle" | "running" | "passed" | "skipped" | "stopped";
/** Icon tile look: `solid` light tile, `dark` near-black tile, `subtle` outlined dark tile. */
export type FlowIconTone = "solid" | "dark" | "subtle";

export interface FlowBranch {
  id: string;
  /** Label on the branch line (e.g. `"Self-serve"`). */
  label: string;
  /** The branch the test run follows. Defaults to the first branch when none is marked. */
  taken?: boolean;
  /** Steps on this branch, top to bottom. */
  steps: FlowStep[];
}

export interface FlowStep {
  id: string;
  /** Step name. */
  title: string;
  /** Integration or setting line under the title (e.g. `"Slack · #new-accounts"`). */
  subtitle?: string;
  /** One-line summary of what the step does. */
  description?: string;
  /** Step type, shown as a badge while idle (e.g. `"Trigger"`, `"Agent"`, `"If / else"`). */
  kind?: string;
  /** Icon shown in the tile. */
  icon?: ReactNode;
  /** Tile style. */
  iconTone?: FlowIconTone;
  /** Simulated run time of this step during a test run, in ms. */
  duration?: number;
  /** Splits the flow. A step with branches ends its sequence; each branch continues below it. */
  branches?: FlowBranch[];
}

export interface FlowBuilderLabels {
  run: string;
  stop: string;
  running: string;
  passed: string;
  skipped: string;
  stopped: string;
  /** Step count next to the title. */
  stepCount: (n: number) => string;
  /** Footer text once a run finished. */
  done: (passed: number, skipped: number) => string;
  /** Accessible label for the add buttons on the lines. */
  addStep: (afterTitle: string) => string;
  /** Accessible label for the scrolling canvas. */
  canvas: string;
}

const defaultLabels: FlowBuilderLabels = {
  run: "Run test",
  stop: "Stop",
  running: "Running",
  passed: "Passed",
  skipped: "Skipped",
  stopped: "Stopped",
  stepCount: (n) => `${n} steps`,
  done: (p, s) => `${p} passed${s ? `, ${s} skipped` : ""}`,
  addStep: (t) => `Add a step after ${t}`,
  canvas: "Flow steps",
};

export interface FlowBuilderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Flow name. */
  title: string;
  /** Top-level steps, top to bottom. */
  steps: FlowStep[];
  /** Footer text while idle (e.g. a tip). */
  hint?: string;
  /** Start a test run by itself after `autoRunDelay`. */
  autoRun?: boolean;
  /** Delay before an automatic run, in ms. */
  autoRunDelay?: number;
  /** Pause between steps of a test run, in ms. */
  stepGap?: number;
  /** Height of the scrolling canvas, in px. */
  canvasHeight?: number;
  /** Override any UI text. */
  labels?: Partial<FlowBuilderLabels>;
  /** Called when a test run starts. */
  onRun?: () => void;
  /** Called when the user stops a running test. */
  onStop?: () => void;
  /** Called when a test run reaches its last step. */
  onComplete?: () => void;
  /** Called when a step card is clicked. */
  onStepClick?: (step: FlowStep) => void;
  /** Called from the `+` on a line. `branchId` is set for the first step of a branch. */
  onAddStep?: (afterStepId: string, branchId?: string) => void;
}

/* ---------- layout ---------- */

const CARD_W = 256;
const CARD_H = 92;
const GAP = 48;
const BRANCH_GAP = 28;
const BRANCH_DROP = 90;
const ELBOW = 18;
const LABEL_Y = 45;
const RADIUS = 8;
const PAD_TOP = 24.5;
const PAD_BOTTOM = 48;

interface LaidNode {
  step: FlowStep;
  x: number;
  y: number;
}
interface LaidEdge {
  id: string;
  sourceId: string;
  targetId: string;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  branch?: FlowBranch;
}

function stepWidth(s: FlowStep): number {
  if (!s.branches?.length) return CARD_W;
  const w = s.branches.reduce((a, b) => a + seqWidth(b.steps), 0) + BRANCH_GAP * (s.branches.length - 1);
  return Math.max(CARD_W, w);
}
function seqWidth(seq: FlowStep[]): number {
  return Math.max(CARD_W, ...seq.map(stepWidth));
}

function layoutSeq(
  seq: FlowStep[],
  cx: number,
  y: number,
  out: { nodes: LaidNode[]; edges: LaidEdge[] },
  incoming?: { sourceId: string; sx: number; sy: number; branch?: FlowBranch },
) {
  let prev = incoming;
  for (const s of seq) {
    out.nodes.push({ step: s, x: cx, y });
    if (prev)
      out.edges.push({
        id: `${prev.sourceId}->${s.id}`,
        sourceId: prev.sourceId,
        targetId: s.id,
        sx: prev.sx,
        sy: prev.sy,
        tx: cx,
        ty: y,
        branch: prev.branch,
      });
    const bottom = y + CARD_H;
    if (s.branches?.length) {
      let left = cx - stepWidth(s) / 2;
      for (const b of s.branches) {
        const w = seqWidth(b.steps);
        layoutSeq(b.steps, left + w / 2, bottom + BRANCH_DROP, out, { sourceId: s.id, sx: cx, sy: bottom, branch: b });
        left += w + BRANCH_GAP;
      }
      return;
    }
    prev = { sourceId: s.id, sx: cx, sy: bottom };
    y = bottom + GAP;
  }
}

/** Test-run order (following taken branches) and the steps each branch step rules out. */
function buildPlan(seq: FlowStep[]) {
  const order: FlowStep[] = [];
  const skips: Record<string, string[]> = {};
  const collect = (steps: FlowStep[], acc: string[]) => {
    for (const s of steps) {
      acc.push(s.id);
      s.branches?.forEach((b) => collect(b.steps, acc));
    }
  };
  const walk = (steps: FlowStep[]) => {
    for (const s of steps) {
      order.push(s);
      if (s.branches?.length) {
        const taken = s.branches.find((b) => b.taken) ?? s.branches[0];
        skips[s.id] = [];
        s.branches.forEach((b) => b !== taken && collect(b.steps, skips[s.id]));
        walk(taken.steps);
        return;
      }
    }
  };
  walk(seq);
  return { order, skips };
}

function countSteps(seq: FlowStep[]): number {
  return seq.reduce((n, s) => n + 1 + (s.branches?.reduce((m, b) => m + countSteps(b.steps), 0) ?? 0), 0);
}

const easeOutQuint = (t: number) => 1 - Math.pow(1 - t, 5);

/* ---------- colours ---------- */

const LINE_IDLE = "#3f6b8c";
const LINE_ACTIVE = "#4a86b5";
const LINE_DIM = "#3a4c5e";

/* ---------- pieces ---------- */

type Phase = "idle" | "running" | "done" | "stopped";

function StatusBadge({ status, kind, labels }: { status: FlowStepStatus; kind?: string; labels: FlowBuilderLabels }) {
  const base = "mt-0.5 inline-flex h-[1.125rem] shrink-0 items-center gap-[0.1875rem] rounded-[0.25rem] px-[0.3125rem] text-[0.6875rem] leading-none";
  if (status === "running")
    return (
      <span className={cn(base, "bg-info-bg text-info")}>
        <LoaderCircle aria-hidden className="size-[0.625rem] animate-spin" strokeWidth={2.25} />
        {labels.running}
      </span>
    );
  if (status === "passed")
    return (
      <span className={cn(base, "bg-success-bg text-success")}>
        <Check aria-hidden className="size-[0.625rem]" strokeWidth={2.25} />
        {labels.passed}
      </span>
    );
  if (status === "skipped") return <span className={cn(base, "bg-[#2a2a2d] text-subtle")}>{labels.skipped}</span>;
  if (status === "stopped") return <span className={cn(base, "bg-warning-bg text-warning")}>{labels.stopped}</span>;
  return kind ? <span className={cn(base, "bg-[#2b2b2e] text-muted")}>{kind}</span> : null;
}

const tileTones: Record<FlowIconTone, string> = {
  solid: "bg-[#ececee] text-[#2a2a2d]",
  dark: "bg-[#0e0e0f] text-fg ring-1 ring-inset ring-line",
  subtle: "bg-[#212124] text-fg-soft ring-1 ring-inset ring-line",
};

function StepCard({
  step,
  status,
  elapsed,
  time,
  runKey,
  labels,
  reduced,
  onClick,
}: {
  step: FlowStep;
  status: FlowStepStatus;
  elapsed: number;
  time?: number;
  runKey: number;
  labels: FlowBuilderLabels;
  reduced: boolean;
  onClick?: () => void;
}) {
  const running = status === "running";
  const skipped = status === "skipped";
  const fade = cn("transition-opacity duration-300", skipped && "opacity-40");
  const shown = running ? elapsed : status === "passed" || status === "stopped" ? (time ?? 0) : null;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-description={status !== "idle" ? labels[status] : undefined}
      className={cn(
        "relative isolate flex h-[5.75rem] w-64 flex-col overflow-hidden rounded-[0.625rem] border px-2.5 pt-[0.4375rem] text-left shadow-[0_1px_2px_rgb(0_0_0/0.35)]",
        "transition-[background-color,border-color] duration-300 ease-out-quint",
        running
          ? "border-line bg-[#1c1c1e]"
          : skipped
            ? "border-line bg-transparent"
            : "border-line bg-[#1c1c1e] hover:bg-[#222224]",
      )}
    >
      <div className="relative z-10 flex w-full flex-col">
        <div className="flex items-start gap-1">
          <span
            aria-hidden
            className={cn(
              "mr-1 mt-1 grid size-6 shrink-0 place-items-center rounded-[0.375rem] transition-[background-color,opacity] duration-300 [&_svg]:size-3.5 [&_svg]:stroke-[1.75]",
              tileTones[running && (step.iconTone ?? "subtle") === "subtle" ? "dark" : (step.iconTone ?? "subtle")],
              fade,
            )}
          >
            {step.icon}
          </span>
          <div className={cn("min-w-0 flex-1", fade)}>
            <div className="truncate text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{step.title}</div>
            {step.subtitle && <div className="truncate text-[0.6875rem] leading-[0.875rem] tracking-[-0.02em] text-muted">{step.subtitle}</div>}
          </div>
          <StatusBadge status={status} kind={step.kind} labels={labels} />
        </div>
        {step.description && (
          <p className={cn("mt-1 truncate text-[0.75rem] leading-[1.125rem] text-fg-soft", fade)}>{step.description}</p>
        )}
        <div className={cn("mt-1 flex h-4 items-center gap-1.5", fade)}>
          <div className="relative h-[0.1875rem] flex-1 overflow-hidden rounded-full bg-[#29292c]">
            {(status === "passed" || status === "stopped") && (
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-[#4a86b5]"
                initial={{ width: status === "passed" ? "40%" : "0%" }}
                animate={{ width: status === "passed" ? "100%" : "35%" }}
                transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
            {running && (
              <motion.div
                className="absolute inset-y-0 w-[45%] rounded-full bg-[linear-gradient(90deg,transparent,#5fa3dc_55%,#7cc0f2_75%,transparent)]"
                initial={{ left: "-45%" }}
                animate={reduced ? { left: "20%" } : { left: ["-45%", "100%"] }}
                transition={reduced ? { duration: 0 } : { duration: 1.1, ease: "easeInOut", repeat: Infinity }}
              />
            )}
          </div>
          <span className="w-6 shrink-0 text-right text-[0.6875rem] tabular-nums leading-4 text-muted">
            {shown === null ? "–" : `${(Math.floor(shown / 100) / 10).toFixed(1)}s`}
          </span>
        </div>
      </div>
      <AnimatePresence>
        {running && !reduced && (
          <motion.span
            key={`tail-${runKey}`}
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[#55595f]/50"
            initial={{ opacity: 1 }}
            animate={{ opacity: [1, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, times: [0, 0.45, 1], ease: "easeOut" }}
          />
        )}
        {running && !reduced && (
          <motion.span
            key={runKey}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(40% 55% at 38% 70%, rgb(30 34 40 / 0.85), transparent 70%)," +
                "radial-gradient(30% 45% at 72% 45%, rgb(40 46 54 / 0.7), transparent 70%)," +
                "linear-gradient(180deg, rgb(226 244 255 / 0.97) 0%, rgb(160 196 222 / 0.72) 38%, rgb(70 86 102 / 0.45) 75%, rgb(40 44 50 / 0.2) 100%)",
            }}
            initial={{ opacity: 0.75 }}
            animate={{ opacity: [0.75, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, times: [0, 0.4, 1], ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
    </button>
  );
}

/* ---------- component ---------- */

/** Workflow builder canvas: a top-to-bottom list of step cards with branches and add-step controls, plus a test run that walks the steps and marks each as it completes. */
export function FlowBuilder({
  title,
  steps,
  hint,
  autoRun = false,
  autoRunDelay = 1200,
  stepGap = 120,
  canvasHeight = 418,
  labels: labelOverrides,
  onRun,
  onStop,
  onComplete,
  onStepClick,
  onAddStep,
  className,
  ...props
}: FlowBuilderProps) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const reduced = !!useReducedMotion();

  const { nodes, edges, width, height, byId } = useMemo(() => {
    const out = { nodes: [] as LaidNode[], edges: [] as LaidEdge[] };
    const w = seqWidth(steps);
    layoutSeq(steps, w / 2, PAD_TOP, out);
    const h = Math.max(0, ...out.nodes.map((n) => n.y + CARD_H)) + PAD_BOTTOM;
    const map: Record<string, LaidNode> = {};
    out.nodes.forEach((n) => (map[n.step.id] = n));
    return { ...out, width: w, height: h, byId: map };
  }, [steps]);
  const plan = useMemo(() => buildPlan(steps), [steps]);
  const total = useMemo(() => countSteps(steps), [steps]);

  const [phase, setPhase] = useState<Phase>("idle");
  const [index, setIndex] = useState(-1);
  const [runKey, setRunKey] = useState(0);
  const [statuses, setStatuses] = useState<Record<string, FlowStepStatus>>({});
  const [times, setTimes] = useState<Record<string, number>>({});
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onComplete });
  cbs.current = { onComplete };

  const start = useCallback(() => {
    const first = plan.order[0];
    if (!first) return;
    viewport.current?.scrollTo({ top: 0 });
    setStatuses({ [first.id]: "running" });
    setTimes({});
    setElapsed(0);
    setIndex(0);
    setRunKey((k) => k + 1);
    setPhase("running");
    onRun?.();
  }, [plan, onRun]);

  const stop = () => {
    const cur = plan.order[index];
    if (cur) {
      setStatuses((s) => ({ ...s, [cur.id]: "stopped" }));
      setTimes((t) => ({ ...t, [cur.id]: performance.now() - startedAt.current }));
    }
    setPhase("stopped");
    onStop?.();
  };

  // auto run
  useEffect(() => {
    if (!autoRun) return;
    const t = setTimeout(start, autoRunDelay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, autoRunDelay]);

  // step engine
  useEffect(() => {
    if (phase !== "running") return;
    const step = plan.order[index];
    if (!step) return;
    const dur = step.duration ?? 800;
    startedAt.current = performance.now();
    setElapsed(0);
    const tick = setInterval(() => setElapsed(performance.now() - startedAt.current), 50);
    const t1 = setTimeout(() => {
      clearInterval(tick);
      setTimes((t) => ({ ...t, [step.id]: dur }));
      setStatuses((s) => {
        const next = { ...s, [step.id]: "passed" as FlowStepStatus };
        plan.skips[step.id]?.forEach((id) => (next[id] = "skipped"));
        return next;
      });
    }, dur);
    const t2 = setTimeout(() => {
      const nextStep = plan.order[index + 1];
      if (!nextStep) {
        setPhase("done");
        cbs.current.onComplete?.();
        return;
      }
      setStatuses((s) => ({ ...s, [nextStep.id]: "running" }));
      setIndex(index + 1);
    }, dur + stepGap);
    return () => {
      clearInterval(tick);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [phase, index, plan, stepGap]);

  // follow the running step
  useEffect(() => {
    if (phase !== "running") return;
    const step = plan.order[index];
    const el = viewport.current;
    const node = step && byId[step.id];
    if (!el || !node) return;
    const top = node.y;
    const bottom = node.y + CARD_H;
    let target = el.scrollTop;
    if (bottom + 12 > el.scrollTop + el.clientHeight) target = bottom + GAP - el.clientHeight;
    else if (top < el.scrollTop) target = top - PAD_TOP;
    target = Math.max(0, Math.min(target, el.scrollHeight - el.clientHeight));
    if (target === el.scrollTop) return;
    if (reduced) {
      el.scrollTop = target;
      return;
    }
    const from = el.scrollTop;
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / 350);
      el.scrollTop = from + (target - from) * easeOutQuint(p);
      if (p < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, index, plan, byId, reduced]);

  const statusOf = (id: string): FlowStepStatus => statuses[id] ?? "idle";
  const current = plan.order[index];
  const passedCount = Object.values(statuses).filter((s) => s === "passed").length;
  const skippedCount = Object.values(statuses).filter((s) => s === "skipped").length;
  const editing = phase === "idle";

  const edgeTone = (id: string) => {
    const s = statusOf(id);
    return s === "passed" || s === "running" || s === "stopped" ? "active" : s === "skipped" ? "skipped" : "idle";
  };
  const colorOf = (tone: string) => (tone === "active" ? LINE_ACTIVE : tone === "skipped" ? LINE_DIM : LINE_IDLE);

  const stems = new Map<string, { x: number; y: number; tone: string }>();
  edges.forEach((e) => {
    if (e.branch)
      stems.set(e.sourceId, { x: e.sx, y: e.sy, tone: statusOf(e.sourceId) === "passed" ? "active" : "idle" });
  });

  return (
    <div className={cn("@container flex h-[34rem] w-[38.75rem] max-w-full flex-col pt-7", className)} {...props}>
      <div className="flex h-7 items-center justify-between">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="truncate text-[0.8125rem] font-medium text-fg">{title}</h3>
          <span className="shrink-0 text-[0.75rem] text-muted">{labels.stepCount(total)}</span>
        </div>
        {phase === "running" ? (
          <button
            type="button"
            onClick={stop}
            className="inline-flex h-7 items-center gap-2 rounded-md bg-surface px-2.5 text-[0.8125rem] font-medium text-fg transition-colors duration-200 ease-out-quint hover:bg-raised"
          >
            <span aria-hidden className="size-2 rounded-[0.125rem] bg-fg" />
            {labels.stop}
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="inline-flex h-7 items-center gap-1.5 rounded-md bg-solid px-2.5 text-[0.8125rem] font-medium text-solid-fg transition-colors duration-200 ease-out-quint hover:bg-solid-hover active:scale-[0.97] disabled:opacity-45"
            disabled={!plan.order.length}
          >
            <Play aria-hidden className="size-3" strokeWidth={2} />
            {labels.run}
          </button>
        )}
      </div>

      <div
        ref={viewport}
        tabIndex={0}
        role="region"
        aria-label={labels.canvas}
        className="relative mt-1 overflow-y-auto overflow-x-hidden rounded-md @max-[38rem]:overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_22px,black_calc(100%-4px),transparent)] [&::-webkit-scrollbar]:hidden"
        style={{ height: canvasHeight }}
      >
        <div className="relative mx-auto" style={{ width, height }}>
          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height}>
            {[...stems.entries()].map(([id, s]) => (
              <path
                key={`stem-${id}`}
                d={`M${s.x} ${s.y} V${s.y + ELBOW}`}
                stroke={colorOf(s.tone)}
                strokeWidth={1.5}
                fill="none"
                className="transition-[stroke] duration-300"
              />
            ))}
            {edges.map((e) => {
              const tone = edgeTone(e.targetId);
              if (!e.branch)
                return (
                  <path
                    key={e.id}
                    d={`M${e.sx} ${e.sy} V${e.ty}`}
                    stroke={colorOf(tone)}
                    strokeWidth={1.5}
                    strokeDasharray={tone === "skipped" ? "3 3" : undefined}
                    fill="none"
                    className="transition-[stroke] duration-300"
                  />
                );
              const ey = e.sy + ELBOW;
              const dir = Math.sign(e.tx - e.sx);
              const elbowTone = statusOf(e.sourceId) === "passed" ? "active" : "idle";
              const elbow =
                dir === 0
                  ? `M${e.sx} ${ey} V${ey + RADIUS}`
                  : `M${e.sx} ${ey} H${e.tx - dir * RADIUS} Q${e.tx} ${ey} ${e.tx} ${ey + RADIUS}`;
              return (
                <g key={e.id}>
                  <path d={elbow} stroke={colorOf(elbowTone)} strokeWidth={1.5} fill="none" />
                  <path
                    d={`M${e.tx} ${ey + RADIUS} V${e.ty}`}
                    stroke={colorOf(tone === "skipped" ? "skipped" : tone === "active" ? "active" : elbowTone)}
                    strokeWidth={1.5}
                    strokeDasharray={tone === "skipped" ? "3 3" : undefined}
                    fill="none"
                  />
                </g>
              );
            })}
          </svg>

          {nodes.map((n) => (
            <div key={n.step.id} className="absolute" style={{ left: n.x - CARD_W / 2, top: n.y }}>
              <StepCard
                step={n.step}
                status={statusOf(n.step.id)}
                elapsed={elapsed}
                time={times[n.step.id]}
                runKey={runKey}
                labels={labels}
                reduced={reduced}
                onClick={onStepClick ? () => onStepClick(n.step) : undefined}
              />
            </div>
          ))}

          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height}>
            {nodes.map((n) => {
              const s = statusOf(n.step.id);
              const c = s === "passed" ? LINE_ACTIVE : s === "skipped" ? LINE_DIM : LINE_IDLE;
              return (
                <circle
                  key={`port-${n.step.id}`}
                  cx={n.x}
                  cy={n.y + CARD_H}
                  r={3.25}
                  fill="var(--color-canvas)"
                  stroke={c}
                  strokeWidth={1.5}
                />
              );
            })}
          </svg>

          {edges.map((e) => {
            if (!e.branch) return null;
            const st = statusOf(e.targetId);
            const parentDone = statusOf(e.sourceId) === "passed";
            const taken = parentDone && st !== "skipped";
            const skipped = parentDone && st === "skipped";
            return (
              <span
                key={`label-${e.id}`}
                className={cn(
                  "absolute flex h-[1.125rem] -translate-x-1/2 -translate-y-1/2 items-center whitespace-nowrap rounded-[0.375rem] px-[0.4375rem] text-[0.6875rem] transition-colors duration-300",
                  taken
                    ? "bg-info-bg text-info"
                    : skipped
                      ? "bg-[#232a33] text-[#7f99b0] line-through"
                      : "bg-[#262628] text-muted",
                )}
                style={{ left: e.tx, top: e.sy + LABEL_Y }}
              >
                {e.branch.label}
              </span>
            );
          })}

          <AnimatePresence>
            {editing &&
              onAddStep &&
              edges.map((e) => {
                const midY = e.branch ? (e.sy + LABEL_Y + 9 + e.ty) / 2 : (e.sy + e.ty) / 2;
                const src = byId[e.sourceId]?.step.title ?? "";
                return (
                  <motion.button
                    key={`add-${e.id}`}
                    type="button"
                    aria-label={labels.addStep(src)}
                    onClick={() => onAddStep(e.sourceId, e.branch?.id)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="absolute grid size-[1.125rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#29292c] text-muted transition-colors hover:bg-hover hover:text-fg"
                    style={{ left: e.tx, top: midY }}
                  >
                    <Plus aria-hidden className="size-2.5" strokeWidth={1.75} />
                  </motion.button>
                );
              })}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-[0.9375rem] flex h-[1.125rem] items-center gap-2 text-[0.75rem]" aria-live="polite">
        {phase === "idle" && hint && <span className="text-muted">{hint}</span>}
        {phase === "running" && current && (
          <>
            <span className="inline-flex h-[1.125rem] items-center rounded-[0.25rem] bg-info-bg px-1.5 text-[0.6875rem] text-info">
              {labels.running}
            </span>
            <span className="truncate text-muted">{current.title}</span>
          </>
        )}
        {phase === "done" && (
          <>
            <span className="inline-flex h-[1.125rem] items-center rounded-[0.25rem] bg-success-bg px-1.5 text-[0.6875rem] text-success">
              {labels.passed}
            </span>
            <span className="truncate text-muted">{labels.done(passedCount, skippedCount)}</span>
          </>
        )}
        {phase === "stopped" && (
          <>
            <span className="inline-flex h-[1.125rem] items-center rounded-[0.25rem] bg-warning-bg px-1.5 text-[0.6875rem] text-warning">
              {labels.stopped}
            </span>
            {current && <span className="truncate text-muted">{current.title}</span>}
          </>
        )}
      </div>
    </div>
  );
}
