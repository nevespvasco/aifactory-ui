import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Clock, MessageSquareText, Route } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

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
  /** Mark of the provider in the target's popover (~16px glyph). Defaults to `icon`. */
  providerIcon?: ReactNode;
  /** Region or deployment shown under the provider in the popover, e.g. "europe-west4". */
  region?: string;
  /** Price shown in the popover, e.g. "$1.25 / $5 per 1M". */
  price?: string;
  /** Simulated time until this attempt resolves. Omit to let it run until `timeoutMs`. */
  durationMs?: number;
  /** What happens once `durationMs` elapses. Defaults to `"success"`. */
  outcome?: "fail" | "success";
  /** Failure reason shown in red, e.g. "Rate limited · 429". */
  error?: string;
  /** Billing rate in USD per second while the attempt runs (0 = free / not billed). */
  costPerSecond?: number;
}

/** What the request popover shows. */
export interface FallbackChainRequestDetails {
  /** Mark of the source (~16px glyph). */
  icon?: ReactNode;
  /** Where the request comes from, e.g. "HubSpot · Ticket #4821". Defaults to `requestLabel`. */
  title?: string;
  /** Line under the title. Defaults to `route`. */
  subtitle?: string;
  /** The prompt, shown in a quote box. */
  prompt?: string;
  /** Label / value rows, before the built-in "Tried so far" row. */
  details?: { label: string; value: ReactNode }[];
}

/** What the response popover shows. */
export interface FallbackChainResponseDetails {
  /** Mark of the destination (~16px glyph). */
  icon?: ReactNode;
  /** Where the answer goes, e.g. "Slack · #support-escalations". Defaults to `responseLabel`. */
  title?: string;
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

/** Every UI text of the chain that is not a prop of its own (`requestLabel`, `responseLabel`, `timeoutError`). Entries that carry values are functions. */
export interface FallbackChainLabels {
  /** Accessible name of the diagram; receives the title. */
  chain: (title: string) => string;
  /** Accessible name of the ordered list of targets. */
  fallbackOrder: string;
  /** Header and target status while nothing has started. */
  waiting: string;
  /** Header when every target failed; `total` is the number of targets. */
  allFailed: (total: number) => ReactNode;
  /** Header while running or after an answer, e.g. "Attempt 2 of 4". */
  attempt: (current: number, total: number, answered: boolean) => ReactNode;
  /** Screen-reader text before the elapsed time in the header. */
  elapsed: string;
  /** Screen-reader text before the cost in the header. */
  cost: string;
  /** Unit after a duration under one second. */
  ms: string;
  /** Unit after a duration of a second or more. */
  seconds: string;
  /** Status of the attempt in flight. */
  trying: string;
  /** Status of the target that answered. */
  answered: string;
  /** Status of the target that goes next. */
  next: string;
  /** Status of the targets after the one that answered. */
  skipped: string;
  /** Failure reason when a target has no `error` of its own. */
  failed: string;
  /** Accessible description of a target's time used; receives the model. */
  timeUsed: (model: string) => string;
  /** Screen-reader summary of a target. */
  attemptStatus: (attempt: number, status: string) => string;
  /** Response node subtitle when a target answered. */
  via: (model: string) => string;
  /** Response node subtitle when every target failed. */
  noResponse: string;
  /** Response node subtitle while waiting. */
  responseWaiting: string;
  /** Pill of a target popover, per status. */
  pill: (status: FallbackAttemptStatus) => string;
  /** Pill of the response popover, per phase. */
  responsePill: (phase: FallbackChainState["phase"]) => string;
  /** Line under the response popover title, per phase; `model` is the target that answered. */
  delivery: (phase: FallbackChainState["phase"], model?: string) => string;
  /** Row labels of the popovers. */
  model: string;
  time: string;
  /** Time row value of a target popover, e.g. "up to 5.0s". */
  upTo: (duration: string) => string;
  price: string;
  triedSoFar: string;
  totalTime: string;
  totalCost: string;
  attempts: string;
  /** "2 of 4". */
  ofTotal: (count: number, total: number) => string;
}

export interface FallbackChainProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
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
  /** Content of the request node's popover. */
  requestDetails?: FallbackChainRequestDetails;
  /** Content of the response node's popover. */
  responseDetails?: FallbackChainResponseDetails;
  /** Per-attempt timeout; an attempt still running at this point fails with `timeoutError`. */
  timeoutMs?: number;
  /** Error shown for attempts that hit `timeoutMs`. */
  timeoutError?: string;
  /** Runs the chain on its own clock after mount. */
  autoPlay?: boolean;
  /** Delay before the first attempt starts when auto-playing. */
  startDelay?: number;
  /** How often the auto-playing clock updates, in ms. */
  tickMs?: number;
  /** Controlled clock: ms since the first attempt started (negative = not started). Overrides `autoPlay`. */
  timeMs?: number;
  /** Node whose popover is pinned open: `"request"`, `"response"` or a target id (controlled). */
  openNode?: string | null;
  /** Initially pinned popover. */
  defaultOpenNode?: string | null;
  /** Fires when a node is clicked (or Enter / Space) and its popover is pinned or unpinned. */
  onOpenNodeChange?: (node: string | null) => void;
  /** Fires whenever an attempt changes status. */
  onAttemptChange?: (index: number, status: FallbackAttemptStatus) => void;
  /** Fires once when the chain answers or runs out of targets. */
  onComplete?: (state: FallbackChainState) => void;
  /** ISO 4217 currency code of the costs. */
  currency?: string;
  /** BCP 47 locale of the costs. Without it costs render as `en-US` (the original look). */
  locale?: string;
  /** Formats a cost in dollars. Defaults to `Intl.NumberFormat` with `currency` and `locale` (`$0`, `<$0.0001`, four decimals). */
  formatCost?: (cost: number) => string;
  /** Override any UI text. */
  labels?: Partial<FallbackChainLabels>;
}

const defaultLabels: FallbackChainLabels = {
  chain: (title) => `${title}: fallback chain`,
  fallbackOrder: "Fallback order",
  waiting: "Waiting",
  allFailed: (total) => (
    <>
      All <b className="mx-[2.75px] font-medium text-white/90">{total}</b> failed
    </>
  ),
  attempt: (current, total, answered) => (
    <>
      {answered ? "Answered on attempt" : "Attempt"} <b className="mx-[2.75px] font-medium text-white/90">{current}</b> of {total}
    </>
  ),
  elapsed: "Time so far",
  cost: "Cost so far",
  ms: "ms",
  seconds: "s",
  trying: "Trying…",
  answered: "Answered",
  next: "Up next",
  skipped: "Not needed",
  failed: "Failed",
  timeUsed: (model) => `${model} time used`,
  attemptStatus: (attempt, status) => `Attempt ${attempt}: ${status}`,
  via: (model) => `via ${model}`,
  noResponse: "No response",
  responseWaiting: "Waiting…",
  pill: (status) =>
    status === "trying" ? "Trying" : status === "failed" ? "Failed" : status === "answered" ? "Answered" : status === "skipped" ? "Skipped" : "Waiting",
  responsePill: (phase) => (phase === "answered" ? "Delivered" : phase === "exhausted" ? "Failed" : "Pending"),
  delivery: (phase, model) =>
    phase === "answered" ? `Answered by ${model}` : phase === "exhausted" ? "Every target failed" : "Waiting for an answer",
  model: "Model",
  time: "Time",
  upTo: (duration) => `up to ${duration}`,
  price: "Price",
  triedSoFar: "Tried so far",
  totalTime: "Total time",
  totalCost: "Total cost",
  attempts: "Attempts",
  ofTotal: (count, total) => `${count} of ${total}`,
};

/* ---------------------------------------------------------------- simulation */

export function computeFallbackState(
  targets: FallbackTarget[],
  t: number,
  timeoutMs: number,
  timeoutError: string,
  /** Failure reason for a target that fails without an `error` of its own. */
  failedError = "Failed",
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
    a.error = tg.durationMs == null || tg.durationMs >= timeoutMs ? timeoutError : (tg.error ?? failedError);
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

function useChainClock(autoPlay: boolean, startDelay: number, tickMs: number, controlled: number | undefined, stopAt: number) {
  const [t, setT] = useState(() => (controlled ?? -startDelay));
  useEffect(() => {
    if (controlled != null || !autoPlay) return;
    const t0 = performance.now();
    let last = Number.NaN;
    const id = window.setInterval(() => {
      const v = performance.now() - t0 - startDelay;
      const q = v < 0 ? -1 : Math.floor(v / tickMs) * tickMs;
      if (q !== last) {
        last = q;
        setT(q);
      }
      if (v >= stopAt) window.clearInterval(id);
    }, tickMs);
    return () => window.clearInterval(id);
  }, [autoPlay, startDelay, tickMs, controlled, stopAt]);
  return controlled ?? (autoPlay ? t : -1);
}

/* ---------------------------------------------------------------- formatting */

const duration = (ms: number, unitMs: string, unitS: string) =>
  ms < 1000 ? `${Math.max(0, Math.floor(ms / 10) * 10)}${unitMs}` : `${(Math.floor(ms / 100) / 10).toFixed(1)}${unitS}`;

/* ---------------------------------------------------------------- geometry (CSS px) */

const W = 740;
const H = 314;
const CARD_H = 60;
const CARD_PITCH = 70;
const LINK_W = 48;
const SEGMENTS = 39;

const link = (y0: number, y1: number) => `M0 ${y0}C${LINK_W / 2} ${y0} ${LINK_W / 2} ${y1} ${LINK_W} ${y1}`;

const keyframes =
  "@keyframes ui-fallback-chain-swap{from{opacity:0;transform:translateY(2px)}}" +
  "@keyframes ui-fallback-chain-breathe{0%,100%{opacity:.4}50%{opacity:1}}" +
  "@keyframes ui-fallback-chain-shimmer{0%{background-position:100% 0}55%,100%{background-position:0 0}}";

const swap = "animate-[ui-fallback-chain-swap_0.3s_cubic-bezier(0.22,1,0.36,1)]";
const shimmer =
  "bg-[linear-gradient(100deg,var(--sh)_0px,var(--sh)_40%,var(--color-white)_50%,var(--sh)_60%,var(--sh)_100%)] bg-[length:250%_100%] bg-clip-text text-transparent animate-[ui-fallback-chain-shimmer_2.6s_ease-in-out_infinite]";
const shimmerFg = "[--sh:color-mix(in_srgb,var(--color-white)_90%,transparent)]";
const shimmerMuted = "[--sh:color-mix(in_srgb,var(--color-white)_47%,transparent)]";
const divider = "ml-3 pl-3 shadow-[inset_0.5px_0_0_0_color-mix(in_srgb,var(--color-white)_20%,transparent)]";

/* Popover: hidden until its node is hovered, focused or pinned (data-open). */
const popBase =
  "invisible absolute z-20 flex w-[280px] cursor-default flex-col rounded-xl bg-[#2a2a2f] p-3 light:bg-[#fff] text-left opacity-0 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_16px_32px_-12px_rgb(0_0_0/0.6)] light:shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_16px_32px_-12px_rgb(0_0_0/0.2)] [transition:opacity_0.16s_ease,transform_0.22s_cubic-bezier(0.22,1,0.36,1),visibility_0s_linear_0.22s] " +
  "group-hover/node:visible group-hover/node:opacity-100 group-hover/node:[transition:opacity_0.16s_ease_0.14s,transform_0.22s_cubic-bezier(0.22,1,0.36,1)_0.14s,visibility_0s] " +
  "group-focus/node:visible group-focus/node:opacity-100 group-focus/node:[transition:opacity_0.16s_ease_0.14s,transform_0.22s_cubic-bezier(0.22,1,0.36,1)_0.14s,visibility_0s] " +
  "group-data-[open]/node:visible group-data-[open]/node:opacity-100 group-data-[open]/node:[transition:opacity_0.16s_ease_0.14s,transform_0.22s_cubic-bezier(0.22,1,0.36,1)_0.14s,visibility_0s]";
const popBelow =
  "top-[calc(100%+8px)] [transform:translateY(-4px)] group-hover/node:[transform:none] group-focus/node:[transform:none] group-data-[open]/node:[transform:none]";
const popAbove =
  "bottom-[calc(100%+8px)] left-1/2 [transform:translate(-50%,4px)] group-hover/node:[transform:translate(-50%,0)] group-focus/node:[transform:translate(-50%,0)] group-data-[open]/node:[transform:translate(-50%,0)]";
const popUnder =
  "top-[calc(100%+8px)] left-1/2 [transform:translate(-50%,-4px)] group-hover/node:[transform:translate(-50%,0)] group-focus/node:[transform:translate(-50%,0)] group-data-[open]/node:[transform:translate(-50%,0)]";

const pillTone: Record<string, string> = {
  neutral: "bg-white/8 text-white/62",
  trying: "bg-[#4fb0fe]/10 light:bg-[#0070d6]/10 text-[#4fb0fe] light:text-[#005bb0]",
  failed: "bg-[#ff8a7a]/10 light:bg-[#c4320a]/10 text-[#ff8a7a] light:text-[#c4320a]",
  answered: "bg-[#5fd38d]/10 light:bg-[#1a7f37]/10 text-[#5fd38d] light:text-[#1a7f37]",
};

function Popover({
  id,
  placement,
  icon,
  title,
  subtitle,
  pill,
  tone = "neutral",
  prompt,
  rows,
}: {
  id: string;
  placement: string;
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  pill?: string;
  tone?: keyof typeof pillTone;
  prompt?: string;
  rows: { label: string; value: ReactNode }[];
}) {
  return (
    <span role="tooltip" id={id} className={cn(popBase, placement)}>
      <span className="flex items-center gap-[9px]">
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-[#333338] text-white/62 light:bg-[#f4f4f5] ring-card [&_svg]:size-4">
          {icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[12.5px] font-medium leading-[17px] text-white">{title}</span>
          {subtitle && <span className="truncate text-[11.5px] leading-4 text-white/50 light:text-black/60">{subtitle}</span>}
        </span>
        {pill && (
          <span className={cn("shrink-0 rounded-sm px-[7px] text-[11px] font-medium leading-5", pillTone[tone])}>{pill}</span>
        )}
      </span>
      {prompt && (
        <span className="mt-2.5 block rounded-md bg-[#1f1f22] px-2.5 py-2 light:bg-[#f4f4f5]">
          <span className="block text-[12px] leading-[17px] text-white/62">{prompt}</span>
        </span>
      )}
      <span className="mt-2.5 flex flex-col gap-1 border-t border-white/8 pt-[9px]">
        {rows.map((r) => (
          <span key={r.label} className="flex items-center justify-between gap-3 text-[12px] leading-[17px]">
            <span className="shrink-0 text-white/50 light:text-black/60">{r.label}</span>
            <span className="truncate tabular-nums text-white/90">{r.value}</span>
          </span>
        ))}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------- component */

/** Model fallback chain: a request tries each target in priority order, failing over on errors and timeouts until one answers; plays on its own clock or from a controlled time. */
export function FallbackChain({
  title,
  targets,
  requestLabel = "Request",
  route,
  responseLabel = "Response",
  requestDetails,
  responseDetails,
  timeoutMs = 5200,
  timeoutError = "Timed out",
  autoPlay = true,
  startDelay = 800,
  tickMs = 50,
  timeMs,
  openNode: openNodeProp,
  defaultOpenNode = null,
  onOpenNodeChange,
  onAttemptChange,
  onComplete,
  currency = "USD",
  locale,
  formatCost: formatCostProp,
  labels: labelOverrides,
  className,
  ...props
}: FallbackChainProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const uid = useId().replace(/:/g, "");
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original `$0.0000` output).
  const formatCost =
    formatCostProp ??
    ((c: number) => {
      const money = (n: number, digits: number) =>
        new Intl.NumberFormat(locale ?? "en-US", {
          style: "currency",
          currency,
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
          useGrouping: locale !== undefined,
        }).format(n);
      if (c <= 0) return money(0, 0);
      if (c < 0.0001) return `<${money(0.0001, 4)}`;
      return money(c, 4);
    });
  const stopAt = targets.length * timeoutMs + 100;
  const t = useChainClock(autoPlay, startDelay, tickMs, timeMs, stopAt);
  const state = useMemo(
    () => computeFallbackState(targets, t, timeoutMs, timeoutError, text.failed),
    [targets, t, timeoutMs, timeoutError, text.failed],
  );
  const [openNode, setOpenNode] = useControllableState<string | null>({
    value: openNodeProp,
    defaultValue: defaultOpenNode,
    onChange: onOpenNodeChange,
  });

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
  const listH = Math.max(0, n * CARD_PITCH - (CARD_PITCH - CARD_H));
  const height = Math.max(H, 44 + listH);
  const fit = useFitScale<HTMLDivElement>(W);
  const mid = listH / 2;
  const cardMid = (i: number) => i * CARD_PITCH + CARD_H / 2;
  const answered = state.phase === "answered" ? state.current : -1;
  const running = state.phase === "running";
  const tried = state.phase === "idle" ? 0 : state.current + 1;
  const dur = (ms: number) => duration(ms, text.ms, text.seconds);

  const nodeProps = (node: string) => ({
    tabIndex: 0,
    "data-open": openNode === node ? "" : undefined,
    "aria-describedby": `${uid}-${node}-pop`,
    onClick: () => setOpenNode((cur) => (cur === node ? null : node)),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setOpenNode((cur) => (cur === node ? null : node));
      } else if (e.key === "Escape") setOpenNode(null);
    },
  });

  const dot =
    state.phase === "idle"
      ? "before:bg-white/34"
      : running
        ? "before:bg-[#4fb0fe]/50 light:before:bg-[#0070d6]/50"
        : state.phase === "answered"
          ? "before:bg-[#5fd38d] light:before:bg-[#1a7f37]"
          : "before:bg-[#ff8a7a] light:before:bg-[#c4320a]";

  return (
    <div {...props} className={cn("w-[46.25rem] max-w-full font-sans text-[0.875rem] leading-5", className)}>
      <style href="ui-fallback-chain" precedence="default">
        {keyframes}
      </style>
      {/* Header */}
      <div className="mb-3.5 flex h-5 items-center justify-between gap-3 px-0.5">
        <h3 className="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-white">{title}</h3>
        <span role="status" className="flex shrink-0 items-center text-[12px] leading-4 tabular-nums">
          <span
            key={`${state.phase}-${state.current}`}
            className={cn(
              "inline-flex items-center whitespace-pre text-white/50 before:mr-1.5 before:size-1.5 before:rounded-full",
              dot,
              swap,
            )}
          >
            {state.phase === "idle" ? text.waiting : state.phase === "exhausted" ? text.allFailed(n) : text.attempt(state.current + 1, n, answered >= 0)}
          </span>
          <span className={cn("inline-flex items-center gap-1", divider, running ? cn(shimmer, shimmerFg) : "text-white/90")}>
            <Clock aria-hidden className="size-3 text-white/34" strokeWidth={2} />
            <span className="sr-only">{text.elapsed} </span>
            {dur(state.totalMs)}
          </span>
          <span className={cn(divider, running ? cn(shimmer, shimmerFg) : "text-white/90")}>
            <span className="sr-only">{text.cost} </span>
            {formatCost(state.totalCost)}
          </span>
        </span>
      </div>

      {/* Diagram */}
      <div
        ref={fit.ref}
        role="group"
        aria-labelledby={`${uid}-chain`}
        className="relative flex items-center rounded-xl bg-[#19191b] px-4 light:bg-[#fbfbfb] py-[22px] ring-card"
        style={{ height, ...(fit.style && { width: W, ...fit.style }) }}
      >
        <span id={`${uid}-chain`} hidden>
          {text.chain(title)}
        </span>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(circle,rgb(255_255_255/0.06)_0.9px,transparent_1.3px)] bg-[length:14px_14px] bg-[position:5px_5px]"
        />

        {/* Request node */}
        <div
          {...nodeProps("request")}
          className="group/node relative flex h-[52px] w-[140px] shrink-0 items-center gap-2 rounded-[10px] bg-[#232327] pl-2 ring-card light:bg-[#fff]"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-[#4fb0fe]/10 text-[#4fb0fe] light:bg-[#edf4fd] light:text-[#005bb0]">
            <Route aria-hidden className="size-4" strokeWidth={1.75} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[12.5px] font-medium leading-[17px] text-white/90">{requestLabel}</span>
            {route && (
              <span className="truncate font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[10px] leading-[15px] tracking-[-0.1px] tabular-nums text-white/50 light:text-black/60">
                {route}
              </span>
            )}
          </span>
          <Popover
            id={`${uid}-request-pop`}
            placement={cn(popBelow, "left-0")}
            icon={requestDetails?.icon ?? <Route aria-hidden strokeWidth={1.75} />}
            title={requestDetails?.title ?? requestLabel}
            subtitle={requestDetails?.subtitle ?? route}
            prompt={requestDetails?.prompt}
            rows={[...(requestDetails?.details ?? []), { label: text.triedSoFar, value: text.ofTotal(tried, n) }]}
          />
        </div>

        {/* Links into the targets */}
        <svg
          aria-hidden
          width={LINK_W}
          height={listH}
          viewBox={`0 0 ${LINK_W} ${listH}`}
          fill="none"
          className="relative shrink-0 overflow-visible text-white/62"
        >
          {targets.map((tg, i) => {
            const st = state.attempts[i].status;
            const d = link(mid, cardMid(i));
            if (st === "trying" || st === "answered")
              return (
                <g key={`${tg.id}-${st}`} className={st === "trying" ? "text-[#4fb0fe] light:text-[#005bb0]" : "text-[#5fd38d] light:text-[#1a7f37]"}>
                  <path
                    d={d}
                    stroke="currentColor"
                    strokeOpacity={0.12}
                    strokeWidth={3}
                    className="animate-[ui-fade_0.4s_ease_0.3s_both]"
                  />
                  <path
                    d={d}
                    pathLength={1}
                    strokeDasharray="1"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    className="animate-[ui-draw_0.6s_cubic-bezier(0.22,1,0.36,1)_both]"
                  />
                </g>
              );
            if (st === "failed")
              return <path key={tg.id} d={d} stroke="currentColor" className="text-[#ff8a7a] light:text-[#c4320a]" strokeOpacity={0.65} strokeWidth={1.25} strokeDasharray="4 3" />;
            return (
              <path key={tg.id} d={d} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.1} strokeDasharray="0.1 2.6" strokeLinecap="round" />
            );
          })}
        </svg>

        {/* Targets */}
        <ol aria-label={text.fallbackOrder} className="relative flex w-[332px] shrink-0 flex-col gap-2.5">
          {targets.map((tg, i) => {
            const a = state.attempts[i];
            const st = a.status;
            const dim = st === "waiting" || st === "next" || st === "skipped";
            const ran = !dim;
            const shownMs = st === "trying" && timeMs == null ? Math.min(a.elapsedMs + tickMs, timeoutMs) : a.elapsedMs;
            const filled = Math.min(SEGMENTS, Math.floor((shownMs / timeoutMs) * SEGMENTS));
            const statusText =
              st === "trying"
                ? text.trying
                : st === "failed"
                  ? a.error
                  : st === "answered"
                    ? text.answered
                    : st === "next"
                      ? text.next
                      : st === "skipped"
                        ? text.skipped
                        : text.waiting;
            const node = tg.id;
            return (
              <li
                key={tg.id}
                {...nodeProps(node)}
                aria-describedby={`${uid}-${node}-status ${uid}-${node}-pop`}
                aria-current={st === "trying" ? "step" : undefined}
                className={cn(
                  "group/node relative flex h-[60px] items-center rounded-[10px] bg-[#232327] pl-2.5 light:bg-[#fff] pr-3 transition-shadow duration-[400ms] ease-[ease]",
                  st === "trying"
                    ? "[box-shadow:0_0_0_1px_color-mix(in_srgb,#4fb0fe_50%,transparent),0_0_0_4px_color-mix(in_srgb,#4fb0fe_10%,transparent),var(--ring-card)] light:[box-shadow:0_0_0_1px_rgb(0_96_226/0.3),0_0_0_4px_rgb(0_96_226/0.07),var(--ring-card)]"
                    : st === "answered"
                      ? "[box-shadow:0_0_0_1px_color-mix(in_srgb,#5fd38d_50%,transparent),0_0_0_4px_color-mix(in_srgb,#5fd38d_10%,transparent),var(--ring-card)] light:[box-shadow:0_0_0_1px_rgb(26_127_55/0.3),0_0_0_4px_rgb(26_127_55/0.07),var(--ring-card)]"
                      : "ring-card",
                )}
              >
                {/* Icon tile + order badge */}
                <span
                  className={cn(
                    "relative grid size-[26px] shrink-0 place-items-center rounded-[7px] bg-[#232327] text-white/62 ring-card light:bg-[#fff] transition-opacity duration-[400ms] ease-[ease]",
                    dim && "opacity-60",
                  )}
                >
                  {tg.icon}
                  <span
                    className={cn(
                      "absolute -bottom-1 -right-[5px] grid size-[13px] place-items-center rounded-[7px] text-[8.5px] font-medium leading-[10px] tracking-[0.3px] tabular-nums transition-[background-color,color] duration-300 ease-[ease]",
                      st === "trying"
                        ? "bg-[#4fb0fe] text-[#232327] light:bg-[#0070d6] light:text-[#fff]"
                        : st === "failed"
                          ? "bg-[#ff8a7a] text-[#232327] light:bg-[#c4320a] light:text-[#fff]"
                          : st === "answered"
                            ? "bg-[#5fd38d] text-[#232327] light:bg-[#1a7f37] light:text-[#fff]"
                            : "bg-[#232327] text-white/50 light:text-black/60 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.08)] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_0_rgb(0_0_0/0.08)]",
                    )}
                  >
                    {i + 1}
                  </span>
                </span>

                <span className="ml-2.5 flex min-w-0 flex-1 flex-col">
                  <span className="flex gap-2.5">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <span
                          className={cn(
                            "truncate text-[12.5px] font-medium leading-[17px] text-white/90 transition-opacity duration-[400ms] ease-[ease]",
                            dim && "opacity-60",
                          )}
                        >
                          {tg.model}
                        </span>
                        <span className="truncate text-[11px] leading-4 text-white/50 light:text-black/60">{tg.provider}</span>
                      </span>
                      <span
                        key={st}
                        className={cn(
                          "truncate text-[11.5px] leading-4",
                          swap,
                          st === "trying"
                            ? "text-[#4fb0fe] light:text-[#005bb0]"
                            : st === "failed"
                              ? "text-[#ff8a7a] light:text-[#c4320a]"
                              : st === "answered"
                                ? "text-[#5fd38d] light:text-[#1a7f37]"
                                : "text-white/50 light:text-black/60",
                        )}
                      >
                        {statusText}
                      </span>
                    </span>
                    {ran ? (
                      <span className="flex shrink-0 flex-col items-end text-[11.5px] tabular-nums">
                        <span className={cn("leading-[17px]", st === "trying" ? cn(shimmer, shimmerFg) : "text-white/90")}>
                          {dur(a.elapsedMs)}
                        </span>
                        <span className={cn("leading-4", st === "trying" ? cn(shimmer, shimmerMuted) : "text-white/50 light:text-black/60")}>
                          {formatCost(a.cost)}
                        </span>
                      </span>
                    ) : (
                      <span className="shrink-0 self-center text-[11.5px] leading-[17px] tabular-nums text-white/50 light:text-black/60">–</span>
                    )}
                  </span>

                  {/* Segmented time bar */}
                  <span aria-hidden className="mt-[7px] flex h-[5px] justify-between">
                    {Array.from({ length: SEGMENTS }, (_, k) => {
                      const on = k < filled;
                      const head = on && st === "trying" && k === filled - 1;
                      return (
                        <i
                          key={k}
                          className={cn(
                            "size-[5px] rounded-[1.5px] transition-[opacity,background-color] duration-[220ms] ease-[ease]",
                            !on
                              ? cn("bg-white/8 light:bg-black/5", dim && "opacity-55")
                              : st === "failed"
                                ? "bg-[#ff6b5f]/50 light:bg-[#f9b8b3]"
                                : st === "answered"
                                  ? "bg-[#5fd38d] light:bg-[#1a7f37]"
                                  : head
                                    ? "bg-[#4fb0fe] light:bg-[#0070d6] animate-[ui-fallback-chain-breathe_0.7s_ease-in-out_infinite]"
                                    : "bg-[#4fb0fe] light:bg-[#0070d6] opacity-70",
                          )}
                        />
                      );
                    })}
                  </span>
                </span>

                <span id={`${uid}-${node}-status`} hidden>
                  {`${text.attemptStatus(i + 1, statusText ?? "")}. ${text.timeUsed(tg.model)}: ${dur(a.elapsedMs)}, ${text.upTo(dur(timeoutMs))}`}
                </span>
                <Popover
                  id={`${uid}-${node}-pop`}
                  placement={i === 0 && n > 1 ? popUnder : popAbove}
                  icon={tg.providerIcon ?? tg.icon}
                  title={tg.provider}
                  subtitle={tg.region}
                  pill={text.pill(st)}
                  tone={st === "trying" ? "trying" : st === "failed" ? "failed" : st === "answered" ? "answered" : "neutral"}
                  rows={[
                    { label: text.model, value: tg.model },
                    { label: text.time, value: ran ? dur(a.elapsedMs) : text.upTo(dur(timeoutMs)) },
                    ...(tg.price ? [{ label: text.price, value: tg.price }] : []),
                  ]}
                />
              </li>
            );
          })}
        </ol>

        {/* Links into the response */}
        <svg
          aria-hidden
          width={LINK_W}
          height={listH}
          viewBox={`0 0 ${LINK_W} ${listH}`}
          fill="none"
          className="relative shrink-0 overflow-visible text-white/62"
        >
          {targets.map((tg, i) => (
            <path
              key={tg.id}
              d={`${link(cardMid(i), mid).replace(`${LINK_W} ${mid}`, `${LINK_W - 4} ${mid}`)}${i === 0 ? `M${LINK_W - 7} ${mid - 3}L${LINK_W - 4} ${mid}L${LINK_W - 7} ${mid + 3}` : ""}`}
              stroke="currentColor"
              className={i === answered ? "text-[#5fd38d] light:text-[#1a7f37]" : undefined}
              strokeOpacity={i === answered ? 1 : 0.5}
              strokeWidth={i === answered ? 1.5 : 1.1}
              strokeDasharray={i === answered ? undefined : "2 2.5"}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>

        {/* Response node */}
        <div
          {...nodeProps("response")}
          className={cn(
            "group/node relative flex h-[52px] w-[140px] shrink-0 items-center gap-2 rounded-[10px] pl-2 ring-card",
            answered >= 0 ? "bg-[#232327] light:bg-[#fff]" : "bg-[#1f1f22] light:bg-[#f9f9fa]",
          )}
        >
          <span
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-[7px]",
              answered >= 0 ? "bg-[#5fd38d]/10 text-[#5fd38d] light:bg-[#1a7f37]/10 light:text-[#1a7f37]" : "bg-[#232327] text-white/50 ring-card light:bg-[#fff]",
            )}
          >
            <MessageSquareText aria-hidden className="size-4" strokeWidth={1.75} />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className={cn("truncate text-[12.5px] font-medium leading-[17px]", answered >= 0 ? "text-white/90" : "text-white/50 light:text-black/60")}>
              {responseLabel}
            </span>
            <span key={state.phase} className={cn("truncate text-[11px] leading-[15px] tabular-nums text-white/50 light:text-black/60", swap)}>
              {answered >= 0 ? text.via(targets[answered].model) : state.phase === "exhausted" ? text.noResponse : text.responseWaiting}
            </span>
          </span>
          <Popover
            id={`${uid}-response-pop`}
            placement={cn(popBelow, "right-0")}
            icon={responseDetails?.icon ?? <MessageSquareText aria-hidden strokeWidth={1.75} />}
            title={responseDetails?.title ?? responseLabel}
            subtitle={text.delivery(state.phase, answered >= 0 ? targets[answered].model : undefined)}
            pill={text.responsePill(state.phase)}
            tone={state.phase === "answered" ? "answered" : state.phase === "exhausted" ? "failed" : "neutral"}
            rows={[
              { label: text.totalTime, value: dur(state.totalMs) },
              { label: text.totalCost, value: formatCost(state.totalCost) },
              { label: text.attempts, value: text.ofTotal(tried, n) },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
