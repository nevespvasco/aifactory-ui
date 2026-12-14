import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { animate, useReducedMotion } from "motion/react";
import { Pause, Play, RotateCcw, X, CornerDownRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Same colour in the light theme. Defaults to `color`. */
  lightColor?: string;
  /** Footer status while this agent holds the baton (e.g. "pulling 6 sources"). */
  status?: string;
  /** Model the agent runs on (e.g. "Opus 5.5"), shown in its card and in the button's accessible name. */
  model?: string;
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
  /** Tool / integration mark for the 20px tile, drawn in the acting agent's colour (use `currentColor`). Reuse one element per tool: the agent card lists each distinct mark. Defaults to the acting agent's glyph. */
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
  /** Accessible name of an agent button. `{name}`, `{role}`, `{model}` and `{state}` are replaced. */
  agentButton: string;
  /** Agent card state badges. */
  done: string;
  working: string;
  waiting: string;
  /** Position of an agent in the card. `{n}` and `{total}` are replaced. */
  agentOf: string;
  /** Close button of the agent card. */
  close: string;
  /** Group name of the hand-offs in the card. */
  handoffs: string;
  /** Hand-off the agent received / gave, in the card. */
  from: string;
  toAgent: string;
  /** Card figures. */
  heldIt: string;
  steps: string;
  cost: string;
  /** Card button that moves the clock. `{time}` is replaced. */
  jumpTo: string;
  /** Footer copy while the run is paused, before the time. */
  pausedAt: string;
  /** Live announcement of a hand-off. `{name}` is replaced. */
  holdsTask: string;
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
  /** Agent whose card is open (controlled). */
  openAgent?: string | null;
  /** Agent whose card is open at first (uncontrolled). */
  defaultOpenAgent?: string | null;
  /** Called when a card opens (with the agent id) or closes (with `null`). */
  onOpenAgentChange?: (id: string | null) => void;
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
  agents: "Agents – Enter opens an agent's card",
  agentButton: "{name}, {role}, {model} – {state}",
  done: "Done",
  working: "Working",
  waiting: "Waiting",
  agentOf: "Agent {n} of {total}",
  close: "Close",
  handoffs: "Handoffs",
  from: "From",
  toAgent: "To",
  heldIt: "Held it",
  steps: "Steps",
  cost: "Cost",
  jumpTo: "Jump to {time}",
  pausedAt: "Paused at",
  holdsTask: "{name} has the task.",
  relayLog: "Handoff log",
  to: "to",
  restartRun: "Restart",
  seconds: "s",
};

const fill = (tpl: string, vars: Record<string, string | number>) =>
  tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

const keyframes = `
@keyframes ui-handoff-relay-pixel{0%,100%{opacity:1}50%{opacity:.2}}
@keyframes ui-handoff-relay-rise{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes ui-handoff-relay-take{0%{transform:scale(1)}45%{transform:scale(1.04)}100%{transform:none}}
@keyframes ui-handoff-relay-shine{from{background-position:100% 0}to{background-position:0% 0}}
@keyframes ui-handoff-relay-burst{from{opacity:1}to{opacity:0}}
@keyframes ui-handoff-relay-card{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}
`;

const RISE = "animate-[ui-handoff-relay-rise_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both]";

const shineStyle = {
  backgroundImage:
    "linear-gradient(90deg, rgba(255,255,255,0.9) 0px, rgba(255,255,255,0.9) 38%, rgba(255,255,255,0.35) 50%, rgba(255,255,255,0.9) 62%, rgba(255,255,255,0.9) 100%)",
  backgroundSize: "200% 100%",
} as const;

const TINT = "text-[var(--hr-c)] light:text-[var(--hr-cl)]";
const tintStyle = (a?: RelayAgent) =>
  a ? ({ "--hr-c": a.color, "--hr-cl": a.lightColor ?? a.color } as CSSProperties) : undefined;

function Glyph({
  pattern,
  color,
  tint,
  animate,
  size = 3,
  gap = 1.5,
  pad = 0,
}: {
  pattern: HandoffGlyph;
  /** CSS colour of the lit dots; without one they are `white/28`, `"inherit"` takes the surrounding text colour. */
  color?: string;
  /** Draws the dots in this agent's colour (and its light-theme colour). */
  tint?: RelayAgent;
  animate?: boolean;
  size?: number;
  gap?: number;
  /** Empty margin around the dots, inside the glyph's box. */
  pad?: number;
}) {
  const pitch = size + gap;
  const box = pitch * 3 - gap + pad * 2;
  return (
    <span
      aria-hidden
      className={cn("relative block shrink-0", tint ? TINT : !color && "text-white/50 light:text-black/60")}
      style={{ ...tintStyle(tint), width: box, height: box, color: color === "inherit" ? undefined : color }}
    >
      {pattern.split("").map((c, i) => {
        if (c !== "1") return null;
        const row = Math.floor(i / 3);
        const col = i % 3;
        return (
          <i
            key={i}
            className={cn(
              "absolute block rounded-[1px] bg-current",
              animate && "animate-[ui-handoff-relay-pixel_1.2s_ease-in-out_infinite_both]",
            )}
            style={{
              left: pad + col * pitch,
              top: pad + row * pitch,
              width: size,
              height: size,
              animationDelay: animate ? `${(row + col) * 0.12}s` : undefined,
            }}
          />
        );
      })}
    </span>
  );
}

function Link({ done, index }: { done: boolean; index: number }) {
  const first = useRef(true);
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!done) return;
    setBurst(true);
    const id = window.setTimeout(() => setBurst(false), 700);
    return () => window.clearTimeout(id);
  }, [done]);
  const left = `calc(${index * 25}% + 12.5% + 25px)`;
  return (
    <>
      <span
        aria-hidden
        className="absolute top-[18.25px] h-[1.5px] w-[calc(25%-50px)] rounded-[2px] bg-white/16 light:bg-white/10"
        style={{ left }}
      >
        <span
          className="absolute inset-0 origin-left bg-[#0190fe]/70 light:bg-[rgb(131_199_254)] transition-transform duration-700 ease-grow"
          style={{ transform: `scaleX(${done ? 1 : 0})` }}
        />
      </span>
      {burst && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-[18px] h-0.5 w-5 animate-[ui-handoff-relay-burst_0.7s_cubic-bezier(0.32,0.72,0.24,1)_both] bg-gradient-to-r from-transparent to-[#0190fe]/70"
          style={{ left: `calc(${index * 25}% + 37.5% - 25px)` }}
        />
      )}
    </>
  );
}

const ringStrong =
  "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_12%,transparent),0_12px_28px_-10px_rgb(0_0_0/0.6)]";
const tileOpen =
  "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_10%,transparent),0_1px_2px_0_rgb(0_0_0/0.4),0_4px_12px_-4px_rgb(0_0_0/0.16)]";
const markRing =
  "shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-white)_10%,transparent),0_1px_2px_0_rgb(0_0_0/0.4),0_0_0_1.5px_var(--color-card)]";

type AgentState = "done" | "active" | "pending";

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
  openAgent: openAgentProp,
  defaultOpenAgent = null,
  onOpenAgentChange,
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
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openAgentProp,
    defaultValue: defaultOpenAgent,
    onChange: onOpenAgentChange,
  });
  const done = time >= end;
  const live = playing && !done && !reduce;
  const mountCount = useRef(initialTime > 0 ? events.filter((e) => e.at <= initialTime).length : 0);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (Math.min(now - last, 250) / 1000) * speed;
      last = now;
      setTime((t) => Math.min(end, t + dt));
    }, 100);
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

  const stats = useMemo(() => {
    const costAt = (t: number) => [...events].reverse().find((e) => e.at <= t && e.cost != null)?.cost ?? 0;
    return agents.map((a, i) => {
      const entry = i === 0 ? null : events.find((e) => e.handoffTo === a.id);
      const startAt = i === 0 ? 0 : entry?.at ?? null;
      const leave = events.find((e, k) => e.handoffTo != null && e.handoffTo !== a.id && rowsHolder(events, agents, k) === i);
      const reached = startAt != null && startAt <= time;
      const leftAt = leave && leave.at <= time ? leave.at : null;
      const stopAt = leftAt ?? time;
      const mine = events.filter((e, k) => e.at <= time && !e.handoffTo && rowsHolder(events, agents, k) === i);
      const tools: ReactNode[] = [];
      for (const e of mine) if (e.icon != null && !tools.includes(e.icon)) tools.push(e.icon);
      const received = reached && entry ? agents[rowsHolder(events, agents, events.indexOf(entry), true)] : undefined;
      const gave = leftAt != null && leave?.handoffTo ? agents.find((x) => x.id === leave.handoffTo) : undefined;
      return {
        reached,
        startAt,
        held: reached ? Math.max(0, stopAt - (startAt ?? 0)) : null,
        steps: reached ? mine.length : null,
        spent: reached ? Math.max(0, costAt(stopAt) - (startAt ? costAt(startAt) : 0)) : null,
        tools,
        received: received ? { agent: received, detail: entry?.detail } : null,
        gave: gave ? { agent: gave, detail: leave?.detail } : null,
      };
    });
  }, [agents, events, time]);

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

  const groupRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (openId == null) return;
    const onDown = (ev: PointerEvent) => {
      if (!groupRef.current?.contains(ev.target as Node)) setOpenId(null);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpenId(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openId]);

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

  const sec = (t: number) => `${t.toFixed(1)}${text.seconds}`;
  const stateOf = (i: number): AgentState =>
    i < active || (done && i === active) ? "done" : i === active ? "active" : "pending";
  const stateLabel = { done: text.done, active: text.working, pending: text.waiting };
  const openIndex = openId == null ? -1 : agents.findIndex((a) => a.id === openId);
  const paused = !playing && !done;

  return (
    <section
      {...props}
      className={cn(
        "relative w-[25rem] max-w-full rounded-xl bg-card ring-card",
        className,
      )}
    >
      <style href="ui-handoff-relay-keyframes" precedence="default">{keyframes}</style>
      <header className="flex h-[52px] items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h3 className="m-0 truncate text-[13px] font-medium leading-4 text-white">{title}</h3>
          {task && <p className="m-0 mt-1 truncate text-[12px] leading-[15px] text-subtle">{task}</p>}
        </div>
        <p className="m-0 flex shrink-0 gap-2.5 text-[12px] leading-[15px] tabular-nums text-subtle" aria-live="off">
          <span>{sec(time)}</span>
          <span>{fmtCost(cost)}</span>
        </p>
      </header>

      <div className="relative h-[136px] px-2 pt-[30px] shadow-[inset_0_-0.5px_0_0_color-mix(in_srgb,var(--color-white)_8%,transparent)]">
        <div ref={groupRef} role="group" aria-label={text.agents} className="relative mx-auto grid h-20 w-full max-w-[384px] grid-cols-4">
          {agents.slice(0, -1).map((a, i) => (
            <Link key={a.id} done={i < active} index={i} />
          ))}
          {agents.map((a, i) => {
            const state = stateOf(i);
            const reached = state !== "pending";
            const shining = state === "active" && live;
            const open = openIndex === i;
            return (
              <button
                key={a.id}
                type="button"
                aria-label={fill(text.agentButton, {
                  name: a.name,
                  role: a.role,
                  model: a.model ?? "",
                  state: stateLabel[state].toLocaleLowerCase(locale),
                }).replace(", ,", ",")}
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={() => setOpenId(open ? null : a.id)}
                className={cn(
                  "group/agent relative flex h-20 min-w-0 cursor-pointer flex-col items-center border-0 bg-transparent p-0 text-left outline-none transition-opacity duration-[320ms]",
                  !reached && !open && "opacity-45 hover:opacity-100 focus-visible:opacity-100",
                )}
              >
                <span
                  className={cn(
                    "grid size-[38px] place-items-center rounded-[9px] bg-surface group-focus-visible/agent:outline group-focus-visible/agent:outline-2 group-focus-visible/agent:outline-offset-2 group-focus-visible/agent:outline-white/40",
                    reached ? TINT : "text-white/50 light:text-black/60",
                    open ? tileOpen : "ring-card",
                    !reduce && state === "active" && "animate-[ui-handoff-relay-take_0.52s_cubic-bezier(0.32,0.72,0.24,1)]",
                  )}
                  style={reached ? tintStyle(a) : undefined}
                >
                  <Glyph pattern={a.glyph} color="inherit" animate={shining} pad={2} />
                </span>
                <span
                  className={cn(
                    "mt-2.5 text-[12px] leading-[15px]",
                    shining
                      ? "animate-[ui-handoff-relay-shine_1.1s_linear_infinite] bg-clip-text text-transparent"
                      : "text-fg",
                  )}
                  style={shining ? shineStyle : undefined}
                >
                  {a.name}
                </span>{" "}
                <span className="mt-px text-[12px] leading-[15px] text-subtle">{a.role}</span>
              </button>
            );
          })}
          {openIndex >= 0 && (
            <AgentCard
              key={openId}
              agent={agents[openIndex]}
              index={openIndex}
              total={agents.length}
              state={stateOf(openIndex)}
              stateLabel={stateLabel[stateOf(openIndex)]}
              stat={stats[openIndex]}
              text={text}
              fmtCost={fmtCost}
              sec={sec}
              reduce={!!reduce}
              onClose={() => setOpenId(null)}
              onJump={(t) => {
                setTime(Math.min(end, t));
                setOpenId(null);
              }}
              style={{ left: `calc(${openIndex * 25}% + 12.5% - 132px)` }}
            />
          )}
        </div>
      </div>

      <div className="py-2">
        <ol
          ref={listRef}
          aria-label={text.relayLog}
          aria-live="polite"
          tabIndex={0}
          className="m-0 h-40 list-none overflow-y-auto p-0 outline-offset-[-0.125rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {rows.map(({ e, from, to }, i) => {
            const handoff = e.handoffTo != null && agents[to];
            return (
              <li
                key={i}
                className={cn(
                  "flex h-8 items-center gap-2.5 px-4 text-[13px] leading-4",
                  !reduce && i >= mountCount.current && RISE,
                )}
              >
                <span
                  className={cn("grid size-5 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-surface ring-card", TINT)}
                  style={tintStyle(agents[from])}
                >
                  {e.icon ??
                    (handoff ? (
                      <Glyph pattern={agents[to].glyph} tint={agents[to]} size={2.5} gap={1} />
                    ) : (
                      <Glyph pattern={agents[from]?.glyph ?? "000000000"} size={2.5} gap={1} />
                    ))}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  {handoff ? (
                    <>
                      <span className="text-fg">{agents[from]?.name}</span>
                      <span className="ml-[5px] mr-[5.5px] text-white/50 light:text-black/60" aria-label={text.to}>
                        →
                      </span>
                      <span className="text-fg">{agents[to].name}</span>
                    </>
                  ) : (
                    <span className={e.emphasis ? "text-fg" : "text-fg-soft"}>{e.label}</span>
                  )}
                  {e.detail && <span className="text-subtle"> {e.detail}</span>}
                </span>
                <span className="shrink-0 text-[12px] leading-[15px] tabular-nums text-subtle">{sec(e.at)}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <footer className="relative flex h-11 items-center pl-4 pr-2 shadow-[inset_0_0.5px_0_0_color-mix(in_srgb,var(--color-white)_8%,transparent)]">
        <div className="relative h-5 min-w-0 flex-1 text-[13px] leading-4" aria-live="polite">
          <p
            key={`${done ? "done" : paused ? "paused" : current?.id}`}
            className={cn("absolute inset-y-0 left-0 m-0 flex items-center gap-[9px] whitespace-nowrap", !reduce && RISE)}
          >
            {current && !paused && (
              <span className="ml-[1.5px]">
                <Glyph pattern={current.glyph} tint={current} animate={live} size={2.5} gap={1} />
              </span>
            )}
            {done ? (
              <span className="text-fg">{completeLabel}</span>
            ) : paused ? (
              <span className="text-fg-soft">
                {text.pausedAt} <span className="tabular-nums text-fg">{sec(time)}</span>
              </span>
            ) : (
              <span>
                <span className="text-fg">{current?.name}</span>
                {current?.status && (
                  <>
                    <span className="whitespace-pre text-white/50 light:text-black/60"> · </span>
                    <span className="text-fg-soft">{current.status}</span>
                  </>
                )}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          aria-label={text.restartRun}
          onClick={restart}
          className="mr-1 grid size-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-white/50 outline-none transition-colors duration-[160ms] hover:bg-white/5 hover:text-white/70 focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <RotateCcw className="size-4" />
        </button>
        <button
          type="button"
          onClick={toggle}
          aria-pressed={!done ? !playing : undefined}
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] border-0 bg-card pl-1.5 pr-2.5 text-[13px] font-medium leading-4 text-white outline-none ring-card transition-colors duration-[160ms] hover:bg-white/8 focus-visible:ring-2 focus-visible:ring-white/40"
        >
          {done ? (
            <RotateCcw className="size-4 text-white/50" />
          ) : playing ? (
            <Pause className="size-4 text-white/50" fill="currentColor" strokeWidth={0} />
          ) : (
            <Play className="size-4 text-white/50" fill="currentColor" strokeWidth={0} />
          )}
          {done ? replayLabel : playing ? pauseLabel : resumeLabel}
        </button>
      </footer>
      <div aria-live="polite" className="absolute left-0 top-0.5 h-px w-px overflow-hidden whitespace-nowrap text-[13px] leading-4 text-fg-soft [clip-path:inset(50%)]">
        {current && rows.some((r) => r.e.handoffTo) ? fill(text.holdsTask, { name: current.name }) : null}
      </div>
    </section>
  );
}

/** Index of the agent holding the baton while event `k` happens (or, with `before`, just before it). */
function rowsHolder(events: HandoffEvent[], agents: RelayAgent[], k: number, before = false): number {
  let holder = 0;
  for (let j = 0; j < events.length; j++) {
    if (j === k && before) return holder;
    const to = events[j].handoffTo ? agents.findIndex((a) => a.id === events[j].handoffTo) : -1;
    if (j === k) return holder;
    if (to >= 0) holder = to;
  }
  return holder;
}

interface CardStat {
  reached: boolean;
  startAt: number | null;
  held: number | null;
  steps: number | null;
  spent: number | null;
  tools: ReactNode[];
  received: { agent: RelayAgent; detail?: string } | null;
  gave: { agent: RelayAgent; detail?: string } | null;
}

function AgentCard({
  agent,
  index,
  total,
  state,
  stateLabel,
  stat,
  text,
  fmtCost,
  sec,
  reduce,
  onClose,
  onJump,
  style,
}: {
  agent: RelayAgent;
  index: number;
  total: number;
  state: AgentState;
  stateLabel: string;
  stat: CardStat;
  text: HandoffRelayLabels;
  fmtCost: (c: number) => string;
  sec: (t: number) => string;
  reduce: boolean;
  onClose: () => void;
  onJump: (t: number) => void;
  style: CSSProperties;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);
  const link = (kind: string, p: { agent: RelayAgent; detail?: string }) => (
    <li key={kind} className="flex items-baseline gap-1.5 text-[12px] leading-[15px]">
      <span className="w-[30px] shrink-0 text-subtle">{kind}</span>
      <span className="font-medium text-fg">{p.agent.name}</span>
      {p.detail && <span className="min-w-0 truncate text-subtle">{p.detail}</span>}
    </li>
  );
  const dash = "–";
  const figure = (v: string | null) => v ?? dash;
  const jump = stat.startAt ?? 0;
  return (
    <div
      role="dialog"
      aria-label={agent.name}
      style={style}
      className={cn(
        "absolute top-[86px] z-10 w-[264px] rounded-[8px] bg-card px-2.5 pb-2.5 pt-[9px]",
        ringStrong,
        !reduce && "animate-[ui-handoff-relay-card_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both]",
      )}
    >
      <div className="flex h-[22px] items-center gap-1.5">
        <span
          className={cn(
            "rounded-[5px] px-1.5 text-[11px] font-medium leading-[14px]",
            state === "done" && "bg-[#7dcf9f]/22 text-[#5fc88a]",
            state === "active" && "bg-[#0190fe]/18 text-[#0070d6]",
            state === "pending" && "bg-white/6 text-fg-soft",
          )}
        >
          {stateLabel}
        </span>
        <span className="flex-1 text-[12px] leading-[15px] text-subtle">
          {fill(text.agentOf, { n: index + 1, total })}
        </span>
        <button
          ref={closeRef}
          type="button"
          aria-label={text.close}
          onClick={onClose}
          className="-mr-1 grid size-[22px] cursor-pointer place-items-center rounded-md border-0 bg-transparent p-0 text-white/50 outline-none transition-colors hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <X className="size-3.5" />
        </button>
      </div>
      <div className="mt-2.5 flex items-start gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-surface ring-card">
          <Glyph pattern={agent.glyph} tint={agent} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium leading-4 text-white">{agent.name}</span>
          <span className="block text-[12px] leading-[15px] text-subtle">
            {agent.role}
            {agent.model ? ` · ${agent.model}` : ""}
          </span>
        </span>
        {stat.tools.length > 0 && (
          <span className={cn("mt-1.5 flex shrink-0 -space-x-1", TINT)} style={tintStyle(agent)}>
            {stat.tools.map((t, k) => (
              <span
                key={k}
                className={cn("grid size-5 place-items-center overflow-hidden rounded-[6px] bg-surface", markRing)}
              >
                {t}
              </span>
            ))}
          </span>
        )}
      </div>
      {(stat.received || stat.gave) && (
        <ul
          aria-label={text.handoffs}
          className="m-0 mt-[11px] flex list-none flex-col gap-1 border-y border-white/8 p-0 pt-2"
        >
          {stat.received && link(text.from, stat.received)}
          {stat.gave && link(text.toAgent, stat.gave)}
        </ul>
      )}
      <dl className="m-0 mt-2.5 grid grid-cols-3 gap-x-1.5 border-y border-white/8 pt-2">
        {(
          [
            [text.heldIt, stat.held != null ? sec(stat.held) : null],
            [text.steps, stat.steps != null ? String(stat.steps) : null],
            [text.cost, stat.spent != null ? fmtCost(stat.spent) : null],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className="text-[11px] leading-[14px] text-subtle">{k}</dt>
            <dd className="m-0 text-[12px] font-medium leading-[15px] tabular-nums text-fg">{figure(v)}</dd>
          </div>
        ))}
      </dl>
      <button
        type="button"
        onClick={() => onJump(jump)}
        className="mx-auto mt-2.5 flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] border-0 bg-card px-2.5 text-[13px] font-medium leading-4 text-white outline-none ring-card transition-colors hover:bg-white/8 focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <CornerDownRight className="size-3 text-white/50" />
        {fill(text.jumpTo, { time: sec(jump) })}
      </button>
    </div>
  );
}
