import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Clock, MessageSquareText, Route } from "lucide-react";
import { cn } from "@/lib/cn";

/** Lifecycle of one target in the chain. */
export type FallbackAttemptStatus = "waiting" | "next" | "trying" | "failed" | "answered" | "skipped";

/** One model/provider the request can fall back to, in priority order. */
export interface FallbackTarget {
  /** Stable key. */
  id: string;
  /** Model name, e.g. "Claude Opus 5.5". */
  model: string;
  /** Provider / region serving the model, e.g. "AWS Bedrock". */
  provider: string;
  /** Brand mark rendered in the 26px tile (~14px glyph). */
  icon?: ReactNode;
  /** Simulated time until this attempt resolves. Omit to let it run until `timeoutMs`. */
  durationMs?: number;
  /** What happens once `durationMs` elapses. Defaults to `"success"`. */
  outcome?: "fail" | "success";
  /** Failure reason shown in red, e.g. "Rate limited · 429". */
  error?: string;
  /** Billing rate in USD per second while the attempt runs (0 = free / not billed). */
  costPerSecond?: number;
}

/** Derived state of a single target at a moment in time. */
export interface FallbackAttemptState {
  status: FallbackAttemptStatus;
  /** Milliseconds this attempt has been running (or ran). */
  elapsedMs: number;
  /** Accrued cost in USD. */
  cost: number;
  /** Failure reason when `status === "failed"`. */
  error?: string;
}

/** Derived state of the whole chain. */
export interface FallbackChainState {
  phase: "idle" | "running" | "answered" | "exhausted";
  /** Index of the attempt in flight (or the one that answered / the last one tried). */
  current: number;
  totalMs: number;
  totalCost: number;
  attempts: FallbackAttemptState[];
}

export interface FallbackChainProps {
  /** Heading above the diagram, e.g. the task being routed. */
  title: string;
  /** Targets in fallback order. */
  targets: FallbackTarget[];
  /** Label of the request node. */
  requestLabel?: string;
  /** Monospace route under the request label, e.g. "openrouter/auto". */
  route?: string;
  /** Label of the response node. */
  responseLabel?: string;
  /** Per-attempt timeout; an attempt still running at this point fails with `timeoutError`. */
  timeoutMs?: number;
  /** Error shown for attempts that hit `timeoutMs`. */
  timeoutError?: string;
  /** Runs the chain on its own clock after mount. */
  autoPlay?: boolean;
  /** Delay before the first attempt starts when auto-playing. */
  startDelay?: number;
  /** Controlled clock: ms since the first attempt started (negative = not started). Overrides `autoPlay`. */
  timeMs?: number;
  /** Fires whenever an attempt changes status. */
  onAttemptChange?: (index: number, status: FallbackAttemptStatus) => void;
  /** Fires once when the chain answers or runs out of targets. */
  onComplete?: (state: FallbackChainState) => void;
  className?: string;
}

/* ---------------------------------------------------------------- simulation */

export function computeFallbackState(
  targets: FallbackTarget[],
  t: number,
  timeoutMs: number,
  timeoutError: string,
): FallbackChainState {
  const attempts: FallbackAttemptState[] = targets.map(() => ({ status: "waiting", elapsedMs: 0, cost: 0 }));
  if (t < 0 || targets.length === 0) return { phase: "idle", current: -1, totalMs: 0, totalCost: 0, attempts };

  let start = 0;
  for (let i = 0; i < targets.length; i++) {
    const tg = targets[i];
    const resolvesAt = tg.durationMs != null && tg.durationMs < timeoutMs ? tg.durationMs : timeoutMs;
    const fails = tg.durationMs == null || tg.durationMs >= timeoutMs || tg.outcome === "fail";
    const elapsed = Math.min(t - start, resolvesAt);
    const a = attempts[i];
    a.elapsedMs = elapsed;
    a.cost = (elapsed / 1000) * (tg.costPerSecond ?? 0);
    const totalCost = () => attempts.reduce((s, x) => s + x.cost, 0);

    if (t - start < resolvesAt) {
      a.status = "trying";
      if (attempts[i + 1]) attempts[i + 1].status = "next";
      return { phase: "running", current: i, totalMs: t, totalCost: totalCost(), attempts };
    }
    if (!fails) {
      a.status = "answered";
      for (let j = i + 1; j < attempts.length; j++) attempts[j].status = "skipped";
      return { phase: "answered", current: i, totalMs: start + resolvesAt, totalCost: totalCost(), attempts };
    }
    a.status = "failed";
    a.error = tg.durationMs == null || tg.durationMs >= timeoutMs ? timeoutError : (tg.error ?? "Failed");
    start += resolvesAt;
  }
  return {
    phase: "exhausted",
    current: targets.length - 1,
    totalMs: start,
    totalCost: attempts.reduce((s, x) => s + x.cost, 0),
    attempts,
  };
}

function useChainClock(autoPlay: boolean, startDelay: number, controlled: number | undefined, stopAt: number) {
  const [t, setT] = useState(() => (controlled ?? -startDelay));
  useEffect(() => {
    if (controlled != null || !autoPlay) return;
    const t0 = performance.now();
    let last = Number.NaN;
    const id = window.setInterval(() => {
      const v = performance.now() - t0 - startDelay;
      const q = v < 0 ? -1 : Math.floor(v / 50) * 50;
      if (q !== last) {
        last = q;
        setT(q);
      }
      if (v >= stopAt) window.clearInterval(id);
    }, 25);
    return () => window.clearInterval(id);
  }, [autoPlay, startDelay, controlled, stopAt]);
  return controlled ?? (autoPlay ? t : -1);
}

/* ---------------------------------------------------------------- formatting */

function Duration({ ms, className }: { ms: number; className?: string }) {
  if (ms < 1000)
    return (
      <span className={className}>
        {Math.max(0, Math.floor(ms / 50) * 50)}
        <span className="text-[#8f8e93]">ms</span>
      </span>
    );
  return <span className={className}>{(Math.floor(ms / 100) / 10).toFixed(1)}s</span>;
}

function formatCost(c: number) {
  if (c <= 0) return "$0";
  if (c < 0.0001) return "<$0.0001";
  return `$${c.toFixed(4)}`;
}

/* ---------------------------------------------------------------- geometry (CSS px) */

const W = 740;
const H = 314;
const CARD_X = 204;
const CARD_W = 333;
const CARD_H = 60;
const CARD_PITCH = 70;
const NODE_W = 140;
const NODE_H = 53;
const REQ_X = 16;
const RES_X = W - 16 - 141;
const SEGMENTS = 40;

const curve = (x0: number, y0: number, x1: number, y1: number) => {
  const mx = (x0 + x1) / 2;
  return `M${x0} ${y0}C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`;
};

const tone = {
  blue: "#5783a6",
  blueText: "#64aced",
  blueBar: "#4186bd",
  red: "#c46a62",
  redText: "#f59a90",
  redBar: "#8c4849",
  green: "#5fae7f",
  greenText: "#7fcf9b",
  greenBar: "#3f8a5d",
};

/* ---------------------------------------------------------------- component */

/** Model fallback chain: a request tries each target in priority order, failing over on errors and timeouts until one answers; plays on its own clock or from a controlled time. */
export function FallbackChain({
  title,
  targets,
  requestLabel = "Request",
  route,
  responseLabel = "Response",
  timeoutMs = 5200,
  timeoutError = "Timed out",
  autoPlay = true,
  startDelay = 800,
  timeMs,
  onAttemptChange,
  onComplete,
  className,
}: FallbackChainProps) {
  const reduced = useReducedMotion();
  const stopAt = targets.length * timeoutMs + 100;
  const t = useChainClock(autoPlay, startDelay, timeMs, stopAt);
  const state = useMemo(
    () => computeFallbackState(targets, t, timeoutMs, timeoutError),
    [targets, t, timeoutMs, timeoutError],
  );

  // Callbacks on transitions.
  const prev = useRef<FallbackAttemptStatus[]>([]);
  const done = useRef(false);
  useEffect(() => {
    state.attempts.forEach((a, i) => {
      if (prev.current[i] !== undefined && prev.current[i] !== a.status) onAttemptChange?.(i, a.status);
    });
    prev.current = state.attempts.map((a) => a.status);
    const finished = state.phase === "answered" || state.phase === "exhausted";
    if (finished && !done.current) onComplete?.(state);
    done.current = finished;
  }, [state, onAttemptChange, onComplete]);

  const n = targets.length;
  const height = Math.max(H, 44 + n * CARD_PITCH - (CARD_PITCH - CARD_H));
  const cy = height / 2;
  const cardTop = (i: number) => (height - (n * CARD_PITCH - (CARD_PITCH - CARD_H))) / 2 + i * CARD_PITCH;
  const answered = state.phase === "answered" ? state.current : -1;
  const transition = reduced ? "" : "transition-[color,border-color,box-shadow,opacity,stroke] duration-200 ease-out-quint";

  const dot =
    state.phase === "idle"
      ? "bg-[#6f6f75]"
      : state.phase === "running"
        ? "bg-[#4a9be0] animate-pulse-soft"
        : state.phase === "answered"
          ? "bg-success"
          : "bg-danger-strong";

  return (
    <div className={cn("w-[46.25rem] max-w-full font-sans text-[0.875rem] leading-5", className)}>
      {/* Header */}
      <div className="mb-[0.6875rem] flex h-5 items-center justify-between gap-4 pl-[0.25rem] pr-[0.125rem]">
        <h3 className="truncate text-[0.8125rem] font-medium text-fg">{title}</h3>
        <div className="flex shrink-0 items-center text-[0.8125rem] tabular-nums" aria-live="polite">
          <span className="flex items-center gap-[0.4375rem]">
            <span aria-hidden className={cn("size-[0.375rem] rounded-full", dot)} />
            {state.phase === "idle" ? (
              <span className="text-[#8d8d8f]">Waiting</span>
            ) : state.phase === "exhausted" ? (
              <span className="text-[#8d8d8f]">
                All <span className="font-medium text-fg">{n}</span> failed
              </span>
            ) : (
              <span className="text-[#8d8d8f]">
                {state.phase === "answered" ? "Answered on attempt" : "Attempt"}{" "}
                <span className="mx-[0.125rem] font-medium text-fg">{state.current + 1}</span> of {n}
              </span>
            )}
          </span>
          <span aria-hidden className="mx-[0.75rem] h-4 w-px bg-line-strong" />
          <span className="flex items-center gap-[0.3125rem] text-fg-soft">
            <Clock aria-hidden className="size-[0.8125rem] text-[#8d8d8f]" strokeWidth={1.75} />
            <span className="sr-only">Elapsed</span>
            <Duration ms={state.totalMs} className="text-[#e6e6e8]" />
          </span>
          <span aria-hidden className="mx-[0.75rem] h-4 w-px bg-line-strong" />
          <span className="text-[#e6e6e8]">
            <span className="sr-only">Cost </span>
            {formatCost(state.totalCost)}
          </span>
        </div>
      </div>

      {/* Diagram */}
      <div
        role="group"
        aria-label={`${title}: fallback chain`}
        className="relative overflow-hidden rounded-xl border border-[#2f2f31] bg-[#18181a]"
        style={{
          height,
          backgroundImage: "radial-gradient(circle, #29292b 0.9px, transparent 1.3px)",
          backgroundSize: "12px 12px",
          backgroundPosition: "5px 5px",
        }}
      >
        {/* Edges */}
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0"
          width="100%"
          height="100%"
          viewBox={`0 0 ${W} ${height}`}
          preserveAspectRatio="none"
          fill="none"
        >
          <defs>
            <marker id="fc-arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0.5 0.8 5 3 0.5 5.2" stroke="#6a6a6d" strokeWidth="1" fill="none" strokeLinecap="round" />
            </marker>
          </defs>
          {targets.map((tg, i) => {
            const st = state.attempts[i].status;
            const y = cardTop(i) + CARD_H / 2;
            const into = curve(REQ_X + NODE_W, cy, CARD_X, y);
            const out = curve(CARD_X + CARD_W, y, RES_X, cy);
            const inStyle =
              st === "trying"
                ? { stroke: tone.blue, strokeWidth: 1.4 }
                : st === "answered"
                  ? { stroke: tone.green, strokeWidth: 1.4 }
                  : st === "failed"
                    ? { stroke: tone.red, strokeWidth: 1.1, strokeDasharray: "4 3", opacity: 0.85 }
                    : { stroke: "#4c4c4f", strokeWidth: 1.1, strokeDasharray: "1.6 2.6", strokeLinecap: "round" as const };
            return (
              <g key={tg.id}>
                <path d={into} className={transition} {...inStyle} />
                <path
                  d={out}
                  className={transition}
                  markerEnd="url(#fc-arrow)"
                  {...(i === answered
                    ? { stroke: tone.green, strokeWidth: 1.4 }
                    : { stroke: "#4c4c4f", strokeWidth: 1.1, strokeDasharray: "1.6 2.6", strokeLinecap: "round" as const })}
                />
              </g>
            );
          })}
        </svg>

        {/* Request node */}
        <div
          className="absolute flex items-center gap-[0.5625rem] rounded-lg border border-[#2c2b30] bg-[#232227] pl-[0.5625rem]"
          style={{ left: REQ_X, top: cy - NODE_H / 2, width: NODE_W, height: NODE_H }}
        >
          <span className="grid size-[1.625rem] place-items-center rounded-md bg-[#27303c] text-[#5aa8ec]">
            <Route className="size-[0.875rem]" strokeWidth={1.75} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[0.8125rem] leading-[1.0625rem] text-fg">{requestLabel}</span>
            {route && (
              <span className="block truncate font-mono text-[0.625rem] leading-[0.9375rem] text-[#908f94]">{route}</span>
            )}
          </span>
        </div>

        {/* Targets */}
        <ol aria-label="Fallback order">
          {targets.map((tg, i) => {
            const a = state.attempts[i];
            const st = a.status;
            const dim = st === "waiting" || st === "next" || st === "skipped";
            const ran = st === "trying" || st === "failed" || st === "answered";
            const fill = Math.min(SEGMENTS, (a.elapsedMs / timeoutMs) * SEGMENTS);
            const barColor = st === "failed" ? tone.redBar : st === "answered" ? tone.greenBar : tone.blueBar;
            const statusText =
              st === "trying"
                ? "Trying..."
                : st === "failed"
                  ? a.error
                  : st === "answered"
                    ? "Answered"
                    : st === "next"
                      ? "Up next"
                      : st === "skipped"
                        ? "Not needed"
                        : "Waiting";
            return (
              <li
                key={tg.id}
                aria-current={st === "trying" ? "step" : undefined}
                className={cn(
                  "absolute rounded-lg border bg-[#232227]",
                  transition,
                  st === "trying"
                    ? "border-[#5783a6] shadow-[0_0_0_3px_rgb(65_134_189/0.14)]"
                    : st === "answered"
                      ? "border-[#4c8a64] shadow-[0_0_0_3px_rgb(95_174_127/0.12)]"
                      : "border-[#2c2b30]",
                )}
                style={{ left: CARD_X, top: cardTop(i), width: CARD_W, height: CARD_H }}
              >
                {/* Icon tile + order badge */}
                <span
                  className={cn(
                    "absolute left-[0.625rem] top-[1.0625rem] grid size-[1.625rem] place-items-center rounded-md border border-[#302f34] bg-[#252429]",
                  )}
                >
                  <span className={cn("grid place-items-center", transition, dim && "opacity-55")}>{tg.icon}</span>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute -bottom-[0.3125rem] -right-[0.3125rem] grid size-[0.75rem] place-items-center rounded-full text-[0.5rem] font-semibold leading-none ring-[1.5px] ring-[#232227]",
                      transition,
                      st === "trying"
                        ? "bg-[#5db8ff] text-white"
                        : st === "failed"
                          ? "bg-[#fd9688] text-white"
                          : st === "answered"
                            ? "bg-success text-[#14301f]"
                            : "bg-[#232227] text-[#77767b]",
                    )}
                  >
                    {i + 1}
                  </span>
                </span>

                {/* Text */}
                <div className="absolute left-[2.875rem] right-[0.75rem] top-[0.4375rem] flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-baseline gap-[0.375rem] leading-[1.1875rem]">
                    <span className={cn("truncate text-[0.78125rem] font-medium", transition, ran ? "text-[#f2f1f5]" : "text-[#a5a4a9]")}>
                      {tg.model}
                    </span>
                    <span className="truncate text-[0.71875rem] text-[#68676c]">{tg.provider}</span>
                  </span>
                  <span className="shrink-0 text-[0.75rem] tabular-nums text-[#f2f1f5]">
                    {ran ? <Duration ms={a.elapsedMs} /> : <span className="text-[#55545a]">–</span>}
                  </span>
                </div>
                <div className="absolute left-[2.875rem] right-[0.75rem] top-[1.46875rem] flex items-baseline justify-between gap-3 leading-[1.1875rem]">
                  <span
                    className={cn(
                      "truncate text-[0.75rem]",
                      transition,
                      st === "trying"
                        ? "text-[#64aced]"
                        : st === "failed"
                          ? "text-[#f59a90]"
                          : st === "answered"
                            ? "text-success"
                            : "text-[#8f8e93]",
                    )}
                  >
                    {statusText}
                  </span>
                  {ran && <span className="shrink-0 text-[0.75rem] tabular-nums text-[#8f8e93]">{formatCost(a.cost)}</span>}
                </div>

                {/* Segmented progress */}
                <div
                  role="progressbar"
                  aria-label={`${tg.model} time used`}
                  aria-valuemin={0}
                  aria-valuemax={timeoutMs}
                  aria-valuenow={Math.round(a.elapsedMs)}
                  className="absolute bottom-[0.4375rem] left-[2.875rem] right-[0.75rem] flex h-[0.3125rem] gap-[1.85px]"
                >
                  {Array.from({ length: SEGMENTS }, (_, k) => {
                    const f = Math.max(0, Math.min(1, fill - k));
                    return (
                      <span key={k} className="relative flex-1 rounded-[1px] bg-[#333237]">
                        {f > 0 && (
                          <span
                            className="absolute inset-0 rounded-[1px]"
                            style={{ background: barColor, opacity: f >= 1 ? 1 : 0.35 + 0.5 * f }}
                          />
                        )}
                      </span>
                    );
                  })}
                </div>
                <span className="sr-only">{`Attempt ${i + 1}: ${statusText}`}</span>
              </li>
            );
          })}
        </ol>

        {/* Response node */}
        <div
          className={cn(
            "absolute flex items-center gap-[0.5625rem] rounded-lg border bg-[#212024] pl-[0.5625rem]",
            transition,
            answered >= 0 ? "border-[#4c8a64]" : "border-[#2a292e]",
          )}
          style={{ left: RES_X, top: cy - NODE_H / 2, width: 141, height: NODE_H }}
        >
          <span
            className={cn(
              "grid size-[1.625rem] place-items-center rounded-md",
              answered >= 0 ? "bg-success-bg text-success" : "bg-[#28272c] text-[#8f8e93]",
            )}
          >
            <MessageSquareText className="size-[0.875rem]" strokeWidth={1.75} />
          </span>
          <span className="min-w-0">
            <span className={cn("block truncate text-[0.8125rem] leading-[1.0625rem]", answered >= 0 ? "text-fg" : "text-[#a5a4a9]")}>
              {responseLabel}
            </span>
            <span className="block truncate text-[0.75rem] leading-[1rem] text-[#8f8e93]">
              {answered >= 0 ? `via ${targets[answered].model}` : state.phase === "exhausted" ? "No response" : "Waiting..."}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
