import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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

/** A kind of step offered by the menu of a `+` on a line. */
export interface FlowStepType {
  id: string;
  /** Name, e.g. `"Send email"`. */
  title: string;
  /** Second line, e.g. `"Gmail"`. */
  subtitle?: string;
  /** Icon shown in the tile. */
  icon?: ReactNode;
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
  /** Accessible label for the add button at the top of a branch. */
  addStepAtStart?: (branchLabel: string) => string;
  /** Accessible label for the remove button of the selected step. */
  remove?: (title: string) => string;
  /** Footer key hints while a step is selected. */
  keyMove?: string;
  keyRemove?: string;
  keyDeselect?: string;
  /** Name of the Escape key in the footer hint. */
  keyEscape?: string;
}

const defaultLabels: Required<FlowBuilderLabels> = {
  run: "Run test",
  stop: "Stop",
  running: "Running",
  passed: "Passed",
  skipped: "Skipped",
  stopped: "Stopped",
  stepCount: (n) => `${n} steps`,
  done: (p, s) => `${p} passed${s ? `, ${s} skipped` : ""}`,
  addStep: (t) => `Add a step after ${t}`,
  canvas: "Workflow steps",
  addStepAtStart: (b) => `Add a step at the start of ${b}`,
  remove: (t) => `Remove ${t}`,
  keyMove: "moves",
  keyRemove: "removes",
  keyDeselect: "deselects",
  keyEscape: "esc",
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
  /** Plays the entrance (cards rise in, lines draw, ports and `+` pop) when the canvas mounts. */
  animateIn?: boolean;
  /** Selected step (controlled). `null` for none. */
  selectedId?: string | null;
  /** Initially selected step when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called when a click, Escape or a removal changes the selection. */
  onSelectedChange?: (id: string | null) => void;
  /** Step kinds offered by the `+` on a line. When set, the `+` opens a menu of them. */
  stepTypes?: FlowStepType[];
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
  /** Called when a kind is picked from the menu of a `+`. */
  onPickStep?: (afterStepId: string, typeId: string, branchId?: string) => void;
  /** Called from the remove button of the selected step and from Delete / Backspace. The first step has none. */
  onRemoveStep?: (id: string) => void;
  /** Called from ↑ / ↓ while a step is selected. */
  onMoveStep?: (id: string, direction: -1 | 1) => void;
}

/* ---------- layout ---------- */

const CARD_W = 256;
const CARD_H = 92;
const GAP = 48;
const BRANCH_GAP = 28;
const BRANCH_DROP = 90;
const ELBOW = 18;
const LABEL_Y = 45;
const LABEL_H = 18;
const PAD_TOP = 24;
const STUB = 40;
const STUB_RUNNING = 16;
const PAD_BOTTOM = 8;
const MENU_W = 248;

interface CardPart {
  kind: "card";
  key: string;
  step: FlowStep;
  x: number;
  y: number;
  index: number;
  first: boolean;
}
interface PortPart {
  kind: "port";
  key: string;
  id: string;
  x: number;
  y: number;
  k: number;
}
interface EdgePart {
  kind: "edge";
  key: string;
  x: number;
  y: number;
  h: number;
  k: number;
  from: string;
  to?: string;
  branch?: FlowBranch;
  stub?: boolean;
}
interface SplitPart {
  kind: "split";
  key: string;
  id: string;
  x: number;
  y: number;
  k: number;
  branches: { branch: FlowBranch; x: number; first?: string }[];
}
type Part = CardPart | PortPart | EdgePart | SplitPart;

function stepWidth(s: FlowStep): number {
  if (!s.branches?.length) return CARD_W;
  const w = s.branches.reduce((a, b) => a + seqWidth(b.steps), 0) + BRANCH_GAP * (s.branches.length - 1);
  return Math.max(CARD_W, w);
}
function seqWidth(seq: FlowStep[]): number {
  return Math.max(CARD_W, ...seq.map(stepWidth));
}

/** Cards, ports, lines and branch splits in reading order, with the stagger index of each `+`. */
function layout(steps: FlowStep[]) {
  const parts: Part[] = [];
  const ends: PortPart[] = [];
  const stubs: EdgePart[] = [];
  let card = 0;
  let k = 0;
  const seq = (list: FlowStep[], cx: number, top: number, incoming?: EdgePart) => {
    let y = top;
    let inEdge = incoming;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      parts.push({ kind: "card", key: `card-${s.id}`, step: s, x: cx, y, index: card++, first: parts.length === 0 });
      const bottom = y + CARD_H;
      const port: PortPart = { kind: "port", key: `port-${s.id}`, id: s.id, x: cx, y: bottom, k: inEdge?.k ?? 0 };
      parts.push(port);
      if (s.branches?.length) {
        const split: SplitPart = { kind: "split", key: `split-${s.id}`, id: s.id, x: cx, y: bottom, k: 0, branches: [] };
        parts.push(split);
        let left = cx - stepWidth(s) / 2;
        s.branches.forEach((b, bi) => {
          const w = seqWidth(b.steps);
          const bx = left + w / 2;
          split.branches.push({ branch: b, x: bx, first: b.steps[0]?.id });
          const labelBottom = bottom + LABEL_Y + LABEL_H / 2;
          const ty = bottom + BRANCH_DROP;
          const e: EdgePart = { kind: "edge", key: `edge-${s.id}-${b.id}`, x: bx, y: labelBottom, h: ty - labelBottom, k: k++, from: s.id, to: b.steps[0]?.id, branch: b };
          if (bi === 0) split.k = e.k;
          parts.push(e);
          seq(b.steps, bx, ty, e);
          left += w + BRANCH_GAP;
        });
        return;
      }
      const next = list[i + 1];
      if (next) {
        const e: EdgePart = { kind: "edge", key: `edge-${s.id}`, x: cx, y: bottom, h: GAP, k: k++, from: s.id, to: next.id };
        port.k = e.k;
        parts.push(e);
        inEdge = e;
        y = bottom + GAP;
      } else {
        const e: EdgePart = { kind: "edge", key: `end-${s.id}`, x: cx, y: bottom, h: STUB, k: 0, from: s.id, stub: true };
        stubs.push(e);
        ends.push(port);
        parts.push(e);
      }
    }
  };
  const w = seqWidth(steps);
  seq(steps, w / 2, PAD_TOP);
  stubs.forEach((e) => (e.k = k));
  ends.forEach((p) => (p.k = k));
  const height =
    Math.max(
      0,
      ...parts.map((p) => (p.kind === "card" ? p.y + CARD_H : p.kind === "edge" && p.stub ? p.y + STUB : 0)),
    ) + PAD_BOTTOM;
  return { parts, width: w, height };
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

/* ---------- look ---------- */

const LINE_IDLE = "#3f6b8c";
const LINE_ACTIVE = "#4a86b5";
const LINE_DIM = "#3a4c5e";

const keyframes = [
  "@keyframes ui-flbc-in{from{opacity:0;transform:translateY(8px) scale(0.97);filter:blur(2px)}to{opacity:1;transform:none;filter:blur(0)}}",
  "@keyframes ui-flbc-pop{from{opacity:0;transform:scale(0.5)}to{opacity:1;transform:none}}",
  "@keyframes ui-flbc-tag{from{opacity:0;transform:scale(0.85);filter:blur(1px)}to{opacity:1;transform:none;filter:blur(0)}}",
  "@keyframes ui-flbc-fade{from{opacity:0}to{opacity:1}}",
  "@keyframes ui-flbc-draw{from{transform:scaleY(0)}to{transform:none}}",
  "@keyframes ui-flbc-run{from{background-position:0 -100%}to{background-position:0 200%}}",
  "@keyframes ui-flbc-menu{from{opacity:0}to{opacity:1}}",
  "@keyframes ui-flbc-turn{to{transform:rotate(360deg)}}",
  "@keyframes ui-flbc-sweep{from{background-position:-100% 0}to{background-position:200% 0}}",
  "@keyframes ui-flbc-shine{from{background-position:100% 0}to{background-position:0% 0}}",
  "@keyframes ui-flbc-got{0%,30%{opacity:1}to{opacity:0}}",
  "@keyframes ui-flbc-gf-color{from{transform:none}to{transform:translate(-10.7px,-76.9px) scale(1.061,1.768)}}",
  "@keyframes ui-flbc-gf-light{from{transform:none}to{transform:translate(-8.9px,-67.9px) scale(1.031,1.614)}}",
  "@keyframes ui-flbc-pixel{0%,100%{opacity:1}50%{opacity:0.25}}",
].join("");

function Keyframes() {
  return (
    <style href="ui-flbc-keyframes" precedence="default">
      {keyframes}
    </style>
  );
}

const delay = (s: number): CSSProperties => ({ animationDelay: `${Math.round(s * 1000)}ms` });

type Phase = "idle" | "running" | "done" | "stopped";

function StopIcon() {
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0">
      <rect x="2.5" y="2.5" width="7" height="7" rx="1.5" fill="currentColor" />
    </svg>
  );
}

function StatusBadge({ status, kind, labels, enter }: { status: FlowStepStatus; kind?: string; labels: Required<FlowBuilderLabels>; enter: boolean }) {
  const base = "inline-flex h-[18px] shrink-0 items-center rounded-[4px] text-[11px] font-medium leading-[18px]";
  const tag = "animate-[ui-flbc-tag_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both]";
  if (status === "running")
    return (
      <span className={cn(base, tag, "gap-[3.5px] pl-[3px] pr-1.5 bg-[#4fb0fe]/14 text-[#6cbcff] light:text-[#0d74ce]")}>
        <span aria-hidden className="size-[11.5px] shrink-0 rounded-full border border-[#6cbcff]/30 border-t-[#6cbcff] light:border-[#0d74ce]/30 light:border-t-[#0d74ce] animate-[ui-flbc-turn_0.7s_linear_infinite]" />
        {labels.running}
      </span>
    );
  if (status === "passed")
    return (
      <span className={cn(base, tag, "gap-1 pl-1 pr-1.5 bg-[#46c878]/14 text-[#6fd398] light:text-[#1f8d47]")}>
        <Check aria-hidden className="size-[11px]" strokeWidth={2.25} />
        {labels.passed}
      </span>
    );
  if (status === "skipped") return <span className={cn(base, tag, "px-1.5 bg-white/7 text-subtle")}>{labels.skipped}</span>;
  if (status === "stopped") return <span className={cn(base, tag, "px-1.5 bg-warning-bg text-warning")}>{labels.stopped}</span>;
  return kind ? <span className={cn(base, enter && tag, "px-1.5 bg-white/7 text-fg-soft")}>{kind}</span> : null;
}

const tileTones: Record<FlowIconTone, string> = {
  solid: "bg-white/90 text-[#161618]",
  dark: "bg-[#0e0e0f] text-fg ring-inset-soft",
  subtle: "bg-surface text-fg ring-card-soft",
};

const formatTime = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function StepCard({
  step,
  status,
  elapsed,
  time,
  runKey,
  selected,
  labels,
  enter,
  onClick,
}: {
  step: FlowStep;
  status: FlowStepStatus;
  elapsed: number;
  time?: number;
  runKey: number;
  selected: boolean;
  labels: Required<FlowBuilderLabels>;
  enter: boolean;
  onClick: () => void;
}) {
  const running = status === "running";
  const skipped = status === "skipped";
  const fade = cn("transition-opacity duration-300", skipped && "opacity-40");
  const shown = running ? Math.floor(elapsed / 100) / 10 : status === "passed" || status === "stopped" ? (time ?? 0) / 1000 : null;
  return (
    <button
      type="button"
      onClick={onClick}
      data-status={status}
      aria-pressed={selected}
      aria-description={status !== "idle" ? labels[status] : undefined}
      className={"group/step relative isolate block h-[92px] w-64 rounded-[8px] text-left outline-none transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] active:[transform:scale(0.985)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/30"}
    >
      <span
        className={cn(
          "absolute inset-0 overflow-hidden rounded-[8px] [transition:background-color_0.2s_ease,box-shadow_0.2s_ease]",
          skipped ? "bg-transparent" : "bg-surface",
          selected
            ? "[box-shadow:0_0_0_1px_rgb(255_255_255/0.2),0_8px_20px_-8px_rgb(0_0_0/0.2)] light:[box-shadow:0_0_0_1px_rgb(0_0_0/0.2),0_8px_20px_-8px_rgb(0_0_0/0.12)]"
            : "ring-card-soft group-hover/step:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_2px_8px_-2px_rgb(0_0_0/0.12)] light:group-hover/step:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.16),0_2px_8px_-2px_rgb(0_0_0/0.08)]",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute left-2.5 top-[13px] grid size-6 place-items-center rounded-[7px] transition-[background-color,opacity] duration-300 [&_svg]:size-3.5 [&_svg]:stroke-[1.75]",
            tileTones[step.iconTone ?? "subtle"],
            fade,
          )}
        >
          {step.icon}
        </span>
        <span className="absolute left-[42px] right-2.5 top-2.5 flex items-start gap-2">
          <span className={cn("block min-w-0 flex-1", fade)}>
            <span className="block truncate text-[13px] font-medium leading-4 text-white">{step.title}</span>
            {step.subtitle && <span className="block truncate text-[11px] leading-[14px] text-muted">{step.subtitle}</span>}
          </span>
          <StatusBadge key={status} status={status} kind={step.kind} labels={labels} enter={enter} />
        </span>
        {step.description && (
          <span
            className={cn(
              "absolute left-2.5 right-2.5 top-[46.5px] block truncate text-[12px] leading-[16.5px] text-fg-soft",
              running &&
                "bg-[linear-gradient(90deg,var(--sh-a)_0%,var(--sh-a)_40%,var(--sh-b)_50%,var(--sh-a)_60%,var(--sh-a)_100%)] bg-[length:250%_100%] bg-clip-text [--sh-a:color-mix(in_oklab,var(--color-white)_62%,transparent)] [--sh-b:var(--color-white)] [-webkit-text-fill-color:transparent] animate-[ui-flbc-shine_2s_linear_infinite]",
              fade,
            )}
          >
            {step.description}
          </span>
        )}
        <span className={cn("absolute left-2.5 right-2.5 top-[67.5px] flex h-4 items-center gap-2", fade)}>
          <span className="relative h-[3px] flex-1 overflow-hidden rounded-[2px] bg-white/7">
            <i
              className={cn(
                "absolute inset-0 origin-left rounded-[2px] [transition:transform_0.6s_cubic-bezier(0.32,0.72,0.24,1),background-color_0.3s_ease]",
                running
                  ? "bg-[#4fb0fe]/0 bg-[linear-gradient(90deg,transparent,#5fa3dc_55%,#7cc0f2_75%,transparent)] bg-[length:45%_100%] bg-no-repeat animate-[ui-flbc-sweep_1.1s_ease-in-out_infinite]"
                  : status === "passed"
                    ? "bg-[#4fb0fe]/55 light:bg-[#80c8fe]"
                    : status === "stopped"
                      ? "[transform:scaleX(0.35)] bg-[#4fb0fe]/55"
                      : "[transform:scaleX(0)] bg-[#4fb0fe]",
              )}
            />
          </span>
          <span className="min-w-[22px] shrink-0 whitespace-nowrap text-right text-[11px] tabular-nums leading-[14px] text-muted">
            {shown === null ? "–" : formatTime(shown * 1000)}
          </span>
        </span>
      </span>
      {running && (
        <span
          key={`got-${runKey}`}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[8px] bg-[linear-gradient(180deg,rgb(226_244_255/0.9)_0%,rgb(160_196_222/0.55)_40%,rgb(70_86_102/0.3)_80%,transparent)] mix-blend-screen animate-[ui-flbc-got_0.95s_cubic-bezier(0.22,1,0.36,1)_both]"
        >
          <span className="absolute left-[-78px] top-[-80.5px] h-[213px] w-[408px] bg-[radial-gradient(closest-side,rgb(79_176_254/0.22),transparent)] animate-[ui-flbc-gf-color_0.95s_ease-in-out_both]" />
          <span className="absolute left-[-45px] top-[-76.5px] h-[173px] w-[341px] bg-[radial-gradient(closest-side,rgb(220_238_255/0.16),transparent)] animate-[ui-flbc-gf-light_0.95s_ease-in-out_both]" />
        </span>
      )}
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
  canvasHeight = 420,
  animateIn = false,
  selectedId,
  defaultSelectedId = null,
  onSelectedChange,
  stepTypes,
  labels: labelOverrides,
  onRun,
  onStop,
  onComplete,
  onStepClick,
  onAddStep,
  onPickStep,
  onRemoveStep,
  onMoveStep,
  className,
  ...props
}: FlowBuilderProps) {
  const labels = { ...defaultLabels, ...labelOverrides } as Required<FlowBuilderLabels>;
  const reduced = !!useReducedMotion();

  const { parts, width, height } = useMemo(() => layout(steps), [steps]);
  const plan = useMemo(() => buildPlan(steps), [steps]);
  const total = useMemo(() => countSteps(steps), [steps]);
  const titles = useMemo(() => {
    const map: Record<string, string> = {};
    parts.forEach((p) => p.kind === "card" && (map[p.step.id] = p.step.title));
    return map;
  }, [parts]);
  const cardY = useMemo(() => {
    const map: Record<string, number> = {};
    parts.forEach((p) => p.kind === "card" && (map[p.step.id] = p.y));
    return map;
  }, [parts]);
  const firstId = steps[0]?.id;

  const [selected, setSelected] = useControllableState<string | null>({ value: selectedId, defaultValue: defaultSelectedId, onChange: onSelectedChange });
  const [phase, setPhase] = useState<Phase>("idle");
  const [index, setIndex] = useState(-1);
  const [runKey, setRunKey] = useState(0);
  const [statuses, setStatuses] = useState<Record<string, FlowStepStatus>>({});
  const [times, setTimes] = useState<Record<string, number>>({});
  const [elapsed, setElapsed] = useState(0);
  const [menu, setMenu] = useState<{ key: string; from: string; branchId?: string; label: string; left: number; top: number } | null>(null);
  const startedAt = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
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
    if (cur && statuses[cur.id] === "running") {
      setStatuses((s) => ({ ...s, [cur.id]: "stopped" }));
      setTimes((t) => ({ ...t, [cur.id]: performance.now() - startedAt.current }));
    }
    setPhase("stopped");
    onStop?.();
  };

  useEffect(() => {
    if (!autoRun) return;
    const t = setTimeout(start, autoRunDelay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, autoRunDelay]);

  useEffect(() => {
    if (phase !== "running") return;
    const step = plan.order[index];
    if (!step) return;
    const dur = step.duration ?? 800;
    startedAt.current = performance.now();
    setElapsed(0);
    const tick = setInterval(() => setElapsed(performance.now() - startedAt.current), 100);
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
    const top = step ? cardY[step.id] : undefined;
    if (!el || top === undefined) return;
    const bottom = top + CARD_H;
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
  }, [phase, index, plan, cardY, reduced]);

  // close the step menu on an outside press
  useEffect(() => {
    if (!menu) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || (t as HTMLElement).closest?.(`[data-plus="${menu.key}"]`)) return;
      setMenu(null);
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [menu]);

  useLayoutEffect(() => {
    if (menu) menuRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [menu]);

  const statusOf = (id?: string): FlowStepStatus => (id ? (statuses[id] ?? "idle") : "idle");
  const running = phase === "running";
  const editing = phase !== "running" && phase !== "done";
  const current = plan.order[index];
  const footStep = current && statuses[current.id] === "passed" && plan.order[index + 1] ? plan.order[index + 1] : current;
  const passedCount = Object.values(statuses).filter((s) => s === "passed").length;
  const skippedCount = Object.values(statuses).filter((s) => s === "skipped").length;
  const lineTone = (to?: string, from?: string) => {
    const s = statusOf(to);
    if (s === "skipped") return LINE_DIM;
    if (s === "passed" || s === "running" || s === "stopped" || (from && !to && statusOf(from) === "passed")) return LINE_ACTIVE;
    return LINE_IDLE;
  };

  const plusLabel = (e: EdgePart) => (e.branch ? labels.addStepAtStart(e.branch.label) : labels.addStep(titles[e.from] ?? ""));

  const openMenu = (e: EdgePart, button: HTMLElement) => {
    const box = root.current?.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    if (!box) return;
    const h = 8 + (stepTypes?.length ?? 0) * 40;
    const limit = root.current?.parentElement?.getBoundingClientRect().bottom ?? window.innerHeight;
    const below = b.bottom + 7.5 + h <= limit;
    setMenu({
      key: e.key,
      from: e.from,
      branchId: e.branch?.id,
      label: plusLabel(e),
      left: b.left + b.width / 2 - box.left - MENU_W / 2,
      top: below ? b.bottom - box.top + 7.5 : b.top - box.top - 7.5 - h,
    });
  };

  const closeMenu = (focusPlus: boolean) => {
    const key = menu?.key;
    setMenu(null);
    if (focusPlus && key) root.current?.querySelector<HTMLElement>(`[data-plus="${key}"]`)?.focus();
  };

  const onCanvasKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!selected) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setSelected(null);
    } else if ((e.key === "Delete" || e.key === "Backspace") && onRemoveStep && selected !== firstId) {
      e.preventDefault();
      onRemoveStep(selected);
      setSelected(null);
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && onMoveStep) {
      e.preventDefault();
      onMoveStep(selected, e.key === "ArrowUp" ? -1 : 1);
    }
  };

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1]?.focus();
    } else if (e.key === "Tab") {
      closeMenu(false);
    }
  };

  const showKeys = editing && !!selected && (!!onRemoveStep || !!onMoveStep);
  const footKey = running || phase === "stopped" ? `${phase}-${footStep?.id}` : phase === "done" ? "done" : showKeys ? "keys" : "hint";

  return (
    <div
      ref={root}
      className={cn("@container relative flex w-[38.75rem] max-w-full flex-col pt-[27px] pb-[25px] motion-reduce:**:animate-none!", className)}
      {...props}
    >
      <Keyframes />
      <div className="flex h-7 items-center justify-between">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="truncate text-[13px] font-medium text-white">{title}</h3>
          <span className="shrink-0 text-xs leading-5 tabular-nums text-muted">{labels.stepCount(total)}</span>
        </div>
        <button
          type="button"
          onClick={running ? stop : start}
          disabled={!running && !plan.order.length}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-[6px] pl-2 pr-2.5 text-[12.5px] font-medium outline-none [transition:background-color_0.16s_ease,opacity_0.16s_ease,transform_0.16s_cubic-bezier(0.32,0.72,0.24,1)] active:[transform:scale(0.97)] active:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/30",
            running
              ? "bg-surface text-fg ring-card-soft hover:bg-white/7"
              : "bg-solid text-solid-fg disabled:opacity-45",
          )}
        >
          {running ? <StopIcon /> : <Play aria-hidden className="size-[13px]" strokeWidth={2} />}
          {running ? labels.stop : labels.run}
        </button>
      </div>

      <div
        ref={viewport}
        role="group"
        aria-label={labels.canvas}
        onKeyDown={onCanvasKey}
        className="relative mt-1.5 overflow-y-auto overflow-x-hidden @max-[38rem]:overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_22px,black_calc(100%-4px),transparent)] [&::-webkit-scrollbar]:hidden"
        style={{ height: canvasHeight }}
      >
        <div className="relative mx-auto" style={{ width, height }}>
          {parts.map((p) => {
            if (p.kind === "card") {
              const st = statusOf(p.step.id);
              const removable = selected === p.step.id && !!onRemoveStep && !p.first && editing;
              return (
                <div
                  key={p.key}
                  className={cn("absolute w-64", animateIn && "animate-[ui-flbc-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
                  style={{ left: p.x - CARD_W / 2, top: p.y, ...(animateIn ? delay(0.045 * p.index) : {}) }}
                >
                  <StepCard
                    step={p.step}
                    status={st}
                    elapsed={elapsed}
                    time={times[p.step.id]}
                    runKey={runKey}
                    selected={selected === p.step.id}
                    labels={labels}
                    enter={animateIn}
                    onClick={() => {
                      setSelected(p.step.id);
                      onStepClick?.(p.step);
                    }}
                  />
                  {removable && (
                    <button
                      type="button"
                      aria-label={labels.remove(p.step.title)}
                      onClick={() => {
                        onRemoveStep(p.step.id);
                        setSelected(null);
                      }}
                      className={"absolute -right-2 -top-2 grid size-[22px] place-items-center rounded-full bg-[#2a2a2d] text-fg-soft ring-card-soft outline-none transition-colors hover:text-[#ff6b5f] focus-visible:outline-2 focus-visible:outline-white/30 light:bg-[#fff] light:hover:text-[#f04438] animate-[ui-flbc-pop_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both]"}
                    >
                      <svg aria-hidden viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" className="size-3">
                        <path d="M1.5 1h9M4.5 1V.5h3V1" />
                        <path d="M2.5 2.5l.6 7.5h5.8l.6-7.5" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            }
            if (p.kind === "port") {
              const st = statusOf(p.id);
              return (
                <i
                  key={p.key}
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute size-[7px] rounded-[50%] bg-surface",
                    st === "skipped" ? "[box-shadow:inset_0_0_0_1.5px_rgb(79_176_254/0.2)]" : "[box-shadow:inset_0_0_0_1.5px_rgb(79_176_254/0.55)] light:[box-shadow:inset_0_0_0_1.5px_#80c8fe]",
                    animateIn && "animate-[ui-flbc-pop_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  )}
                  style={{ left: p.x - 3.5, top: p.y - 3.5, ...(animateIn ? delay(0.125 + 0.045 * p.k) : {}) }}
                />
              );
            }
            if (p.kind === "split") {
              const stem = statusOf(p.id) === "passed" ? LINE_ACTIVE : LINE_IDLE;
              const xs = p.branches.map((b) => b.x);
              const left = Math.min(p.x, ...xs);
              const right = Math.max(p.x, ...xs);
              const drop = LABEL_Y - LABEL_H / 2 - ELBOW;
              return (
                <div
                  key={p.key}
                  aria-hidden
                  className={cn("pointer-events-none absolute", animateIn && "animate-[ui-flbc-draw_0s_ease]")}
                  style={{ left: left - 14, top: p.y, width: right - left + 28, height: LABEL_Y + LABEL_H / 2, ...(animateIn ? delay(0.11 + 0.045 * p.k) : {}) }}
                >
                  <div
                    className={cn(
                      "absolute top-0 w-0 before:absolute before:left-[-0.75px] before:top-0 before:h-full before:w-[1.5px] before:origin-top before:bg-[var(--line)] before:[transition:background-color_0.3s]",
                      animateIn && "before:animate-[ui-flbc-draw_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both] before:[animation-delay:var(--d)]",
                    )}
                    style={{ left: p.x - left + 14, height: ELBOW, "--line": stem, "--d": `${Math.round((0.11 + 0.045 * p.k) * 1000)}ms` } as CSSProperties}
                  />
                  {p.branches.map((b) => {
                    const tone = statusOf(p.id) === "passed" ? lineTone(b.first) : LINE_IDLE;
                    const dir = Math.sign(b.x - p.x);
                    return (
                      <div
                        key={b.branch.id}
                        className={cn(
                          "absolute before:absolute before:inset-0 before:border-[var(--line)] before:[transition:border-color_0.3s]",
                          dir > 0 && "before:rounded-tr-[8px] before:border-r-[1.5px] before:border-t-[1.5px]",
                          dir < 0 && "before:rounded-tl-[8px] before:border-l-[1.5px] before:border-t-[1.5px]",
                          dir === 0 && "before:left-[-0.75px] before:w-[1.5px] before:bg-[var(--line)]",
                          animateIn && `before:animate-[ui-flbc-fade_0.3s_ease_both] before:[animation-delay:var(--d)]`,
                        )}
                        style={
                          {
                            left: (dir >= 0 ? p.x : b.x) - left + 14 - (dir !== 0 ? 0.75 : 0),
                            top: ELBOW - 0.75,
                            width: dir === 0 ? 0 : Math.abs(b.x - p.x) + 1.5,
                            height: drop + 0.75,
                            "--line": tone,
                            "--d": `${Math.round((0.11 + 0.045 * p.k) * 1000)}ms`,
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                  {p.branches.map((b) => {
                    const st = statusOf(b.first);
                    const parentDone = statusOf(p.id) === "passed";
                    const taken = parentDone && st !== "skipped";
                    const skipped = parentDone && st === "skipped";
                    return (
                      <span
                        key={`label-${b.branch.id}`}
                        className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center"
                        style={{ left: b.x - left + 14, top: LABEL_Y }}
                      >
                        <span
                          className={cn(
                            "flex h-[1.125rem] items-center whitespace-nowrap rounded-[0.375rem] px-[0.4375rem] text-[0.6875rem] transition-colors duration-300",
                            taken ? "bg-info-bg text-info" : skipped ? "bg-[#232a33] text-[#7f99b0] line-through" : "bg-[#262628] text-muted",
                            animateIn && "animate-[ui-flbc-pop_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                          )}
                          style={animateIn ? delay(0.11 + 0.045 * p.k) : undefined}
                        >
                          {b.branch.label}
                        </span>
                      </span>
                    );
                  })}
                </div>
              );
            }
            const st = statusOf(p.to);
            const plusShown = editing && !!onAddStep;
            const open = menu?.key === p.key;
            const h = p.stub && running ? STUB_RUNNING : p.h;
            return (
              <div
                key={p.key}
                className={cn(
                  "absolute w-6",
                  animateIn && "animate-[ui-flbc-draw_0s_ease] [animation-delay:var(--d)]",
                  "before:absolute before:left-[calc(50%-0.75px)] before:top-0 before:h-full before:w-[1.5px] before:origin-top before:[transition:background-color_0.3s]",
                  st === "skipped" ? "before:bg-[repeating-linear-gradient(to_bottom,var(--line)_0_3px,transparent_3px_6px)]" : "before:bg-[var(--line)]",
                  animateIn && "before:animate-[ui-flbc-draw_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both] before:[animation-delay:var(--d)]",
                  st === "running" &&
                    "after:absolute after:left-[calc(50%-0.75px)] after:top-0 after:h-full after:w-[1.5px] after:bg-[linear-gradient(to_bottom,transparent,#9fd3ff,transparent)] after:bg-[length:100%_50%] after:bg-no-repeat after:animate-[ui-flbc-run_0.6s_ease-out_both]",
                )}
                style={
                  {
                    left: p.x - 12,
                    top: p.y,
                    height: h,
                    "--line": p.stub ? lineTone(undefined, p.from) : lineTone(p.to),
                    "--d": `${Math.round((0.155 + 0.045 * p.k) * 1000)}ms`,
                  } as CSSProperties
                }
              >
                {onAddStep && (
                  <button
                    type="button"
                    data-plus={p.key}
                    aria-label={plusLabel(p)}
                    aria-haspopup={stepTypes?.length ? "menu" : undefined}
                    aria-expanded={stepTypes?.length ? open : undefined}
                    tabIndex={plusShown ? undefined : -1}
                    aria-hidden={plusShown ? undefined : true}
                    onClick={(ev) => {
                      onAddStep(p.from, p.branch?.id);
                      if (!stepTypes?.length) return;
                      if (open) closeMenu(false);
                      else openMenu(p, ev.currentTarget);
                    }}
                    className={cn(
                      "absolute left-0.5 grid size-5 place-items-center rounded-[50%] bg-surface text-white/46 ring-card-soft outline-none [transition:color_0.16s_ease,box-shadow_0.16s_ease] hover:text-fg hover:ring-card-strong focus-visible:outline-2 focus-visible:outline-white/30",
                      p.stub ? "bottom-0" : "top-[calc(50%-10px)]",
                      animateIn && "animate-[ui-flbc-pop_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                      open && "text-fg ring-card-strong ![transform:rotate(90deg)_scale(1.15)]",
                      !plusShown && "pointer-events-none invisible",
                    )}
                    style={animateIn ? delay(0.245 + 0.045 * p.k) : undefined}
                  >
                    <svg
                      aria-hidden
                      viewBox="0 0 12 12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.25}
                      strokeLinecap="round"
                      className="size-3"
                    >
                      <path d="M6 2.5v7M2.5 6h7" />
                    </svg>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <footer role="status" aria-live="polite" className="mt-1 flex h-8 items-start pt-1.5 text-xs">
        <span key={footKey} className="inline-flex h-5 min-w-0 items-center gap-2 animate-[ui-flbc-fade_0.24s_ease_both]">
          {(running || phase === "stopped") && footStep && (
            <>
              <span
                className={cn(
                  "inline-flex h-[18px] shrink-0 items-center rounded-[4px] px-1.5 text-[11px] font-medium",
                  running ? "bg-[#4fb0fe]/14 text-[#6cbcff] light:text-[#0d74ce]" : "bg-warning-bg text-warning",
                )}
              >
                {running ? labels.running : labels.stopped}
              </span>
              <span className="truncate leading-5 text-muted">{footStep.title}</span>
            </>
          )}
          {phase === "done" && (
            <>
              <span className="inline-flex h-[18px] shrink-0 items-center rounded-[4px] bg-success-bg px-1.5 text-[11px] font-medium text-success">
                {labels.passed}
              </span>
              <span className="truncate leading-5 text-muted">{labels.done(passedCount, skippedCount)}</span>
            </>
          )}
          {editing && showKeys && (
            <span className="truncate leading-5 text-muted [&_kbd]:mx-px [&_kbd]:inline-grid [&_kbd]:h-4 [&_kbd]:min-w-4 [&_kbd]:place-items-center [&_kbd]:rounded-[4px] [&_kbd]:bg-white/7 [&_kbd]:px-1 [&_kbd]:font-sans [&_kbd]:text-[10.5px] [&_kbd]:text-fg-soft [&_kbd]:before:content-[attr(data-key)]">
              {onMoveStep && (
                <>
                  <kbd data-key="↑" />
                  <kbd data-key="↓" /> {labels.keyMove} ·{" "}
                </>
              )}
              {onRemoveStep && (
                <>
                  <kbd data-key="⌫" /> {labels.keyRemove} ·{" "}
                </>
              )}
              <kbd data-key={labels.keyEscape} /> {labels.keyDeselect}
            </span>
          )}
          {editing && !showKeys && hint && <span className="truncate leading-5 text-muted">{hint}</span>}
        </span>
      </footer>

      {menu && stepTypes?.length ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={menu.label}
          onKeyDown={onMenuKey}
          className="absolute z-20 w-62 rounded-[10px] bg-[#1f1f22] p-1 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_32px_-8px_rgb(0_0_0/0.6)] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_12px_32px_-8px_rgb(0_0_0/0.16)] animate-[ui-flbc-menu_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both]"
          style={{ left: menu.left, top: menu.top }}
        >
          {stepTypes.map((t) => (
            <button
              key={t.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                onPickStep?.(menu.from, t.id, menu.branchId);
                closeMenu(true);
              }}
              className="flex h-10 w-60 items-center gap-2.5 rounded-[7px] px-2 text-left outline-none transition-colors hover:bg-white/5 focus-visible:bg-white/5 animate-[ui-flbc-fade_0.2s_ease_both]"
            >
              <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-surface text-fg ring-card-soft [&_svg]:size-4 [&_svg]:stroke-[1.6]">
                {t.icon}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] leading-4 text-white">{t.title}</span>
                {t.subtitle && <span className="truncate text-[11px] leading-[14px] text-muted">{t.subtitle}</span>}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
