import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { animate, useReducedMotion } from "motion/react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";

/** A 3x3 dot-matrix glyph, read row by row: "1" = dot, anything else = empty (e.g. "000101111"). */
export type HandoffGlyph = string;

export interface RelayAgent {
  /** Unique id, referenced by events. */
  id: string;
  /** Agent name (e.g. "Researcher"). */
  name: string;
  /** Role shown under the name (e.g. "Analyst"). */
  role: string;
  /** 3x3 dot-matrix glyph drawn in the agent tile. */
  glyph: HandoffGlyph;
  /** Glyph colour once the agent has been reached. */
  color: string;
  /** Footer status while this agent holds the baton (e.g. "pulling 6 sources"). */
  status?: string;
}

export interface HandoffEvent {
  /** Seconds after the run started at which the entry appears. */
  at: number;
  /** Main text of the log entry. Ignored for hand-offs, which show "From → To". */
  label?: string;
  /** Muted text after the label (e.g. "from Intercom"). */
  detail?: string;
  /** Emphasise the label (brighter text). */
  emphasis?: boolean;
  /** Tool / integration mark for the 20px tile. Defaults to the acting agent's glyph. */
  icon?: ReactNode;
  /** Passes the baton from the current agent to this agent id. */
  handoffTo?: string;
  /** Cumulative run cost in USD after this entry. */
  cost?: number;
}

/** Every UI text of the relay that is not a prop of its own (`completeLabel`, `pauseLabel`, `resumeLabel`, `replayLabel`). */
export interface HandoffRelayLabels {
  /** Accessible name of the agent list. */
  agents: string;
  /** Accessible name of the log. */
  relayLog: string;
  /** Accessible name of the arrow between two agents in a hand-off entry. */
  to: string;
  /** Accessible name of the restart button. */
  restartRun: string;
  /** Unit after a time in seconds (clock and log entries). */
  seconds: string;
}

export interface HandoffRelayProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title?: string;
  /** Task the relay is working on, shown under the title. */
  task?: string;
  /** Agents in relay order. The first one starts with the baton. */
  agents: RelayAgent[];
  /** Timeline of log entries, sorted by `at`. */
  events: HandoffEvent[];
  /** Run length in seconds. Defaults to 1.2s after the last event. */
  duration?: number;
  /** Start the clock on mount (initial value of `playing` when uncontrolled). */
  autoPlay?: boolean;
  /** Controlled playing state. */
  playing?: boolean;
  /** Called when the clock starts or stops (including when the run finishes). */
  onPlayingChange?: (playing: boolean) => void;
  /** Controlled clock position in seconds. The clock still ticks: feed `onTimeChange` back into it. */
  time?: number;
  /** Called with the new clock position (seconds) on every tick and on restart. */
  onTimeChange?: (time: number) => void;
  /** Clock position (seconds) to start from when `time` is not controlled. */
  initialTime?: number;
  /** Playback speed multiplier. */
  speed?: number;
  /** Footer copy once the run has finished. */
  completeLabel?: string;
  /** Pause button copy. */
  pauseLabel?: string;
  /** Resume button copy. */
  resumeLabel?: string;
  /** Button copy once the run has finished. */
  replayLabel?: string;
  /** Called when the run is paused. */
  onPause?: () => void;
  /** Called when the run is resumed. */
  onResume?: () => void;
  /** Called when the run restarts from zero. */
  onRestart?: () => void;
  /** Called when the run reaches `duration`. */
  onComplete?: () => void;
  /** ISO 4217 currency code of the run cost. */
  currency?: string;
  /** BCP 47 locale of the run cost. Without it the cost renders as `en-US` (the original look). */
  locale?: string;
  /** Formats the cumulative run cost in dollars. Defaults to `Intl.NumberFormat` with `currency` and `locale` (`<$0.01` below a cent). */
  formatCost?: (cost: number) => string;
  /** Override any UI text. */
  labels?: Partial<HandoffRelayLabels>;
}

const defaultLabels: HandoffRelayLabels = {
  agents: "Agents",
  relayLog: "Relay log",
  to: "to",
  restartRun: "Restart run",
  seconds: "s",
};

const PENDING_DOT = "#3c3b40";
const STEP_DOT = "#5f5f61";
const LINK_DONE = "#2275b7";
const LINK_IDLE = "#3f3f42";

function Glyph({
  pattern,
  color,
  animate,
  size = 3,
  gap = 1.5,
}: {
  pattern: HandoffGlyph;
  color: string;
  animate?: boolean;
  size?: number;
  gap?: number;
}) {
  const pitch = size + gap;
  const box = pitch * 3 - gap;
  return (
    <svg
      aria-hidden
      width={box}
      height={box}
      viewBox={`0 0 ${box} ${box}`}
      className="shrink-0"
    >
      {pattern.split("").map((c, i) =>
        c === "1" ? (
          <rect
            key={i}
            x={(i % 3) * pitch}
            y={Math.floor(i / 3) * pitch}
            width={size}
            height={size}
            rx={0.6}
            fill={color}
            className={animate ? "animate-pulse-soft" : undefined}
            style={
              animate
                ? {
                    animationDelay: `${((i * 7) % 9) * -0.19}s`,
                    animationDuration: "1.1s",
                    transition: "fill .3s",
                  }
                : { transition: "fill .3s" }
            }
          />
        ) : null,
      )}
    </svg>
  );
}

const shimmerStyle = {
  backgroundImage:
    "linear-gradient(90deg, #ececee 0%, #ececee 38%, #8a8a90 50%, #ececee 62%, #ececee 100%)",
  backgroundSize: "200% 100%",
} as const;

/** Multi-agent relay: agents pass a baton along a pipeline while a live log streams below. */
export function HandoffRelay({
  title = "Handoff Relay",
  task,
  agents,
  events,
  duration,
  autoPlay = true,
  playing: playingProp,
  onPlayingChange,
  time: timeProp,
  onTimeChange,
  initialTime = 0,
  speed = 1,
  completeLabel = "Run complete",
  pauseLabel = "Pause",
  resumeLabel = "Resume",
  replayLabel = "Replay",
  onPause,
  onResume,
  onRestart,
  onComplete,
  currency = "USD",
  locale,
  formatCost,
  labels: labelOverrides,
  className,
  ...props
}: HandoffRelayProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original `$0.00` output).
  const fmtCost =
    formatCost ??
    ((c: number) => {
      const money = (n: number) =>
        new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, useGrouping: locale !== undefined }).format(n);
      return c < 0.01 ? `<${money(0.01)}` : money(c);
    });
  const reduce = useReducedMotion();
  const end =
    duration ?? (events.length ? events[events.length - 1].at + 1.2 : 1);
  const [time, setTime] = useControllableState<number>({
    value: timeProp,
    defaultValue: Math.min(initialTime, end),
    onChange: onTimeChange,
  });
  const [playing, setPlaying] = useControllableState<boolean>({
    value: playingProp,
    defaultValue: autoPlay && initialTime < end,
    onChange: onPlayingChange,
  });
  const done = time >= end;
  const live = playing && !done && !reduce;
  // Entries already present on mount render without an entrance animation.
  const mountCount = useRef(events.filter((e) => e.at <= initialTime).length);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = ((now - last) / 1000) * speed;
      last = now;
      setTime((t) => Math.min(end, t + dt));
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [playing, speed, end]);

  useEffect(() => {
    if (done && playing) {
      setPlaying(false);
      onCompleteRef.current?.();
    }
  }, [done, playing]);

  const visible = useMemo(
    () => events.filter((e) => e.at <= time),
    [events, time],
  );

  // Who holds the baton for each visible entry, and now.
  const rows = useMemo(() => {
    let holder = 0;
    return visible.map((e) => {
      const from = holder;
      if (e.handoffTo) {
        const to = agents.findIndex((a) => a.id === e.handoffTo);
        if (to >= 0) holder = to;
      }
      return { e, from, to: holder };
    });
  }, [visible, agents]);
  const active = rows.length ? rows[rows.length - 1].to : 0;
  const cost = [...visible].reverse().find((e) => e.cost != null)?.cost ?? 0;
  const current = agents[active];

  const listRef = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const target = el.scrollHeight - el.clientHeight;
    if (reduce || target <= el.scrollTop) {
      el.scrollTop = target;
      return;
    }
    const ctl = animate(el.scrollTop, target, {
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.scrollTop = v;
      },
    });
    return () => ctl.stop();
  }, [visible.length, reduce]);

  const toggle = useCallback(() => {
    if (done) {
      setTime(0);
      setPlaying(true);
      onRestart?.();
    } else if (playing) {
      setPlaying(false);
      onPause?.();
    } else {
      setPlaying(true);
      onResume?.();
    }
  }, [done, playing, onPause, onResume, onRestart]);

  const restart = useCallback(() => {
    setTime(0);
    setPlaying(true);
    onRestart?.();
  }, [onRestart]);

  return (
    <section
      {...props}
      aria-label={title}
      className={cn(
        autoPlay && "animate-fade-in",
        "w-[25rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface shadow-card",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3 px-4 pt-[0.875rem]">
        <div className="min-w-0">
          <h3 className="m-0 truncate text-[0.875rem] font-medium leading-5 text-white">
            {title}
          </h3>
          {task && (
            <p className="m-0 truncate text-[0.75rem] leading-5 text-[#8c8c8f]">
              {task}
            </p>
          )}
        </div>
        <p
          className="m-0 flex shrink-0 gap-2 text-[0.8125rem] leading-5 tabular-nums text-[#8c8c8f]"
          aria-live="off"
        >
          <span>
            {time.toFixed(1)}
            {text.seconds}
          </span>
          <span>{fmtCost(cost)}</span>
        </p>
      </header>

      <ol
        aria-label={text.agents}
        className="m-0 mt-[1.6875rem] flex list-none justify-center px-0 pb-[1.625rem]"
      >
        {agents.map((a, i) => {
          const state =
            i < active || (done && i === active)
              ? "done"
              : i === active
                ? "active"
                : "pending";
          const reached = state !== "pending";
          const linkDone = i < active;
          return (
            <li
              key={a.id}
              className="relative flex w-24 flex-col items-center"
              aria-current={state === "active" ? "step" : undefined}
            >
              {i < agents.length - 1 && (
                <span
                  aria-hidden
                  className="absolute left-[calc(50%+25px)] top-[1.125rem] h-[1.5px] w-[2.875rem] overflow-hidden rounded-full"
                  style={{ background: LINK_IDLE }}
                >
                  <span
                    className="absolute inset-0 origin-left transition-transform duration-[450ms] ease-out-quint"
                    style={{
                      background: LINK_DONE,
                      transform: `scaleX(${linkDone ? 1 : 0})`,
                    }}
                  />
                </span>
              )}
              <span className="grid size-[2.375rem] place-items-center rounded-lg border border-line bg-surface shadow-card">
                <Glyph
                  pattern={a.glyph}
                  color={reached ? a.color : PENDING_DOT}
                  animate={state === "active" && live}
                />
              </span>
              <span
                className={cn(
                  "mt-[0.5625rem] text-[0.8125rem] leading-[1.125rem]",
                  reached ? "text-fg" : "text-[#848486]",
                  state === "active" &&
                    live &&
                    "animate-shimmer bg-clip-text text-transparent",
                )}
                style={state === "active" && live ? shimmerStyle : undefined}
              >
                {a.name}
              </span>
              <span
                className={cn(
                  "text-[0.75rem] leading-4",
                  reached ? "text-[#8c8c8f]" : "text-[#848486]",
                )}
              >
                {a.role}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-line">
        <ol
          ref={listRef}
          aria-label={text.relayLog}
          aria-live="polite"
          tabIndex={0}
          className="m-0 h-[11rem] list-none overflow-y-auto outline-offset-[-0.125rem] px-4 py-2 [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_8px,black_calc(100%-8px),transparent)] [&::-webkit-scrollbar]:hidden"
        >
          {rows.map(({ e, from, to }, i) => {
            const handoff = e.handoffTo != null && agents[to];
            return (
              <li
                key={i}
                className={cn(
                  "flex h-8 items-center gap-2.5 text-[0.8125rem] leading-5",
                  !reduce &&
                    i >= mountCount.current &&
                    "animate-[fade-in_0.35s_var(--ease-out-quint)_both]",
                )}
              >
                <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-[0.3125rem] border border-line bg-surface">
                  {e.icon ??
                    (handoff ? (
                      <Glyph
                        pattern={agents[to].glyph}
                        color={agents[to].color}
                        size={2.5}
                        gap={1}
                      />
                    ) : (
                      <Glyph
                        pattern={agents[from]?.glyph ?? "000000000"}
                        color={STEP_DOT}
                        size={2.5}
                        gap={1}
                      />
                    ))}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {handoff ? (
                    <>
                      <span className="text-fg">{agents[from]?.name}</span>
                      <span
                        className="mx-2 text-[0.75rem] text-subtle"
                        aria-label={text.to}
                      >
                        →
                      </span>
                      <span className="text-fg">{agents[to].name}</span>
                    </>
                  ) : (
                    <span className={e.emphasis ? "text-fg" : "text-[#b0b0b3]"}>
                      {e.label}
                    </span>
                  )}
                  {e.detail && (
                    <span className="text-[#8c8c8f]"> {e.detail}</span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums text-[#8c8c8f]">
                  {e.at.toFixed(1)}
                  {text.seconds}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <footer className="flex h-11 items-center gap-2 border-t border-line pl-4 pr-2">
        <div
          className="relative h-5 min-w-0 flex-1 text-[0.8125rem] leading-5"
          aria-live="polite"
        >
          <p
            key={done ? "done" : current?.id}
            className="absolute inset-0 m-0 flex animate-[fade-in_0.3s_var(--ease-out-quint)_both] items-center gap-2 truncate"
          >
            {current && (
              <Glyph
                pattern={current.glyph}
                color={current.color}
                animate={live}
                size={2.5}
                gap={1.5}
              />
            )}
            {done ? (
              <span className="text-fg">{completeLabel}</span>
            ) : (
              <span className="truncate">
                <span className="text-fg">{current?.name}</span>
                {current?.status && (
                  <span className="text-[#b0b0b3]"> · {current.status}</span>
                )}
              </span>
            )}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={text.restartRun}
          onClick={restart}
          className="[&_svg]:size-[1.125rem]"
        >
          <RotateCcw />
        </Button>
        <Button
          size="sm"
          onClick={toggle}
          aria-pressed={!done ? !playing : undefined}
          leadingIcon={
            done ? (
              <RotateCcw />
            ) : playing ? (
              <Pause fill="currentColor" strokeWidth={0} />
            ) : (
              <Play fill="currentColor" strokeWidth={0} />
            )
          }
          className="h-7 gap-1.5 px-2.5 text-[0.8125rem] [&_svg]:size-3.5"
        >
          {done ? replayLabel : playing ? pauseLabel : resumeLabel}
        </Button>
      </footer>
    </section>
  );
}
