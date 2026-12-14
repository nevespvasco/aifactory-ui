import { Fragment, useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** One stage of the guardrail pipeline. Stage 0 is the source, the last stage is the sink. */
export interface GuardrailStage {
  /** Stable id, used for selection. */
  id: string;
  /** Row label, e.g. "Input check". */
  label: string;
  /** Requests that made it through this stage. */
  value: number;
  /** Stage hue: drives the icon, the drop-off bar and (for the sink) the bar fill. */
  color: string;
  /** 16px icon shown before the label (inherits `color`). */
  icon?: ReactNode;
  /** Static caption under the label (e.g. "Came in"). Ignored when `dropLabel` or `side` is set. */
  caption?: string;
  /** Caption suffix for requests stopped here; renders "<previous - value> <dropLabel>". */
  dropLabel?: string;
  /** A side count that does not stop requests (e.g. PII redactions); drawn as a centred chip. */
  side?: { value: number; label: string };
  /** Short description shown next to the title in the detail panel. */
  description?: string;
  /** Recent events stopped at this stage, listed in the detail panel. */
  events?: GuardrailEvent[];
  /** Where this stage's requests came from or how they ended, listed with share bars in the detail panel when there are no events. */
  breakdown?: GuardrailBreakdownItem[];
  /** Values for other time ranges, keyed by range. The range without an entry uses `value` and `side`. */
  rangeValues?: Record<string, { value: number; side?: number }>;
}

/** A piece of a tool call; `highlight` marks the part that tripped the guardrail. */
export interface GuardrailCodeSegment {
  /** Literal source text. */
  text: string;
  /** Renders the segment in a warm chip. */
  highlight?: boolean;
}

/** One share of a stage's requests, e.g. a channel and how many requests it brought. */
export interface GuardrailBreakdownItem {
  /** Stable id. */
  id: string;
  /** Name, e.g. "Slack". */
  label: string;
  /** Secondary text after the name, e.g. "#support, #billing". */
  detail?: string;
  /** Number of requests. The share is taken of the sum of the breakdown. */
  value: number;
}

/** A stopped request shown in the detail panel. */
export interface GuardrailEvent {
  /** Stable id. */
  id: string;
  /** 22px tool logo tile. */
  icon?: ReactNode;
  /** Tool call (or quoted text with `format: "prompt"`), truncated with an ellipsis. */
  code: GuardrailCodeSegment[];
  /** "code" renders a tool call in monospace beside the logo tile; "prompt" renders quoted user or model text. */
  format?: "code" | "prompt";
  /** Why it was stopped. */
  reason: string;
  /** Relative time, e.g. "40s ago". */
  time: string;
  /** Label of the override button; omit for events that cannot be overridden. */
  action?: string;
}

/** What a stage row announces: name, counts and share of all requests. */
export interface GuardrailStageSummary {
  label: string;
  description?: string;
  /** The visible second line of the row ("1,604 blocked", "Came in"). */
  caption?: string;
  /** Formatted requests that got through. */
  through: string;
  /** Formatted requests stopped here, with their label (e.g. "1,604 blocked"). */
  stopped?: string;
  /** Share of the previous stage that was stopped here (e.g. "8.8%"). */
  stoppedShare?: string;
  /** Formatted side count with its label (e.g. "2,932 redacted"). */
  side?: string;
  /** Share of all requests that got through (e.g. "91.2%"). */
  share: string;
}

/** Accessible names and texts. The badge and empty text have `liveLabel` and `emptyLabel`. */
export interface GuardrailFunnelLabels {
  /** Name of the time-range toggle group. */
  timeRange: string;
  /** Name of the stage list. */
  stages: string;
  /** Accessible name of a stage row. Keep the visible words together and in order (label, caption, through, share) before any extra detail. */
  stage: (summary: GuardrailStageSummary) => string;
  /** Accessible name of the detail panel. */
  caughtAt: (stage: string) => string;
  /** Shown in place of the override button once an event was allowed. */
  allowed: string;
}

export interface GuardrailFunnelProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "onSelect"> {
  /** Card title. */
  title: string;
  /** Agent chip next to the title. */
  agent?: { label: string; icon?: ReactNode };
  /** Pipeline stages, top to bottom. */
  stages: GuardrailStage[];
  /** Selectable time ranges. */
  ranges?: string[];
  /** Selected range (controlled). */
  range?: string;
  /** Initially selected range (uncontrolled). */
  defaultRange?: string;
  /** Called when the range changes. */
  onRangeChange?: (range: string) => void;
  /** Selected stage id (controlled). */
  selected?: string;
  /** Initially selected stage id (uncontrolled). Defaults to the first stage with events. */
  defaultSelected?: string;
  /** Called when a stage row is selected. */
  onSelect?: (stageId: string) => void;
  /** Called when an event's action button is pressed. */
  onAction?: (event: GuardrailEvent, stage: GuardrailStage) => void;
  /** Ids of the events that were allowed (controlled). */
  allowedIds?: string[];
  /** Called with the new list when an event is allowed. */
  onAllowedIdsChange?: (ids: string[]) => void;
  /** Shows the "Live" badge and keeps ticking counts up. */
  live?: boolean;
  /** Label of the live badge. */
  liveLabel?: string;
  /** Mean ms between live ticks. */
  tickInterval?: number;
  /** Ms after mount of the first live ticks (each lets one request through every stage); random ticks follow. */
  tickSchedule?: number[];
  /** Seed for the deterministic live tick sequence. */
  seed?: number;
  /** Plays the build-in and the flow sweep. */
  animate?: boolean;
  /** Ms between flow sweeps (0 = sweep once after the intro). */
  sweepInterval?: number;
  /** Exaggerates drop-off so small losses read visually (1 = proportional width). */
  dropScale?: number;
  /** Shown in the detail panel when the selected stage has no events. */
  emptyLabel?: string;
  /** BCP-47 locale of the default number formatter (defaults to English). */
  locale?: string;
  /** Number formatter; overrides `locale`. */
  formatValue?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<GuardrailFunnelLabels>;
}

// api-audit-ignore format the default locale is a single named constant, kept so counts render as before
const DEFAULT_LOCALE = "en-US";

const defaultLabels: GuardrailFunnelLabels = {
  timeRange: "Time range",
  stages: "Guardrail stages",
  stage: (m) =>
    `${[m.label, m.caption, m.through, m.share].filter(Boolean).join(" ")}: ${m.description ? `${m.description}. ` : ""}${m.through} through, ${m.share} of all requests${m.stoppedShare ? `, ${m.stoppedShare} of the previous stage stopped here` : ""}`,
  caughtAt: (stage) => `Caught at ${stage}`,
  allowed: "Allowed by you",
};

const LANE = 229;
const ROW = 40;
const BAR_H = 16;
const BAR_Y = 12;
const BAND = 80;
const FLOW = { fill: "#232f3b", stroke: "#334456" };
const MONO = "[font-family:ui-monospace,SFMono-Regular,Menlo,monospace]";
const GROW = "cubic-bezier(0.32, 0.72, 0.24, 1)";

function mix(color: string, alpha: number) {
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, #1b1b1d)`;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Counts {
  values: number[];
  sides: (number | undefined)[];
}

/** Live counts: arrivals enter stage 0 and pass each stage with its observed pass rate. */
function useLiveCounts(stages: GuardrailStage[], range: string | undefined, live: boolean, interval: number, seed: number, schedule: number[]): Counts {
  const initial = useMemo<Counts>(() => {
    const pick = (s: GuardrailStage) => (range !== undefined ? s.rangeValues?.[range] : undefined);
    return {
      values: stages.map((s) => pick(s)?.value ?? s.value),
      sides: stages.map((s) => (pick(s) ? pick(s)!.side : s.side?.value)),
    };
  }, [stages, range]);
  const [counts, setCounts] = useState(initial);
  useEffect(() => setCounts(initial), [initial]);
  const rand = useRef(mulberry32(seed));
  useEffect(() => {
    rand.current = mulberry32(seed);
  }, [seed]);
  const initialRef = useRef(initial);
  initialRef.current = initial;
  const [scheduled, setScheduled] = useState(schedule.length === 0);

  const tick = (flowSize: number, sure: boolean) => {
    const r = rand.current;
    const base = initialRef.current;
    setCounts((prev) => {
      const values = [...prev.values];
      const sides = [...prev.sides];
      let flow = flowSize;
      values[0] += flow;
      for (let i = 1; i < values.length; i++) {
        const rate = base.values[i - 1] ? base.values[i] / base.values[i - 1] : 1;
        let passed = 0;
        for (let k = 0; k < flow; k++) if (sure || r() < rate) passed++;
        values[i] += passed;
        const side = base.sides[i];
        if (side !== undefined) {
          const sideRate = base.values[i] ? side / base.values[i] : 0;
          for (let k = 0; k < passed; k++) if (r() < sideRate) sides[i] = (sides[i] ?? 0) + 1;
        }
        flow = passed;
      }
      return { values, sides };
    });
  };

  const mountedAt = useRef<number>(0);
  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);
  const ticking = live && !(range !== undefined && stages.some((s) => s.rangeValues?.[range]));

  const scheduleKey = schedule.join(",");
  useEffect(() => {
    if (!ticking || schedule.length === 0) return setScheduled(true);
    setScheduled(false);
    const elapsed = performance.now() - mountedAt.current;
    const timers = schedule.filter((t) => t > elapsed).map((t) => setTimeout(() => tick(1, true), t - elapsed));
    const done = setTimeout(() => setScheduled(true), Math.max(0, Math.max(...schedule) - elapsed));
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticking, scheduleKey]);

  useEffect(() => {
    if (!ticking || !scheduled || initial.values.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      tick(1 + Math.floor(rand.current() * 2), false);
      timer = setTimeout(step, interval * (0.4 + rand.current() * 1.2));
    };
    timer = setTimeout(step, interval * (0.6 + rand.current() * 0.8));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticking, scheduled, interval, initial]);

  return counts;
}

/**
 * Guardrail funnel: requests flowing through an agent's guardrail stages, with drop-off per stage,
 * live counters, and the stopped events of the selected stage.
 */
export function GuardrailFunnel({
  title,
  agent,
  stages,
  ranges = ["1h", "24h", "7d"],
  range,
  defaultRange,
  onRangeChange,
  selected,
  defaultSelected,
  onSelect,
  onAction,
  allowedIds: allowedProp,
  onAllowedIdsChange,
  live = true,
  liveLabel = "Live",
  tickInterval = 900,
  tickSchedule = [],
  seed = 7,
  animate = true,
  sweepInterval = 5400,
  dropScale = 1.83,
  locale = DEFAULT_LOCALE,
  formatValue = (v: number) => v.toLocaleString(locale),
  emptyLabel = "Nothing stopped here.",
  labels: labelOverrides,
  className,
  ...rest
}: GuardrailFunnelProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const uid = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const play = animate && !reduced;

  const [currentRange, setCurrentRange] = useControllableState<string | undefined>({
    value: range,
    defaultValue: defaultRange ?? ranges[1] ?? ranges[0],
    onChange: (v) => v !== undefined && onRangeChange?.(v),
  });
  const firstWithEvents = stages.find((s) => s.events?.length)?.id ?? stages[0]?.id;
  const [current, setCurrent] = useControllableState<string | undefined>({
    value: selected,
    defaultValue: defaultSelected ?? firstWithEvents,
    onChange: (v) => v !== undefined && onSelect?.(v),
  });
  const [allowed, setAllowed] = useControllableState<string[]>({ value: allowedProp, defaultValue: [], onChange: onAllowedIdsChange });
  const currentStage = stages.find((s) => s.id === current);

  const { values, sides } = useLiveCounts(stages, currentRange, live, tickInterval, seed, tickSchedule);

  const total = values[0] || 1;
  const width = (v: number) => {
    const p = Math.min(1, v / total);
    return LANE * Math.max(0.15, 1 - (1 - p) * dropScale);
  };
  const pct = (v: number) => {
    const p = (v / total) * 100;
    return p >= 99.95 ? "100%" : `${p.toFixed(1)}%`;
  };

  const last = stages.length - 1;
  const passW = values.map(width);
  const height = stages.length * ROW;

  const caption = (s: GuardrailStage, i: number) => {
    if (s.side) return `${formatValue(sides[i] ?? s.side.value)} ${s.side.label}`;
    if (s.dropLabel && i > 0) return `${formatValue(values[i - 1] - values[i])} ${s.dropLabel}`;
    return s.caption;
  };
  const summary = (s: GuardrailStage, i: number): GuardrailStageSummary => {
    const stopped = !s.side && s.dropLabel && i > 0 ? values[i - 1] - values[i] : undefined;
    return {
      label: s.label,
      description: s.description,
      caption: caption(s, i),
      through: formatValue(values[i]),
      stopped: stopped !== undefined ? `${formatValue(stopped)} ${s.dropLabel}` : undefined,
      stoppedShare: stopped !== undefined && values[i - 1] ? `${((stopped / values[i - 1]) * 100).toFixed(1)}%` : undefined,
      side: s.side ? `${formatValue(sides[i] ?? s.side.value)} ${s.side.label}` : undefined,
      share: pct(values[i]),
    };
  };

  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const idx = Math.max(0, stages.findIndex((s) => s.id === current));
    const move: Record<string, number> = { ArrowDown: idx + 1, ArrowUp: idx - 1, Home: 0, End: stages.length - 1 };
    if (e.key in move) {
      e.preventDefault();
      const next = Math.min(stages.length - 1, Math.max(0, move[e.key]));
      setCurrent(stages[next].id);
      itemRefs.current[next]?.focus();
    }
  };

  const sheenDelay = (i: number) => 0.8 + i * 0.18;
  const bars = stages.map((s, i) => {
    const inW = passW[i];
    const prevW = i > 0 ? passW[i - 1] : inW;
    const isSink = i === last && i > 0;
    const sideW = s.side && values[i] ? inW * ((sides[i] ?? 0) / values[i]) : 0;
    return { s, i, inW, prevW, isSink, sideW, hasDrop: i > 0 && !isSink && !s.side && prevW > inW + 0.5 };
  });
  const geo = { transition: `x 0.6s ${GROW}, width 0.6s ${GROW}` };

  return (
    <section
      {...rest}
      className={cn("@container w-[32.5rem] max-w-full rounded-[10px] bg-surface px-4 pb-4 pt-[15px] ring-card-soft", className)}
    >
      <style href="ui-guardrail-funnel-motion" precedence="default">
        {`@keyframes ui-guardrail-funnel-grow{from{opacity:0;transform:scaleX(0)}}@keyframes ui-guardrail-funnel-sheen{0%{transform:translateX(0)}38%,100%{transform:translateX(var(--sheen-to))}}`}
      </style>
      <header className="flex h-[22px] items-center gap-2 @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-y-1.5">
        <h3 className="m-0 text-[13px] font-medium leading-4 text-white">{title}</h3>
        {agent && (
          <span className="inline-flex h-5 items-center gap-1.5 whitespace-nowrap rounded-sm bg-black/4 pl-[5px] pr-[7px] text-[11px] font-medium leading-[14px] text-fg-soft [&_svg]:size-3">
            {agent.icon}
            <span>{agent.label}</span>
          </span>
        )}
        <div className="ml-auto flex items-center gap-2.5">
          {live && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium leading-[14px] text-fg-soft">
              <span className="size-1.5 rounded-[50%] bg-[#5fd08f]" />
              {liveLabel}
            </span>
          )}
          <span
            role="radiogroup"
            aria-label={t.timeRange}
            onKeyDown={(e) => {
              const idx = ranges.indexOf(currentRange ?? "");
              const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
              if (!step) return;
              e.preventDefault();
              const next = ranges[(idx + step + ranges.length) % ranges.length];
              setCurrentRange(next);
              (e.currentTarget.querySelector(`[data-range="${CSS.escape(next)}"]`) as HTMLElement | null)?.focus();
            }}
            className="flex h-[22px] items-center gap-0.5"
          >
            {ranges.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                data-range={r}
                aria-checked={r === currentRange}
                tabIndex={r === currentRange ? 0 : -1}
                onClick={() => setCurrentRange(r)}
                className={cn(
                  "h-[22px] rounded-sm px-[7px] text-[11px] font-medium leading-[14px] transition-[background-color,color] duration-[160ms] ease-[ease]",
                  r === currentRange ? "bg-white/10 text-fg" : "text-fg-soft hover:text-fg",
                )}
              >
                {r}
              </button>
            ))}
          </span>
        </div>
      </header>

      <div className="relative mt-[11px]">
        <ul role="listbox" aria-label={t.stages} onKeyDown={onKeyDown} className="-mx-2 m-0 flex list-none flex-col p-0">
          {stages.map((s, i) => {
            const on = s.id === current;
            return (
              <li
                key={s.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role="option"
                aria-selected={on}
                aria-label={t.stage(summary(s, i))}
                tabIndex={on || (!current && i === 0) ? 0 : -1}
                onClick={() => setCurrent(s.id)}
                onFocus={() => setCurrent(s.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setCurrent(s.id);
                  }
                }}
                className={cn(
                  "grid h-10 cursor-pointer grid-cols-[190px_229px_1fr] items-center gap-0 rounded-md px-2 text-left transition-colors duration-[160ms] ease-[ease] @max-[30rem]:grid-cols-[8.125rem_4.375rem_1fr]",
                  on ? "bg-white/7" : "hover:bg-fill-faint",
                )}
              >
                <span className="flex min-w-0 items-start gap-1.5">
                  <span className="mt-px flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3.5 [&_svg]:stroke-[1.75]" style={{ color: s.color }}>
                    {s.icon}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[12px] leading-[15px] text-fg">{s.label}</span>{" "}
                    <span className="mt-px truncate text-[11px] leading-[14px] tabular-nums text-muted">{caption(s, i)}</span>{" "}
                  </span>
                </span>{" "}
                <span aria-hidden />
                <span className="flex flex-col items-end">
                  <span className="text-[12px] font-medium leading-[15px] tabular-nums text-fg">{formatValue(values[i])}</span>{" "}
                  <span className="mt-px text-[11px] leading-[14px] tabular-nums text-muted">{pct(values[i])}</span>
                </span>
              </li>
            );
          })}
        </ul>

        <svg
          aria-hidden
          width={LANE}
          height={height}
          viewBox={`0 0 ${LANE} ${height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-[191px] top-0 overflow-visible @max-[30rem]:left-[8.125rem] @max-[30rem]:w-[4.375rem] @max-[30rem]:[&_*]:[vector-effect:non-scaling-stroke]"
        >
          <defs>
            {bars.map(({ i, inW }) => (
              <clipPath key={i} id={`${uid}-c${i}`}>
                <rect x={(LANE - inW) / 2} y={i * ROW + BAR_Y} width={inW} height={BAR_H} rx={5} style={geo} />
              </clipPath>
            ))}
            <linearGradient id={`${uid}-g`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.2" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {bars.slice(1).map(({ i, prevW }) => (
            <path
              key={i}
              fill="#7fb2f0"
              fillOpacity={0.035}
              style={{ d: `path("M${(LANE - prevW) / 2} ${(i - 1) * ROW + BAR_Y + BAR_H}H${(LANE + prevW) / 2}V${i * ROW + BAR_Y}H${(LANE - prevW) / 2}Z")`, transition: `d 0.6s ${GROW}` }}
            />
          ))}
          {bars.map(({ s, i, inW, prevW, isSink, sideW, hasDrop }) => {
            const y = i * ROW + BAR_Y;
            const tone = { fill: mix(s.color, 0.17), stroke: mix(s.color, 0.32) };
            const main = isSink ? tone : FLOW;
            const x = (LANE - inW) / 2;
            return (
              <g
                key={s.id}
                style={play ? { animation: `ui-guardrail-funnel-grow 0.8s ${GROW} ${i * 0.07}s both` } : undefined}
              >
                {hasDrop && (
                  <rect y={y} height={BAR_H} rx={5} fill={tone.fill} stroke={tone.stroke} style={{ x: (LANE - prevW) / 2, width: prevW, ...geo }} />
                )}
                <rect y={y} height={BAR_H} rx={5} fill={main.fill} stroke={main.stroke} style={{ x, width: inW, ...geo }} />
                {sideW > 0 && (
                  <rect
                    y={y + 3}
                    height={BAR_H - 6}
                    rx={3}
                    fill={mix(s.color, 0.3)}
                    stroke={mix(s.color, 0.45)}
                    style={{ x: (LANE - sideW) / 2, width: sideW, ...geo }}
                  />
                )}
              </g>
            );
          })}
          {play &&
            sweepInterval > 0 &&
            bars.map(({ i, prevW }) => {
              const band = Math.min(BAND, prevW * 0.35);
              return (
                <g key={`sheen-${i}`} clipPath={`url(#${uid}-c${i})`}>
                  <rect
                    x={(LANE - prevW) / 2 - band}
                    y={i * ROW + BAR_Y}
                    width={band}
                    height={BAR_H}
                    fill={`url(#${uid}-g)`}
                    style={{
                      ["--sheen-to" as string]: `${prevW + band}px`,
                      animation: `ui-guardrail-funnel-sheen ${sweepInterval}ms ease-in-out ${sheenDelay(i)}s infinite both`,
                    }}
                  />
                </g>
              );
            })}
        </svg>
      </div>

      {currentStage && (
        <div role="region" aria-label={t.caughtAt(currentStage.label)} className="mt-2.5 border-t border-white/8 pt-3.5">
          <div className="flex items-baseline gap-2">
            <h4 className="m-0 text-[13px] font-medium leading-4 text-fg">{currentStage.label}</h4>
            {currentStage.description && <span className="text-[11px] leading-[14px] text-muted">{currentStage.description}</span>}
          </div>
          {currentStage.events && currentStage.events.length > 0 ? (
            <ul className="m-0 mt-3 flex list-none flex-col gap-1.5 p-0" style={{ ["--gf-c" as string]: currentStage.color }}>
              {currentStage.events.map((e) => {
                const done = allowed.includes(e.id);
                const prompt = e.format === "prompt";
                return (
                  <li
                    key={`${currentStage.id}-${e.id}`}
                    className={cn(
                      "flex h-12 items-center gap-2.5 rounded-[9px] bg-fill-faint pl-3 pr-3 ring-card-soft",
                      play && "animate-[ui-in_0.24s_var(--ease-grow)_both] [--in-y:3px]",
                    )}
                  >
                    {(!prompt || e.icon) && (
                      <span className="flex size-[22px] shrink-0 items-center justify-center overflow-hidden rounded-sm bg-white [box-shadow:inset_0_0_0_0.5px_rgba(0,0,0,0.2)] [&_svg]:size-[13px]">
                        {e.icon}
                      </span>
                    )}
                    <span className="flex min-w-0 flex-1 flex-col">
                      <code className={cn("block truncate text-fg", prompt ? "font-sans text-[12px]" : cn("text-[11px]", MONO), "leading-[18px]")}>
                        {e.code.map((seg, k) =>
                          seg.highlight ? (
                            <mark
                              key={k}
                              className={cn(
                                "rounded-[4px] bg-[color-mix(in_srgb,var(--gf-c)_14%,transparent)] text-[color-mix(in_srgb,var(--gf-c)_55%,white)] light:text-[color-mix(in_srgb,var(--gf-c)_65%,black)]",
                                prompt ? "px-[3px]" : "px-[0.3em]",
                              )}
                            >
                              {seg.text}
                            </mark>
                          ) : (
                            <Fragment key={k}>{seg.text}</Fragment>
                          ),
                        )}
                      </code>
                      <span className="flex items-center gap-2 text-[11px] leading-[14px] text-muted">
                        <span className="truncate">{e.reason}</span>
                        <span className="shrink-0 tabular-nums text-subtle">{e.time}</span>
                      </span>
                    </span>
                    {e.action && !done && (
                      <button
                        type="button"
                        onClick={() => {
                          setAllowed((ids) => [...ids, e.id]);
                          onAction?.(e, currentStage);
                        }}
                        className="h-6 shrink-0 rounded-sm bg-surface px-[9px] text-[12px] font-medium leading-[15px] text-white ring-card-soft transition-colors duration-[160ms] ease-[ease] hover:bg-[#262628]"
                      >
                        {e.action}
                      </button>
                    )}
                    {e.action && done && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium leading-[14px] text-muted">
                        <Check aria-hidden className="size-[13px] text-[#7dcf9f]" strokeWidth={2} />
                        {t.allowed}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : currentStage.breakdown && currentStage.breakdown.length > 0 ? (
            <ul className="m-0 mt-3 flex list-none flex-col gap-1.5 p-0">
              {(() => {
                const sum = currentStage.breakdown.reduce((n, b) => n + b.value, 0) || 1;
                return currentStage.breakdown.map((b) => {
                  const p = (b.value / sum) * 100;
                  return (
                    <li
                      key={`${currentStage.id}-${b.id}`}
                      className={cn(
                        "flex h-12 flex-col justify-center gap-[7px] rounded-[9px] bg-fill-faint px-3 ring-card-soft",
                        play && "animate-[ui-in_0.24s_var(--ease-grow)_both] [--in-y:3px]",
                      )}
                    >
                      <span className="flex h-4 min-w-0 items-center gap-1.5">
                        <span className="shrink-0 text-[12px] leading-4 text-fg">{b.label}</span>
                        {b.detail && <span className="min-w-0 truncate text-[11px] leading-4 text-muted">{b.detail}</span>}
                        <span className="ml-auto shrink-0 text-[12px] font-medium leading-4 tabular-nums text-fg">{formatValue(b.value)}</span>
                        <span className="w-[38px] shrink-0 text-right text-[11px] leading-4 tabular-nums text-muted">{`${p.toFixed(1).replace(/\.0$/, "")}%`}</span>
                      </span>
                      <span aria-hidden className="relative block h-1 rounded-[2px] bg-fill-faint ring-inset-soft">
                        <span
                          className="absolute inset-y-0 left-0 rounded-[2px]"
                          style={{
                            width: `${p}%`,
                            backgroundColor: `color-mix(in srgb, ${currentStage.color} 46%, var(--color-surface))`,
                            boxShadow: `inset 0 0 0 0.5px color-mix(in srgb, ${currentStage.color} 60%, transparent)`,
                          }}
                        />
                      </span>
                    </li>
                  );
                });
              })()}
            </ul>
          ) : (
            <p className="m-0 mt-3 text-[12px] text-muted">{emptyLabel}</p>
          )}
        </div>
      )}
    </section>
  );
}
