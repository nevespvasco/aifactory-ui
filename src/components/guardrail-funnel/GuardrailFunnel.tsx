import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/button";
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
}

/** A piece of a tool call; `highlight` marks the part that tripped the guardrail. */
export interface GuardrailCodeSegment {
  /** Literal source text. */
  text: string;
  /** Renders the segment in a warm chip. */
  highlight?: boolean;
}

/** A stopped request shown in the detail panel. */
export interface GuardrailEvent {
  /** Stable id. */
  id: string;
  /** 22px tool logo tile. */
  icon?: ReactNode;
  /** Tool call, rendered in monospace and truncated with an ellipsis. */
  code: GuardrailCodeSegment[];
  /** Why it was stopped. */
  reason: string;
  /** Relative time, e.g. "40s ago". */
  time: string;
  /** Label of the override button; omit for events that cannot be overridden. */
  action?: string;
}

/** Accessible names of the two toggle groups (the badge and empty text have `liveLabel` and `emptyLabel`). */
export interface GuardrailFunnelLabels {
  /** Name of the time-range toggle group. */
  timeRange: string;
  /** Name of the stage list. */
  stages: string;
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
  /** Shows the "Live" badge and keeps ticking counts up. */
  live?: boolean;
  /** Label of the live badge. */
  liveLabel?: string;
  /** Mean ms between live ticks. */
  tickInterval?: number;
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

const defaultLabels: GuardrailFunnelLabels = { timeRange: "Time range", stages: "Guardrail stages" };

const LANE = 229;
const ROW = 40;
const BAR_H = 17;
const BAR_Y = 11.5;
const FLOW = { fill: "#232f3b", stroke: "#334456" };
const EASE = [0.22, 1, 0.36, 1] as const;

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
function useLiveCounts(stages: GuardrailStage[], live: boolean, interval: number, seed: number): Counts {
  const initial = useMemo<Counts>(
    () => ({ values: stages.map((s) => s.value), sides: stages.map((s) => s.side?.value) }),
    [stages],
  );
  const [counts, setCounts] = useState(initial);
  useEffect(() => setCounts(initial), [initial]);
  const rand = useRef(mulberry32(seed));
  useEffect(() => {
    rand.current = mulberry32(seed);
  }, [seed]);

  useEffect(() => {
    if (!live || stages.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const r = rand.current;
      setCounts((prev) => {
        const values = [...prev.values];
        const sides = [...prev.sides];
        let flow = 1 + Math.floor(r() * 2);
        values[0] += flow;
        for (let i = 1; i < stages.length; i++) {
          const rate = initial.values[i - 1] ? initial.values[i] / initial.values[i - 1] : 1;
          let passed = 0;
          for (let k = 0; k < flow; k++) if (r() < rate) passed++;
          values[i] += passed;
          const base = initial.sides[i];
          if (base !== undefined) {
            const sideRate = initial.values[i] ? base / initial.values[i] : 0;
            for (let k = 0; k < passed; k++) if (r() < sideRate) sides[i] = (sides[i] ?? 0) + 1;
          }
          flow = passed;
        }
        return { values, sides };
      });
      timer = setTimeout(step, interval * (0.4 + r() * 1.2));
    };
    timer = setTimeout(step, interval * (0.6 + rand.current() * 0.8));
    return () => clearTimeout(timer);
  }, [live, interval, stages.length, initial]);

  return counts;
}

/** Sweep counter: bumps every `interval` ms (after `delay`) so bars replay their highlight. */
function useSweep(enabled: boolean, delay: number, interval: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let iv: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      setN((v) => v + 1);
      if (interval > 0) iv = setInterval(() => setN((v) => v + 1), interval);
    }, delay);
    return () => {
      clearTimeout(t);
      if (iv) clearInterval(iv);
    };
  }, [enabled, delay, interval]);
  return n;
}

interface BarProps {
  x: number;
  y: number;
  w: number;
  h?: number;
  fill: string;
  stroke: string;
  delay: number;
  play: boolean;
  rx?: number;
}

function Bar({ x, y, w, h = BAR_H, fill, stroke, delay, play, rx = 4.5 }: BarProps) {
  return (
    <motion.rect
      x={x + 0.5}
      y={y + 0.5}
      width={Math.max(0, w - 1)}
      height={h - 1}
      rx={rx}
      fill={fill}
      stroke={stroke}
      strokeWidth={1}
      initial={play ? { opacity: 0, scaleX: 0.55 } : false}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ duration: 0.42, delay, ease: EASE }}
      style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
    />
  );
}

function Sweep({ id, x, y, w, run, delay }: { id: string; x: number; y: number; w: number; run: number; delay: number }) {
  const band = 70;
  return (
    <g clipPath={`url(#${id})`}>
      <clipPath id={id}>
        <rect x={x + 0.5} y={y + 0.5} width={Math.max(0, w - 1)} height={BAR_H - 1} rx={4.5} />
      </clipPath>
      {run > 0 && (
        <motion.rect
          key={run}
          y={y}
          height={BAR_H}
          width={band}
          fill={`url(#${id}-g)`}
          initial={{ x: x - band }}
          animate={{ x: x + w }}
          transition={{ duration: 1.1, delay, ease: [0.45, 0, 0.55, 1] }}
        />
      )}
      <linearGradient id={`${id}-g`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0.2" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </g>
  );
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
  live = true,
  liveLabel = "Live",
  tickInterval = 900,
  seed = 7,
  animate = true,
  sweepInterval = 6000,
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
  const currentStage = stages.find((s) => s.id === current);

  const { values, sides } = useLiveCounts(stages, live, tickInterval, seed);
  const sweep = useSweep(play, 1200, sweepInterval);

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

  // Stepped funnel silhouette behind the bars.
  const silhouette = useMemo(() => {
    const left: string[] = [];
    const right: string[] = [];
    passW.forEach((w, i) => {
      const yTop = i * ROW + ROW / 2;
      const yBot = Math.min(height, (i + 1) * ROW + ROW / 2);
      const x0 = (LANE - w) / 2;
      left.push(`${x0},${yTop}`, `${x0},${yBot}`);
      right.unshift(`${x0 + w},${yBot}`, `${x0 + w},${yTop}`);
    });
    return [...left, ...right].join(" ");
  }, [passW, height]);

  const caption = (s: GuardrailStage, i: number) => {
    if (s.side) return `${formatValue(sides[i] ?? s.side.value)} ${s.side.label}`;
    if (s.dropLabel && i > 0) return `${formatValue(values[i - 1] - values[i])} ${s.dropLabel}`;
    return s.caption;
  };

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("@container w-[32.5rem] max-w-full rounded-xl border border-line bg-surface px-4 pt-3.5 pb-4", className)}
    >
      <header className="flex h-6 items-center gap-2.5 @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-y-1.5">
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        {agent && (
          <span className="inline-flex h-[1.375rem] items-center gap-1.5 whitespace-nowrap rounded-md bg-overlay px-1.5 text-[0.71875rem] text-muted [&_svg]:size-3.5">
            {agent.icon}
            {agent.label}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {live && (
            <span className="mr-1 inline-flex items-center gap-1.5 text-[0.71875rem] text-muted">
              <span className="relative flex size-1.5">
                {play && <span className="absolute inset-0 animate-ping rounded-full bg-[#5ccd8b] opacity-50" />}
                <span className="relative size-1.5 rounded-full bg-[#5ccd8b]" />
              </span>
              {liveLabel}
            </span>
          )}
          <ToggleGroup.Root
            type="single"
            aria-label={t.timeRange}
            value={currentRange}
            onValueChange={(v) => {
              if (!v) return;
              setCurrentRange(v);
            }}
            className="flex items-center gap-0.5"
          >
            {ranges.map((r) => (
              <ToggleGroup.Item
                key={r}
                value={r}
                className="h-[1.375rem] rounded-md px-2 text-[0.71875rem] font-medium text-muted transition-colors duration-150 hover:text-fg data-[state=on]:bg-white/[0.08] data-[state=on]:text-fg disabled:opacity-45"
              >
                {r}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </div>
      </header>

      <div className="relative mt-2.5">
        <ToggleGroup.Root
          type="single"
          orientation="vertical"
          aria-label={t.stages}
          value={current}
          onValueChange={(v) => {
            if (!v) return;
            setCurrent(v);
          }}
          className="flex flex-col"
        >
          {stages.map((s, i) => (
            <ToggleGroup.Item
              key={s.id}
              value={s.id}
              className="group -mx-2 grid h-10 grid-cols-[190px_229px_1fr] items-center @max-[30rem]:grid-cols-[8.125rem_4.375rem_1fr] rounded-lg px-2 text-left transition-colors duration-150 hover:bg-white/[0.035] data-[state=on]:bg-line"
            >
              <span className="flex min-w-0 items-start gap-1">
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.75]" style={{ color: s.color }}>
                  {s.icon}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[0.75rem] leading-4 text-fg">{s.label}</span>
                  <span className="truncate text-[0.6875rem] leading-4 text-subtle group-data-[state=on]:text-muted">{caption(s, i)}</span>
                </span>
              </span>
              <span aria-hidden />
              <span className="flex flex-col items-end">
                <span className="text-[0.75rem] leading-4 font-medium tabular-nums text-fg">{formatValue(values[i])}</span>
                <span className="text-[0.6875rem] leading-4 tabular-nums text-subtle group-data-[state=on]:text-muted">{pct(values[i])}</span>
              </span>
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>

        <svg
          aria-hidden
          width={LANE}
          height={height}
          viewBox={`0 0 ${LANE} ${height}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 left-[11.875rem] overflow-visible @max-[30rem]:left-[8.125rem] @max-[30rem]:w-[4.375rem] @max-[30rem]:[&_*]:[vector-effect:non-scaling-stroke]"
        >
          <motion.polygon
            points={silhouette}
            fill="#7fb2f0"
            fillOpacity={0.035}
            initial={play ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, ease: EASE }}
          />
          {stages.map((s, i) => {
            const y = i * ROW + BAR_Y;
            const inW = passW[i];
            const prevW = i > 0 ? passW[i - 1] : inW;
            const d = i * 0.05;
            const tone = { fill: mix(s.color, 0.17), stroke: mix(s.color, 0.32) };
            const isSink = i === last && i > 0;
            const sideW = s.side && values[i] ? inW * ((sides[i] ?? 0) / values[i]) : 0;
            return (
              <g key={s.id}>
                {i > 0 && !isSink && !s.side && prevW > inW + 0.5 && (
                  <Bar x={(LANE - prevW) / 2} y={y} w={prevW} {...tone} delay={d + 0.06} play={play} />
                )}
                <Bar x={(LANE - inW) / 2} y={y} w={inW} {...(isSink ? tone : FLOW)} delay={d} play={play} />
                {sideW > 0 && (
                  <Bar
                    x={(LANE - sideW) / 2}
                    y={y + 3}
                    w={sideW}
                    h={BAR_H - 6}
                    rx={3}
                    fill={mix(s.color, 0.3)}
                    stroke={mix(s.color, 0.45)}
                    delay={d + 0.1}
                    play={play}
                  />
                )}
                <Sweep id={`${uid}-s${i}`} x={(LANE - inW) / 2} y={y} w={inW} run={sweep} delay={i * 0.13} />
              </g>
            );
          })}
        </svg>
      </div>

      {currentStage && (
        <div className="mt-2 border-t border-line pt-3">
          <div className="flex items-baseline gap-2">
            <h4 className="text-[0.8125rem] font-medium text-fg">{currentStage.label}</h4>
            {currentStage.description && <span className="text-[0.6875rem] text-subtle">{currentStage.description}</span>}
          </div>
          {currentStage.events && currentStage.events.length > 0 ? (
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {currentStage.events.map((e) => (
                <li
                  key={e.id}
                  className="flex h-12 items-center gap-3 rounded-lg border border-white/[0.03] bg-overlay pr-1.5 pl-2.5"
                >
                  <span className="flex size-[1.375rem] shrink-0 items-center justify-center overflow-hidden rounded-md bg-white [&_svg]:size-3.5">
                    {e.icon}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <code className="truncate font-mono text-[0.6875rem] leading-[1.125rem] text-fg">
                      {e.code.map((seg, k) =>
                        seg.highlight ? (
                          <span key={k} className="rounded-[0.25rem] bg-[#45311f] px-1 py-px text-[#e9a86a]">
                            {seg.text}
                          </span>
                        ) : (
                          <span key={k}>{seg.text}</span>
                        ),
                      )}
                    </code>
                    <span className="truncate text-[0.6875rem] leading-4 text-muted">
                      {e.reason}
                      <span className="ml-2 text-subtle">{e.time}</span>
                    </span>
                  </span>
                  {e.action && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-6 shrink-0 px-2 text-[0.75rem]"
                      onClick={() => onAction?.(e, currentStage)}
                    >
                      {e.action}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2.5 text-[0.75rem] text-subtle">{emptyLabel}</p>
          )}
        </div>
      )}
    </section>
  );
}
