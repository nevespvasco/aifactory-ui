import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** 3x3 dot-matrix pattern, row by row ("111010101"). */
export type BlockedGlyph = string;

/** One bar on an agent's lane. Times are minutes since midnight. */
export interface BlockedSpan {
  id: string;
  /** `work`: the agent is busy; `wait`: the agent waits on you. */
  kind: "work" | "wait";
  /** Task name (work) or short ask (wait), e.g. "Approve prod deploy". */
  label: string;
  /** Start, in minutes since midnight. */
  start: number;
  /** End, in minutes since midnight; leave it out while it is still running (it then ends at "now"). */
  end?: number;
  /** What the agent asked (wait), shown in the details. */
  question?: string;
}

/** One lane: an agent and its spans, in time order. */
export interface BlockedAgent {
  id: string;
  name: string;
  /** Dot-matrix mark of the agent. */
  glyph: BlockedGlyph;
  /** Colour of the mark and of its work bars (any CSS colour). */
  color: string;
  spans: BlockedSpan[];
}

export interface BlockedOnYouLabels {
  title: string;
  /** "1 waiting". */
  waitingCount: (n: number) => string;
  /** "2h 6m lost". */
  lost: (duration: string) => string;
  now: string;
  /** Header of the totals column. */
  waited: string;
  /** Screen-reader cue read after a wait bar's label and duration: ", Deploy agent waited on you". */
  waitCue: (agent: string, open: boolean) => string;
  /** Accessible name of the details. */
  asks: (agent: string) => string;
  waitingStatus: string;
  resolved: string;
  asked: string;
  waitedFor: string;
  waitingFor: string;
  answered: string;
  later: string;
  approve: string;
}

const defaultLabels: BlockedOnYouLabels = {
  title: "Blocked on you",
  waitingCount: (n) => `${n} waiting`,
  lost: (d) => `${d} lost`,
  now: "Now",
  waited: "Waited",
  waitCue: (agent, open) => `, ${agent} ${open ? "waits" : "waited"} on you`,
  asks: (agent) => `${agent} asks`,
  waitingStatus: "Waiting",
  resolved: "Resolved",
  asked: "Asked",
  waitedFor: "Waited",
  waitingFor: "Waiting",
  answered: "Answered",
  later: "Later",
  approve: "Approve",
};

export interface BlockedOnYouProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Lanes, top to bottom. */
  agents: BlockedAgent[];
  /** Left edge of the time axis, in minutes since midnight. */
  axisStart?: number;
  /** Minutes the axis covers. */
  axisSpan?: number;
  /** Minutes between axis labels. */
  tickEvery?: number;
  /** Current time in minutes since midnight (controlled). */
  now?: number;
  /** Initial time when uncontrolled. */
  defaultNow?: number;
  /** Called as the clock moves (also while auto-playing). */
  onNowChange?: (now: number) => void;
  /** Advance the clock on a timer while uncontrolled. */
  autoPlay?: boolean;
  /** Simulated minutes per real second while auto-playing. */
  speed?: number;
  /** Id of the wait whose details are open (controlled); `null` for none. */
  openId?: string | null;
  /** Initially open wait when uncontrolled. */
  defaultOpenId?: string | null;
  /** Called when the details open or close. */
  onOpenIdChange?: (id: string | null) => void;
  /** Called with an open wait's "Approve". */
  onApprove?: (id: string, span: BlockedSpan) => void;
  /** Called with an open wait's "Later". */
  onLater?: (id: string, span: BlockedSpan) => void;
  /** Fade the card in on mount. */
  entrance?: boolean;
  /** Locale for the clock times. */
  locale?: string;
  /** Formats a clock time (minutes since midnight), "9:38" by default. */
  formatTime?: (minutes: number) => string;
  /** Formats a duration in minutes, "1h 7m" by default. */
  formatDuration?: (minutes: number) => string;
  /** UI text. */
  labels?: Partial<BlockedOnYouLabels>;
}

const TRACK = 520;
/** The clock moves in steps this far apart; bars glide between them over the same time. */
const TICK_MS = 400;
const KEYFRAMES =
  "@keyframes ui-blocked-on-you-in{from{opacity:0;filter:blur(4px)}}" +
  "@keyframes ui-blocked-on-you-pop{from{opacity:0;transform:translateY(-4px) scale(0.98)}}" +
  "@keyframes ui-blocked-on-you-march{to{background-position:7.071px 0,0 0}}" +
  "@keyframes ui-blocked-on-you-breathe{50%{opacity:0}}";

const mix = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;

function Pix({ pattern, color, twinkle }: { pattern: BlockedGlyph; color: string; twinkle?: boolean }) {
  const cells = pattern.padEnd(9, "0").slice(0, 9);
  return (
    <span
      aria-hidden
      className="grid shrink-0"
      style={{ gridTemplateColumns: "repeat(3, 3px)", gridTemplateRows: "repeat(3, 3px)", gap: 1.5 }}
    >
      {cells.split("").map((c, i) =>
        c === "1" ? (
          <i
            key={i}
            className={cn("block rounded-[0.5px]", twinkle && "animate-[ui-pixel_1.2s_ease-in-out_infinite]")}
            style={{
              gridColumn: (i % 3) + 1,
              gridRow: Math.floor(i / 3) + 1,
              backgroundColor: color,
              animationDelay: twinkle ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
            }}
          />
        ) : null,
      )}
    </span>
  );
}

const CheckMark = () => (
  <svg
    viewBox="0 0 12 12"
    width="12"
    height="12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M2.5 6.2 5 8.5l4.5-5" />
  </svg>
);

const defaultTime = (m: number) => {
  const h = Math.floor(m / 60) % 24,
    mm = Math.floor(m % 60);
  return `${h}:${String(mm).padStart(2, "0")}`;
};
const defaultDuration = (m: number) => {
  const r = Math.max(0, Math.round(m));
  return r < 60 ? `${r}m` : `${Math.floor(r / 60)}h ${r % 60}m`;
};

/**
 * Where a team of agents lost time waiting on a person. Each agent is a lane on a time axis; work bars carry the task
 * name and hatched bars mark every wait for an answer, with the waits still open growing up to the moving "now" line.
 * Totals per agent sit on the right, the time lost in the header. A wait opens its details; an open one offers Approve
 * and Later.
 */
export function BlockedOnYou({
  agents,
  axisStart = 540,
  axisSpan = 180,
  tickEvery = 30,
  now: nowProp,
  defaultNow = 665,
  onNowChange,
  autoPlay = true,
  speed = 2.5,
  openId: openIdProp,
  defaultOpenId = null,
  onOpenIdChange,
  onApprove,
  onLater,
  entrance = false,
  locale,
  formatTime,
  formatDuration,
  labels: labelOverrides,
  className,
  ...rest
}: BlockedOnYouProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const uid = useId();
  const [now, setNow] = useControllableState({ value: nowProp, defaultValue: defaultNow, onChange: onNowChange });
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openIdProp,
    defaultValue: defaultOpenId,
    onChange: onOpenIdChange,
  });
  const playing = autoPlay && nowProp === undefined;
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    if (!playing) return;
    const from = nowRef.current;
    let ticks = 0;
    const t = setInterval(() => {
      ticks += 1;
      setNow(from + (ticks * TICK_MS * speed) / 1000);
    }, TICK_MS);
    return () => clearInterval(t);
  }, [playing, speed, setNow]);

  const time = useCallback(
    (m: number) =>
      formatTime
        ? formatTime(m)
        : locale
          ? new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
              new Date(Math.round(m) * 60000),
            )
          : defaultTime(m),
    [formatTime, locale],
  );
  const dur = useCallback((m: number) => (formatDuration ? formatDuration(m) : defaultDuration(m)), [formatDuration]);

  const k = TRACK / axisSpan;
  const xOf = (m: number) => (m - axisStart) * k;
  const nowX = xOf(now);
  const endOf = (s: BlockedSpan) => Math.min(s.end ?? now, now);
  const isOpen = (s: BlockedSpan) => s.kind === "wait" && (s.end === undefined || s.end > now);

  const lanes = agents.map((a) => {
    const spans = a.spans.filter((s) => s.start <= now);
    const waits = spans.filter((s) => s.kind === "wait");
    const waited = waits.reduce((t, s) => t + (endOf(s) - s.start), 0);
    const waiting = waits.some(isOpen);
    const busy = spans.some((s) => s.kind === "work" && (s.end === undefined || s.end > now));
    return { agent: a, spans, waited, waiting, busy };
  });
  const openCount = lanes.reduce((n, l) => n + l.spans.filter(isOpen).length, 0);
  const lost = lanes.reduce((t, l) => t + l.waited, 0);

  const ticks: number[] = [];
  for (let m = axisStart; m <= axisStart + axisSpan + 0.001; m += tickEvery) ticks.push(m);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const close = (restore = true) => {
    setOpenId(null);
    if (restore) triggerRef.current?.focus();
  };

  return (
    <section
      aria-label={text.title}
      className={cn(
        "@container w-full max-w-[760px] rounded-xl bg-card px-4 pt-3 pb-[13px] text-left ring-card",
        entrance && "animate-[ui-blocked-on-you-in_0.5s_ease_both]",
        className,
      )}
      {...rest}
    >
      <style href="ui-blocked-on-you" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="flex h-6 items-center justify-between gap-3">
        <span className="truncate text-[13px] leading-6 font-medium text-white">{text.title}</span>
        <span role="status" className="flex shrink-0 items-center gap-2.5">
          {openCount > 0 ? (
            <span className="flex h-5 items-center gap-1.5 rounded-sm bg-[#f472b6]/9 light:bg-[#dd0674]/9 px-[7px] text-[12px] leading-5 font-medium text-[#f9a8d4] light:text-[#b8055f] tabular-nums">
              <i
                className={cn(
                  "block size-1.5 rounded-[50%] bg-[#f472b6] light:bg-[#dd0674]",
                  !reduce && "animate-[ui-pulse_1.6s_ease-in-out_infinite]",
                )}
              />
              {text.waitingCount(openCount)}
            </span>
          ) : null}
          <span className="text-[12px] leading-5 text-white/50 light:text-[#6b6b6c] tabular-nums">
            {text.lost(dur(lost))}
          </span>
        </span>
      </div>

      <div className="mt-3 @max-[727px]:overflow-x-auto">
        <div className="relative min-w-[728px]">
          {/* axis */}
          <div className="grid h-6 grid-cols-[150px_520px_58px]">
            <span />
            <span className="relative">
              {ticks.map((m) =>
                Math.abs(xOf(m) - nowX) < 36 ? null : (
                  <span
                    key={m}
                    className="absolute top-0.5 -translate-x-1/2 text-[11px] leading-4 whitespace-nowrap text-white/50 light:text-[#6b6b6c] tabular-nums"
                    style={{ left: xOf(m) }}
                  >
                    {time(m)}
                  </span>
                ),
              )}
              {nowX >= 0 && nowX <= TRACK ? (
                <b
                  className="absolute top-0.5 z-10 -translate-x-1/2 rounded-[5px] bg-[#c4c1f0] px-1.5 light:bg-[#2b2552] light:text-[#fff] text-[10.5px] leading-4 font-medium whitespace-nowrap text-[#1c1c1f] transition-[left] duration-[400ms] ease-linear"
                  style={{ left: nowX }}
                >
                  {text.now}
                </b>
              ) : null}
            </span>
            <span className="pt-0.5 text-right text-[11px] leading-4 text-white/50 light:text-[#6b6b6c]">
              {text.waited}
            </span>
          </div>

          {/* grid lines */}
          <span aria-hidden className="pointer-events-none absolute top-6 bottom-0 left-[150px] w-[520px]">
            {ticks.map((m) => (
              <span
                key={m}
                className="absolute inset-y-0 border-l border-dashed border-white/8"
                style={{ left: xOf(m) }}
              />
            ))}
          </span>

          <ul className="border-b border-white/8">
            {lanes.map(({ agent: a, spans, waited, waiting, busy }) => (
              <li key={a.id} className="grid h-11 grid-cols-[150px_520px_58px] border-t border-white/8">
                <span className="flex min-w-0 items-center gap-2.5 pl-0.5">
                  <Pix pattern={a.glyph} color={a.color} twinkle={busy && !reduce} />
                  <span className="truncate text-[13px] leading-5 font-medium text-fg">{a.name}</span>
                </span>
                <span className="relative">
                  {spans.map((s) => {
                    const left = xOf(s.start) + 1;
                    const width = Math.max(0, (endOf(s) - s.start) * k - 2);
                    const box: CSSProperties = { left, width };
                    if (s.kind === "work") {
                      const running = s.end === undefined || s.end > now;
                      return (
                        <span
                          key={s.id}
                          className={cn(
                            "absolute top-[8.5px] flex h-[26px] items-center overflow-hidden rounded-sm px-2 transition-[width] duration-[400ms] ease-linear",
                            running &&
                              "after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-10 after:bg-[linear-gradient(90deg,transparent,var(--lane))] after:opacity-25",
                          )}
                          style={
                            {
                              ...box,
                              backgroundColor: mix(a.color, 9),
                              boxShadow: `inset 0 0 0 0.5px ${mix(a.color, 32)}`,
                              "--lane": a.color,
                            } as CSSProperties
                          }
                        >
                          <span className="truncate text-[12px] leading-4 text-white/88">{s.label}</span>
                        </span>
                      );
                    }
                    const open = isOpen(s);
                    const d = dur(endOf(s) - s.start);
                    const selected = openId === s.id;
                    return (
                      <span key={s.id}>
                        <button
                          type="button"
                          aria-expanded={selected}
                          aria-controls={selected ? `${uid}-${s.id}` : undefined}
                          onClick={(e) => {
                            triggerRef.current = e.currentTarget;
                            setOpenId(selected ? null : s.id);
                          }}
                          className={cn(
                            "@container absolute top-[8.5px] flex h-[26px] cursor-pointer items-center overflow-hidden rounded-sm px-2 transition-[width] duration-[400ms] ease-linear",
                            "bg-[repeating-linear-gradient(-45deg,rgba(244,114,182,0.2)_0_1px,transparent_1px_5px)] light:bg-[repeating-linear-gradient(-45deg,rgba(221,6,116,0.2)_0_1px,transparent_1px_5px)]",
                            open ? "bg-[#f472b6]/8 light:bg-[#dd0674]/8" : "bg-[#f472b6]/6 light:bg-[#dd0674]/6",
                            selected
                              ? "[box-shadow:inset_0_0_0_1px_rgba(244,114,182,0.42)] light:[box-shadow:inset_0_0_0_1px_rgba(221,6,116,0.42)]"
                              : "[box-shadow:inset_0_0_0_0.5px_rgba(244,114,182,0.36)] hover:[box-shadow:inset_0_0_0_1px_rgba(244,114,182,0.42)] light:[box-shadow:inset_0_0_0_0.5px_rgba(221,6,116,0.32)] light:hover:[box-shadow:inset_0_0_0_1px_rgba(221,6,116,0.42)]",
                            open &&
                              !reduce &&
                              "animate-[ui-blocked-on-you-march_0.9s_linear_infinite] after:pointer-events-none after:absolute after:inset-0 after:bg-[#f472b6]/6 light:after:bg-[#dd0674]/6 after:animate-[ui-blocked-on-you-breathe_0.9s_linear_infinite]",
                            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#f472b6]/70",
                          )}
                          style={box}
                        >
                          <span className="block min-w-0 truncate text-[12px] leading-5 text-[#f9a8d4] light:text-[#b8055f] @max-[120px]:sr-only">
                            {s.label}{" "}
                          </span>
                          <b className="mx-auto block shrink-0 text-[12px] leading-5 font-medium text-[#f9a8d4] tabular-nums light:text-[#b8055f] @max-[20px]:sr-only @[120px]:mr-0">
                            {d}
                          </b>
                          <span className="sr-only">{text.waitCue(a.name, open)}</span>
                        </button>
                        {selected ? (
                          <WaitDetails
                            id={`${uid}-${s.id}`}
                            agent={a}
                            span={s}
                            open={open}
                            left={left - 1 + 280 > TRACK + 58 ? left - 1 + width + 1.5 - 280 : left - 1}
                            text={text}
                            time={time}
                            duration={d}
                            reduce={!!reduce}
                            onClose={close}
                            onApprove={() => {
                              onApprove?.(s.id, s);
                              close();
                            }}
                            onLater={() => {
                              onLater?.(s.id, s);
                              close();
                            }}
                          />
                        ) : null}
                      </span>
                    );
                  })}
                </span>
                <span
                  className={cn(
                    "self-center text-right text-[12px] leading-5 tabular-nums transition-colors duration-300",
                    waiting ? "font-medium text-[#f9a8d4] light:text-[#b8055f]" : "text-white/50 light:text-[#6b6b6c]",
                  )}
                >
                  {waited > 0 ? dur(waited) : ""}
                </span>
              </li>
            ))}
          </ul>

          {/* now line */}
          {nowX >= 0 && nowX <= TRACK ? (
            <span
              aria-hidden
              className="pointer-events-none absolute top-0 bottom-0 border-l border-[#c4c1f0]/45 light:border-[#2b2552]/45 transition-[left] duration-[400ms] ease-linear"
              style={{ left: 150 + nowX }}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}

function WaitDetails({
  id,
  agent,
  span,
  open,
  left,
  text,
  time,
  duration,
  onClose,
  onApprove,
  onLater,
  reduce,
}: {
  id: string;
  reduce: boolean;
  agent: BlockedAgent;
  span: BlockedSpan;
  open: boolean;
  left: number;
  text: BlockedOnYouLabels;
  time: (m: number) => string;
  duration: string;
  onClose: (restore?: boolean) => void;
  onApprove: () => void;
  onLater: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => {
      const el = ref.current;
      if (!el || el.contains(e.target as Node)) return;
      if ((e.target as Element | null)?.closest?.("button[aria-expanded='true']")) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [onClose]);

  const meta: [string, ReactNode][] = [[text.asked, time(span.start)]];
  meta.push([open ? text.waitingFor : text.waitedFor, duration]);
  if (!open && span.end !== undefined) meta.push([text.answered, time(span.end)]);

  return (
    <span
      ref={ref}
      id={id}
      role="dialog"
      aria-label={text.asks(agent.name)}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      className={cn(
        "absolute top-[42.5px] z-20 block w-[280px] rounded-lg bg-card p-3 outline-none",
        "[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.12),0_8px_24px_-6px_rgba(0,0,0,0.6)]",
        "animate-[ui-blocked-on-you-pop_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both]",
      )}
      style={{ left }}
    >
      <span className="flex h-5 items-center">
        <span className="flex w-4 shrink-0 justify-center">
          <Pix pattern={agent.glyph} color={agent.color} />
        </span>
        <span className="ml-[7px] min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-fg">{agent.name}</span>
        {open ? (
          <span className="flex h-5 shrink-0 items-center gap-[5px] rounded-sm bg-[#f472b6]/9 light:bg-[#dd0674]/9 px-[7px] text-[12px] leading-5 font-medium text-[#f9a8d4] light:text-[#b8055f]">
            <i
              className={cn(
                "block size-1.5 rounded-[50%] bg-[#f472b6] light:bg-[#dd0674]",
                !reduce && "animate-[ui-pulse_1.6s_ease-in-out_infinite]",
              )}
            />
            {text.waitingStatus}
          </span>
        ) : (
          <span className="flex h-5 shrink-0 items-center gap-[5px] rounded-sm bg-[#4ade80]/14 px-[7px] text-[12px] leading-5 font-medium text-[#4ade80]">
            <CheckMark />
            {text.resolved}
          </span>
        )}
      </span>
      {span.question ? <span className="mt-2 block text-[13px] leading-5 text-fg">{span.question}</span> : null}
      <span className="mt-2 flex gap-2 border-t border-white/8 pt-2.5">
        {meta.map(([k, v]) => (
          <span key={k} className="flex w-20 flex-col text-[12px] leading-[18px] text-fg tabular-nums">
            <small className="text-[11px] leading-4 text-white/50 light:text-[#6b6b6c]">{k}</small>
            {v}
          </span>
        ))}
      </span>
      {open ? (
        <span className="mt-2 flex justify-end gap-1.5">
          <button
            type="button"
            onClick={onLater}
            className="h-7 rounded-sm bg-card px-2.5 text-[13px] leading-4 font-medium text-fg ring-card transition-colors hover:bg-white/6"
          >
            {text.later}
          </button>
          <button
            type="button"
            onClick={onApprove}
            className="h-7 rounded-sm bg-white/92 px-2.5 text-[13px] leading-4 font-medium text-[#1c1c1f] transition-colors hover:bg-white"
          >
            {text.approve}
          </button>
        </span>
      ) : null}
    </span>
  );
}
