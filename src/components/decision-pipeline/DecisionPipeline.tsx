import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, Pause } from "lucide-react";
import { cn } from "@/lib/cn";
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
  /** `input` steps render a message preview and show a pause glyph instead of a run status. */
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

export interface DecisionPipelineProps {
  /** Steps in execution order; they wrap into rows of `columns`. */
  steps: PipelineStep[];
  /** Cards per row. */
  columns?: number;
  /** Controlled index of the running step (`steps.length` = all done). */
  activeIndex?: number;
  /** Index the uncontrolled run starts from. */
  defaultActiveIndex?: number;
  /** Advance through the steps automatically. */
  autoPlay?: boolean;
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
  className?: string;
}

const W = 204;
const H = 150;
const GAP_X = 80;
const GAP_Y = 72;

function StatusGlyph({ status, input }: { status: PipelineStepStatus; input: boolean }) {
  if (input) return <Pause className="size-[0.6875rem] fill-current text-muted" strokeWidth={0} aria-hidden />;
  if (status === "done")
    return (
      <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.25 }}>
        <Check className="size-3 text-success" strokeWidth={2.25} aria-hidden />
      </motion.span>
    );
  if (status === "active")
    return (
      <span
        aria-hidden
        className="size-3 animate-spin rounded-full border-[1.5px] border-info/35 border-l-info"
      />
    );
  return <span aria-hidden className="size-1 rounded-full bg-subtle" />;
}

function Card({ step, status }: { step: PipelineStep; status: PipelineStepStatus }) {
  const reduce = useReducedMotion();
  const input = step.kind === "input";
  const done = status === "done";
  return (
    <li
      aria-current={status === "active" ? "step" : undefined}
      data-status={status}
      className={cn(
        "relative overflow-hidden rounded-[0.875rem] border border-line bg-surface shadow-card transition-opacity duration-500",
        status === "idle" && "opacity-60",
      )}
      style={{ width: W, height: H }}
    >
      {status === "active" && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute size-56 rounded-full"
          style={{
            left: "50%",
            top: "50%",
            marginLeft: -112,
            marginTop: -112,
            background: "radial-gradient(closest-side, rgb(64 120 190 / 0.55), rgb(64 120 190 / 0.18) 55%, transparent)",
          }}
          initial={{ opacity: 0, x: 90, y: -60 }}
          animate={
            reduce
              ? { opacity: 1, x: 90, y: 40 }
              : { opacity: 1, x: [90, 100, 0, -90, -100, 0, 90], y: [-60, 50, 80, 50, -50, -80, -60] }
          }
          transition={{ opacity: { duration: 0.3 }, default: { duration: 2.4, ease: "linear", repeat: Infinity } }}
        />
      )}
      <div className="relative flex items-center gap-[0.5625rem] pl-[0.6875rem] pr-3 pt-[0.8125rem]">
        <span className="grid size-[1.875rem] shrink-0 place-items-center rounded-md border border-line bg-white/[0.02] text-[#aeaeb2] [&_svg]:size-3.5">
          {step.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.8125rem] leading-4 font-medium text-white">{step.title}</span>
          <span className="block truncate text-[0.71875rem] leading-4 text-[#8e8e90]">{step.subtitle}</span>
        </span>
        <span className="mr-[0.3125rem] grid size-4 place-items-center">
          <StatusGlyph status={status} input={input} />
        </span>
        <span className="sr-only">{status}</span>
      </div>
      <div
        className={cn(
          "relative mx-[0.3125rem] mt-2 rounded-md border border-line bg-white/[0.035] px-3",
          input ? "h-[5.125rem] px-[0.6875rem] py-2.5" : "h-16 py-[0.4375rem]",
        )}
      >
        {input && step.message ? (
          <>
            <p className="truncate text-[0.75rem] leading-[1.125rem] font-medium text-fg">{step.message.title}</p>
            <p className="mt-1.5 line-clamp-2 text-[0.75rem] leading-[1.125rem] text-fg-soft">{step.message.body}</p>
          </>
        ) : (
          <dl className="grid grid-cols-[56px_1fr] text-[0.75rem]">
            {step.rows?.map((row) => {
              const show = !row.pending || done;
              return (
                <div key={row.label} className="col-span-2 grid h-6 grid-cols-subgrid items-center">
                  <dt className="text-[0.6875rem] leading-6 text-[#8e8e90]">{row.label}</dt>
                  <dd className="flex min-w-0 items-center justify-between gap-2">
                    {show ? (
                      <motion.span
                        key="v"
                        className={cn("truncate", row.pending ? "font-medium text-fg" : "text-fg-soft")}
                        initial={row.pending && !reduce ? { opacity: 0, filter: "blur(4px)" } : false}
                        animate={{ opacity: 1, filter: "blur(0px)" }}
                        transition={{ duration: 0.45 }}
                      >
                        {row.value}
                      </motion.span>
                    ) : (
                      <span
                        aria-hidden
                        className={cn(
                          "h-2 w-[4.5rem] rounded-full bg-white/[0.07]",
                          status === "active" && "animate-pulse-soft bg-white/[0.12]",
                        )}
                      />
                    )}
                    {show && row.confidence && (
                      <motion.span
                        initial={reduce ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.4, delay: 0.1 }}
                        className="rounded-xs bg-info-bg px-1 font-mono text-[0.6875rem] leading-4 text-info"
                      >
                        {row.confidence}
                      </motion.span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
      {!input && (
        <div className="relative flex items-center justify-between px-3 pt-2 text-[0.7rem] leading-4 text-[#8e8e90]">
          {done && (step.latency || step.cost) ? (
            <>
              <motion.span initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
                {step.latency}
              </motion.span>
              <motion.span initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
                {step.cost}
              </motion.span>
            </>
          ) : (
            <span aria-hidden className="text-subtle">
              –
            </span>
          )}
        </div>
      )}
    </li>
  );
}

type EdgeState = "idle" | "travel" | "done";

function edgeGeometry(i: number, columns: number) {
  const col = i % columns;
  const row = Math.floor(i / columns);
  const x = col * (W + GAP_X);
  const y = row * (H + GAP_Y);
  if (col < columns - 1) {
    const y0 = y + H / 2;
    return { d: `M${x + W} ${y0}H${x + W + GAP_X}`, a: [x + W, y0], b: [x + W + GAP_X, y0], label: [x + W + GAP_X / 2, y0 - 15], wrap: false };
  }
  const cx = x + W / 2;
  const tx = W / 2;
  const my = y + H + GAP_Y / 2;
  const r = 10;
  return {
    d: `M${cx} ${y + H}V${my - r}Q${cx} ${my} ${cx - r} ${my}H${tx + r}Q${tx} ${my} ${tx} ${my + r}V${y + H + GAP_Y}`,
    a: [cx, y + H],
    b: [tx, y + H + GAP_Y],
    label: [(cx + tx) / 2, my],
    wrap: true,
  };
}

/**
 * A left-to-right decision pipeline: an input message flows through typed model steps, each
 * answering one question, and the answers travel along labelled edges to the next step.
 */
export function DecisionPipeline({
  steps,
  columns = 3,
  activeIndex,
  defaultActiveIndex = 0,
  autoPlay = true,
  runMs = 800,
  travelMs = 700,
  loop = false,
  onStepChange,
  onComplete,
  className,
}: DecisionPipelineProps) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultActiveIndex);
  const [travelling, setTravelling] = useState(false);
  const controlled = activeIndex !== undefined;
  const cursor = controlled ? activeIndex : inner;

  useEffect(() => {
    if (controlled || !autoPlay) return;
    if (cursor >= steps.length) {
      onComplete?.();
      if (!loop) return;
      const t = setTimeout(() => setInner(0), 1600);
      return () => clearTimeout(t);
    }
    const last = cursor === steps.length - 1;
    const t = setTimeout(
      () => {
        if (!travelling && !last) return setTravelling(true);
        setTravelling(false);
        setInner(cursor + 1);
        onStepChange?.(cursor + 1);
      },
      travelling ? travelMs : steps[cursor]?.kind === "input" ? runMs / 2 : runMs,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor, travelling, controlled, autoPlay, loop, runMs, travelMs, steps.length]);

  const rows = Math.ceil(steps.length / columns);
  const width = columns * W + (columns - 1) * GAP_X;
  const height = rows * H + (rows - 1) * GAP_Y;
  const fit = useFitScale<HTMLDivElement>(width);

  const statusOf = (i: number): PipelineStepStatus =>
    i < cursor ? "done" : i === cursor ? (travelling ? "done" : "active") : "idle";
  const edgeOf = (i: number): EdgeState => (i < cursor ? "done" : i === cursor && travelling ? "travel" : "idle");

  return (
    <div ref={fit.ref} className={cn("relative", className)} style={{ width, height, ...fit.style }}>
      <ol
        className="grid list-none p-0"
        style={{ gridTemplateColumns: `repeat(${columns}, ${W}px)`, columnGap: GAP_X, rowGap: GAP_Y }}
      >
        {steps.map((step, i) => (
          <Card key={step.id} step={step} status={statusOf(i)} />
        ))}
      </ol>
      <svg aria-hidden width={width} height={height} className="pointer-events-none absolute inset-0 overflow-visible" fill="none">
        {steps.slice(0, -1).map((step, i) => {
          const g = edgeGeometry(i, columns);
          const state = edgeOf(i);
          return (
            <g key={step.id}>
              <path d={g.d} stroke="#2f5d8c" strokeWidth={1.25} opacity={state === "idle" ? 0.75 : 1} />
              {state === "travel" && !reduce && (
                <motion.path
                  d={g.d}
                  stroke="#5aa2ea"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="0.22 1"
                  initial={{ strokeDashoffset: 0.22 }}
                  animate={{ strokeDashoffset: -1 }}
                  transition={{ duration: travelMs / 1000, ease: "easeInOut" }}
                />
              )}
              <circle cx={g.a[0]} cy={g.a[1]} r={3.25} fill="#1f1f21" stroke={state === "idle" ? "#3d6ea3" : "#4f9be6"} strokeWidth={1.5} />
              <circle cx={g.b[0]} cy={g.b[1]} r={3.25} fill="#1f1f21" stroke="#3d6ea3" strokeWidth={1.5} />
            </g>
          );
        })}
      </svg>
      {steps.slice(0, -1).map((step, i) => {
        const g = edgeGeometry(i, columns);
        const state = edgeOf(i);
        if (!step.output || state === "idle") return null;
        return (
          <motion.span
            key={step.id}
            initial={reduce ? false : { opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 rounded-xs px-1.5 font-mono text-[0.6875rem] leading-[1.0625rem] whitespace-nowrap text-info",
              g.wrap ? "bg-canvas" : "bg-info-bg",
            )}
            style={{ left: g.label[0], top: g.label[1] }}
          >
            {step.output}
          </motion.span>
        );
      })}
    </div>
  );
}
