import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { CircleDashed } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AgentLoopStage {
  id: string;
  /** Stage name, e.g. "Build". */
  name: string;
  /** Small coloured glyph before the name. */
  icon?: ReactNode;
  /** Model vendor mark of the agent that owns the stage. */
  agentIcon?: ReactNode;
  /** Tool marks shown bottom right. */
  tools?: ReactNode[];
  /** Copy while the stage has not started. */
  waitingText?: string;
  /** Copy while the stage is running. */
  runningText: string;
  /** Copy once the stage finished. */
  doneText: string;
  /** How long the stage runs, in loop seconds. */
  duration: number;
  /** Tokens the stage has used by the time it finishes. */
  tokens: number;
}

export interface AgentLoopFeedback {
  /** Stage that can bounce work back. */
  from: string;
  /** Stage that receives the work again. */
  to: string;
  /** Reason, e.g. "checks failed". */
  label: string;
  /** How many times this edge fired. */
  count?: number;
}

export interface AgentLoopArtifact {
  id: string;
  name: string;
  icon?: ReactNode;
  /** Stage that produces it; the artifact resolves when that stage finishes. */
  stageId: string;
  /** Kind label shown once produced, e.g. "Log", "Screenshot". */
  kind: string;
  /** Thumbnail content shown once produced. */
  preview?: ReactNode;
  /** Result badge on the thumbnail, e.g. "Pass". */
  badge?: string;
  /** Badge colour. */
  badgeTone?: "success" | "danger" | "warning";
}

/** Every UI text of the loop, so it can be translated. Entries with values are functions. */
export interface AgentLoopLabels {
  /** Header iteration counter, e.g. "Iteration 2". */
  iteration: (iteration: number) => string;
  /** Header token total and per-stage token count; `tokens` is already formatted (see `formatTokens`). */
  tokens: (tokens: string) => string;
  /** Header status while a stage runs, e.g. "Running · Build". */
  running: (stageName: string) => string;
  /** Header status once every stage finished. */
  done: string;
  /** Header status before the loop started. */
  idle: string;
  /** Stage copy while waiting, when the stage has no `waitingText`. */
  waiting: string;
  /** Token slot of a stage that has not started. */
  noTokens: string;
  /** Accessible description of a stage by state. */
  stageStates: Record<"pending" | "running" | "done", string>;
  /** Accessible name of the running stage's progress bar. */
  stepProgress: string;
  /** Heading of the artifacts strip. */
  artifacts: string;
  /** Kind placeholder of an artifact whose stage has not finished. */
  pending: string;
  /** Fire count on a feedback edge, e.g. "2×". */
  count: (count: number) => string;
}

export interface AgentLoopProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Loop name. */
  title: string;
  /** Mark before the context label (e.g. the repo host). */
  contextIcon?: ReactNode;
  /** Context label, e.g. "shop · feat/coupons". */
  context?: string;
  /** Iteration counter. */
  iteration?: number;
  stages: AgentLoopStage[];
  /** Backward edges drawn under the stage row. */
  feedback?: AgentLoopFeedback[];
  artifacts?: AgentLoopArtifact[];
  /** Run the loop clock. When false the loop is frozen at `startAt`. */
  autoPlay?: boolean;
  /** Loop seconds at mount (also the frozen position when `autoPlay` is off). */
  startAt?: number;
  /** Controlled loop clock in loop seconds. When set the loop does not tick by itself; the app advances it. */
  now?: number;
  /** Called with the loop clock whenever it changes (every tick while the loop runs its own clock). */
  onNowChange?: (now: number) => void;
  /** Formats the loop clock in the header. Defaults to `42s` / `1m 05s`. */
  formatTime?: (seconds: number) => string;
  /** Formats a token count. Defaults to `842` / `1.4K` / `12K`. */
  formatTokens?: (tokens: number) => string;
  /** Loop seconds per real second. */
  timeScale?: number;
  onStageSelect?: (stage: AgentLoopStage) => void;
  onArtifactSelect?: (artifact: AgentLoopArtifact) => void;
  /** Fired once when the last stage finishes. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentLoopLabels>;
}

const defaultLabels: AgentLoopLabels = {
  iteration: (n) => `Iteration ${n}`,
  tokens: (t) => `${t} tokens`,
  running: (name) => `Running · ${name}`,
  done: "Done",
  idle: "Idle",
  waiting: "Waiting for its turn",
  noTokens: "–",
  stageStates: { pending: "pending", running: "running", done: "done" },
  stepProgress: "Step progress",
  artifacts: "Artifacts",
  pending: "Pending",
  count: (n) => `${n}×`,
};

const fmtTime = (s: number) => {
  const t = Math.floor(s);
  return t < 60 ? `${t}s` : `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, "0")}s`;
};
const fmtTokens = (n: number) =>
  n < 1000 ? `${Math.round(n)}` : n < 10000 ? `${(n / 1000).toFixed(1)}K` : `${Math.round(n / 1000)}K`;

const GAP = 17.5;
const badgeTones = {
  success: "bg-[#1f3a2b] text-[#6fd39a]",
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
};

/** A multi-agent loop (plan → build → QA → …) with feedback edges and the artifacts each stage leaves behind. */
export function AgentLoop({
  title,
  contextIcon,
  context,
  iteration = 1,
  stages,
  feedback = [],
  artifacts = [],
  autoPlay = true,
  startAt = 0,
  now: nowProp,
  onNowChange,
  formatTime = fmtTime,
  formatTokens = fmtTokens,
  timeScale = 1,
  onStageSelect,
  onArtifactSelect,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: AgentLoopProps) {
  const text = { ...defaultLabels, ...labelOverrides, stageStates: { ...defaultLabels.stageStates, ...labelOverrides?.stageStates } };
  const total = stages.reduce((a, s) => a + s.duration, 0);
  const [now, setNow] = useControllableState({ value: nowProp, defaultValue: startAt, onChange: onNowChange });
  const ticking = nowProp === undefined;
  useEffect(() => {
    if (!ticking) return;
    setNow(startAt);
    if (!autoPlay) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const t = startAt + ((performance.now() - t0) / 1000) * timeScale;
      setNow(Math.min(t, total));
      if (t >= total) window.clearInterval(id);
    }, 80);
    return () => window.clearInterval(id);
  }, [autoPlay, ticking, startAt, timeScale, total, setNow]);

  const completed = useRef(false);
  useEffect(() => {
    if (now >= total && !completed.current) {
      completed.current = true;
      onComplete?.();
    }
    if (now < total) completed.current = false;
  }, [now, total, onComplete]);

  const rowRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(790);
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  let acc = 0;
  const view = stages.map((s) => {
    const begin = acc;
    acc += s.duration;
    const p = Math.max(0, Math.min(1, (now - begin) / s.duration));
    const state: "pending" | "running" | "done" = now >= acc ? "done" : now >= begin ? "running" : "pending";
    return { stage: s, p, state, tokens: s.tokens * p };
  });
  const active = view.find((v) => v.state === "running");
  const totalTokens = view.reduce((a, v) => a + v.tokens, 0);

  const n = stages.length;
  const colW = (width - GAP * (n - 1)) / n;
  const cx = (i: number) => i * (colW + GAP) + colW / 2;
  const idx = (id: string) => stages.findIndex((s) => s.id === id);
  const edges = feedback
    .map((f) => ({ ...f, a: idx(f.from), b: idx(f.to) }))
    .filter((f) => f.a >= 0 && f.b >= 0)
    .sort((p, q) => Math.abs(p.a - p.b) - Math.abs(q.a - q.b));
  const ends = (e: { a: number; b: number }, k: number) => {
    const back = e.a > e.b;
    return { x0: cx(e.a) + (back ? 14 : -14), x1: cx(e.b) + (back ? -1 : 1) * (14 + 10 * k) };
  };
  const loopH = edges.length ? 30 + 26 * (edges.length - 1) + 28 : 0;

  return (
    <section
      {...props}
      aria-label={title}
      className={cn("@container w-[52.375rem] max-w-full overflow-x-auto rounded-2xl border border-line bg-[#1c1c1e] p-6 pt-[1.375rem] pb-[0.875rem] shadow-card", className)}
    >
      <header className="flex h-[1.375rem] items-center gap-2 text-[0.75rem] text-subtle @max-[49.2rem]:min-w-[49.25rem]">
        <h3 className="text-[0.84375rem] font-medium text-fg">{title}</h3>
        {contextIcon && (
          <span className="flex size-[1.0625rem] items-center justify-center rounded-[0.3125rem] border border-line bg-[#18181a]">
            {contextIcon}
          </span>
        )}
        {context && <span className="-ml-0.5 text-muted/80">{context}</span>}
        <span className="ml-auto tabular-nums">{text.iteration(iteration)}</span>
        <span className="ml-0.5 tabular-nums" role="timer">{formatTime(now)}</span>
        <span className="ml-0.5 tabular-nums">{text.tokens(formatTokens(totalTokens))}</span>
        <span
          aria-live="polite"
          className={cn(
            "ml-1 flex h-[1.1875rem] items-center gap-[0.375rem] rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem] font-medium",
            active ? "bg-[#1b2c4d] text-[#6ea6fb]" : now >= total ? "bg-[#1f3a2b] text-[#6fd39a]" : "bg-[#29292c] text-muted",
          )}
        >
          <span className={cn("size-[0.375rem] rounded-full bg-current opacity-80", active && "animate-pulse-soft")} />
          {active ? text.running(active.stage.name) : now >= total ? text.done : text.idle}
        </span>
      </header>

      <div ref={rowRef} className="relative mt-[1.375rem] flex @max-[49.2rem]:min-w-[49.25rem]" style={{ gap: GAP }}>
        {view.map(({ stage, state, p, tokens }, i) => (
          <button
            key={stage.id}
            type="button"
            onClick={() => onStageSelect?.(stage)}
            aria-current={state === "running" ? "step" : undefined}
            aria-description={text.stageStates[state]}
            className={cn(
              "relative flex h-[5.75rem] min-w-0 flex-1 flex-col items-stretch justify-start rounded-[0.625rem] border px-3 pt-[0.6875rem] text-left transition-[background-color,border-color,box-shadow,color] duration-500 ease-out-quint",
              state === "running" &&
                "border-[#35435e] bg-[linear-gradient(180deg,#25272f,#282d3a)] shadow-[0_4px_14px_-4px_rgb(0_0_0/0.5)] hover:border-[#44567a]",
              state === "done" && "border-transparent bg-[#262628] shadow-card hover:bg-[#2b2b2e]",
              state === "pending" && "border-line bg-[#202022] hover:bg-[#242426]",
            )}
          >
            <span className="flex h-5 items-center gap-[0.4375rem]">
              {stage.icon && (
                <span className={cn("flex size-3 items-center justify-center", state === "pending" && "opacity-60")}>
                  {stage.icon}
                </span>
              )}
              <span className={cn("text-[0.8125rem] font-medium", state === "pending" ? "text-muted" : "text-fg")}>
                {stage.name}
              </span>
              {stage.agentIcon && (
                <span
                  className={cn(
                    "flex size-[1.0625rem] items-center justify-center rounded-[0.3125rem] border border-line bg-[#1b1b1d]",
                    state === "pending" && "opacity-55",
                  )}
                >
                  {stage.agentIcon}
                </span>
              )}
              <span className="ml-auto flex size-3 items-center justify-center">
                {state === "done" && (
                  <svg viewBox="0 0 12 12" className="size-[0.6875rem] animate-pop-in" aria-hidden>
                    <circle cx="6" cy="6" r="5.5" fill="#a4a4a9" />
                    <path d="m3.600 6.100 1.700 1.700 3.100-3.400" stroke="#262628" strokeWidth="1.400" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {state === "pending" && <CircleDashed className="size-[0.6875rem] text-faint" strokeWidth={2} aria-hidden />}
              </span>
            </span>
            <span className={cn("mt-[0.1875rem] block truncate text-[0.75rem] leading-5", state === "pending" ? "text-subtle" : "text-muted")}>
              {state === "pending" ? (stage.waitingText ?? text.waiting) : state === "running" ? stage.runningText : stage.doneText}
            </span>
            <span className="mt-[0.125rem] flex h-5 items-center justify-between">
              <span className="text-[0.6875rem] tabular-nums text-subtle">
                {state === "pending" ? text.noTokens : text.tokens(formatTokens(tokens))}
              </span>
              {stage.tools && stage.tools.length > 0 && (
                <span
                  className={cn(
                    "flex h-[1.0625rem] items-center rounded-[0.3125rem] border border-line bg-[#1a1a1c] px-[0.1875rem]",
                    state === "pending" && "opacity-55",
                  )}
                >
                  {stage.tools.map((t, k) => (
                    <span key={k} className={cn("flex size-[0.6875rem] items-center justify-center", k > 0 && "-ml-px")}>
                      {t}
                    </span>
                  ))}
                </span>
              )}
            </span>
            {state === "running" && (
              <span
                role="progressbar"
                aria-label={text.stepProgress}
                aria-valuenow={Math.round(p * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="absolute inset-x-3 bottom-[0.5rem] h-[0.1875rem] overflow-hidden rounded-full bg-white/[0.06]"
              >
                <span className="block h-full rounded-full bg-[linear-gradient(90deg,#3b6fd8,#5f95f5)]" style={{ width: `${Math.max(p * 100, 4)}%` }} />
              </span>
            )}
            {i < n - 1 && (
              <svg aria-hidden viewBox="0 0 6 8" className="pointer-events-none absolute top-1/2 h-2 w-[0.375rem] -translate-y-1/2 text-faint" style={{ right: -(GAP / 2) - 4 }}>
                <path d="M0 0l6 4-6 4Z" fill="currentColor" />
              </svg>
            )}
          </button>
        ))}
      </div>

      {edges.length > 0 && (
        <div className="relative @max-[49.2rem]:min-w-[49.25rem]" style={{ height: loopH }}>
          <svg aria-hidden className="absolute inset-0 size-full overflow-visible" fill="none" stroke="#3b3b3f" strokeWidth="1">
            {edges.map((e, k) => {
              const { x0, x1 } = ends(e, k);
              const y = 30 + 26 * k;
              const d = e.a > e.b ? -1 : 1;
              return (
                <g key={`${e.from}-${e.to}`}>
                  <path d={`M${x0} 6V${y - 4}q0 4 ${4 * d} 4H${x1 - 4 * d}q${4 * d} 0 ${4 * d} -4V12`} />
                  <path d={`M${x1 - 3.500} 12.500 ${x1} 6l3.500 6.500Z`} fill="#55555a" stroke="none" />
                </g>
              );
            })}
          </svg>
          {edges.map((e, k) => {
            const { x0, x1 } = ends(e, k);
            return (
              <span
                key={`${e.from}-${e.to}`}
                className={cn(
                  "absolute flex h-5 -translate-x-1/2 -translate-y-1/2 animate-fade-in items-center gap-[0.3125rem] whitespace-nowrap rounded-full border border-line bg-[#252527] px-[0.4375rem] text-[0.65625rem] [animation-delay:350ms] [animation-duration:400ms]",
                  (e.count ?? 0) > 0 ? "text-warning" : "text-subtle",
                )}
                style={{ left: (x0 + x1) / 2, top: 30 + 26 * k }}
              >
                {e.label}
                <span className="tabular-nums">{text.count(e.count ?? 0)}</span>
              </span>
            );
          })}
        </div>
      )}

      {artifacts.length > 0 && (
        <div className="mt-[0.625rem] border-t border-line pt-[1.1875rem] @max-[49.2rem]:min-w-[49.25rem]">
          <h4 className="text-[0.75rem] font-medium leading-5 text-fg">
            {text.artifacts} <span className="ml-[0.1875rem] font-normal text-subtle">{artifacts.length}</span>
          </h4>
          <ul className="mt-[0.875rem] grid gap-[1.0625rem] px-[0.1875rem]" style={{ gridTemplateColumns: `repeat(${artifacts.length}, minmax(0, 1fr))` }}>
            {artifacts.map((a) => {
              const owner = view.find((v) => v.stage.id === a.stageId);
              const ready = owner?.state === "done";
              return (
                <li key={a.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => onArtifactSelect?.(a)}
                    className="group block w-full rounded-lg text-left disabled:cursor-default"
                  >
                    <span
                      className={cn(
                        "relative block h-[5.5625rem] overflow-hidden rounded-lg border border-white/[0.03] bg-[#242426] transition-colors",
                        ready && "group-hover:border-line-strong",
                      )}
                    >
                      {ready ? (
                        <span className="absolute inset-0 animate-fade-in [animation-duration:400ms]">
                          {a.preview}
                          {a.badge && (
                            <span className={cn("absolute right-[0.375rem] top-[0.375rem] rounded-[0.25rem] px-[0.3125rem] text-[0.6875rem] font-medium leading-4", badgeTones[a.badgeTone ?? "success"])}>
                              {a.badge}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span aria-hidden className="absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,transparent_35%,rgb(255_255_255/0.035)_50%,transparent_65%)] bg-[length:200%_100%] [animation-duration:2.6s]" />
                      )}
                    </span>
                    <span className="mt-[0.5625rem] flex items-center gap-[0.375rem] pl-[0.1875rem]">
                      {a.icon && (
                        <span className="flex size-[1.0625rem] shrink-0 items-center justify-center rounded-[0.3125rem] border border-line bg-[#18181a]">
                          {a.icon}
                        </span>
                      )}
                      <span className="truncate text-[0.71875rem] font-medium leading-5 text-fg">{a.name}</span>
                    </span>
                    <span className="block truncate pl-[0.1875rem] text-[0.65625rem] leading-[1.125rem] text-subtle">
                      {ready ? a.kind : text.pending} · {owner?.stage.name ?? a.stageId}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
