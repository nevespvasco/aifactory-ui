import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type PipelineStepStatus = "idle" | "active" | "done";

export interface PipelineRow {
  /** Row label, e.g. "Asks". */
  label: string;
  /** Row value. Rows flagged `pending` hide it behind a skeleton until the step is done. */
  value?: ReactNode;
  /** Value is only known once the step has run. */
  pending?: boolean;
  /** Confidence badge shown at the row's right once done, e.g. "0.97". */
  confidence?: string;
}

export interface PipelineStep {
  /** Stable id. */
  id: string;
  /** Step name. */
  title: string;
  /** Step kind caption under the title. */
  subtitle: string;
  /** Glyph in the header tile (brand marks are passed in here). */
  icon: ReactNode;
  /** `input` steps render a message preview and show a pause button instead of a run status. */
  kind?: "input" | "step";
  /** Message preview for `input` steps. */
  message?: { title: string; body: string };
  /** Label/value rows for `step` steps. */
  rows?: PipelineRow[];
  /** Latency shown in the footer once done. */
  latency?: string;
  /** Cost shown in the footer once done. */
  cost?: string;
  /** Label for the edge leaving this step, shown once the step has produced it. */
  output?: string;
}

export interface PipelineRun {
  /** Stable id. */
  id: string;
  /** The steps of this run, in execution order. */
  steps: PipelineStep[];
}

export interface DecisionPipelineLabels {
  pause: string;
  resume: string;
  previousRun: string;
  nextRun: string;
  /** Accessible name of a step's button. */
  details: (title: string) => string;
  /** Accessible name of the panel a step opens. */
  inOut: (title: string) => string;
  /** Pager text, e.g. "1 / 3". */
  runOf: (run: number, total: number) => string;
  got: string;
  handsOn: string;
  /** Row label for the last step, which has no output edge. */
  run: string;
  waiting: string;
  working: string;
  done: string;
}

export interface DecisionPipelineProps {
  /** Steps in execution order; they wrap into rows of `columns`. Ignored when `runs` is given. */
  steps?: PipelineStep[];
  /** Several runs of the same pipeline; a pager above the first card switches between them. */
  runs?: PipelineRun[];
  /** Controlled index of the shown run. */
  run?: number;
  /** Index of the run shown first. */
  defaultRun?: number;
  /** Called when the pager switches the run. */
  onRunChange?: (run: number) => void;
  /** Cards per row. */
  columns?: number;
  /** Controlled index of the running step (`steps.length` = all done). */
  activeIndex?: number;
  /** Index the uncontrolled run starts from. */
  defaultActiveIndex?: number;
  /** Advance through the steps automatically. */
  autoPlay?: boolean;
  /** Controlled pause of the automatic run. */
  paused?: boolean;
  /** Whether the automatic run starts paused. */
  defaultPaused?: boolean;
  /** Called when the pause button is pressed. */
  onPausedChange?: (paused: boolean) => void;
  /** Controlled id of the step whose in/out panel is open (`null` = none). */
  selectedStep?: string | null;
  /** Step open first. */
  defaultSelectedStep?: string | null;
  /** Called when a step is opened or closed. */
  onSelectedStepChange?: (id: string | null) => void;
  /** Wait before the input leaves for the first step, ms. */
  startDelayMs?: number;
  /** Time a step spends running, ms. */
  runMs?: number;
  /** Time the result takes to travel along the edge to the next step, ms. */
  travelMs?: number;
  /** Restart after the last step. */
  loop?: boolean;
  /** Called when the running step changes. */
  onStepChange?: (index: number) => void;
  /** Called when the last step finishes. */
  onComplete?: () => void;
  /** Translated copy and accessible names. */
  labels?: Partial<DecisionPipelineLabels>;
  className?: string;
}

const DEFAULT_LABELS: DecisionPipelineLabels = {
  pause: "Pause",
  resume: "Play",
  previousRun: "Previous run",
  nextRun: "Next run",
  details: (title) => `${title} – details`,
  inOut: (title) => `${title} – in and out`,
  runOf: (run, total) => `${run} / ${total}`,
  got: "Got",
  handsOn: "Hands on",
  run: "Run",
  waiting: "waiting",
  working: "working",
  done: "done",
};

const W = 204;
const H = 150;
const GAP_X = 80;
const GAP_Y = 72;
const EASE_GROW = "cubic-bezier(0.32,0.72,0.24,1)";
const INFO = "79 176 254";

const KEYFRAMES = `
@keyframes ui-dppc-spin{to{transform:rotate(360deg)}}
@keyframes ui-dppc-tick{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:scale(1)}}
@keyframes ui-dppc-sheen{from{background-position:100% 0}to{background-position:-100% 0}}
@keyframes ui-dppc-pass{0%{opacity:0;transform:translateX(-110%)}50%{opacity:.12}100%{opacity:0;transform:translateX(110%)}}
@keyframes ui-dppc-drift{0%,100%{transform:translate(-28%,-18%) rotate(-12deg) scale(1)}50%{transform:translate(28%,18%) rotate(40deg) scale(1.1)}}
[data-dppc-card]:hover:not(:has([data-dppc-pause]:hover)) [data-dppc-pager],[data-dppc-pager]:focus-within,[data-dppc-pager][data-open]{clip-path:inset(-4px)}
`;

function Status({ status, labels }: { status: PipelineStepStatus; labels: DecisionPipelineLabels }) {
  const name = status === "done" ? labels.done : status === "active" ? labels.working : labels.waiting;
  return (
    <span className="grid size-3 shrink-0 place-items-center">
      <span
        role={status === "done" ? undefined : "img"}
        aria-label={status === "done" ? undefined : name}
        className={cn(
          "grid place-items-center rounded-[50px]",
          status === "idle" && "size-[5px] bg-white/30",
          status === "active" && "size-3 animate-[ui-dppc-spin_0.8s_linear_infinite] border border-[#4fb0fe]/25 border-t-[#4fb0fe]",
          status === "done" && "size-3 text-success",
        )}
      >
        {status === "done" && <Check role="img" aria-label={name} className="size-3 animate-[ui-dppc-tick_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both]" strokeWidth={2.25} aria-hidden />}
      </span>
    </span>
  );
}

const GLOWS: { w: number; h: number; dur: string; delay: string }[] = [
  { w: 328, h: 182, dur: "1.5s", delay: "-0.3s" },
  { w: 262, h: 155, dur: "1.1s", delay: "-0.6s" },
  { w: 250, h: 250, dur: "1.8s", delay: "-0.9s" },
];

function Glow() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 opacity-0">
      {GLOWS.map((g) => (
        <i
          key={g.dur}
          className="absolute block animate-[ui-dppc-drift_var(--d)_ease-in-out_var(--delay)_infinite]"
          style={
            {
              "--d": g.dur,
              "--delay": g.delay,
              left: "50%",
              top: "50%",
              width: g.w,
              height: g.h,
              marginLeft: -g.w / 2,
              marginTop: -g.h / 2,
              background: `radial-gradient(closest-side, rgb(${INFO} / 0.1), rgb(${INFO} / 0.03) 60%, transparent)`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

function Skeleton({ className }: { className?: string }) {
  return (
    <i
      aria-hidden
      className={cn(
        "block h-2 w-[4.5rem] animate-[ui-dppc-sheen_1.4s_linear_infinite] rounded bg-[length:200%_100%]",
        "bg-[linear-gradient(90deg,rgb(255_255_255/0.05)_0%,rgb(255_255_255/0.11)_50%,rgb(255_255_255/0.05)_100%)]",
        className,
      )}
    />
  );
}

interface CardProps {
  step: PipelineStep;
  status: PipelineStepStatus;
  labels: DecisionPipelineLabels;
  edgeIn?: string;
  placement: "top" | "bottom";
  selected: boolean;
  paused: boolean;
  armed: boolean;
  onSelect: () => void;
  onTogglePaused: () => void;
  pager?: ReactNode;
}

function Card({ step, status, labels, edgeIn, placement, selected, paused, armed, onSelect, onTogglePaused, pager }: CardProps) {
  const input = step.kind === "input";
  const done = status === "done";
  const last = step.output === undefined;
  const dim = status === "idle" && !input && "opacity-55";
  const handsOn = done ? (last ? rowText(step.rows?.[step.rows.length - 1]) : step.output) : undefined;
  return (
    <li
      data-dppc-card
      className="group/card relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) onSelect();
      }}
    >
      {pager}
      {!input && selected && (
        <Popover placement={placement} label={labels.inOut(step.title)}>
          <dl className="grid grid-cols-[62px_1fr] px-3 text-[0.6875rem] leading-[13px]">
            <dt className="text-muted">{labels.got}</dt>
            <dd className="font-[ui-monospace,Menlo,monospace] text-[10.5px] text-[#4fb0fe]">{edgeIn ?? "–"}</dd>
            <dt className="text-muted">{last ? labels.run : labels.handsOn}</dt>
            <dd className="font-[ui-monospace,Menlo,monospace] text-[10.5px] text-[#4fb0fe]">{handsOn ?? "–"}</dd>
          </dl>
        </Popover>
      )}
      <div
        aria-current={status === "active" ? "step" : undefined}
        data-status={status}
        className={cn(
          "relative h-[150px] w-[204px] overflow-hidden rounded-xl bg-surface ring-card-soft",
          !input && (placement === "top"
            ? "hover:shadow-[var(--ring-card-soft),0_-1px_3px_-1px_rgb(0_0_0/0.08)]"
            : "hover:shadow-[var(--ring-card-soft),0_1px_3px_-1px_rgb(0_0_0/0.1)]"),
          (selected || (input && paused)) &&
            (placement === "top"
              ? "shadow-[var(--ring-card-soft),0_-1px_3px_-1px_rgb(0_0_0/0.08)]"
              : "shadow-[var(--ring-card-soft),0_1px_3px_-1px_rgb(0_0_0/0.1)]"),
        )}
      >
        {!input && (
          <button
            type="button"
            aria-label={labels.details(step.title)}
            aria-expanded={selected}
            onClick={onSelect}
            className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4fb0fe]/50"
          />
        )}
        <Glow />
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 w-[285.5px] bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.5),transparent)] opacity-0",
            armed && "animate-[ui-dppc-pass_1.05s_cubic-bezier(0.35,0.05,0.45,0.95)_both]",
          )}
        />
        <div className={cn("relative m-1.5 flex h-10 items-start gap-2.5 px-1.5 pt-2", paused && "transition-opacity duration-300", dim)}>
          <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-surface text-fg-soft ring-card-soft [&_svg]:size-4">
            {step.icon}
          </span>
          <span className="-mt-0.5 min-w-0 flex-1">
            <b className="block truncate text-[13px] leading-4 font-medium text-white">{step.title}</b>
            <span className="block truncate text-[12px] leading-[15px] text-muted">{step.subtitle}</span>
          </span>
          {input ? (
            <button
              type="button"
              aria-label={paused ? labels.resume : labels.pause}
              aria-pressed={paused}
              data-dppc-pause
              onClick={onTogglePaused}
              className="relative z-10 mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted transition-colors outline-none hover:bg-fill hover:text-fg-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4fb0fe]/50"
            >
              {paused ? <Play className="size-3 fill-current" strokeWidth={0} aria-hidden /> : <Pause className="size-3 fill-current" strokeWidth={0} aria-hidden />}
            </button>
          ) : (
            <span className="mt-2">
              <Status status={status} labels={labels} />
            </span>
          )}
        </div>
        <div className={cn("relative mx-1.5 mt-2 rounded-[8px] bg-white/4 ring-inset", paused && "transition-opacity duration-300", dim, input ? "h-[82px] px-3 pt-[11px] pb-2" : "h-16 px-3 py-2")}>
          {input && step.message ? (
            <>
              <p className="truncate text-[12px] leading-[18px] font-medium text-fg">{step.message.title}</p>
              <p className="mt-1.5 line-clamp-2 text-[12px] leading-[18px] text-fg-soft">{step.message.body}</p>
            </>
          ) : (
            <dl className="grid grid-cols-[56px_1fr] text-[12px]">
              {step.rows?.map((row) => {
                const show = !row.pending || done;
                return (
                  <div key={row.label} className="col-span-2 grid h-6 grid-cols-subgrid items-center">
                    <dt className="text-[11px] leading-6 text-muted">{row.label}</dt>
                    <dd className="flex min-w-0 items-center justify-between gap-2">
                      {show ? (
                        <span
                          className={cn(
                            "truncate",
                            row.pending
                              ? "animate-[ui-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both] font-medium text-fg [--in-blur:6px] [--in-y:0px]"
                              : "text-fg-soft",
                          )}
                        >
                          {row.value}
                        </span>
                      ) : (
                        <Skeleton />
                      )}
                      {show && row.confidence && (
                        <span className="animate-[ui-in_0.4s_ease_0.1s_both] rounded-[5px] bg-[#212b34] px-1.5 font-[ui-monospace,Menlo,monospace] text-[10.5px] leading-4 font-medium text-[#4fb0fe] [--in-y:0px]">
                          {row.confidence}
                        </span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
        </div>
        {!input && (
          <div className="relative mt-[9px] flex items-center justify-between px-3 text-[11px] leading-[14px] text-muted">
            {done && (step.latency || step.cost) ? (
              <>
                <span className="tabular-nums">{step.latency}</span>
                <span className="tabular-nums">{step.cost}</span>
              </>
            ) : (
              <span aria-hidden>–</span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function Popover({ placement, label, children }: { placement: "top" | "bottom"; label: string; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const top = placement === "top";
  const hidden = top ? "inset(100% -4px 0)" : "inset(0 -4px 100%)";
  return (
    <div
      role="region"
      aria-label={label}
      className={cn(
        "absolute inset-x-0 h-[54px] bg-[#262628] ring-inset transition-[clip-path] duration-[340ms] ease-grow",
        top ? "-top-10 rounded-xl pt-1.5" : "top-[136px] pt-5",
      )}
      style={{ clipPath: shown ? "inset(-4px)" : hidden }}
    >
      {children}
    </div>
  );
}

function rowText(row?: PipelineRow): ReactNode {
  return row?.value;
}

type EdgeState = "idle" | "travel" | "done";

function edgeGeometry(i: number, columns: number) {
  const col = i % columns;
  const row = Math.floor(i / columns);
  const x = col * (W + GAP_X);
  const y = row * (H + GAP_Y);
  if (col < columns - 1) {
    const y0 = y + H / 2;
    return {
      d: `M${x + W} ${y0}H${x + W + GAP_X}`,
      length: GAP_X,
      a: [x + W, y0],
      b: [x + W + GAP_X, y0],
      label: [x + W + GAP_X / 2, y0],
      dy: "-24px",
    };
  }
  const cx = x + W / 2;
  const tx = W / 2;
  const my = y + H + GAP_Y / 2;
  const r = 10;
  const length = (my - r - (y + H)) + Math.PI * r + (cx - tx - 2 * r) + (y + H + GAP_Y - (my + r));
  return {
    d: `M${cx} ${y + H}V${my - r}Q${cx} ${my} ${cx - r} ${my}H${tx + r}Q${tx} ${my} ${tx} ${my + r}V${y + H + GAP_Y}`,
    length,
    a: [cx, y + H],
    b: [tx, y + H + GAP_Y],
    label: [(cx + tx) / 2, my],
    dy: "-9px",
  };
}

const PARTICLES = [1, 2, 3, 4];

function Chip({ x, y, dy, children }: { x: number; y: number; dy: string; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span
      className="pointer-events-none absolute rounded-[5px] bg-[#212b34] px-1.5 font-[ui-monospace,Menlo,monospace] text-[10.5px] leading-[18px] font-medium whitespace-nowrap text-[#4fb0fe] tabular-nums"
      style={{
        left: x,
        top: y,
        opacity: shown ? 1 : 0,
        transform: `translate(-50%,${dy})${shown ? "" : " scale(0.85)"}`,
        transition: `opacity 0.24s ease 0.22s, transform 0.36s ${EASE_GROW} 0.22s`,
      }}
    >
      {children}
    </span>
  );
}

interface PipelineViewProps {
  steps: PipelineStep[];
  runKey: string;
  columns: number;
  activeIndex?: number;
  defaultActiveIndex: number;
  autoPlay: boolean;
  paused: boolean;
  onTogglePaused: () => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
  startDelayMs: number;
  runMs: number;
  travelMs: number;
  loop: boolean;
  onStepChange?: (index: number) => void;
  onComplete?: () => void;
  labels: DecisionPipelineLabels;
  pager?: ReactNode;
  className?: string;
}

function PipelineView({
  steps,
  runKey,
  columns,
  activeIndex,
  defaultActiveIndex,
  autoPlay,
  paused,
  onTogglePaused,
  selected,
  onSelect,
  startDelayMs,
  runMs,
  travelMs,
  loop,
  onStepChange,
  onComplete,
  labels,
  pager,
  className,
}: PipelineViewProps) {
  const [inner, setInner] = useState(defaultActiveIndex);
  const [travelling, setTravelling] = useState(false);
  const [switched, setSwitched] = useState(false);
  const [armedIndex, setArmedIndex] = useState(-1);
  const firstRun = useRef(true);
  const prevCursor = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setInner(defaultActiveIndex);
    setTravelling(false);
    setSwitched(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);
  const controlled = activeIndex !== undefined;
  const cursor = controlled ? activeIndex : inner;

  useEffect(() => {
    const prev = prevCursor.current;
    prevCursor.current = cursor;
    if (prev !== null && cursor < prev) return;
    const t = setTimeout(() => setArmedIndex(cursor + 1), 50);
    return () => clearTimeout(t);
  }, [cursor]);

  useEffect(() => {
    if (controlled || !autoPlay || paused || selected !== null) return;
    if (cursor >= steps.length) {
      onComplete?.();
      if (!loop) return;
      const t = setTimeout(() => setInner(0), 1600);
      return () => clearTimeout(t);
    }
    const last = cursor === steps.length - 1;
    const input = steps[cursor]?.kind === "input";
    const t = setTimeout(
      () => {
        if (!travelling && !last) return setTravelling(true);
        setTravelling(false);
        setInner(cursor + 1);
        onStepChange?.(cursor + 1);
      },
      travelling ? travelMs : input ? (switched ? startDelayMs / 4 : startDelayMs) : runMs,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, travelling, controlled, autoPlay, paused, selected, loop, startDelayMs, switched, runMs, travelMs, steps.length]);

  const rows = Math.ceil(steps.length / columns);
  const width = columns * W + (columns - 1) * GAP_X;
  const height = rows * H + (rows - 1) * GAP_Y;
  const fit = useFitScale<HTMLDivElement>(width);

  const statusOf = (i: number): PipelineStepStatus =>
    i < cursor ? "done" : i === cursor ? (travelling ? "done" : paused ? "idle" : "active") : "idle";
  const edgeOf = (i: number): EdgeState => (i < cursor ? "done" : i === cursor && travelling ? "travel" : "idle");
  const geometry = steps.slice(0, -1).map((_, i) => edgeGeometry(i, columns));

  return (
    <div ref={fit.ref} className={cn("relative tabular-nums", className)} style={{ width, height, ...fit.style }}>
      <style href="ui-decision-pipeline" precedence="default">
        {KEYFRAMES}
      </style>
      <ol
        className="grid list-none p-0"
        style={{ gridTemplateColumns: `repeat(${columns}, ${W}px)`, columnGap: GAP_X, rowGap: GAP_Y }}
      >
        {steps.map((step, i) => (
          <Card
            key={step.id}
            step={step}
            status={statusOf(i)}
            labels={labels}
            edgeIn={i > 0 ? steps[i - 1].output : undefined}
            placement={Math.floor(i / columns) === 0 ? "top" : "bottom"}
            selected={selected === step.id}
            paused={paused}
            armed={i === armedIndex}
            onSelect={() => onSelect(selected === step.id ? null : step.id)}
            onTogglePaused={onTogglePaused}
            pager={i === 0 ? pager : undefined}
          />
        ))}
      </ol>
      <svg aria-hidden width={width} height={height} className="pointer-events-none absolute inset-0 overflow-visible" fill="none">
        {geometry.map((g, i) => (
          <path
            key={steps[i].id}
            d={g.d}
            strokeWidth={1.25}
            className="transition-[stroke] duration-300 ease-[ease]"
            style={{ stroke: `rgb(${INFO} / ${edgeOf(i) === "idle" ? 0.32 : 0.4})` }}
          />
        ))}
      </svg>
      <svg aria-hidden width={width} height={height} className="pointer-events-none absolute inset-0 overflow-visible" fill="none">
        {geometry.map((g, i) => {
          const lit = edgeOf(i) !== "idle";
          const travel = edgeOf(i) !== "idle";
          return (
            <g key={steps[i].id}>
              {PARTICLES.map((k) => (
                <path
                  key={k}
                  d={g.d}
                  stroke={`rgb(${INFO} / ${1.1 - k * 0.2})`}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeDasharray="10 2000"
                  style={{
                    strokeDashoffset: travel ? -(g.length + 55.8 - 14 * k) : 14 * k,
                    transition: `stroke-dashoffset ${travelMs}ms cubic-bezier(0.45,0,0.25,1)`,
                  }}
                />
              ))}
              {[g.a, g.b].map((c, j) => (
                <circle
                  key={j}
                  cx={c[0]}
                  cy={c[1]}
                  r={3.25}
                  strokeWidth={1.5}
                  className="fill-canvas transition-[stroke] duration-300 ease-[ease]"
                  style={{ stroke: lit ? `rgb(${INFO})` : `rgb(${INFO} / 0.4)` }}
                />
              ))}
            </g>
          );
        })}
      </svg>
      {steps.slice(0, -1).map((step, i) =>
        step.output && edgeOf(i) !== "idle" ? (
          <Chip key={step.id} x={geometry[i].label[0]} y={geometry[i].label[1]} dy={geometry[i].dy}>
            {step.output}
          </Chip>
        ) : null,
      )}
    </div>
  );
}

/**
 * A left-to-right decision pipeline: an input message flows through typed model steps, each
 * answering one question, and the answers travel along labelled edges to the next step. Several
 * `runs` can be paged through, and a step's button opens what it got and handed on.
 */
export function DecisionPipeline({
  steps,
  runs,
  run,
  defaultRun = 0,
  onRunChange,
  columns = 3,
  activeIndex,
  defaultActiveIndex = 0,
  autoPlay = true,
  paused,
  defaultPaused = false,
  onPausedChange,
  selectedStep,
  defaultSelectedStep = null,
  onSelectedStepChange,
  startDelayMs = 600,
  runMs = 760,
  travelMs = 560,
  loop = false,
  onStepChange,
  onComplete,
  labels: labelsProp,
  className,
}: DecisionPipelineProps) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const all = runs ?? [{ id: "run", steps: steps ?? [] }];
  const [runIndex, setRunIndex] = useControllableState({ value: run, defaultValue: defaultRun, onChange: onRunChange });
  const [isPaused, setPaused] = useControllableState({ value: paused, defaultValue: defaultPaused, onChange: onPausedChange });
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedStep,
    defaultValue: defaultSelectedStep,
    onChange: onSelectedStepChange,
  });
  const index = Math.min(Math.max(runIndex, 0), all.length - 1);
  const current = all[index];
  const total = all.length;

  const go = useCallback((delta: number) => setRunIndex((index + delta + total) % total), [index, total, setRunIndex]);

  const pager =
    total > 1 ? (
      <div
        data-dppc-pager
        data-open={isPaused ? "" : undefined}
        className="absolute -top-6 inset-x-0 flex h-[38px] justify-center gap-0.5 rounded-xl bg-[#262628] pt-0.5 ring-inset [clip-path:inset(100%_-4px_0)] transition-[clip-path] duration-[340ms] ease-grow"
      >
        <button
          type="button"
          aria-label={labels.previousRun}
          onClick={() => go(-1)}
          className="grid size-5 cursor-pointer place-items-center rounded-md text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4fb0fe]/50"
        >
          <ChevronLeft className="size-3.5" aria-hidden />
        </button>
        <span className="grid h-5 w-[34px] place-items-center text-[11px] leading-[14px] text-muted tabular-nums">
          {labels.runOf(index + 1, total)}
        </span>
        <button
          type="button"
          aria-label={labels.nextRun}
          onClick={() => go(1)}
          className="grid size-5 cursor-pointer place-items-center rounded-md text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4fb0fe]/50"
        >
          <ChevronRight className="size-3.5" aria-hidden />
        </button>
      </div>
    ) : undefined;

  return (
    <PipelineView
      runKey={current.id}
      steps={current.steps}
      columns={columns}
      activeIndex={activeIndex}
      defaultActiveIndex={defaultActiveIndex}
      autoPlay={autoPlay}
      paused={isPaused}
      onTogglePaused={() => setPaused(!isPaused)}
      selected={selected}
      onSelect={setSelected}
      startDelayMs={startDelayMs}
      runMs={runMs}
      travelMs={travelMs}
      loop={loop}
      onStepChange={onStepChange}
      onComplete={onComplete}
      labels={labels}
      pager={pager}
      className={className}
    />
  );
}
